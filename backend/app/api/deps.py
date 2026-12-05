import logging
from urllib.parse import urlsplit

from fastapi import Depends, Header, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.security import decode_token
from app.db.session import get_db
from app.models import User

bearer = HTTPBearer(auto_error=False)


def get_current_user(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(bearer),
    mira_token: str | None = Header(default=None, alias="X-Mira-Token"),
    db: Session = Depends(get_db),
) -> User:
    # Some preview gateways consume Authorization themselves. The alternate
    # header carries the identical signed token and never bypasses validation.
    token = mira_token or (creds.credentials if creds else None)
    if not token:
        token = request.cookies.get("mira_session")
        if token:
            # Cookies authenticate only browser requests from the same host. For
            # mutations Origin is mandatory, blocking cross-origin CSRF.
            origin = request.headers.get("origin")
            if origin:
                parsed = urlsplit(origin)
                if (parsed.scheme not in ("http", "https") or not parsed.netloc or
                        parsed.netloc.lower() != request.headers.get("host", "").lower()):
                    raise HTTPException(status.HTTP_403_FORBIDDEN, "Cross-origin session request denied")
            elif request.method not in ("GET", "HEAD", "OPTIONS"):
                raise HTTPException(status.HTTP_403_FORBIDDEN, "Session request requires Origin")
    if not token:
        logging.getLogger(__name__).warning("Authentication failed: no token header")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated")
    user_id = decode_token(token, settings.secret_key)
    if user_id is None:
        logging.getLogger(__name__).warning("Authentication failed: token invalid or expired")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
    user = db.get(User, user_id)
    if user is None:
        logging.getLogger(__name__).warning("Authentication failed: account not found")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "User not found")
    return user
