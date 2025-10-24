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
    pass  # El dashboard aplica su propio tema; el login usará sus estilos internos


class LoginWindow(QWidget):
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
        self.setObjectName("LoginRoot")
        # Estilos del login (sin propiedades no soportadas por Qt Stylesheets)
        self.setStyleSheet(
            """
            QWidget#LoginRoot {
                font-family: 'Plus Jakarta Sans', 'Noto Sans', Arial, sans-serif;
            }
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
        card_layout.setSpacing(16)

        # Icono superior
        icon_wrap = QFrame()
        icon_wrap.setStyleSheet("background-color:#1c2127; border-radius:24px;")
        icon_wrap.setFixedSize(48, 48)
        icon_row = QHBoxLayout(icon_wrap)
        icon_row.setContentsMargins(0, 0, 0, 0)
        icon = QLabel()
        icon.setPixmap(qta.icon("fa5s.futbol", color="#5dade2").pixmap(24, 24))
        icon.setAlignment(Qt.AlignCenter)
        icon_row.addWidget(icon, alignment=Qt.AlignCenter)

        card_layout.addWidget(icon_wrap, alignment=Qt.AlignHCenter)

        # Títulos
        title = QLabel("Bienvenido de Vuelta")
        title.setStyleSheet("font-size: 26px; font-weight: 800;")
        subtitle = QLabel("Inicia sesión para acceder a tu dashboard.")
        subtitle.setObjectName("subtitle")
        subtitle.setProperty("class", "muted")
        subtitle.setStyleSheet("color:#9daabb; font-size: 13px;")
        card_layout.addWidget(title, alignment=Qt.AlignHCenter)
        card_layout.addWidget(subtitle, alignment=Qt.AlignHCenter)

        # Campo usuario con icono
        user_label = QLabel("Nombre de usuario")
        user_label.setStyleSheet("font-weight: 600; font-size: 13px;")
        card_layout.addWidget(user_label)

        user_row = QHBoxLayout()
        user_icon = QLabel()
        user_icon.setPixmap(qta.icon("fa5s.user", color="#c8d4e8").pixmap(20, 20))
        user_icon.setFixedWidth(28)
        user_icon.setAlignment(Qt.AlignCenter)
        self.username_input = QLineEdit()
        self.username_input.setPlaceholderText("Ingresa tu nombre de usuario")
        user_row.addWidget(user_icon)
        user_row.addWidget(self.username_input)
        user_wrap = QFrame()
        user_wrap.setLayout(user_row)
        user_wrap.setStyleSheet("background-color:#1c2127; border:1px solid #2a3139; border-radius:8px; padding:6px 8px;")
        card_layout.addWidget(user_wrap)

        # Campo contraseña con icono
        pass_label = QLabel("Contraseña")
        pass_label.setStyleSheet("font-weight: 600; font-size: 13px;")
        card_layout.addWidget(pass_label)

        pass_row = QHBoxLayout()
        pass_icon = QLabel()
        pass_icon.setPixmap(qta.icon("fa5s.lock", color="#c8d4e8").pixmap(20, 20))
        pass_icon.setFixedWidth(28)
        pass_icon.setAlignment(Qt.AlignCenter)
        self.password_input = QLineEdit()
        self.password_input.setPlaceholderText("Ingresa tu contraseña")
        self.password_input.setEchoMode(QLineEdit.Password)
        pass_row.addWidget(pass_icon)
        pass_row.addWidget(self.password_input)
        pass_wrap = QFrame()
        pass_wrap.setLayout(pass_row)
        pass_wrap.setStyleSheet("background-color:#1c2127; border:1px solid #2a3139; border-radius:8px; padding:6px 8px;")
        card_layout.addWidget(pass_wrap)

        # Opciones: recordar y olvidaste
        opts = QHBoxLayout()
        self.remember = QCheckBox("Recordar usuario")
        forgot = QLabel("<a href='#' style='color:#8fb3ff; text-decoration:none;'>¿Olvidaste tu contraseña?</a>")
        forgot.setOpenExternalLinks(False)
        opts.addWidget(self.remember)
        opts.addStretch()
        opts.addWidget(forgot)
        card_layout.addLayout(opts)

        # Botón principal
        self.login_button = QPushButton("Iniciar Sesión")
        self.login_button.setObjectName("Primary")
        self.login_button.clicked.connect(self.handle_login)
        card_layout.addSpacing(6)
        card_layout.addWidget(self.login_button)

        # Link de registro
        bottom = QLabel("<span class='muted'>¿No tienes una cuenta?</span> <a href='#' style='color:#8fb3ff; text-decoration:none;'>Regístrate</a>")
        bottom.setTextFormat(Qt.RichText)
        bottom.linkActivated.connect(lambda _: self.open_register())
        bottom.setAlignment(Qt.AlignHCenter)
        card_layout.addStretch()
        card_layout.addWidget(bottom)

        root.addWidget(card, alignment=Qt.AlignHCenter)
        root.addStretch()

        # Fondo de estadio por QPalette desde archivo local
        self._init_background()

        # Sombra sutil para efecto glass
        try:
            from PySide6.QtWidgets import QGraphicsDropShadowEffect
            shadow = QGraphicsDropShadowEffect(self)
            shadow.setBlurRadius(30)
            shadow.setXOffset(0)
            shadow.setYOffset(8)
            shadow.setColor(Qt.black)
            card.setGraphicsEffect(shadow)
        except Exception:
            pass

    def _init_background(self):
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
        self._update_background()
        return super().resizeEvent(event)

    def handle_login(self):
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
