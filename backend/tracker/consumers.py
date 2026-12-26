from channels.generic.websocket import AsyncJsonWebsocketConsumer
from .broadcast import GROUP

class TelemetryConsumer(AsyncJsonWebsocketConsumer):
    async def connect(self):
        await self.channel_layer.group_add(GROUP, self.channel_name)
        await self.accept()
        await self.send_json({"type": "welcome", "message": "Connected to the PulseGrid AI live city feed"})

    async def disconnect(self, code):
        await self.channel_layer.group_discard(GROUP, self.channel_name)

    async def receive_json(self, content, **kwargs):
        if content.get("type") == "ping":
            await self.send_json({"type": "pong"})

    async def city_event(self, event):
        await self.send_json(event["payload"])
