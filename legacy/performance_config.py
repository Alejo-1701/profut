"""Configuración de rendimiento para la aplicación de fútbol.

Este archivo contiene configuraciones que optimizan el rendimiento
de la aplicación, especialmente durante la carga inicial del dashboard.
"""

# Configuraciones de rendimiento ULTRA-RÁPIDO
PERFORMANCE_CONFIG = {
    # Configuraciones del carrusel
    "carousel": {
        "max_items": 24,  # Máximo número de elementos en el carrusel (reducido)
        "scroll_interval": 80,  # Intervalo de scroll en ms (más lento)
        "repetition_factor": 1,  # Factor de repetición de elementos (sin repetición)
        "fast_max_items": 6,  # Máximo elementos para carrusel rápido
    },
    
    # Configuraciones de imágenes
    "images": {
        "cache_size": 50,  # Tamaño máximo del cache de imágenes (reducido)
        "async_load_delay": 200,  # Delay para carga asíncrona en ms (más tiempo)
        "placeholder_color": (50, 50, 60),  # Color del placeholder
        "use_emojis": True,  # Usar emojis en lugar de imágenes pesadas
    },
    
    # Configuraciones de fondo
    "background": {
        "fast_load_delay": 0,  # Delay para carga rápida en ms (inmediato)
        "quality_load_delay": 100,  # Delay para carga de calidad en ms
        "blur_radius": 8,  # Radio del blur (restaurado)
        "solid_only": False,  # Mantener fondo con imagen
    },
    
    # Configuraciones de APIs
    "api": {
        "initial_load_delay": 1,  # Delay para carga inicial en ms (ultra rápido)
        "external_load_delay": 200,  # Delay para carga externa en ms
        "max_concurrent_downloads": 2,  # Máximo de descargas concurrentes (reducido)
        "minimal_data": True,  # Solo datos mínimos inicialmente
    },
    
    # Configuraciones de UI
    "ui": {
        "show_immediately": True,  # Mostrar ventana inmediatamente
        "optimize_carousel_delay": 100,  # Delay para optimización del carrusel
        "lazy_load_components": True,  # Carga diferida de componentes
        "use_fast_cards": True,  # Usar tarjetas rápidas con emojis
    }
}

def get_config(section: str, key: str, default=None):
    """Obtiene una configuración específica."""
    return PERFORMANCE_CONFIG.get(section, {}).get(key, default)

def get_section(section: str):
    """Obtiene toda una sección de configuración."""
    return PERFORMANCE_CONFIG.get(section, {})
