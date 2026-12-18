"""Capa de acceso a datos (SQLite) para usuarios.

- Gestiona la creación de la base y la tabla ``users``.
- Expone funciones para registrar y validar usuarios.
"""
import sqlite3
from pathlib import Path
from typing import Optional

DB_PATH = Path(__file__).parent / "futbol.db"


def _get_conn() -> sqlite3.Connection:
    """Abre una conexión a la BD y asegura la tabla ``users``."""
    conn = sqlite3.connect(DB_PATH)
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS users (
            username TEXT PRIMARY KEY,
            password TEXT NOT NULL
        )
        """
    )
    return conn


def register_user(username: str, password: str) -> bool:
    """Registra un nuevo usuario.

    Retorna False si ya existe o si datos son inválidos.
    """
    if not username or not password:
        return False
    conn = _get_conn()
    try:
        cur = conn.cursor()
        cur.execute("SELECT 1 FROM users WHERE username = ?", (username,))
        if cur.fetchone():
            return False
        cur.execute(
            "INSERT INTO users (username, password) VALUES (?, ?)",
            (username, password),
        )
        conn.commit()
        return True
    finally:
        conn.close()


def validate_user(username: str, password: str) -> bool:
    """Valida credenciales contra la tabla ``users``."""
    if not username or not password:
        return False
    conn = _get_conn()
    try:
        cur = conn.cursor()
        cur.execute(
            "SELECT 1 FROM users WHERE username = ? AND password = ?",
            (username, password),
        )
        return cur.fetchone() is not None
    finally:
        conn.close()
