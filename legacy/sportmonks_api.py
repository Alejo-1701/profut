import os
import requests
from typing import Any, Dict, Optional

BASE_URL = "https://api.sportmonks.com/v3/football"

class SportmonksAuthError(Exception):
    pass

class SportmonksApiError(Exception):
    pass

def _get_token() -> str:
    token = os.getenv("SPORTMONKS_API_TOKEN")
    if token and token != "tu_token_aqui":
        return token
    # Fallback: intentar leer de .env en el directorio del proyecto
    try:
        base_dir = os.path.dirname(os.path.abspath(__file__))
        for fname in (".env", ".env.local", "api_config.txt"):
            env_path = os.path.join(base_dir, fname)
            if not os.path.exists(env_path):
                continue
            with open(env_path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line or line.startswith("#"):
                        continue
                    if "=" in line:
                        k, v = line.split("=", 1)
                        k = k.strip()
                        v = v.strip().strip('"').strip("'")
                        if k == "SPORTMONKS_API_TOKEN" and v and v != "tu_token_aqui":
                            os.environ["SPORTMONKS_API_TOKEN"] = v
                            return v
    except Exception:
        pass
    raise SportmonksAuthError("SPORTMONKS_API_TOKEN no está configurado. Por favor configura tu token en api_config.txt o como variable de entorno.")

def _get_headers() -> Dict[str, str]:
    # Algunos planes/entornos de Sportmonks requieren api_token por query param; aun así pedimos JSON explícito
    return {
        "Accept": "application/json",
        "User-Agent": "FutbolApp/1.0"
        # Opcional: "Authorization": f"Bearer {token}"
    }

def get_team_schedule(team_id: int, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    url = f"{BASE_URL}/schedules/teams/{team_id}"
    headers = _get_headers()
    token = _get_token()
    q = {"api_token": token}
    if params:
        q.update(params)
    try:
        resp = requests.get(url, headers=headers, params=q, timeout=6)
    except requests.RequestException as e:
        raise SportmonksApiError(f"Error de red al llamar Sportmonks: {e}") from e
    if resp.status_code != 200:
        ct = resp.headers.get("Content-Type", "")
        body = resp.text
        if "application/json" in ct:
            try:
                body_json = resp.json()
                body = str(body_json)
            except Exception:
                pass
        raise SportmonksApiError(f"Sportmonks devolvió {resp.status_code}: {body[:300]}")
    try:
        return resp.json()
    except ValueError as e:
        raise SportmonksApiError("Respuesta JSON inválida de Sportmonks") from e


def get_team_fixtures(team_id: int, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    headers = _get_headers()
    token = _get_token()
    base_q = {"api_token": token}
    if params:
        base_q.update(params)
    last_url = None
    last_params = None
    last_resp = None
    # Intento 1: endpoint directo por team
    try:
        url1 = f"{BASE_URL}/fixtures/teams/{team_id}"
        p1 = dict(base_q)
        p1.setdefault("per_page", "50")
        last_url, last_params = url1, p1
        r1 = requests.get(url1, headers=headers, params=p1, timeout=6)
        last_resp = r1
        if r1.status_code == 200:
            return r1.json()
    except requests.RequestException:
        pass
    # Intento 2: endpoint general con 'filters' string
    try:
        url2 = f"{BASE_URL}/fixtures"
        q2 = dict(base_q)
        q2["filters"] = f"team_id:{team_id}"
        q2.setdefault("per_page", "50")
        last_url, last_params = url2, q2
        r2 = requests.get(url2, headers=headers, params=q2, timeout=6)
        last_resp = r2
        if r2.status_code == 200:
            return r2.json()
    except requests.RequestException:
        pass
    # Intento 2b: filters alternativos (teams / participants)
    try:
        url2b = f"{BASE_URL}/fixtures"
        for key in ("teams", "participants"):
            q2b = dict(base_q)
            q2b["filters"] = f"{key}:{team_id}"
            q2b.setdefault("per_page", "50")
            last_url, last_params = url2b, q2b
            r2b = requests.get(url2b, headers=headers, params=q2b, timeout=6)
            last_resp = r2b
            if r2b.status_code == 200:
                return r2b.json()
    except requests.RequestException:
        pass
    # Intento 3: endpoint general con parametro plano team_id
    try:
        url3 = f"{BASE_URL}/fixtures"
        q3 = dict(base_q)
        q3["team_id"] = str(team_id)
        q3.setdefault("per_page", "50")
        last_url, last_params = url3, q3
        r3 = requests.get(url3, headers=headers, params=q3, timeout=6)
        last_resp = r3
        if r3.status_code == 200:
            return r3.json()
    except requests.RequestException:
        pass
    # Intento 4: fallback sin filtros (para validar respuesta básica)
    try:
        url4 = f"{BASE_URL}/fixtures"
        q4 = dict(base_q)
        q4.setdefault("per_page", "5")
        last_url, last_params = url4, q4
        r4 = requests.get(url4, headers=headers, params=q4, timeout=6)
        last_resp = r4
        if r4.status_code == 200:
            return r4.json()
    except requests.RequestException:
        pass

    # Si ninguno funciona, lanzar error detallado
    status = getattr(last_resp, 'status_code', 'unknown')
    ct = getattr(last_resp, 'headers', {}).get("Content-Type", "") if last_resp is not None else ""
    body = getattr(last_resp, 'text', '') if last_resp is not None else ''
    if "application/json" in ct and last_resp is not None:
        try:
            body = str(last_resp.json())
        except Exception:
            pass
    raise SportmonksApiError(
        f"Fixtures fallo ({status}). url={last_url} params={last_params} body={body[:300]}"
    )


def get_team_schedule_or_fixtures(team_id: int) -> Dict[str, Any]:
    try:
        data = get_team_schedule(team_id)
        # Si la respuesta es un mensaje de plan/limite, intentar fixtures
        if isinstance(data, dict) and data.get("message") and "plans" in str(data):
            raise SportmonksApiError("Schedules no disponible en el plan; usando fixtures")
        return data
    except SportmonksApiError:
        return get_team_fixtures(team_id)


def get_league_fixtures(league_id: int, params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    headers = _get_headers()
    token = _get_token()
    q = {"api_token": token}
    if params:
        q.update(params)
    # v3 fixtures filtered by league_id via 'filters' string
    q.setdefault("filters", f"league_id:{league_id}")
    q.setdefault("per_page", "50")
    url = f"{BASE_URL}/fixtures"
    try:
        r = requests.get(url, headers=headers, params=q, timeout=6)
    except requests.RequestException as e:
        raise SportmonksApiError(f"Error de red al llamar fixtures por liga: {e}") from e
    if r.status_code != 200:
        ct = r.headers.get("Content-Type", "")
        body = r.text
        if "application/json" in ct:
            try:
                body = str(r.json())
            except Exception:
                pass
        raise SportmonksApiError(f"Sportmonks devolvió {r.status_code} en fixtures por liga: {body[:300]}")
    try:
        return r.json()
    except ValueError as e:
        raise SportmonksApiError("Respuesta JSON inválida de Sportmonks (fixtures por liga)") from e


def test_api_connection() -> Dict[str, Any]:
    """Función de prueba para verificar la conexión con la API Sportmonks."""
    try:
        # Probar con fixtures generales primero
        result = get_fixtures_any({"per_page": "5"})
        return {
            "success": True,
            "message": "Conexión exitosa con Sportmonks API",
            "data": result
        }
    except SportmonksAuthError as e:
        return {
            "success": False,
            "error": "auth",
            "message": f"Error de autenticación: {str(e)}"
        }
    except SportmonksApiError as e:
        return {
            "success": False,
            "error": "api",
            "message": f"Error de API: {str(e)}"
        }
    except Exception as e:
        return {
            "success": False,
            "error": "unknown",
            "message": f"Error desconocido: {str(e)}"
        }


def get_fixtures_any(params: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
    headers = _get_headers()
    token = _get_token()
    q = {"api_token": token}
    if params:
        q.update(params)
    q.setdefault("include", "league")
    q.setdefault("per_page", "50")
    url = f"{BASE_URL}/fixtures"
    try:
        r = requests.get(url, headers=headers, params=q, timeout=15)
    except requests.RequestException as e:
        raise SportmonksApiError(f"Error de red al llamar fixtures (any): {e}") from e
    if r.status_code != 200:
        ct = r.headers.get("Content-Type", "")
        body = r.text
        if "application/json" in ct:
            try:
                body = str(r.json())
            except Exception:
                pass
        raise SportmonksApiError(f"Sportmonks devolvió {r.status_code} en fixtures any: {body[:300]}")
    try:
        return r.json()
    except ValueError as e:
        raise SportmonksApiError("Respuesta JSON inválida de Sportmonks (fixtures any)") from e
