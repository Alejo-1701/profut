"""Barra superior del dashboard (TopBar).

- Contenedor ligero para futuros controles (búsqueda, perfil, etc.).
"""
from PySide6.QtWidgets import QWidget, QHBoxLayout
from PySide6.QtCore import Qt

class TopBarWidget(QWidget):
    """Widget de barra superior con layout básico."""
    def __init__(self, dashboard):
        super().__init__()
        self.dashboard = dashboard
        self.setMinimumHeight(50)
        self.setStyleSheet("background: transparent;")
        layout = QHBoxLayout()
        layout.setContentsMargins(10, 5, 10, 5)
        layout.addStretch()
        self.setLayout(layout)
