import requests
from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.conf import settings

GROUP = "city_feed"

def broadcast_local(event):
    layer = get_channel_layer()
    async_to_sync(layer.group_send)(GROUP, {"type": "city.event", "payload": event})

def broadcast_http(events):
    try:
        response = requests.post(
            settings.INTERNAL_BROADCAST_URL,
            json=events,
            headers={"X-Internal-Key": settings.INTERNAL_BROADCAST_KEY},
            timeout=3,
        )
        return response.status_code == 200
    except requests.RequestException:
        return False
