"""Validación de los tokens de sesión que emite Supabase Auth."""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any
from uuid import UUID

import jwt

AUDIENCE = "authenticated"
ALGORITHMS = ["ES256", "RS256"]


class InvalidToken(Exception):
    pass


@dataclass(frozen=True)
class AuthUser:
    id: UUID
    email: str


KeyResolver = Callable[[str], Any]


def jwks_resolver(supabase_url: str) -> KeyResolver:
    """Clave pública del token, tomada del JWKS del proyecto (se cachea)."""
    client = jwt.PyJWKClient(f"{supabase_url}/auth/v1/.well-known/jwks.json")
    return lambda token: client.get_signing_key_from_jwt(token).key


class TokenVerifier:
    def __init__(self, supabase_url: str, resolve_key: KeyResolver) -> None:
        self._issuer = f"{supabase_url}/auth/v1"
        self._resolve_key = resolve_key

    def verify(self, token: str) -> AuthUser:
        """Firma, vencimiento, emisor y audiencia. Cualquier falla es InvalidToken."""
        try:
            claims = jwt.decode(
                token,
                self._resolve_key(token),
                algorithms=ALGORITHMS,
                audience=AUDIENCE,
                issuer=self._issuer,
                options={"require": ["exp", "sub", "iss", "aud"]},
            )
            return AuthUser(id=UUID(claims["sub"]), email=claims.get("email", ""))
        except (jwt.PyJWTError, ValueError, KeyError) as error:
            raise InvalidToken from error
