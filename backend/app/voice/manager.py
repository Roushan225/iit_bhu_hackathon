"""Lifecycle manager for running the LiveKit voice worker alongside the FastAPI backend."""
from __future__ import annotations

import atexit
import logging
import os
import signal
import subprocess
import sys
import threading
from pathlib import Path

from app.core.config import Settings

logger = logging.getLogger("uvicorn.error")

_BACKEND_ROOT = Path(__file__).resolve().parents[2]
_worker_lock = threading.Lock()
_worker_proc: subprocess.Popen | None = None
_atexit_registered = False


def has_valid_livekit_config(settings: Settings) -> bool:
    """Return True when LiveKit URL, key, and secret are all populated cleanly."""
    url = (settings.livekit_url or "").strip()
    key = settings.livekit_api_key.get_secret_value().strip() if settings.livekit_api_key else ""
    secret = settings.livekit_api_secret.get_secret_value().strip() if settings.livekit_api_secret else ""
    return bool(url.startswith(("wss://", "ws://")) and key and secret)


def should_autostart_voice_worker(settings: Settings) -> bool:
    """Only auto-start when configured and not running under automated test runners."""
    if not settings.voice_worker_autostart:
        return False
    if "unittest" in sys.modules or "pytest" in sys.modules:
        return False
    return has_valid_livekit_config(settings)


def start_embedded_voice_worker(settings: Settings) -> subprocess.Popen | None:
    """Start the LiveKit voice worker subprocess if not already running."""
    global _worker_proc, _atexit_registered
    if not has_valid_livekit_config(settings):
        return None

    with _worker_lock:
        if _worker_proc is not None and _worker_proc.poll() is None:
            return _worker_proc

        env = os.environ.copy()
        env["PYTHONUNBUFFERED"] = "1"
        kwargs: dict[str, object] = {}
        if os.name != "nt":
            # Isolate into its own process group so shutdown cleans up child inference processes too.
            kwargs["start_new_session"] = True
        _worker_proc = subprocess.Popen(
            [sys.executable, "-m", "app.voice.agent", "start"],
            cwd=str(_BACKEND_ROOT),
            env=env,
            **kwargs,
        )
        if not _atexit_registered:
            atexit.register(stop_embedded_voice_worker)
            _atexit_registered = True
        logger.info("Started embedded LiveKit voice worker (pid=%s)", _worker_proc.pid)
        return _worker_proc


def ensure_embedded_voice_worker_running(settings: Settings) -> None:
    """Restart the embedded worker on demand if autostart is enabled and it exited."""
    if should_autostart_voice_worker(settings):
        start_embedded_voice_worker(settings)


def _signal_worker_group(proc: subprocess.Popen, sig: int) -> None:
    if os.name != "nt":
        try:
            pgid = os.getpgid(proc.pid)
            os.killpg(pgid, sig)
            return
        except ProcessLookupError:
            return
        except OSError:
            pass
    if sig == signal.SIGKILL:
        proc.kill()
    else:
        proc.terminate()


def stop_embedded_voice_worker() -> None:
    """Terminate the embedded LiveKit voice worker subprocess group cleanly."""
    global _worker_proc
    with _worker_lock:
        proc = _worker_proc
        _worker_proc = None
        if proc is None or proc.poll() is not None:
            return
        try:
            _signal_worker_group(proc, signal.SIGTERM)
            proc.wait(timeout=2.5)
        except subprocess.TimeoutExpired:
            _signal_worker_group(proc, signal.SIGKILL)
            try:
                proc.wait(timeout=3)
            except Exception:
                pass
        except Exception as exc:
            logger.warning("Error stopping embedded voice worker: %s", type(exc).__name__)
        logger.info("Stopped embedded LiveKit voice worker")
