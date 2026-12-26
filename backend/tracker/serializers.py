import uuid
from decimal import Decimal
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from .models import CameraJunction, EChallan, PlateSighting, User, VehicleRegistry
from .plates import find_plate_in_text

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username", "first_name", "role", "phone"]

class PulseGridTokenSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data

class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=30)
    password = serializers.CharField(min_length=6, write_only=True)
    full_name = serializers.CharField(max_length=80)
    phone = serializers.CharField(max_length=15, required=False, allow_blank=True)
    plate_number = serializers.CharField(max_length=15)
    vehicle_type = serializers.ChoiceField(choices=["car", "bike", "truck", "bus"])
    make_model = serializers.CharField(max_length=60, required=False, allow_blank=True)

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("That username is already taken.")
        return value

    def validate_plate_number(self, value):
        plate = find_plate_in_text(value)
        if plate is None:
            raise serializers.ValidationError("Enter a valid plate such as TN-01-AB-1234.")
        if VehicleRegistry.objects.filter(plate_number=plate).exists():
            raise serializers.ValidationError("This plate is already registered.")
        return plate

    def create(self, data):
        user = User.objects.create_user(
            username=data["username"],
            password=data["password"],
            first_name=data["full_name"],
            phone=data.get("phone", ""),
            role="owner",
        )
        VehicleRegistry.objects.create(
            plate_number=data["plate_number"],
            owner=user,
            owner_name=data["full_name"],
            vehicle_type=data["vehicle_type"],
            make_model=data.get("make_model") or "Not provided",
            fastag_id="FT" + uuid.uuid4().hex[:10].upper(),
            wallet_balance=Decimal("500.00"),
        )
        return user

class CameraSerializer(serializers.ModelSerializer):
    class Meta:
        model = CameraJunction
        fields = ["id", "name", "code", "latitude", "longitude", "order_index", "speed_limit"]

class VehicleSerializer(serializers.ModelSerializer):
    class Meta:
        model = VehicleRegistry
        fields = ["id", "plate_number", "owner_name", "vehicle_type", "make_model", "color",
                  "fastag_id", "wallet_balance", "auto_debit_enabled", "is_stolen"]

class SightingSerializer(serializers.ModelSerializer):
    camera_name = serializers.CharField(source="camera.name", read_only=True)
    camera_code = serializers.CharField(source="camera.code", read_only=True)
    latitude = serializers.FloatField(source="camera.latitude", read_only=True)
    longitude = serializers.FloatField(source="camera.longitude", read_only=True)

    class Meta:
        model = PlateSighting
        fields = ["id", "plate_number", "camera_name", "camera_code", "latitude", "longitude",
                  "vehicle_type", "speed_kmph", "confidence", "source", "timestamp"]

class EChallanSerializer(serializers.ModelSerializer):
    from_camera_name = serializers.CharField(source="from_camera.name", read_only=True)
    to_camera_name = serializers.CharField(source="to_camera.name", read_only=True)
    owner_name = serializers.SerializerMethodField()
    vehicle_type = serializers.SerializerMethodField()
    make_model = serializers.SerializerMethodField()

    class Meta:
        model = EChallan
        fields = ["id", "challan_no", "plate_number", "owner_name", "vehicle_type", "make_model",
                  "from_camera_name", "to_camera_name", "distance_km", "time_seconds",
                  "speed_kmph", "speed_limit", "fine_amount", "status", "flag_reason",
                  "transaction_id", "created_at", "paid_at"]

    def get_owner_name(self, obj):
        return obj.vehicle.owner_name if obj.vehicle else "Unregistered owner"

    def get_vehicle_type(self, obj):
        return obj.vehicle.vehicle_type if obj.vehicle else "unknown"

    def get_make_model(self, obj):
        return obj.vehicle.make_model if obj.vehicle else "Unknown vehicle"
