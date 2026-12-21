import base64
import hashlib
import os
import secrets
from typing import Optional

from cryptography.fernet import Fernet, InvalidToken


def _get_fernet() -> Fernet:
    """Return a Fernet instance derived from TOKEN_ENCRYPTION_KEY (or fallback secret)."""
    configured = os.getenv("TOKEN_ENCRYPTION_KEY", "").strip()
    if configured:
        try:
            # Accept a valid 32-byte url-safe base64 Fernet key directly
            return Fernet(configured.encode("utf-8"))
        except Exception:
            # Otherwise derive a stable 32-byte key from the configured passphrase
            digest = hashlib.sha256(configured.encode("utf-8")).digest()
            return Fernet(base64.urlsafe_b64encode(digest))

    # Development fallback derived from process env so existing local setups keep working.
    # Always set TOKEN_ENCRYPTION_KEY in .env for production security.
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
