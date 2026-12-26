from decimal import Decimal
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone


class User(AbstractUser):
    ROLE_CHOICES = [
        ("police", "Traffic Police Command"),
        ("planner", "City Urban Planner"),
        ("owner", "Vehicle Owner"),
    ]
    role = models.CharField(max_length=10, choices=ROLE_CHOICES, default="owner")
    phone = models.CharField(max_length=15, blank=True)

    def __str__(self):
        return f"{self.username} ({self.role})"


class VehicleRegistry(models.Model):
    TYPE_CHOICES = [
        ("car", "Car"),
        ("bike", "Bike"),
        ("truck", "Truck"),
        ("bus", "Bus"),
    ]

    plate_number = models.CharField(max_length=13, unique=True)
    owner = models.ForeignKey(
        User, null=True, blank=True, on_delete=models.SET_NULL, related_name="vehicles"
    )
    owner_name = models.CharField(max_length=80)
    vehicle_type = models.CharField(max_length=10, choices=TYPE_CHOICES, default="car")
    make_model = models.CharField(max_length=60, blank=True)
    color = models.CharField(max_length=30, default="White")
    fastag_id = models.CharField(max_length=30, blank=True)
    wallet_balance = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    auto_debit_enabled = models.BooleanField(default=True)
    is_stolen = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["plate_number"]

    def __str__(self):
        return self.plate_number


class CameraJunction(models.Model):
    name = models.CharField(max_length=60)
    code = models.CharField(max_length=12, unique=True)
    latitude = models.FloatField()
    longitude = models.FloatField()
    order_index = models.PositiveIntegerField(unique=True)
    speed_limit = models.PositiveIntegerField(default=60)

    class Meta:
        ordering = ["order_index"]

    def __str__(self):
        return self.name


class PlateSighting(models.Model):
    plate_number = models.CharField(max_length=13, db_index=True)
    vehicle = models.ForeignKey(
        VehicleRegistry, null=True, blank=True, on_delete=models.SET_NULL, related_name="sightings"
    )
    camera = models.ForeignKey(CameraJunction, on_delete=models.CASCADE, related_name="sightings")
    vehicle_type = models.CharField(max_length=10, blank=True)
    speed_kmph = models.FloatField(null=True, blank=True)
    confidence = models.FloatField(default=0.9)
    source = models.CharField(max_length=20, default="simulator")
    timestamp = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-timestamp"]

    def __str__(self):
        return f"{self.plate_number} @ {self.camera.code}"


class EChallan(models.Model):
    STATUS_CHOICES = [("PAID", "Paid - auto-debited"), ("FLAGGED", "Flagged")]

    challan_no = models.CharField(max_length=24, unique=True)
    vehicle = models.ForeignKey(
        VehicleRegistry, null=True, blank=True, on_delete=models.SET_NULL, related_name="challans"
    )
    plate_number = models.CharField(max_length=13, db_index=True)
    from_camera = models.ForeignKey(CameraJunction, on_delete=models.CASCADE, related_name="+")
    to_camera = models.ForeignKey(CameraJunction, on_delete=models.CASCADE, related_name="challans")
    distance_km = models.FloatField()
    time_seconds = models.FloatField()
    speed_kmph = models.FloatField()
    speed_limit = models.PositiveIntegerField()
    fine_amount = models.DecimalField(max_digits=8, decimal_places=2)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default="FLAGGED")
    flag_reason = models.CharField(max_length=40, blank=True)
    transaction_id = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.challan_no} {self.plate_number} {self.status}"
