"""Operaciones de administración sobre Supabase Auth (requieren la clave secreta)."""

from uuid import UUID

import httpx


class UserAlreadyExists(Exception):
    pass


class InviteFailed(Exception):
    """Supabase no pudo crear o enviar la invitación (por ejemplo, falla del SMTP)."""


class SupabaseAdmin:
    def __init__(self, supabase_url: str, secret_key: str, http: httpx.Client) -> None:
        self._url = f"{supabase_url}/auth/v1"
        self._headers = {"apikey": secret_key, "Authorization": f"Bearer {secret_key}"}
        self._http = http

    def invite(self, email: str, display_name: str, redirect_to: str) -> UUID:
        """Crea el usuario y le envía el correo para que defina su contraseña."""
        response = self._http.post(
            f"{self._url}/invite",
            params={"redirect_to": redirect_to},
            headers=self._headers,
            json={"email": email, "data": {"display_name": display_name}},
        )
        if response.status_code == 422:
            raise UserAlreadyExists
        if response.is_error:
            raise InviteFailed(_error_message(response))
        return UUID(response.json()["id"])


def _error_message(response: httpx.Response) -> str:
    try:
        body = response.json()
    except ValueError:
        return f"HTTP {response.status_code}"
    return body.get("msg") or body.get("error_description") or f"HTTP {response.status_code}"
