"""Pantalla de inicio de sesión (login).

- Renderiza un formulario de usuario/contraseña con estilo tipo glass.
- Gestiona la navegación hacia el Dashboard y la ventana de Registro.
- Aplica un fondo con blur y overlay para mantener legibilidad.
"""
from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QLabel,
    QLineEdit, QPushButton, QMessageBox, QApplication,
    QHBoxLayout, QFrame, QCheckBox, QSizePolicy
)
from PySide6.QtGui import QIcon, QPixmap, QPalette, QBrush, QImage, QPainter, QColor
from PySide6.QtWidgets import QGraphicsBlurEffect, QGraphicsScene, QGraphicsPixmapItem
from PySide6.QtCore import Qt
from dashboard import DashboardWindow
from register import RegisterWindow
from animations import fade_in
from database import validate_user
import sys
import urllib.request
import qtawesome as qta

def apply_dark_gray_gradient_theme(app):
    """Placeholder: el Dashboard aplica su propio tema.

    El login usa su hoja de estilos interna definida en ``setup_ui``.
    """
    pass  # El dashboard aplica su propio tema; el login usará sus estilos internos


class LoginWindow(QWidget):
    """Ventana principal de Login.

    - Crea la UI del formulario de acceso.
    - Controla el fondo con efecto de desenfoque (blur) y overlay.
    - Valida credenciales contra la BD local y navega al Dashboard.
    """
    def __init__(self):
        super().__init__()
        self.setWindowTitle("Futbol App - Login")
        self.resize(1000, 650)
        self.setMinimumSize(800, 520)
        self.blur_radius = 12
        self._bg_cache_size = None
        self._bg_cache_pixmap = None
        self.setup_ui()
        # Abrir a pantalla completa
        self.showFullScreen()

    def setup_ui(self):
        """Construye y estiliza la interfaz del formulario de login."""
        self.setObjectName("LoginRoot")
        # Estilos del login (sin propiedades no soportadas por Qt Stylesheets)
        self.setStyleSheet(
            """
            QWidget#LoginRoot {
                font-family: 'Plus Jakarta Sans', 'Noto Sans', Arial, sans-serif;
            }
            QFrame#Card {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:1, 
                    stop:0 rgba(17, 20, 24, 0.85), stop:1 rgba(28, 33, 39, 0.75));
                border: 1px solid rgba(102, 126, 234, 0.2);
                border-radius: 20px;
                /* Qt Stylesheets no soporta backdrop-filter; el blur se maneja en el fondo */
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
            QCheckBox { color: #9daabb; }
            QLabel.link { color: #8fb3ff; }
            QLabel.muted { color: #9daabb; }
        """
        )

        root = QVBoxLayout(self)
        root.setContentsMargins(40, 40, 40, 40)
        root.addStretch()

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
        title = QLabel("Bienvenido de Vuelta")
        title.setStyleSheet("font-size: 26px; font-weight: 800;")
        subtitle = QLabel("Inicia sesión para acceder a tu dashboard.")
        subtitle.setObjectName("subtitle")
        subtitle.setProperty("class", "muted")
        subtitle.setStyleSheet("color:#9daabb; font-size: 13px;")
        card_layout.addWidget(title, alignment=Qt.AlignHCenter)
        card_layout.addWidget(subtitle, alignment=Qt.AlignHCenter)

        # Campo usuario con icono mejorado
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

        # Campo contraseña con icono mejorado
        pass_label = QLabel("Contraseña")
        pass_label.setStyleSheet("font-weight: 600; font-size: 13px; color: #e5e7eb;")
        card_layout.addWidget(pass_label)

        # Campo contraseña igual al de usuario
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
        
        # Botón para mostrar/ocultar contraseña con contenedor ampliado
        self.toggle_password = QPushButton()
        self.toggle_password.setFixedSize(28, 28)
        self.toggle_password.setStyleSheet("""
            QPushButton {
                background-color: transparent;
                border: none;
                border-radius: 6px;
            }
            QPushButton:hover {
                background-color: rgba(102, 126, 234, 0.3);
                border: 1px solid rgba(102, 126, 234, 0.5);
            }
            QPushButton:pressed {
                background-color: rgba(102, 126, 234, 0.4);
            }
        """)
        self.toggle_password.setIcon(qta.icon("fa5s.eye", color="#667eea"))
        self.toggle_password.clicked.connect(self.toggle_password_visibility)
        
        pass_row.addWidget(pass_icon)
        pass_row.addWidget(self.password_input)
        pass_row.addWidget(self.toggle_password)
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

        # Opciones: recordar y olvidaste mejoradas
        opts = QHBoxLayout()
        self.remember = QCheckBox("Recordar usuario")
        self.remember.setStyleSheet("""
            QCheckBox {
                color: #9daabb;
                font-size: 13px;
            }
            QCheckBox::indicator {
                width: 16px;
                height: 16px;
                border: 2px solid rgba(102, 126, 234, 0.5);
                border-radius: 4px;
                background-color: transparent;
            }
            QCheckBox::indicator:checked {
                background-color: #667eea;
                border-color: #667eea;
            }
            /* Qt Stylesheets no soporta pseudo-elementos ni 'content'; omitido */
        """)
        
        forgot = QLabel("<a href='#' style='color:#667eea; text-decoration:none;'>¿Olvidaste tu contraseña?</a>")
        forgot.setOpenExternalLinks(False)
        forgot.linkActivated.connect(self.show_forgot_password)
        opts.addWidget(self.remember)
        opts.addStretch()
        opts.addWidget(forgot)
        card_layout.addLayout(opts)

        # Botón principal mejorado
        self.login_button = QPushButton("Iniciar Sesión")
        self.login_button.setObjectName("Primary")
        # Usar icono personalizado para el botón de login
        login_icon_pixmap = QPixmap("assets/icons/cil-account-logout.png")
        if not login_icon_pixmap.isNull():
            scaled_login_icon = login_icon_pixmap.scaled(12, 12, Qt.KeepAspectRatio, Qt.SmoothTransformation)
            self.login_button.setIcon(QIcon(scaled_login_icon))
        else:
            self.login_button.setIcon(qta.icon("fa5s.sign-in-alt", color="#ffffff"))
        self.login_button.setStyleSheet("""
            QPushButton#Primary {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 #667eea, stop:1 #764ba2);
                color: white;
                border: none;
                border-radius: 12px;
                padding: 14px 20px;
                font-weight: 700;
                font-size: 15px;
            }
            QPushButton#Primary:hover {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 #5a6fd8, stop:1 #6a4190);
                /* Qt Stylesheets no soporta transform; usar color como feedback */
            }
            QPushButton#Primary:pressed {
                background: qlineargradient(x1:0, y1:0, x2:1, y2:0, 
                    stop:0 #4e5bc6, stop:1 #5e377e);
            }
        """)
        self.login_button.clicked.connect(self.handle_login)
        card_layout.addSpacing(8)
        card_layout.addWidget(self.login_button)

        # Link de registro mejorado
        bottom = QLabel("<span style='color:#9daabb;'>¿No tienes una cuenta?</span> <a href='#' style='color:#667eea; text-decoration:none; font-weight:600;'>Regístrate</a>")
        bottom.setTextFormat(Qt.RichText)
        bottom.linkActivated.connect(lambda _: self.open_register())
        bottom.setAlignment(Qt.AlignHCenter)
        card_layout.addStretch()
        card_layout.addWidget(bottom)

        root.addWidget(card, alignment=Qt.AlignHCenter)
        root.addStretch()

        # Fondo de estadio por QPalette desde archivo local
        self._init_background()

        # Sombra mejorada para efecto glass
        try:
            from PySide6.QtWidgets import QGraphicsDropShadowEffect
            shadow = QGraphicsDropShadowEffect(self)
            shadow.setBlurRadius(40)
            shadow.setXOffset(0)
            shadow.setYOffset(12)
            shadow.setColor(QColor(102, 126, 234, 80))
            card.setGraphicsEffect(shadow)
        except Exception:
            pass

    def _init_background(self):
        """Inicializa el fondo con imagen remota y fallback local, aplicando blur."""
        # Intenta cargar la imagen remota indicada por el usuario, con fallback local
        self.setAutoFillBackground(True)
        self.bg_pixmap = QPixmap()
        try:
            url = (
                "https://lh3.googleusercontent.com/aida-public/AB6AXuCIhMJRlxX1GOhmhlUDkN5Y3GPM26Ge9CyxrgdlULJgDPXgP1UigvRhfbOxRPPArPXf0911nHKleSKhDouKWCodajwUFCg_oduEiGE24Vk9-aPaIKV8f6rPPajjFZEAqJvfLGu5gIGcj0DDobUFdK3FzLyjRMdcKfXp8KcMKMmk9WTpV_rz1x69PqP0ESkgJZNXMt4FLAa371SzjY6CNb2va8SQ7Wxxv18w9DY2t-vlMEtuXvtYKdNCLpEXuHhkkU53E2VPObwn1PG4"
            )
            with urllib.request.urlopen(url, timeout=8) as resp:
                data = resp.read()
            self.bg_pixmap.loadFromData(data)
        except Exception:
            # Fallback local si existe
            local_path = "assets/backgrounds/stadium.jpg"
            self.bg_pixmap.load(local_path)
        self._update_background()

    def _update_background(self):
        """Actualiza el fondo según tamaño de ventana usando caché y desenfoque."""
        if not getattr(self, 'bg_pixmap', QPixmap()).isNull():
            wnd_size = self.size()
            # Cache por tamaño de ventana para no recalcular cada vez
            if self._bg_cache_size != wnd_size:
                scaled = self.bg_pixmap.scaled(wnd_size, Qt.KeepAspectRatioByExpanding, Qt.SmoothTransformation)
                # Aplicar blur real
                blurred = self._blur_pixmap(scaled, self.blur_radius)
                # Componer centrado en canvas del tamaño de la ventana
                canvas = QPixmap(wnd_size)
                canvas.fill(Qt.black)
                painter = QPainter(canvas)
                x = (wnd_size.width() - blurred.width()) // 2
                y = (wnd_size.height() - blurred.height()) // 2
                painter.drawPixmap(x, y, blurred)
                # Overlay oscuro sutil
                overlay = QColor(0, 0, 0, 90)
                painter.fillRect(0, 0, wnd_size.width(), wnd_size.height(), overlay)
                painter.end()
                self._bg_cache_pixmap = canvas
                self._bg_cache_size = wnd_size
            pal = self.palette()
            pal.setBrush(QPalette.Window, QBrush(self._bg_cache_pixmap))
            self.setPalette(pal)

    def _blur_pixmap(self, pix: QPixmap, radius: int) -> QPixmap:
        """Aplica blur a un QPixmap usando una escena offscreen."""
        # Render blur offscreen using QGraphicsScene
        img = QImage(pix.size(), QImage.Format_ARGB32_Premultiplied)
        img.fill(Qt.transparent)
        scene = QGraphicsScene()
        item = QGraphicsPixmapItem(pix)
        blur = QGraphicsBlurEffect()
        blur.setBlurRadius(radius)
        item.setGraphicsEffect(blur)
        scene.addItem(item)
        painter = QPainter(img)
        scene.render(painter)
        painter.end()
        return QPixmap.fromImage(img)

    def resizeEvent(self, event):
        """Reacciona al cambio de tamaño para recomponer el fondo."""
        self._update_background()
        return super().resizeEvent(event)

    def toggle_password_visibility(self):
        """Alterna la visibilidad de la contraseña."""
        if self.password_input.echoMode() == QLineEdit.Password:
            self.password_input.setEchoMode(QLineEdit.Normal)
            self.toggle_password.setIcon(qta.icon("fa5s.eye-slash", color="#667eea"))
        else:
            self.password_input.setEchoMode(QLineEdit.Password)
            self.toggle_password.setIcon(qta.icon("fa5s.eye", color="#667eea"))

    def show_forgot_password(self):
        """Muestra un mensaje para recuperar contraseña."""
        QMessageBox.information(self, "Recuperar Contraseña", 
                              "Función en desarrollo.\nPor ahora, contacta al administrador.")

    def handle_login(self):
        """Valida credenciales y navega al Dashboard en caso de éxito."""
        user = self.username_input.text()
        password = self.password_input.text() 
        
        if validate_user(user, password):
            self.hide()
            self.dashboard = DashboardWindow(user)
            fade_in(self.dashboard) 
            self.dashboard.show()
        else:
            QMessageBox.warning(self, "Error", "Credenciales incorrectas")

    def open_register(self):
        """Abre la ventana de registro y oculta temporalmente el login."""
        self.hide()
        self.register_window = RegisterWindow(parent=self)
        fade_in(self.register_window)
        self.register_window.show()


if __name__ == "__main__":
    app = QApplication(sys.argv)
    apply_dark_gray_gradient_theme(app)
    window = LoginWindow()
    window.show()
    sys.exit(app.exec())
