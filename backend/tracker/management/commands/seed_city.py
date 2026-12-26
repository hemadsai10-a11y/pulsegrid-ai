import random
import uuid
from datetime import timedelta
from decimal import Decimal
from django.conf import settings
from django.core.management.base import BaseCommand
from django.utils import timezone
from PIL import Image, ImageDraw, ImageFont
from tracker.engine import camera_distance_km, fine_for_speed
from tracker.models import CameraJunction, EChallan, PlateSighting, User, VehicleRegistry

PASSWORD = "pulsegrid123"

CAMERAS = [
    (0, "CAM-SHO", "Sholinganallur", 12.9010, 80.2279),
    (1, "CAM-NAV", "Navalur", 12.8460, 80.2265),
    (2, "CAM-SIR", "Siruseri", 12.8230, 80.2270),
    (3, "CAM-PAD", "Padur", 12.8100, 80.2258),
    (4, "CAM-KEL", "Kelambakkam", 12.7870, 80.2200),
    (5, "CAM-THI", "Thirupporur", 12.7237, 80.1969),
]

VEHICLES = [
    ("TN-01-AB-1234", "Arjun Kumar", "car", "Hyundai Creta", "White", 5000, False),
    ("TN-07-CD-5678", "Arjun Kumar", "car", "Maruti Swift", "Red", 3000, False),
    ("TN-45-UV-3344", "Arjun Kumar", "car", "Kia Seltos", "White", 300, False),
    ("TN-09-EF-4321", "Karthik S", "bike", "Royal Enfield Classic", "Black", 1500, False),
    ("TN-10-GH-8765", "Divya Lakshmi", "car", "Tata Nexon", "Blue", 2500, False),
    ("TN-14-JK-2468", "Senthil Murugan", "truck", "Ashok Leyland Dost", "Yellow", 800, False),
    ("TN-22-LM-1357", "Meena Kumari", "car", "Honda City", "Silver", 6000, False),
    ("TN-33-NP-9753", "Vignesh R", "bike", "TVS Apache", "Red", 1200, False),
    ("TN-37-QR-8642", "Lakshmi Narayanan", "bus", "Eicher Skyline", "Orange", 10000, False),
    ("TN-38-ST-1122", "Ramesh Babu", "car", "Mahindra XUV700", "Grey", 4000, True),
    ("TN-52-WX-5566", "Mohan Raj", "bike", "Bajaj Pulsar", "Blue", 2000, False),
    ("TN-59-YZ-7788", "Fathima Begum", "car", "Toyota Innova", "Silver", 7000, False),
    ("TN-66-AA-9900", "Suresh Kannan", "truck", "Tata 407", "White", 3500, False),
    ("TN-72-BC-2211", "Deepa Anand", "car", "Renault Kwid", "Green", 1800, False),
    ("TN-11-DE-6543", "Gopal Krishnan", "car", "Skoda Slavia", "Black", 2200, True),
]

OWNER_PLATES = {"TN-01-AB-1234", "TN-07-CD-5678", "TN-45-UV-3344"}
HOUR_WEIGHTS = [1, 1, 1, 1, 2, 4, 8, 14, 18, 12, 8, 7, 8, 8, 7, 8, 12, 18, 20, 14, 9, 6, 4, 2]

BODY_COLORS = {
    "White": (235, 235, 235), "Red": (200, 50, 50), "Black": (40, 40, 45), "Blue": (50, 90, 190),
    "Silver": (190, 195, 200), "Grey": (130, 135, 140), "Yellow": (230, 190, 40),
    "Orange": (235, 130, 40), "Green": (50, 150, 90),
}

def load_font(size):
    for name in ["arialbd.ttf", "Arial Bold.ttf", "DejaVuSans-Bold.ttf"]:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size)

def make_plate_image(plate, color_name, path):
    image = Image.new("RGB", (960, 540), (58, 64, 74))
    draw = ImageDraw.Draw(image)
    draw.rectangle([0, 400, 960, 540], fill=(40, 44, 52))
    for x in range(0, 960, 120):
        draw.rectangle([x, 480, x + 60, 488], fill=(220, 220, 220))

    body = BODY_COLORS.get(color_name, (150, 150, 160))
    draw.rounded_rectangle([150, 150, 810, 420], radius=60, fill=body)
    draw.rounded_rectangle([240, 70, 720, 190], radius=50, fill=(170, 200, 220))
    draw.ellipse([190, 350, 320, 480], fill=(20, 20, 20))
    draw.ellipse([640, 350, 770, 480], fill=(20, 20, 20))

    plate_box = [200, 265, 760, 375]
    draw.rectangle(plate_box, fill=(255, 255, 255), outline=(0, 0, 0), width=5)
    text = plate.replace("-", " ")
    size = 80
    font = load_font(size)
    while size > 20:
        font = load_font(size)
        bbox = draw.textbbox((0, 0), text, font=font)
        if bbox[2] - bbox[0] <= 500:
            break
        size -= 4
    bbox = draw.textbbox((0, 0), text, font=font)
    text_w, text_h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    x = plate_box[0] + (560 - text_w) / 2 - bbox[0]
    y = plate_box[1] + (110 - text_h) / 2 - bbox[1]
    draw.text((x, y), text, fill=(0, 0, 0), font=font)
    image.save(path)

