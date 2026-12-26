import random
import time
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone
from tracker.broadcast import broadcast_http
from tracker.engine import build_events, camera_distance_km, record_sighting
from tracker.models import CameraJunction, VehicleRegistry

def pick_speed(vehicle_type, speeder_chance):
    if random.random() < speeder_chance:
        ranges = {"bike": (85, 125), "car": (80, 130), "truck": (70, 95), "bus": (68, 90)}
    else:
        ranges = {"bike": (35, 55), "car": (40, 58), "truck": (28, 45), "bus": (30, 48)}
    low, high = ranges.get(vehicle_type, (40, 55))
    return random.uniform(low, high)

class Command(BaseCommand):
    help = "Runs the OMR city traffic simulator."

    def add_arguments(self, parser):
        parser.add_argument("--time-scale", type=float, default=20.0)
        parser.add_argument("--tick", type=float, default=1.0)
        parser.add_argument("--speeder-chance", type=float, default=0.06)

    def handle(self, *args, **options):
        time_scale = options["time_scale"]
        tick = options["tick"]
        speeder_chance = options["speeder_chance"]

        cameras = list(CameraJunction.objects.order_by("order_index"))
        if len(cameras) < 2:
            raise CommandError("No cameras found. Run: python manage.py seed_city")
        vehicles = list(VehicleRegistry.objects.all())
        if not vehicles:
            raise CommandError("No vehicles found. Run: python manage.py seed_city")

        cum = [0.0]
        for cam_a, cam_b in zip(cameras, cameras[1:]):
            cum.append(cum[-1] + camera_distance_km(cam_a, cam_b))
        total = cum[-1]

        def point_at(km):
            for i in range(len(cameras) - 1):
                if km <= cum[i + 1] or i == len(cameras) - 2:
                    length = cum[i + 1] - cum[i]
                    frac = 0.0 if length == 0 else (km - cum[i]) / length
                    frac = max(0.0, min(1.0, frac))
                    a, b = cameras[i], cameras[i + 1]
                    return (a.latitude + (b.latitude - a.latitude) * frac,
                            a.longitude + (b.longitude - a.longitude) * frac)
            return cameras[-1].latitude, cameras[-1].longitude

        def segment_of(km):
            for i in range(len(cameras) - 1):
                if km <= cum[i + 1]:
                    return i
            return len(cameras) - 2

        states = []
        for vehicle in vehicles:
            states.append({
                "vehicle": vehicle,
                "km": random.uniform(0, total),
                "dir": random.choice([1, -1]),
                "speed": pick_speed(vehicle.vehicle_type, speeder_chance),
            })

        self.stdout.write(self.style.SUCCESS(
            f"PulseGrid Simulator started: {len(states)} vehicles on {len(cameras)} OMR cameras ({total:.1f} km). Press Ctrl+C to stop."))
        warned = False
        stolen_plates = set()
        tick_number = 0

        try:
            while True:
                started = time.time()
                events = []

                if tick_number % 5 == 0:
                    stolen_plates = set(
                        VehicleRegistry.objects.filter(is_stolen=True).values_list("plate_number", flat=True)
                    )
                tick_number += 1

                for state in states:
                    vehicle = state["vehicle"]
                    old_km = state["km"]
                    step = state["speed"] * time_scale / 3600.0 * tick
                    new_km = old_km + state["dir"] * step
                    bounced = False
                    if new_km >= total:
                        new_km, bounced = total, True
                    elif new_km <= 0:
                        new_km, bounced = 0.0, True

                    crossed = []
                    for camera, camera_km in zip(cameras, cum):
                        if state["dir"] == 1 and old_km < camera_km <= new_km:
                            crossed.append(camera)
                        elif state["dir"] == -1 and new_km <= camera_km < old_km:
                            crossed.append(camera)
                    if state["dir"] == -1:
                        crossed.reverse()

                    for camera in crossed:
                        result = record_sighting(
                            vehicle.plate_number, camera,
                            timestamp=timezone.now(),
                            confidence=round(random.uniform(0.90, 0.99), 2),
                            source="simulator",
                            time_scale=time_scale,
                        )
                        events.extend(build_events(result))
                        state["speed"] = pick_speed(vehicle.vehicle_type, speeder_chance)

                        challan = result["challan"]
                        if challan is not None:
                            self.stdout.write(
                                f"[VIOLATION] {challan.plate_number} {challan.speed_kmph} km/h "
                                f"(limit {challan.speed_limit}) fine Rs.{challan.fine_amount:.0f} "
                                f"-> {challan.status} {challan.flag_reason}")
                        if vehicle.plate_number in stolen_plates:
                            self.stdout.write(self.style.WARNING(
                                f"[BOLO] stolen vehicle {vehicle.plate_number} seen at {camera.name}"))

                    state["km"] = new_km
                    if bounced:
                        state["dir"] *= -1
                        state["speed"] = pick_speed(vehicle.vehicle_type, speeder_chance)

                positions = []
                for state in states:
                    lat, lng = point_at(state["km"])
                    positions.append({
                        "plate": state["vehicle"].plate_number,
                        "lat": lat,
                        "lng": lng,
                        "speed": round(state["speed"], 1),
                        "vehicle_type": state["vehicle"].vehicle_type,
                        "heading": "south" if state["dir"] == 1 else "north",
                        "stolen": state["vehicle"].plate_number in stolen_plates,
                    })
                events.append({"type": "positions", "time": timezone.now().isoformat(), "vehicles": positions})

                segments = []
                for i in range(len(cameras) - 1):
                    here = [s for s in states if segment_of(s["km"]) == i]
                    count = len(here)
                    average = sum(s["speed"] for s in here) / count if count else 0
                    level = "low" if count <= 2 else "medium" if count == 3 else "high"
                    segments.append({
                        "from": cameras[i].code,
                        "to": cameras[i + 1].code,
                        "count": count,
                        "level": level,
                        "avg_speed": round(average, 1),
                    })
                events.append({"type": "traffic", "segments": segments})

                delivered = broadcast_http(events)
                if not delivered and not warned:
                    self.stdout.write(self.style.WARNING(
                        "Web server not reachable yet. Start daphne so the map receives live events."))
                    warned = True
                if delivered:
                    warned = False

                time.sleep(max(0.0, tick - (time.time() - started)))
        except KeyboardInterrupt:
            self.stdout.write(self.style.SUCCESS("Simulator stopped."))
