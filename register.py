"""Ventana de registro de usuarios.

- Permite crear una nueva cuenta en la BD local.
- UI con estilo glass y navegación de regreso al Login.
"""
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
    """Diálogo modal para crear un nuevo usuario."""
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
        """Configura y estiliza los controles del formulario de registro."""
        self.setObjectName("RegisterRoot")
        self.setStyleSheet(
            """
            QFrame#Card {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:1, 
                    stop:0 rgba(28, 33, 39, 0.95), stop:1 rgba(40, 48, 57, 0.9));
                border: 1px solid rgba(102, 126, 234, 0.2);
                border-radius: 20px;
                /* Qt Stylesheets no soporta backdrop-filter; el blur se maneja en el fondo */
            }
            QLabel { color: #e5e7eb; }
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
        card_layout.setSpacing(12)

        # Logo limpio sin contenedor
        icon = QLabel()
        # Cargar imagen del logo desde assets/images/logo.png
        logo_pixmap = QPixmap("assets/images/logo.png")
        if not logo_pixmap.isNull():
            # Escalar la imagen a 120x120 manteniendo proporción
            scaled_logo = logo_pixmap.scaled(120, 120, Qt.KeepAspectRatio, Qt.SmoothTransformation)
            icon.setPixmap(scaled_logo)
        else:
            # Fallback al icono de fútbol si no se encuentra la imagen
            icon.setPixmap(qta.icon("fa5s.futbol", color="#ffffff").pixmap(120, 120))
        icon.setAlignment(Qt.AlignCenter)

        card_layout.addWidget(icon, alignment=Qt.AlignHCenter)

        # Títulos
        title = QLabel("Crear nueva cuenta")
        title.setStyleSheet("font-size: 24px; font-weight: 700; color: #ffffff; margin-top: 8px;")
        subtitle = QLabel("Completa los datos para registrarte")
        subtitle.setStyleSheet("color: #9daabb; font-size: 14px; margin-bottom: 20px;")
        card_layout.addWidget(title, alignment=Qt.AlignHCenter)
        card_layout.addWidget(subtitle, alignment=Qt.AlignHCenter)

        # Usuario con icono mejorado
        user_label = QLabel("Nombre de usuario")
        user_label.setStyleSheet("font-weight: 600; font-size: 13px; color: #e5e7eb;")
        card_layout.addWidget(user_label)

        user_row = QHBoxLayout()
        user_icon = QLabel()
        user_pixmap = QPixmap("assets/icons/cil-user.png")
        if not user_pixmap.isNull():
            scaled_user = user_pixmap.scaled(14, 14, Qt.KeepAspectRatio, Qt.SmoothTransformation)
            user_icon.setPixmap(scaled_user)
        else:
            user_icon.setPixmap(qta.icon("fa5s.user", color="#667eea").pixmap(14, 14))
        user_icon.setFixedWidth(40)
        user_icon.setAlignment(Qt.AlignCenter)
        self.username_input = QLineEdit()
        self.username_input.setPlaceholderText("Ingresa tu nombre de usuario")
        self.username_input.setStyleSheet("""
            QLineEdit {
                background-color: transparent;
                border: none;
                padding: 8px 12px;
                color: #e5e7eb;
                font-size: 14px;
            }
            QLineEdit:focus {
                background-color: rgba(102, 126, 234, 0.1);
            }
        """)
        user_row.addWidget(user_icon)
        user_row.addWidget(self.username_input)
        user_wrap = QFrame()
        user_wrap.setLayout(user_row)
        user_wrap.setStyleSheet("""
            QFrame {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 rgba(28, 33, 39, 0.9), stop:1 rgba(40, 48, 57, 0.8));
                border: 2px solid rgba(102, 126, 234, 0.4);
                border-radius: 12px;
                padding: 6px 10px;
            }
            QFrame:hover {
                border-color: rgba(102, 126, 234, 0.8);
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 rgba(102, 126, 234, 0.1), stop:1 rgba(118, 75, 162, 0.1));
            }
            QFrame:focus-within {
                border-color: #667eea;
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 rgba(102, 126, 234, 0.15), stop:1 rgba(118, 75, 162, 0.15));
                box-shadow: 0 0 20px rgba(102, 126, 234, 0.3);
            }
        """)
        card_layout.addWidget(user_wrap)

        # Contraseña con icono mejorado
        pass_label = QLabel("Contraseña")
        pass_label.setStyleSheet("font-weight: 600; font-size: 13px; color: #e5e7eb;")
        card_layout.addWidget(pass_label)

        pass_row = QHBoxLayout()
        pass_icon = QLabel()
        pass_pixmap = QPixmap("assets/icons/cil-lock-locked.png")
        if not pass_pixmap.isNull():
            scaled_pass = pass_pixmap.scaled(14, 14, Qt.KeepAspectRatio, Qt.SmoothTransformation)
            pass_icon.setPixmap(scaled_pass)
        else:
            pass_icon.setPixmap(qta.icon("fa5s.lock", color="#667eea").pixmap(14, 14))
        pass_icon.setFixedWidth(40)
        pass_icon.setAlignment(Qt.AlignCenter)
        self.password_input = QLineEdit()
        self.password_input.setPlaceholderText("Ingresa tu contraseña")
        self.password_input.setEchoMode(QLineEdit.Password)
        self.password_input.setStyleSheet("""
            QLineEdit {
                background-color: transparent;
                border: none;
                padding: 8px 12px;
                color: #e5e7eb;
                font-size: 14px;
            }
            QLineEdit:focus {
                background-color: rgba(102, 126, 234, 0.1);
            }
        """)
        pass_row.addWidget(pass_icon)
        pass_row.addWidget(self.password_input)
        pass_wrap = QFrame()
        pass_wrap.setLayout(pass_row)
        pass_wrap.setStyleSheet("""
            QFrame {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 rgba(28, 33, 39, 0.9), stop:1 rgba(40, 48, 57, 0.8));
                border: 2px solid rgba(102, 126, 234, 0.4);
                border-radius: 12px;
                padding: 6px 10px;
            }
            QFrame:hover {
                border-color: rgba(102, 126, 234, 0.8);
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 rgba(102, 126, 234, 0.1), stop:1 rgba(118, 75, 162, 0.1));
            }
            QFrame:focus-within {
                border-color: #667eea;
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 rgba(102, 126, 234, 0.15), stop:1 rgba(118, 75, 162, 0.15));
                box-shadow: 0 0 20px rgba(102, 126, 234, 0.3);
            }
        """)
        card_layout.addWidget(pass_wrap)

        # Confirmación con icono mejorado
        conf_label = QLabel("Confirmar contraseña")
        conf_label.setStyleSheet("font-weight: 600; font-size: 13px; color: #e5e7eb;")
        card_layout.addWidget(conf_label)

        conf_row = QHBoxLayout()
        conf_icon = QLabel()
        conf_pixmap = QPixmap("assets/icons/cil-check-circle.png")
        if not conf_pixmap.isNull():
            scaled_conf = conf_pixmap.scaled(14, 14, Qt.KeepAspectRatio, Qt.SmoothTransformation)
            conf_icon.setPixmap(scaled_conf)
        else:
            conf_icon.setPixmap(qta.icon("fa5s.check-circle", color="#667eea").pixmap(14, 14))
        conf_icon.setFixedWidth(40)
        conf_icon.setAlignment(Qt.AlignCenter)
        self.confirm_input = QLineEdit()
        self.confirm_input.setPlaceholderText("Confirma tu contraseña")
        self.confirm_input.setEchoMode(QLineEdit.Password)
        self.confirm_input.setStyleSheet("""
            QLineEdit {
                background-color: transparent;
                border: none;
                padding: 8px 12px;
                color: #e5e7eb;
                font-size: 14px;
            }
            QLineEdit:focus {
                background-color: rgba(102, 126, 234, 0.1);
            }
        """)
        conf_row.addWidget(conf_icon)
        conf_row.addWidget(self.confirm_input)
        conf_wrap = QFrame()
        conf_wrap.setLayout(conf_row)
        conf_wrap.setStyleSheet("""
            QFrame {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 rgba(28, 33, 39, 0.9), stop:1 rgba(40, 48, 57, 0.8));
                border: 2px solid rgba(102, 126, 234, 0.4);
                border-radius: 12px;
                padding: 6px 10px;
            }
            QFrame:hover {
                border-color: rgba(102, 126, 234, 0.8);
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 rgba(102, 126, 234, 0.1), stop:1 rgba(118, 75, 162, 0.1));
            }
            QFrame:focus-within {
                border-color: #667eea;
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 rgba(102, 126, 234, 0.15), stop:1 rgba(118, 75, 162, 0.15));
                box-shadow: 0 0 20px rgba(102, 126, 234, 0.3);
            }
        """)
        card_layout.addWidget(conf_wrap)

        # Botón Registrar mejorado
        self.register_button = QPushButton("→ Registrar")
        self.register_button.setObjectName("Primary")
        # Usar icono personalizado para el botón de registro
        register_icon_pixmap = QPixmap("assets/icons/cil-user-follow.png")
        if not register_icon_pixmap.isNull():
            scaled_register_icon = register_icon_pixmap.scaled(12, 12, Qt.KeepAspectRatio, Qt.SmoothTransformation)
            self.register_button.setIcon(QIcon(scaled_register_icon))
        else:
            self.register_button.setIcon(qta.icon("fa5s.user-plus", color="#ffffff"))
        self.register_button.setStyleSheet("""
            QPushButton#Primary {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 #667eea, stop:1 #764ba2);
                border: none;
                border-radius: 12px;
                padding: 14px 20px;
                font-weight: 700;
                font-size: 15px;
                color: #ffffff;
            }
            QPushButton#Primary:hover {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 #5a6fd8, stop:1 #6a4190);
                /* Qt Stylesheets no soporta transform; usar color como feedback */
            }
            QPushButton#Primary:pressed {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 #4c5bc4, stop:1 #5a3578);
            }
        """)
        self.register_button.clicked.connect(self.handle_register)
        card_layout.addSpacing(6)
        card_layout.addWidget(self.register_button)

        # Enlace de regreso al login
        bottom = QLabel("¿Ya tienes una cuenta? <a href='#' style='color: #667eea; text-decoration: none; font-weight: 600;'>Inicia sesión</a>")
        bottom.setAlignment(Qt.AlignCenter)
        bottom.setStyleSheet("color: #9daabb; font-size: 13px; margin-top: 8px;")
        bottom.linkActivated.connect(self.go_back)
        card_layout.addWidget(bottom)

        root.addWidget(card, alignment=Qt.AlignHCenter)
        root.addStretch()
        # Fondo
        self._init_background()

    def _init_background(self):
        """Inicializa el fondo con imagen remota (o local) y aplica blur."""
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
        """Recompone el fondo cuando cambia el tamaño de la ventana."""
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
        """Ajusta el fondo al redimensionar la ventana."""
        self._update_background()
        return super().resizeEvent(event)

    def go_back(self):
        """Cierra el registro y vuelve al Login preservando transición."""
        self.hide()
        fade_in(self.parent)
        self.parent.show()

    def handle_register(self):
        """Valida datos y registra al usuario en la base de datos local."""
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
