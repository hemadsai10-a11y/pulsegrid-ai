import os
import random
from datetime import timedelta
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.db import transaction
from django.db.models import Count, F, Sum
from django.db.models.functions import ExtractHour
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.decorators import (api_view, authentication_classes,
                                       parser_classes, permission_classes)
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .broadcast import broadcast_local
from .engine import (bolo_event, build_events, camera_distance_km, pay_flagged_challan,
                     predict_next_camera, record_sighting)
from .models import CameraJunction, EChallan, PlateSighting, VehicleRegistry
from .plates import find_plate_in_text
from .serializers import (CameraSerializer, EChallanSerializer, PulseGridTokenSerializer,
                          RegisterSerializer, SightingSerializer, UserSerializer,
                          VehicleSerializer)

def vehicles_for(user):
    if user.role == "owner":
        return VehicleRegistry.objects.filter(owner=user)
    return VehicleRegistry.objects.all()

def challans_for(user):
    queryset = EChallan.objects.select_related("vehicle", "from_camera", "to_camera")
    if user.role == "owner":
        queryset = queryset.filter(vehicle__owner=user)
    return queryset

def safe_int(value, default, maximum):
    try:
        return max(1, min(int(value), maximum))
    except (TypeError, ValueError):
        return default

@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def health(request):
    return Response({"status": "ok", "app": "PulseGrid AI", "time": timezone.now().isoformat()})

class LoginView(TokenObtainPairView):
    serializer_class = PulseGridTokenSerializer

@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def register(request):
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    refresh = RefreshToken.for_user(user)
    return Response(
        {"access": str(refresh.access_token), "refresh": str(refresh), "user": UserSerializer(user).data},
        status=status.HTTP_201_CREATED,
    )

@api_view(["GET"])
def me(request):
    return Response(UserSerializer(request.user).data)

@api_view(["GET"])
def camera_list(request):
    return Response(CameraSerializer(CameraJunction.objects.all(), many=True).data)

@api_view(["GET"])
def vehicle_list(request):
    queryset = vehicles_for(request.user)
    if request.query_params.get("stolen") == "1":
        queryset = queryset.filter(is_stolen=True)
    return Response(VehicleSerializer(queryset, many=True).data)

@api_view(["POST"])
def toggle_bolo(request, pk):
    if request.user.role != "police":
        return Response({"detail": "Only Traffic Police can change the BOLO watchlist."},
                        status=status.HTTP_403_FORBIDDEN)
    vehicle = get_object_or_404(VehicleRegistry, pk=pk)
    vehicle.is_stolen = not vehicle.is_stolen
    vehicle.save(update_fields=["is_stolen"])
    if vehicle.is_stolen:
        broadcast_local(bolo_event(vehicle.plate_number, None, None, source="watchlist"))
    return Response(VehicleSerializer(vehicle).data)

@api_view(["GET"])
def recent_sightings(request):
    limit = safe_int(request.query_params.get("limit"), 50, 200)
    queryset = PlateSighting.objects.exclude(source="seed").select_related("camera")[:limit]
    return Response(SightingSerializer(queryset, many=True).data)

@api_view(["GET"])
def trajectory(request, plate):
    plate = plate.upper()
    points = list(
        PlateSighting.objects.filter(plate_number=plate)
        .exclude(source="seed")
        .select_related("camera")
        .order_by("-timestamp")[:12]
    )
    points.reverse()

    predicted = None
    if len(points) >= 2 and points[-1].camera_id != points[-2].camera_id:
        next_camera = predict_next_camera(points[-2].camera, points[-1].camera)
        predicted = CameraSerializer(next_camera).data if next_camera else None

    vehicle = VehicleRegistry.objects.filter(plate_number=plate).first()
    return Response({
        "plate": plate,
        "vehicle": VehicleSerializer(vehicle).data if vehicle else None,
        "points": SightingSerializer(points, many=True).data,
        "predicted_next": predicted,
    })

@api_view(["POST"])
@parser_classes([MultiPartParser, FormParser])
def scanner_scan(request):
    upload = request.FILES.get("image")
    if upload is None:
        return Response({"detail": "Please upload an image in the 'image' field."},
                        status=status.HTTP_400_BAD_REQUEST)
    try:
        from . import anpr
        result = anpr.scan_image(upload.read(), upload.name)
    except ValueError as error:
        return Response({"detail": str(error)}, status=status.HTTP_400_BAD_REQUEST)
    except Exception as error:
        return Response({"detail": f"Scanner error: {error}"},
                        status=status.HTTP_500_INTERNAL_SERVER_ERROR)

    plate = result["plate"]
    vehicle = VehicleRegistry.objects.filter(plate_number=plate).first() if plate else None
    is_stolen = bool(vehicle and vehicle.is_stolen)
    if is_stolen:
        broadcast_local(bolo_event(plate, None, None, source="scanner"))

    return Response({
        "detected": plate is not None,
        "plate": plate,
        "confidence_percent": round(result["confidence"] * 100, 1),
        "bbox": result["bbox"],
        "method": result["method"],
        "elapsed_ms": result["elapsed_ms"],
        "annotated_image": result["annotated_image"],
        "registered": vehicle is not None,
        "vehicle": VehicleSerializer(vehicle).data if vehicle else None,
        "bolo": {
            "is_stolen": is_stolen,
            "message": "STOLEN VEHICLE - BOLO ALERT SENT TO COMMAND CENTRE" if is_stolen
            else "Not on the BOLO watchlist.",
        },
    })

