"""Speech bridge to the existing procurement intake chat.

LiveKit handles speech recognition and speech synthesis. The browser handles each
recognized turn with the same intake API used by typed chat, then returns the
reply over room RPC. This keeps one conversation and one request draft.
"""

from pathlib import Path

from dotenv import load_dotenv
from livekit import agents
from livekit.agents import Agent, AgentServer, AgentSession, ModelSettings, TurnHandlingOptions, inference, llm

load_dotenv(Path(__file__).resolve().parents[2] / ".env")

server = AgentServer(
    job_executor_type=agents.JobExecutorType.THREAD,
    num_idle_processes=0,
    port=0,
)


class ProcurementVoiceAgent(Agent):
    def __init__(self, room) -> None:
        super().__init__(instructions="Transcribe the user's procurement request and speak the reply returned by the ProcurePilot app.")
        self.room = room

    async def llm_node(self, chat_ctx: llm.ChatContext, tools, model_settings: ModelSettings):
        """Route recognized speech to the browser's existing intake conversation."""
        user_turn = next(
            (item.text_content for item in reversed(chat_ctx.items)
             if isinstance(item, llm.ChatMessage) and item.role == "user" and item.text_content),
            "",
        )
        if not user_turn:
            return
        participant = next(
            (p for p in self.room.remote_participants.values() if p.identity.startswith("user-")),
            None,
        )
        if participant is None:
            return
        try:
            reply = await self.room.local_participant.perform_rpc(
                destination_identity=participant.identity,
                method="procurepilot.intake",
                payload=user_turn,
                response_timeout=120,
            )
        except Exception:
            # The text chat remains usable if the browser/API connection fails.
            yield "I could not process that request. Please try again or use the chat box."
            return
        if reply:
            yield reply


@server.rtc_session(agent_name="procurepilot-voice")
async def procurepilot_voice(ctx: agents.JobContext) -> None:
    session = AgentSession(
        stt=inference.STT(model="assemblyai/assemblyai-stt-3-7-realtime-agent"),
        # A pipeline LLM keeps turn handling active; llm_node delegates all
        # procurement replies to the already-running intake chat instead.
        llm=inference.LLM(model="google/gemma-4-31b-it"),
        tts=inference.TTS(
            model="fishaudio/s3-pro",
            voice="fa4c9eb3dccc4806b382b40d61c6b10a",
        ),
        turn_handling=TurnHandlingOptions(turn_detection=inference.TurnDetector()),
    )
    await session.start(room=ctx.room, agent=ProcurementVoiceAgent(ctx.room))


if __name__ == "__main__":
    agents.cli.run_app(server)
