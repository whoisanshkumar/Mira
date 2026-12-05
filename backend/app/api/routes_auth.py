from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.config import settings
from app.core.security import create_token, hash_password, verify_password
from app.db.session import get_db
from app.models import User
from app.schemas.schemas import LoginIn, ProfileUpdateIn, RegisterIn, TokenOut, UserOut

router = APIRouter(prefix="/auth", tags=["auth"])


def set_session_cookie(response: Response, request: Request, token: str) -> None:
    """Same-origin fallback for preview gateways that strip auth headers."""
    # The cookie is host-only, HttpOnly, and SameSite; mutations also require
    # matching Origin in get_current_user. Bearer auth remains supported.
    origin = request.headers.get("origin")
    if origin:
        parsed = urlsplit(origin)
        if parsed.scheme not in ("http", "https") or parsed.netloc.lower() != request.headers.get("host", "").lower():
            return  # Never create a browser session from another origin.
    secure = (request.url.scheme == "https" or
              request.headers.get("x-forwarded-proto", "").split(",")[0].strip() == "https" or
              request.headers.get("origin", "").startswith("https://"))
    response.set_cookie("mira_session", token, max_age=settings.token_expire_days * 86400,
                        path="/api", httponly=True, secure=secure, samesite="strict")


@router.post("/register", response_model=TokenOut, status_code=status.HTTP_201_CREATED)
def register(body: RegisterIn, request: Request, response: Response, db: Session = Depends(get_db)):
    existing = db.scalar(select(User).where(User.email == body.email.lower()))
    if existing:
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user = User(email=body.email.lower(), name=body.name.strip(), password_hash=hash_password(body.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_token(user.id, settings.secret_key, settings.token_expire_days)
    set_session_cookie(response, request, token)
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


@router.post("/login", response_model=TokenOut)
def login(body: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)):
    user = db.scalar(select(User).where(User.email == body.email.lower()))
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password")
    token = create_token(user.id, settings.secret_key, settings.token_expire_days)
    set_session_cookie(response, request, token)
    return TokenOut(access_token=token, user=UserOut.model_validate(user))


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    return user


@router.patch("/me", response_model=UserOut)
def update_me(body: ProfileUpdateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Update the account profile; these fields are not automatically sent to models."""
    data = body.model_dump(exclude_unset=True)
    if data.get("name") is not None:
        user.name = data["name"].strip()[:120]
    if "age" in data:
        user.age = data["age"]
    if "sex" in data:
        user.sex = (data["sex"] or "").strip().lower()[:20] or None
    for key in ("allergies", "conditions", "medications"):
        if data.get(key) is not None:
            user.__setattr__(key, [s.strip()[:80] for s in data[key] if s and s.strip()][:30])
    db.commit()
    db.refresh(user)
    return user