@api_view(["GET"])
def scanner_samples(request):
    folder = os.path.join(settings.MEDIA_ROOT, "samples")
    names = sorted(n for n in os.listdir(folder) if n.lower().endswith((".png", ".jpg", ".jpeg"))) \
        if os.path.isdir(folder) else []
    return Response([
        {"name": name, "plate": os.path.splitext(name)[0],
         "url": request.build_absolute_uri(f"{settings.MEDIA_URL}samples/{name}")}
        for name in names
    ])

@api_view(["POST"])
def test_violation(request):
    cameras = list(CameraJunction.objects.order_by("order_index"))
    if len(cameras) < 2:
        return Response({"detail": "No cameras found. Run: python manage.py seed_city"},
                        status=status.HTTP_400_BAD_REQUEST)

    raw_plate = request.data.get("plate")
    if raw_plate:
        plate = find_plate_in_text(str(raw_plate))
        if plate is None:
            return Response({"detail": "That is not a valid plate number."},
                            status=status.HTTP_400_BAD_REQUEST)
        vehicle = VehicleRegistry.objects.filter(plate_number=plate).first()
    else:
        vehicle = VehicleRegistry.objects.filter(is_stolen=False).order_by("?").first()
        if vehicle is None:
            return Response({"detail": "No vehicles found. Run: python manage.py seed_city"},
                            status=status.HTTP_400_BAD_REQUEST)
        plate = vehicle.plate_number

    try:
        target_speed = float(request.data.get("speed", random.randint(100, 140)))
    except (TypeError, ValueError):
        target_speed = 120.0
    target_speed = max(20.0, min(target_speed, 220.0))

    index = random.randint(0, len(cameras) - 2)
    if random.random() < 0.5:
        from_cam, to_cam = cameras[index], cameras[index + 1]
    else:
        from_cam, to_cam = cameras[index + 1], cameras[index]

    distance = camera_distance_km(from_cam, to_cam)
    seconds = distance / target_speed * 3600.0
    now = timezone.now()

    earlier = PlateSighting.objects.create(
        plate_number=plate,
        vehicle=vehicle,
        camera=from_cam,
        vehicle_type=vehicle.vehicle_type if vehicle else "",
        confidence=0.95,
        source="scanner-test",
        timestamp=now - timedelta(seconds=seconds),
    )
    result = record_sighting(plate, to_cam, timestamp=now, confidence=0.95,
                             source="scanner-test", previous=earlier)

    for event in build_events(result):
        broadcast_local(event)

    wallet_after = None
    if vehicle is not None:
        vehicle.refresh_from_db()
        wallet_after = float(vehicle.wallet_balance)

    challan = result["challan"]
    return Response({
        "plate": plate,
        "calculation": {
            "from_camera": from_cam.name,
            "to_camera": to_cam.name,
            "distance_km": round(distance, 3),
            "time_seconds": round(seconds, 1),
            "speed_kmph": result["speed"],
            "speed_limit": to_cam.speed_limit,
            "formula": f"Speed = Distance / Time = {distance:.2f} km / {seconds:.1f} s = {result['speed']} km/h",
        },
        "challan": EChallanSerializer(challan).data if challan else None,
        "wallet_balance": wallet_after,
        "message": "Violation detected and fine processed." if challan else "Within the speed limit. No fine.",
    })

@api_view(["GET"])
def challan_list(request):
    queryset = challans_for(request.user)
    wanted = request.query_params.get("status")
    if wanted in ("PAID", "FLAGGED"):
        queryset = queryset.filter(status=wanted)
    limit = safe_int(request.query_params.get("limit"), 200, 500)
    return Response(EChallanSerializer(queryset[:limit], many=True).data)

@api_view(["GET"])
def challan_detail(request, pk):
    challan = get_object_or_404(challans_for(request.user), pk=pk)
    return Response(EChallanSerializer(challan).data)

@api_view(["POST"])
def pay_challan(request, pk):
    challan = get_object_or_404(challans_for(request.user), pk=pk)
    ok, message = pay_flagged_challan(challan)
    if not ok:
        return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)
    challan.refresh_from_db()
    return Response(EChallanSerializer(challan).data)

