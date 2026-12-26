from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import CameraJunction, EChallan, PlateSighting, User, VehicleRegistry


@admin.register(User)
class PulseGridUserAdmin(UserAdmin):
    fieldsets = UserAdmin.fieldsets + (("PulseGrid AI", {"fields": ("role", "phone")}),)
    list_display = ("username", "role", "first_name", "is_staff")


@admin.register(VehicleRegistry)
class VehicleAdmin(admin.ModelAdmin):
    list_display = ("plate_number", "owner_name", "vehicle_type", "wallet_balance", "auto_debit_enabled", "is_stolen")
    search_fields = ("plate_number", "owner_name")


@admin.register(CameraJunction)
class CameraAdmin(admin.ModelAdmin):
    list_display = ("order_index", "name", "code", "latitude", "longitude", "speed_limit")


@admin.register(PlateSighting)
class SightingAdmin(admin.ModelAdmin):
    list_display = ("plate_number", "camera", "speed_kmph", "source", "timestamp")
    list_filter = ("source", "camera")


@admin.register(EChallan)
class ChallanAdmin(admin.ModelAdmin):
    list_display = ("challan_no", "plate_number", "speed_kmph", "fine_amount", "status", "created_at")
    list_filter = ("status",)