def make_user(username, role, first_name):
    user, _ = User.objects.get_or_create(username=username, defaults={"role": role, "first_name": first_name})
    user.role = role
    user.first_name = first_name
    user.set_password(PASSWORD)
    user.save()
    return user

class Command(BaseCommand):
    help = "Fills the database with OMR cameras, 15 vehicles, demo accounts, history and sample images."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true")

    def handle(self, *args, **options):
        if options["reset"]:
            EChallan.objects.all().delete()
            PlateSighting.objects.all().delete()
            VehicleRegistry.objects.all().delete()
            CameraJunction.objects.all().delete()
            User.objects.filter(username__in=["police", "planner", "owner"]).delete()
            self.stdout.write("Old demo data deleted.")

        for order, code, name, lat, lng in CAMERAS:
            CameraJunction.objects.update_or_create(
                code=code,
                defaults={"name": name, "latitude": lat, "longitude": lng,
                          "order_index": order, "speed_limit": 60},
            )
        cameras = list(CameraJunction.objects.order_by("order_index"))

        make_user("police", "police", "Inspector Dev")
        make_user("planner", "planner", "Priya Planner")
        owner_user = make_user("owner", "owner", "Arjun Kumar")

        for plate, owner_name, vtype, make, color, wallet, stolen in VEHICLES:
            VehicleRegistry.objects.update_or_create(
                plate_number=plate,
                defaults={
                    "owner": owner_user if plate in OWNER_PLATES else None,
                    "owner_name": owner_name,
                    "vehicle_type": vtype,
                    "make_model": make,
                    "color": color,
                    "fastag_id": "FT" + uuid.uuid5(uuid.NAMESPACE_DNS, plate).hex[:10].upper(),
                    "wallet_balance": Decimal(wallet),
                    "auto_debit_enabled": True,
                    "is_stolen": stolen,
                },
            )
        vehicles = list(VehicleRegistry.objects.all())

        samples_dir = settings.MEDIA_ROOT / "samples"
        samples_dir.mkdir(parents=True, exist_ok=True)
        for plate, _, _, _, color, _, _ in VEHICLES[:6]:
            make_plate_image(plate, color, samples_dir / f"{plate}.png")

        if not PlateSighting.objects.filter(source="seed").exists():
            camera_weights = [6, 5, 4, 3, 2, 1][:len(cameras)]
            now = timezone.now()
            sightings = []
            for _ in range(1800):
                hour = random.choices(range(24), weights=HOUR_WEIGHTS)[0]
                moment = timezone.localtime(now - timedelta(days=random.randint(1, 3))).replace(
                    hour=hour, minute=random.randint(0, 59), second=random.randint(0, 59), microsecond=0)
                vehicle = random.choice(vehicles)
                sightings.append(PlateSighting(
                    plate_number=vehicle.plate_number,
                    vehicle=vehicle,
                    camera=random.choices(cameras, weights=camera_weights)[0],
                    vehicle_type=vehicle.vehicle_type,
                    speed_kmph=round(random.uniform(28, 68), 1),
                    confidence=round(random.uniform(0.88, 0.99), 2),
                    source="seed",
                    timestamp=moment,
                ))
            PlateSighting.objects.bulk_create(sightings)

            for _ in range(14):
                vehicle = random.choice(vehicles)
                index = random.randint(0, len(cameras) - 2)
                from_cam, to_cam = cameras[index], cameras[index + 1]
                distance = camera_distance_km(from_cam, to_cam)
                speed = round(random.uniform(72, 135), 1)
                seconds = round(distance / speed * 3600, 1)
                paid = random.random() < 0.75
                challan = EChallan.objects.create(
                    challan_no=f"PG{timezone.now():%y%m%d}-{uuid.uuid4().hex[:5].upper()}",
                    vehicle=vehicle,
                    plate_number=vehicle.plate_number,
                    from_camera=from_cam,
                    to_camera=to_cam,
                    distance_km=round(distance, 3),
                    time_seconds=seconds,
                    speed_kmph=speed,
                    speed_limit=to_cam.speed_limit,
                    fine_amount=fine_for_speed(speed, to_cam.speed_limit),
                    status="PAID" if paid else "FLAGGED",
                    flag_reason="" if paid else "INSUFFICIENT BALANCE",
                    transaction_id=("FT" + uuid.uuid4().hex[:12].upper()) if paid else "",
                )
                past = timezone.now() - timedelta(days=random.randint(1, 3), hours=random.randint(0, 12))
                EChallan.objects.filter(pk=challan.pk).update(
                    created_at=past, paid_at=past if paid else None)

        self.stdout.write(self.style.SUCCESS("PulseGrid City data is ready! (password: pulsegrid123)"))
