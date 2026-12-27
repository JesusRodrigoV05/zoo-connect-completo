import uuid
from datetime import datetime, timezone

from fastapi import Request
from starlette.middleware.base import BaseHTTPMiddleware

from app.core.request_context import resolve_client_ip


class SecurityRequestContextMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        request.state.security_context = {
            "request_id": request.headers.get("x-request-id") or str(uuid.uuid4()),
            "ip": resolve_client_ip(request),
            "user_agent": request.headers.get("user-agent"),
            "method": request.method,
            "path": request.url.path,
            "started_at": datetime.now(timezone.utc).isoformat(),
        }

        response = await call_next(request)
        request.state.security_context["status_code"] = response.status_code
        return response


SecurityContextMiddleware = SecurityRequestContextMiddleware
