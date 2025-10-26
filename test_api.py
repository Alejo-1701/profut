#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Script de prueba para verificar la conexión con la API Sportmonks.
Ejecuta este script para diagnosticar problemas de conexión.
"""

import sys
import os
from pathlib import Path

# Agregar el directorio actual al path para importar módulos
sys.path.insert(0, str(Path(__file__).parent))

try:
    from sportmonks_api import test_api_connection, get_fixtures_any
    print("Probando conexion con Sportmonks API...")
    print("=" * 50)
    
    # Probar la conexión
    result = test_api_connection()
    
    if result["success"]:
        print("Conexion exitosa!")
        print(f"Mensaje: {result['message']}")
        
        # Mostrar algunos datos de ejemplo
        data = result.get("data", {})
        fixtures = data.get("data", [])
        print(f"Fixtures encontrados: {len(fixtures)}")
        
        if fixtures:
            print("\nPrimeras competiciones encontradas:")
            competitions = {}
            for fixture in fixtures[:10]:  # Solo los primeros 10
                league = fixture.get("league", {})
                if isinstance(league, dict):
                    league_id = league.get("id")
                    league_name = league.get("name", "Desconocida")
                    if league_id and league_id not in competitions:
                        competitions[league_id] = league_name
                        print(f"  - {league_name} (ID: {league_id})")
        
        print(f"\nTotal de competiciones unicas: {len(competitions)}")
        
    else:
        print("Error en la conexion!")
        print(f"Tipo de error: {result.get('error', 'desconocido')}")
        print(f"Mensaje: {result['message']}")
        
        if result.get("error") == "auth":
            print("\nSolucion:")
            print("1. Ve a https://www.sportmonks.com/football-api")
            print("2. Registrate y obten tu token gratuito")
            print("3. Configura el token en api_config.txt:")
            print("   SPORTMONKS_API_TOKEN=tu_token_aqui")
            
except ImportError as e:
    print(f"Error importando modulos: {e}")
    print("Asegurate de que todos los archivos esten en el mismo directorio.")
except Exception as e:
    print(f"Error inesperado: {e}")

print("\n" + "=" * 50)
print("Prueba completada")
