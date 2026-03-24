import asyncio
import json
import logging

from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from models import ConnectRequest, ConnectResponse
from ssh_manager import SSHManager

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(title="SSH Terminal Backend")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

ssh_manager = SSHManager()


@app.post("/api/connect", response_model=ConnectResponse)
async def connect(request: ConnectRequest):
    """Establish an SSH connection and return a session ID."""
    try:
        session = await asyncio.to_thread(
            ssh_manager.connect,
            request.host,
            request.port,
            request.username,
            request.password,
            request.private_key,
        )
        logger.info("SSH connected: %s@%s:%d -> %s", request.username, request.host, request.port, session.session_id)
        return ConnectResponse(
            session_id=session.session_id,
            status="connected",
            message=f"Connected to {request.host}:{request.port}",
        )
    except Exception as e:
        logger.warning("SSH connection failed: %s@%s:%d - %s", request.username, request.host, request.port, e)
        raise HTTPException(status_code=400, detail=str(e))


@app.delete("/api/sessions/{session_id}")
async def disconnect(session_id: str):
    """Close an SSH session."""
    session = ssh_manager.get_session(session_id)
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    ssh_manager.disconnect(session_id)
    logger.info("SSH disconnected: %s", session_id)
    return {"status": "disconnected"}


@app.get("/api/sessions")
async def list_sessions():
    """List all active SSH sessions."""
    return ssh_manager.list_sessions()


@app.websocket("/api/ws/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    """
    Bidirectional WebSocket for terminal I/O.

    Client → Server messages:
        {"type": "input", "data": "<text>"}     Send keystrokes/text to the SSH shell
        {"type": "resize", "cols": N, "rows": N}  Resize the PTY

    Server → Client messages:
        {"type": "output", "data": "<text>"}    Terminal output from the SSH shell
    """
    session = ssh_manager.get_session(session_id)
    if not session:
        await websocket.close(code=4004, reason="Session not found")
        return

    await websocket.accept()
    logger.info("WebSocket connected for session %s", session_id)

    async def read_ssh_output():
        """Background task: read from SSH channel and forward to WebSocket."""
        try:
            while session.active:
                data = await asyncio.to_thread(session.recv, 4096)
                if data:
                    text = data.decode("utf-8", errors="replace")
                    await websocket.send_text(
                        json.dumps({"type": "output", "data": text})
                    )
                else:
                    await asyncio.sleep(0.02)
        except Exception:
            pass

    read_task = asyncio.create_task(read_ssh_output())

    try:
        while True:
            raw = await websocket.receive_text()
            msg = json.loads(raw)

            if msg.get("type") == "input":
                data = msg.get("data", "")
                if data:
                    await asyncio.to_thread(session.send, data)
            elif msg.get("type") == "resize":
                cols = msg.get("cols", 120)
                rows = msg.get("rows", 40)
                await asyncio.to_thread(session.resize, cols, rows)
    except WebSocketDisconnect:
        logger.info("WebSocket disconnected for session %s", session_id)
    except Exception as e:
        logger.warning("WebSocket error for session %s: %s", session_id, e)
    finally:
        read_task.cancel()
        try:
            await read_task
        except asyncio.CancelledError:
            pass


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
