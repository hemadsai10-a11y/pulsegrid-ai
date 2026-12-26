import math
import uuid
from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from .models import CameraJunction, EChallan, PlateSighting, VehicleRegistry

SPEED_TOLERANCE_KMPH = 5
MAX_GAP_SECONDS = 1800

def haversine_km(lat1, lon1, lat2, lon2):
    radius = 6371.0088
    p1, p2 = math.radians(lat1), math.radians(lat2)
    d_lat = p2 - p1
    d_lon = math.radians(lon2 - lon1)
    a = math.sin(d_lat / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(d_lon / 2) ** 2
    return 2 * radius * math.asin(math.sqrt(a))

def camera_distance_km(cam_a, cam_b):
    return haversine_km(cam_a.latitude, cam_a.longitude, cam_b.latitude, cam_b.longitude)

def calculate_speed(distance_km, seconds):
    return distance_km / (seconds / 3600.0)

def fine_for_speed(speed, limit):
    over = speed - limit
    if over <= SPEED_TOLERANCE_KMPH:
        return Decimal("0.00")
    if over <= 20:
        return Decimal("1000.00")
    if over <= 40:
        return Decimal("2000.00")
    return Decimal("4000.00")

def predict_next_camera(prev_camera, camera):
    if prev_camera is None:
        return None
    step = 1 if camera.order_index > prev_camera.order_index else -1
    return CameraJunction.objects.filter(order_index=camera.order_index + step).first()

@transaction.atomic
def issue_challan(vehicle, plate, from_cam, to_cam, distance_km, seconds, speed):
    limit = to_cam.speed_limit
    fine = fine_for_speed(speed, limit)
    if fine <= 0:
        return None

    challan = EChallan(
        challan_no=f"PG{timezone.now():%y%m%d}-{uuid.uuid4().hex[:5].upper()}",
        vehicle=vehicle,
        plate_number=plate,
        from_camera=from_cam,
        to_camera=to_cam,
        distance_km=round(distance_km, 3),
        time_seconds=round(seconds, 1),
        speed_kmph=speed,
        speed_limit=limit,
        fine_amount=fine,
        status="FLAGGED",
    )

    if vehicle is None:
        challan.flag_reason = "NO WALLET LINKED"
    else:
        locked = VehicleRegistry.objects.select_for_update().get(pk=vehicle.pk)
        if not locked.auto_debit_enabled:
            challan.flag_reason = "AUTO-DEBIT OFF"
        elif locked.wallet_balance < fine:
            challan.flag_reason = "INSUFFICIENT BALANCE"
        else:
            locked.wallet_balance -= fine
            locked.save(update_fields=["wallet_balance"])
            challan.status = "PAID"
            challan.transaction_id = "FT" + uuid.uuid4().hex[:12].upper()
            challan.paid_at = timezone.now()

    challan.save()
    return challan

@transaction.atomic
def pay_flagged_challan(challan):
    if challan.status == "PAID":
        return False, "This challan is already paid."
    if challan.vehicle_id is None:
        return False, "No FASTag wallet is linked to this plate."

    vehicle = VehicleRegistry.objects.select_for_update().get(pk=challan.vehicle_id)
    if vehicle.wallet_balance < challan.fine_amount:
        return False, "Wallet balance is too low. Please add funds first."

    vehicle.wallet_balance -= challan.fine_amount
    vehicle.save(update_fields=["wallet_balance"])
    challan.status = "PAID"
    challan.flag_reason = "PAID MANUALLY"
    challan.transaction_id = "FT" + uuid.uuid4().hex[:12].upper()
    challan.paid_at = timezone.now()
    challan.save()
    return True, "Paid"

def record_sighting(plate, camera, timestamp=None, confidence=0.9, source="simulator",
                    time_scale=1.0, previous=None):
    timestamp = timestamp or timezone.now()
    vehicle = VehicleRegistry.objects.filter(plate_number=plate).first()

    if previous is None:
        previous = (
            PlateSighting.objects.filter(plate_number=plate)
            .select_related("camera")
            .order_by("-timestamp")
            .first()
        )

    speed = None
    distance = None
    elapsed = None
    prev_camera = None
    challan = None

    if previous is not None and abs(previous.camera.order_index - camera.order_index) == 1:
        real_elapsed = (timestamp - previous.timestamp).total_seconds()
        if 0 < real_elapsed <= MAX_GAP_SECONDS:
            elapsed = real_elapsed * time_scale
            distance = camera_distance_km(previous.camera, camera)
            speed = round(calculate_speed(distance, elapsed), 1)
            prev_camera = previous.camera

    sighting = PlateSighting.objects.create(
        plate_number=plate,
        vehicle=vehicle,
        camera=camera,
        vehicle_type=vehicle.vehicle_type if vehicle else "",
        speed_kmph=speed,
        confidence=confidence,
        source=source,
        timestamp=timestamp,
    )

    if speed is not None:
        challan = issue_challan(vehicle, plate, prev_camera, camera, distance, elapsed, speed)

    predicted_next = predict_next_camera(prev_camera, camera) if prev_camera else None

    return {
        "sighting": sighting,
        "vehicle": vehicle,
        "speed": speed,
        "distance_km": distance,
        "elapsed_seconds": elapsed,
        "challan": challan,
        "prev_camera": prev_camera,
        "predicted_next": predicted_next,
    }

def camera_dict(camera):
    if camera is None:
        return None
    return {"id": camera.id, "name": camera.name, "code": camera.code,
            "lat": camera.latitude, "lng": camera.longitude}

def challan_dict(challan):
    wallet = float(challan.vehicle.wallet_balance) if challan.vehicle else None
    return {
        "type": "challan",
        "id": challan.id,
        "challan_no": challan.challan_no,
        "plate": challan.plate_number,
        "speed_kmph": challan.speed_kmph,
        "speed_limit": challan.speed_limit,
        "fine_amount": float(challan.fine_amount),
        "status": challan.status,
        "flag_reason": challan.flag_reason,
        "transaction_id": challan.transaction_id,
        "from_camera": challan.from_camera.name,
        "to_camera": challan.to_camera.name,
        "wallet_balance": wallet,
        "time": challan.created_at.isoformat(),
    }

def bolo_event(plate, camera, predicted_next, source="camera"):
    return {
        "type": "bolo",
        "plate": plate,
        "source": source,
        "camera": camera.name if camera else "AI Scanner upload",
        "camera_code": camera.code if camera else None,
        "lat": camera.latitude if camera else None,
        "lng": camera.longitude if camera else None,
        "predicted_next": camera_dict(predicted_next),
        "time": timezone.now().isoformat(),
    }

def build_events(result):
    sighting = result["sighting"]
    camera = sighting.camera
    events = [{
        "type": "sighting",
        "plate": sighting.plate_number,
        "camera": camera.name,
        "camera_code": camera.code,
        "lat": camera.latitude,
        "lng": camera.longitude,
        "speed_kmph": result["speed"],
        "vehicle_type": sighting.vehicle_type,
        "time": sighting.timestamp.isoformat(),
    }]

    if result["challan"] is not None:
        events.append(challan_dict(result["challan"]))

    vehicle = result["vehicle"]
    if vehicle is not None and vehicle.is_stolen:
        events.append(bolo_event(sighting.plate_number, camera, result["predicted_next"]))

    return events
