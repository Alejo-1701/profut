from PySide6.QtWidgets import QWidget, QVBoxLayout, QPushButton
from PySide6.QtGui import QIcon
from PySide6.QtCore import QPropertyAnimation, QEasingCurve

class SidebarWidget(QWidget):
    def __init__(self, dashboard):
        super().__init__()
        self.dashboard = dashboard
        self.setMinimumWidth(50)
        self.sidebar_expanded = False

        self.main_layout = QVBoxLayout()
        self.setLayout(self.main_layout)

        # Botón Dashboard
        self.btn_dashboard = QPushButton()
        self.btn_dashboard.setIcon(QIcon("assets/icons/cil-home.png"))
        self.btn_dashboard.clicked.connect(lambda: self.dashboard.stack_layout.setCurrentIndex(0))

        # Botón Jugadores
        self.btn_players = QPushButton()
        self.btn_players.setIcon(QIcon("assets/icons/cil-people.png"))
        self.btn_players.clicked.connect(lambda: self.dashboard.stack_layout.setCurrentIndex(1))

        self.main_layout.addSpacing(10)
        self.main_layout.addWidget(self.btn_dashboard)
        self.main_layout.addWidget(self.btn_players)
        self.main_layout.addStretch()

        self.expand_sidebar(False)

    def enterEvent(self, event):
        self.expand_sidebar(True)

    def leaveEvent(self, event):
        self.expand_sidebar(False)

    def expand_sidebar(self, expanded):
        if self.sidebar_expanded == expanded:
            return
        self.sidebar_expanded = expanded

        self.btn_dashboard.setText(" Dashboard" if expanded else "")
        self.btn_players.setText(" Jugadores" if expanded else "")

        start_width = self.width()
        end_width = 200 if expanded else 50

        animation = QPropertyAnimation(self, b"minimumWidth")
        animation.setDuration(400)
        animation.setStartValue(start_width)
        animation.setEndValue(end_width)
        animation.setEasingCurve(QEasingCurve.OutCubic)
        animation.start()
        self.animation = animation
