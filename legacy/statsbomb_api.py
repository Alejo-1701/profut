"""Stub local de la API de StatsBomb.

- Permite que la app funcione sin depender de una API externa.
- Devuelve conjuntos mínimos y recientes de datos (competiciones, partidos, eventos).
"""
from typing import List, Dict

# Minimal local stub to keep the app running without external API
# Return a small, recent set of competitions and seasons

def get_competitions() -> List[Dict]:
    """Retorna una lista mínima de competiciones recientes."""
    comps = [
        {"competition_id": 1, "season_id": 2024, "competition_name": "UEFA Euro", "season_name": "2024", "country_name": "Europe"},
        {"competition_id": 2, "season_id": 2024, "competition_name": "Copa America", "season_name": "2024", "country_name": "South America"},
        {"competition_id": 3, "season_id": 2024, "competition_name": "1. Bundesliga", "season_name": "2023/2024", "country_name": "Germany"},
        {"competition_id": 4, "season_id": 2024, "competition_name": "Ligue 1", "season_name": "2022/2023", "country_name": "France"},
        {"competition_id": 5, "season_id": 2023, "competition_name": "Women's World Cup", "season_name": "2023", "country_name": "International"},
        {"competition_id": 6, "season_id": 2024, "competition_name": "Premier League", "season_name": "2023/2024", "country_name": "England"},
        {"competition_id": 7, "season_id": 2024, "competition_name": "La Liga", "season_name": "2023/2024", "country_name": "Spain"},
        {"competition_id": 8, "season_id": 2024, "competition_name": "Serie A", "season_name": "2023/2024", "country_name": "Italy"},
        {"competition_id": 9, "season_id": 2024, "competition_name": "UEFA Champions League", "season_name": "2023/2024", "country_name": "Europe"},
    ]
    return comps


def get_matches(competition_id: int, season_id: int) -> List[Dict]:
    """Retorna lista de partidos para una competición/temporada (stub vacío)."""
    # Return an empty list or a minimal sample
    return []


def get_events(match_id: int) -> List[Dict]:
    """Retorna eventos de un partido (stub vacío)."""
    # Return an empty list or a minimal sample
    return []
