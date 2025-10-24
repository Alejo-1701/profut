from PySide6.QtWidgets import (
    QDialog, QVBoxLayout, QLabel,
    QLineEdit, QPushButton, QMessageBox, QHBoxLayout,
    QFrame, QCheckBox, QSizePolicy
)
from PySide6.QtGui import QIcon, QPixmap, QPalette, QBrush, QImage, QPainter, QColor
from PySide6.QtWidgets import QGraphicsBlurEffect, QGraphicsScene, QGraphicsPixmapItem
from PySide6.QtCore import Qt, QSize
import urllib.request
import qtawesome as qta
from animations import fade_in
from database import register_user

class RegisterWindow(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.setWindowTitle("Registrarse - Football App")
        self.resize(1000, 650)
        self.setMinimumSize(800, 520)
        self.blur_radius = 12
        self._bg_cache_size = None
        self._bg_cache_pixmap = None
        self.parent = parent
        self.setup_ui()
        # Iniciar en pantalla completa
        self.showFullScreen()

    def setup_ui(self):
        self.setObjectName("RegisterRoot")
        self.setStyleSheet(
            """
            QFrame#Card {
                background-color: rgba(17, 20, 24, 0.60);
                border: 1px solid rgba(40, 48, 57, 0.45);
                border-radius: 16px;
            }
            QLabel { color: #e5e7eb; }
            QLineEdit {
                background-color: #1c2127;
                border: 1px solid #2a3139;
                border-radius: 8px;
                padding: 10px 12px;
                color: #e5e7eb;
            }
            QPushButton#Primary {
                background-color: #2d6cdf;
                color: white;
                border: none;
                border-radius: 10px;
                padding: 12px 14px;
                font-weight: 700;
            }
            QPushButton#Primary:hover { background-color: #245bd1; }
            QPushButton#Primary:pressed { background-color: #1d4fbf; }
        """
        )

        root = QVBoxLayout(self)
        root.setContentsMargins(40, 40, 40, 40)
        # Header con botón Volver
        header = QHBoxLayout()
        back_btn = QPushButton()
        back_btn.setIcon(qta.icon("fa5s.arrow-left", color="#e5e7eb"))
        back_btn.setFixedSize(40, 40)
        back_btn.setStyleSheet("background-color: rgba(28,33,39,0.6); border: 1px solid rgba(255,255,255,0.14); border-radius: 20px;")
        back_btn.clicked.connect(self.go_back)
        header.addWidget(back_btn, alignment=Qt.AlignLeft)
        header.addStretch()
        root.addLayout(header)
        root.addSpacing(10)

        # Tarjeta centrada
        card = QFrame()
        card.setObjectName("Card")
        card.setSizePolicy(QSizePolicy.Expanding, QSizePolicy.Fixed)
        card.setMinimumWidth(500)
        card.setMaximumWidth(560)
        card.setMinimumHeight(520)

        card_layout = QVBoxLayout(card)
        card_layout.setContentsMargins(28, 24, 28, 24)
        card_layout.setSpacing(16)

        # Título
        title = QLabel("Crear nueva cuenta")
        title.setStyleSheet("font-size: 26px; font-weight: 800;")
        subtitle = QLabel("Completa los datos para registrarte.")
        subtitle.setStyleSheet("color:#9daabb; font-size: 13px;")
        card_layout.addWidget(title, alignment=Qt.AlignHCenter)
        card_layout.addWidget(subtitle, alignment=Qt.AlignHCenter)

        # Usuario
        user_label = QLabel("Nombre de usuario")
        user_label.setStyleSheet("font-weight: 600; font-size: 13px;")
        card_layout.addWidget(user_label)
        user_row = QHBoxLayout()
        user_icon = QLabel()
        user_icon.setPixmap(qta.icon("fa5s.user", color="#c8d4e8").pixmap(20, 20))
        user_icon.setFixedWidth(28)
        user_icon.setAlignment(Qt.AlignCenter)
        self.username_input = QLineEdit()
        self.username_input.setPlaceholderText("Nuevo usuario")
        user_row.addWidget(user_icon)
        user_row.addWidget(self.username_input)
        user_wrap = QFrame(); user_wrap.setLayout(user_row)
        user_wrap.setStyleSheet("background-color:#1c2127; border:1px solid #2a3139; border-radius:8px; padding:6px 8px;")
        card_layout.addWidget(user_wrap)

        # Contraseña
        pass_label = QLabel("Contraseña")
        pass_label.setStyleSheet("font-weight: 600; font-size: 13px;")
        card_layout.addWidget(pass_label)
        pass_row = QHBoxLayout()
        pass_icon = QLabel()
        pass_icon.setPixmap(qta.icon("fa5s.lock", color="#c8d4e8").pixmap(20, 20))
        pass_icon.setFixedWidth(28)
        pass_icon.setAlignment(Qt.AlignCenter)
        self.password_input = QLineEdit()
        self.password_input.setPlaceholderText("Contraseña")
        self.password_input.setEchoMode(QLineEdit.Password)
        pass_row.addWidget(pass_icon)
        pass_row.addWidget(self.password_input)
        pass_wrap = QFrame(); pass_wrap.setLayout(pass_row)
        pass_wrap.setStyleSheet("background-color:#1c2127; border:1px solid #2a3139; border-radius:8px; padding:6px 8px;")
        card_layout.addWidget(pass_wrap)

        # Confirmación
        conf_label = QLabel("Confirmar contraseña")
        conf_label.setStyleSheet("font-weight: 600; font-size: 13px;")
        card_layout.addWidget(conf_label)
        conf_row = QHBoxLayout()
        conf_icon = QLabel()
        conf_icon.setPixmap(qta.icon("fa5s.lock", color="#c8d4e8").pixmap(20, 20))
        conf_icon.setFixedWidth(28)
        conf_icon.setAlignment(Qt.AlignCenter)
        self.confirm_input = QLineEdit()
        self.confirm_input.setPlaceholderText("Confirmar contraseña")
        self.confirm_input.setEchoMode(QLineEdit.Password)
        conf_row.addWidget(conf_icon)
        conf_row.addWidget(self.confirm_input)
        conf_wrap = QFrame(); conf_wrap.setLayout(conf_row)
        conf_wrap.setStyleSheet("background-color:#1c2127; border:1px solid #2a3139; border-radius:8px; padding:6px 8px;")
        card_layout.addWidget(conf_wrap)

        # Botón Registrar
        self.register_button = QPushButton("Registrar")
        self.register_button.setObjectName("Primary")
        self.register_button.clicked.connect(self.handle_register)
        card_layout.addSpacing(6)
        card_layout.addWidget(self.register_button)

        root.addWidget(card, alignment=Qt.AlignHCenter)
        root.addStretch()
        # Fondo
        self._init_background()

    def _init_background(self):
        self.setAutoFillBackground(True)
        # Usa la misma URL que el login con fallback local
        self.bg_pixmap = QPixmap()
        try:
            url = (
                "https://lh3.googleusercontent.com/aida-public/AB6AXuCIhMJRlxX1GOhmhlUDkN5Y3GPM26Ge9CyxrgdlULJgDPXgP1UigvRhfbOxRPPArPXf0911nHKleSKhDouKWCodajwUFCg_oduEiGE24Vk9-aPaIKV8f6rPPajjFZEAqJvfLGu5gIGcj0DDobUFdK3FzLyjRMdcKfXp8KcMKMmk9WTpV_rz1x69PqP0ESkgJZNXMt4FLAa371SzjY6CNb2va8SQ7Wxxv18w9DY2t-vlMEtuXvtYKdNCLpEXuHhkkU53E2VPObwn1PG4"
            )
            with urllib.request.urlopen(url, timeout=8) as resp:
                data = resp.read()
            self.bg_pixmap.loadFromData(data)
        except Exception:
            self.bg_pixmap = QPixmap("assets/backgrounds/stadium.jpg")
        self._update_background()

    def _update_background(self):
        if not getattr(self, 'bg_pixmap', QPixmap()).isNull():
            wnd = self.size()
            scaled = self.bg_pixmap.scaled(wnd, Qt.KeepAspectRatioByExpanding, Qt.SmoothTransformation)
            # Blur
            img = QImage(scaled.size(), QImage.Format_ARGB32_Premultiplied)
            img.fill(Qt.transparent)
            scene = QGraphicsScene()
            item = QGraphicsPixmapItem(scaled)
            blur = QGraphicsBlurEffect(); blur.setBlurRadius(12)
            item.setGraphicsEffect(blur)
            scene.addItem(item)
            painter = QPainter(img)
            scene.render(painter)
            painter.end()
            blurred = QPixmap.fromImage(img)

            canvas = QPixmap(wnd)
            canvas.fill(Qt.black)
            p = QPainter(canvas)
            x = (wnd.width() - blurred.width()) // 2
            y = (wnd.height() - blurred.height()) // 2
            p.drawPixmap(x, y, blurred)
            # Overlay oscuro suave
            p.fillRect(0, 0, wnd.width(), wnd.height(), QColor(0,0,0,90))
            p.end()
            pal = self.palette()
            pal.setBrush(QPalette.Window, QBrush(canvas))
            self.setPalette(pal)

    def resizeEvent(self, event):
        self._update_background()
        return super().resizeEvent(event)

    def go_back(self):
        self.hide()
        fade_in(self.parent)
        self.parent.show()

    def handle_register(self):
        username = self.username_input.text()
        password = self.password_input.text()
        confirm = self.confirm_input.text()

        if not username or not password or not confirm:
            QMessageBox.warning(self, "Error", "Todos los campos son obligatorios.")
            return

        if password != confirm:
            QMessageBox.warning(self, "Error", "Las contraseñas no coinciden.")
            return

        if register_user(username, password):
            QMessageBox.information(self, "Éxito", "Usuario creado con éxito.")
            self.hide()
            fade_in(self.parent)
            self.parent.show()
        else:
            QMessageBox.warning(self, "Error", "Ese usuario ya existe.")
