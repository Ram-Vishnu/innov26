import base64
from datetime import datetime, timedelta, timezone
import hashlib
import os
import secrets
from typing import Optional

import bcrypt
from cryptography.fernet import Fernet, InvalidToken
import jwt

JWT_ALGORITHM = "HS256"
JWT_EXPIRE_HOURS = int(os.getenv("JWT_EXPIRE_HOURS", "24"))


def _get_jwt_secret() -> str:
    configured = os.getenv("JWT_SECRET_KEY", "").strip()
    if configured:
        return configured
    # Fallback derived from TOKEN_ENCRYPTION_KEY or DATABASE_URL for local development.
    # Always set JWT_SECRET_KEY in backend/.env for production.
    seed = os.getenv("TOKEN_ENCRYPTION_KEY") or os.getenv("DATABASE_URL") or "echo-dev-jwt-secret"
    return hashlib.sha256(f"echo-jwt:{seed}".encode("utf-8")).hexdigest()


def hash_password(plain_password: str) -> str:
    salt = bcrypt.gensalt()
    hashed = bcrypt.hashpw(plain_password.encode("utf-8"), salt)
    return hashed.decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    if not plain_password or not password_hash:
        return False
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
    except ValueError:
        return False


def create_access_token(
    *,
    user_id: int,
    email: str,
    name: str,
    role: str = "user",
    expires_hours: int = JWT_EXPIRE_HOURS,
) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "email": email,
        "name": name,
        "role": role or "user",
        "iat": now,
        "exp": now + timedelta(hours=expires_hours),
    }
    return jwt.encode(payload, _get_jwt_secret(), algorithm=JWT_ALGORITHM)


def decode_access_token(token: str) -> dict:
    return jwt.decode(token, _get_jwt_secret(), algorithms=[JWT_ALGORITHM])


def _get_fernet() -> Fernet:
    """Return a Fernet instance derived from TOKEN_ENCRYPTION_KEY (or fallback secret)."""
    configured = os.getenv("TOKEN_ENCRYPTION_KEY", "").strip()
    if configured:
        try:
            return Fernet(configured.encode("utf-8"))
        except Exception:
            digest = hashlib.sha256(configured.encode("utf-8")).digest()
            return Fernet(base64.urlsafe_b64encode(digest))

    fallback_seed = os.getenv("DATABASE_URL", "echo-local-dev-key-change-me")
    digest = hashlib.sha256(f"echo-token-enc:{fallback_seed}".encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


def encrypt_token(token: Optional[str]) -> Optional[str]:
    if not token:
        return None
    f = _get_fernet()
    return f.encrypt(token.encode("utf-8")).decode("utf-8")


def decrypt_token(encrypted: Optional[str]) -> Optional[str]:
    if not encrypted:
        return None
    f = _get_fernet()
    try:
        return f.decrypt(encrypted.encode("utf-8")).decode("utf-8")
    except InvalidToken:
        return None


def generate_oauth_state() -> str:
    return secrets.token_urlsafe(32)