@api_view(["GET"])
def analytics_summary(request):
    by_junction = (
        PlateSighting.objects.values("camera__name", "camera__order_index")
        .annotate(count=Count("id"))
        .order_by("camera__order_index")
    )
    junction_data = [{"name": row["camera__name"], "count": row["count"]} for row in by_junction]

    hourly_rows = (
        PlateSighting.objects.annotate(hour=ExtractHour("timestamp"))
        .values("hour")
        .annotate(count=Count("id"))
    )
    hourly_counts = {row["hour"]: row["count"] for row in hourly_rows}
    hourly = [{"hour": f"{h:02d}:00", "count": hourly_counts.get(h, 0)} for h in range(24)]

    labels = {"car": "Cars", "bike": "Bikes", "truck": "Trucks", "bus": "Buses"}
    type_rows = (
        PlateSighting.objects.exclude(vehicle_type="")
        .values("vehicle_type")
        .annotate(count=Count("id"))
    )
    vehicle_types = [{"name": labels.get(r["vehicle_type"], r["vehicle_type"]), "value": r["count"]}
                     for r in type_rows]

    violation_rows = (
        EChallan.objects.values("to_camera__name", "to_camera__order_index")
        .annotate(count=Count("id"))
        .order_by("to_camera__order_index")
    )
    violations_by_junction = [{"name": r["to_camera__name"], "count": r["count"]} for r in violation_rows]

    paid_total = EChallan.objects.filter(status="PAID").aggregate(total=Sum("fine_amount"))["total"] or 0
    flagged_total = EChallan.objects.filter(status="FLAGGED").aggregate(total=Sum("fine_amount"))["total"] or 0

    return Response({
        "totals": {
            "sightings": PlateSighting.objects.count(),
            "vehicles": VehicleRegistry.objects.count(),
            "cameras": CameraJunction.objects.count(),
            "challans": EChallan.objects.count(),
            "challans_paid": EChallan.objects.filter(status="PAID").count(),
            "challans_flagged": EChallan.objects.filter(status="FLAGGED").count(),
            "revenue_collected": float(paid_total),
            "revenue_pending": float(flagged_total),
            "stolen_on_watchlist": VehicleRegistry.objects.filter(is_stolen=True).count(),
        },
        "by_junction": junction_data,
        "hourly": hourly,
        "vehicle_types": vehicle_types,
        "violations_by_junction": violations_by_junction,
    })

@api_view(["GET"])
def wallet(request):
    vehicles = vehicles_for(request.user)
    challans = challans_for(request.user)[:100]
    return Response({
        "vehicles": VehicleSerializer(vehicles, many=True).data,
        "challans": EChallanSerializer(challans, many=True).data,
    })

@api_view(["POST"])
def wallet_topup(request, pk):
    if request.user.role != "owner":
        return Response({"detail": "Only vehicle owners can top up a wallet."},
                        status=status.HTTP_403_FORBIDDEN)
    vehicle = get_object_or_404(vehicles_for(request.user), pk=pk)
    try:
        amount = Decimal(str(request.data.get("amount", 1000)))
    except InvalidOperation:
        return Response({"detail": "Enter a valid amount."}, status=status.HTTP_400_BAD_REQUEST)
    if amount < 100 or amount > 10000:
        return Response({"detail": "You can add between 100 and 10,000 rupees at a time."},
                        status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        VehicleRegistry.objects.filter(pk=vehicle.pk).update(wallet_balance=F("wallet_balance") + amount)
    vehicle.refresh_from_db()
    return Response(VehicleSerializer(vehicle).data)

@api_view(["POST"])
def wallet_toggle_autodebit(request, pk):
    if request.user.role != "owner":
        return Response({"detail": "Only vehicle owners can change auto-debit."},
                        status=status.HTTP_403_FORBIDDEN)
    vehicle = get_object_or_404(vehicles_for(request.user), pk=pk)
    if "enabled" in request.data:
        vehicle.auto_debit_enabled = bool(request.data.get("enabled"))
    else:
        vehicle.auto_debit_enabled = not vehicle.auto_debit_enabled
    vehicle.save(update_fields=["auto_debit_enabled"])
    return Response(VehicleSerializer(vehicle).data)

@api_view(["POST"])
@authentication_classes([])
@permission_classes([AllowAny])
def internal_broadcast(request):
    if request.headers.get("X-Internal-Key") != settings.INTERNAL_BROADCAST_KEY:
        return Response({"detail": "Forbidden"}, status=status.HTTP_403_FORBIDDEN)
    data = request.data
    events = data if isinstance(data, list) else [data]
    for event in events:
        broadcast_local(event)
    return Response({"sent": len(events)})
