import io
import socket
import threading
import time
import uuid

import paramiko


class SSHSession:
    """Manages a single SSH connection with an interactive shell channel."""

    def __init__(
        self,
        session_id: str,
        client: paramiko.SSHClient,
        channel: paramiko.Channel,
        host: str,
        port: int,
        username: str,
    ):
        self.session_id = session_id
        self.client = client
        self.channel = channel
        self.host = host
        self.port = port
        self.username = username
        self.connected_at = time.time()
        self.active = True

    def send(self, data: str) -> None:
        if self.active and not self.channel.closed:
            self.channel.send(data.encode("utf-8"))

    def recv(self, size: int = 4096) -> bytes:
        """Non-blocking receive. Returns empty bytes when nothing available."""
        try:
            if self.channel.recv_ready():
                return self.channel.recv(size)
        except (socket.timeout, OSError):
            pass
        return b""

    def resize(self, cols: int, rows: int) -> None:
        if self.active and not self.channel.closed:
            self.channel.resize_pty(cols, rows)

    def close(self) -> None:
        self.active = False
        try:
            self.channel.close()
        except Exception:
            pass
        try:
            self.client.close()
        except Exception:
            pass


class SSHManager:
    """Thread-safe manager for multiple SSH sessions."""

    def __init__(self) -> None:
        self._sessions: dict[str, SSHSession] = {}
        self._lock = threading.Lock()

    def connect(
        self,
        host: str,
        port: int,
        username: str,
        password: str | None = None,
        private_key: str | None = None,
    ) -> SSHSession:
        client = paramiko.SSHClient()
        client.set_missing_host_key_policy(paramiko.AutoAddPolicy())

        connect_kwargs: dict = {
            "hostname": host,
            "port": port,
            "username": username,
            "timeout": 10,
            "allow_agent": False,
            "look_for_keys": False,
        }

        if private_key:
            pkey = self._parse_private_key(private_key)
            connect_kwargs["pkey"] = pkey
        else:
            connect_kwargs["password"] = password

        client.connect(**connect_kwargs)

        channel = client.invoke_shell(
            term="xterm-256color", width=120, height=40
        )
        channel.settimeout(0.1)

        session_id = uuid.uuid4().hex
        session = SSHSession(session_id, client, channel, host, port, username)

        with self._lock:
            self._sessions[session_id] = session

        return session

    def get_session(self, session_id: str) -> SSHSession | None:
        with self._lock:
            return self._sessions.get(session_id)

    def disconnect(self, session_id: str) -> None:
        with self._lock:
            session = self._sessions.pop(session_id, None)
        if session:
            session.close()

    def list_sessions(self) -> list[dict]:
        with self._lock:
            return [
                {
                    "session_id": s.session_id,
                    "host": s.host,
                    "port": s.port,
                    "username": s.username,
                    "connected_at": s.connected_at,
                    "active": s.active,
                }
                for s in self._sessions.values()
            ]

    @staticmethod
    def _parse_private_key(key_text: str) -> paramiko.PKey:
        key_file = io.StringIO(key_text)
        loaders = [
            paramiko.RSAKey.from_private_key,
            paramiko.Ed25519Key.from_private_key,
            paramiko.ECDSAKey.from_private_key,
            paramiko.DSSKey.from_private_key,
        ]
        last_error: Exception | None = None
        for loader in loaders:
            try:
                key_file.seek(0)
                return loader(key_file)
            except Exception as e:
                last_error = e
        raise ValueError(f"Unsupported private key format: {last_error}")
