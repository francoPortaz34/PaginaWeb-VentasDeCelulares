"""Operaciones de administración sobre Supabase Auth (requieren la clave secreta)."""

from uuid import UUID

import httpx


class UserAlreadyExists(Exception):
    pass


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
        response.raise_for_status()
        return UUID(response.json()["id"])
