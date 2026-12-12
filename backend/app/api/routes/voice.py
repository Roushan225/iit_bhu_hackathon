"""Short-lived LiveKit room credentials for the intake voice assistant."""

from datetime import timedelta
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from livekit.api import AccessToken, RoomAgentDispatch, RoomConfiguration, VideoGrants
from pydantic import BaseModel

from app.core.config import get_settings
from app.api.auth import require_model_quota
from app.voice.manager import ensure_embedded_voice_worker_running

router = APIRouter(prefix="/api/voice", tags=["voice"])
VOICE_AGENT_NAME = "procurepilot-voice"


class VoiceSession(BaseModel):
    url: str
    token: str


@router.post("/session", response_model=VoiceSession, dependencies=[Depends(require_model_quota)])
def create_voice_session() -> VoiceSession:
    """The LiveKit API secret stays on the server; the browser gets one room grant."""
    settings = get_settings()
    url = (settings.livekit_url or "").strip()
    key = settings.livekit_api_key.get_secret_value().strip() if settings.livekit_api_key else ""
    secret = settings.livekit_api_secret.get_secret_value().strip() if settings.livekit_api_secret else ""
    if not (url and key and secret):
        raise HTTPException(status_code=503, detail="LiveKit voice is not configured on the backend")
    if not url.startswith(("wss://", "ws://")):
        raise HTTPException(status_code=503, detail="LIVEKIT_URL must start with wss:// or ws://")

    ensure_embedded_voice_worker_running(settings)

    room_name = f"procurepilot-intake-{uuid4().hex}"
    identity = f"user-{uuid4().hex}"
    token = (
        AccessToken(key, secret)
        .with_identity(identity)
        .with_name("ProcurePilot user")
        .with_ttl(timedelta(minutes=10))
        .with_grants(VideoGrants(room_join=True, room=room_name, can_publish=True, can_subscribe=True))
        .with_room_config(RoomConfiguration(agents=[RoomAgentDispatch(agent_name=VOICE_AGENT_NAME)]))
        .to_jwt()
    )
    return VoiceSession(url=url, token=token)
