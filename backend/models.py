from pydantic import BaseModel


class ConnectRequest(BaseModel):
    host: str
    port: int = 22
    username: str
    auth_type: str = "password"
    password: str | None = None
    private_key: str | None = None


class ConnectResponse(BaseModel):
    session_id: str
    status: str
    message: str
