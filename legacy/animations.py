"""Utilidades de animación para transiciones de UI.

- Incluye un helper para hacer fade-in de ventanas/widgets.
"""
from PySide6.QtCore import QPropertyAnimation, QEasingCurve


def fade_in(widget, duration: int = 250):
    """Aplica una animación de aparición gradual (fade-in) al widget."""
    try:
        widget.setWindowOpacity(0.0)
        widget.show()
        anim = QPropertyAnimation(widget, b"windowOpacity", widget)
        anim.setDuration(duration)
        anim.setStartValue(0.0)
        anim.setEndValue(1.0)
        anim.setEasingCurve(QEasingCurve.InOutQuad)
        # Guardar la referencia en el widget para evitar GC
        widget._fade_in_anim = anim
        anim.start()
    except Exception:
        widget.show()
