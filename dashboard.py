"""Dashboard principal de la aplicación.

- Orquesta navegación entre páginas (Inicio, Jugadores, Configuración, etc.).
- Renderiza carrusel de competiciones y tarjetas de estadísticas.
- Aplica un fondo con blur y overlay para estética tipo glass.
"""
from components.TopBarWidget import TopBarWidget

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel,
    QPushButton, QListWidget, QMessageBox, QStackedLayout, QApplication,
    QFrame, QScrollArea, QMenu

)
from PySide6.QtGui import QIcon, QPixmap, QPalette, QBrush, QImage, QPainter, QColor, QAction, QDesktopServices, QFont
from PySide6.QtCore import Qt, QTimer, QUrl
from PySide6.QtWidgets import QGraphicsBlurEffect, QGraphicsScene, QGraphicsPixmapItem
from PySide6.QtWidgets import QGraphicsDropShadowEffect
from PySide6.QtCore import Qt, QTimer, QSize, QThreadPool, QRunnable, QObject, Signal
import qtawesome as qta
import sys
# Eliminado StatsBomb: trabajamos solo con Sportmonks
import requests
import os
from pathlib import Path
import json
from sportmonks_api import (
    get_team_schedule_or_fixtures,
    get_team_fixtures,
    get_league_fixtures,
    SportmonksApiError,
    SportmonksAuthError,
)
from performance_config import get_config


class _ApiTaskSignals(QObject):
    finished = Signal(object, object)


class _ApiRunnable(QRunnable):
    def __init__(self, fn, *args, **kwargs):
        super().__init__()
        self.fn = fn
        self.args = args
        self.kwargs = kwargs
        self.signals = _ApiTaskSignals()

    def run(self):
        try:
            data = self.fn(*self.args, **self.kwargs)
            self.signals.finished.emit(data, None)
        except Exception as e:
            self.signals.finished.emit(None, e)


# Aplicamos el mismo tema global
def apply_dark_gray_gradient_theme(app):
    dark_style = """
        QWidget {
            color: #ffffff;
            font-family: 'Plus Jakarta Sans', 'Noto Sans', Arial, sans-serif;
            font-size: 14px;
            background-color: transparent; /* deja ver el fondo del QPalette */
        }
        QLabel { color: #ffffff; }

        /* Estilo Glassmorphism */
        QFrame[glass="true"] {
            background-color: rgba(255, 255, 255, 0.12);
            border-radius: 14px;
            border: 1px solid rgba(255, 255, 255, 0.24);
        }
        QFrame[glassStrong="true"] {
            background-color: rgba(17, 20, 24, 0.55);
            border-radius: 16px;
            border: 1px solid rgba(255, 255, 255, 0.14);
        }

        QPushButton {
            background-color: rgba(255,255,255,0.10);
            color: #ffffff;
            border: 1px solid rgba(255, 255, 255, 0.18);
            border-radius: 8px;
            padding: 8px 12px;
        }
        QPushButton:hover { background-color: rgba(255,255,255,0.16); }
        QPushButton:pressed { background-color: rgba(255,255,255,0.08); }

        QListWidget {
            background-color: rgba(17,20,24,0.55);
            border: 1px solid rgba(255, 255, 255, 0.14);
            border-radius: 8px;
            padding: 6px;
            color: #e5e7eb;
        }
        QScrollArea { border: none; }
        QMenu {
            background-color: rgba(17,20,24,0.75);
            color: #ffffff;
            border: 1px solid rgba(255,255,255,0.14);
            border-radius: 8px;
        }
        QMenu::item { padding: 8px 16px; border-radius: 6px; }
        QMenu::item:selected { background-color: rgba(255,255,255,0.12); }
    """
    app.setStyleSheet(dark_style)




class DashboardWindow(QWidget):
    """Ventana principal del dashboard con navegación y UI principal."""
    def __init__(self, username):
        super().__init__()
        # Asegura el tema y prepara fondo Glass
        app = QApplication.instance()
        if app is not None:
            apply_dark_gray_gradient_theme(app)
        self.setWindowTitle("Dashboard - Football App")
        self.resize(1000, 600)
        self.setMinimumSize(800, 500)
        self.username = username
        self.team_id = 3468
        self.sidebar_expanded = False
        self.blur_radius = get_config("background", "blur_radius", 8)
        self._bg_cache_size = None
        self._bg_cache_pixmap = None
        self._image_cache = {}
        self.threadpool = QThreadPool.globalInstance()
        self._downloads_inflight = 0
        self._downloads_max = get_config("api", "max_concurrent_downloads", 3)
        self._crest_cache_dir = Path("assets/cache/crests")
        try:
            self._crest_cache_dir.mkdir(parents=True, exist_ok=True)
        except Exception:
            pass
        # Debug de slugs desactivado por defecto
        self._debug_slug = False
        # No descargar logos automáticamente; el usuario gestionará los archivos en assets/crests

        self.main_layout = QVBoxLayout()
        self.main_layout.setContentsMargins(0, 0, 0, 0)
        self.main_layout.setSpacing(0)

        self.content_layout = QHBoxLayout()
        self.sidebar_widget = self.create_left_panel()
        self.stack_layout = QStackedLayout()

        self.dashboard_page = self.create_dashboard_page()
        self.players_page = self.create_players_page()
        self.config_page = self.create_config_page()
        # Páginas dinámicas
        self.matches_page = QWidget()
        self.matches_layout = QVBoxLayout()
        self.matches_layout.setContentsMargins(16, 16, 16, 16)
        self.matches_layout.setSpacing(8)
        ph = QLabel("Cargando partidos…")
        ph.setStyleSheet("color:#cfd5db; padding:8px;")
        self.matches_layout.addWidget(ph)
        self.matches_layout.addStretch()
        self.matches_page.setLayout(self.matches_layout)
        self.match_detail_page = QWidget()

        self.stack_layout.addWidget(self.dashboard_page)
        self.stack_layout.addWidget(self.players_page)
        self.stack_layout.addWidget(self.config_page)
        self.stack_layout.addWidget(self.matches_page)
        self.stack_layout.addWidget(self.match_detail_page)

        self.content_layout.addWidget(self.sidebar_widget)
        self.content_layout.addLayout(self.stack_layout)

        '''self.main_layout.addWidget(self.sidebar_widget)
        self.main_layout.addLayout(self.stack_layout)
        self.setLayout(self.main_layout)'''
        self.main_layout.addLayout(self.content_layout)
        # Solo fondo sólido inicial - ultra rápido
        self._init_background()
        self.setLayout(self.main_layout)
        
        # Mostrar ventana inmediatamente
        self.showFullScreen()
        
        # Optimizar el carrusel para mejor rendimiento
        QTimer.singleShot(100, self._optimize_carousel_performance)

    def _optimize_carousel_performance(self):
        """Optimiza el rendimiento del carrusel después de la carga inicial."""
        if hasattr(self, 'carousel_timer') and self.carousel_timer is not None:
            # Usar configuración para la frecuencia de actualización
            self.carousel_timer.setInterval(get_config("carousel", "scroll_interval", 50))

    def create_sidebar(self):
        pass

    def expand_sidebar(self, expanded):
        pass

    def create_left_panel(self):
        panel = QFrame()
        panel.setFixedWidth(320)
        panel.setProperty("glassStrong", True)
        root = QVBoxLayout()
        root.setContentsMargins(16, 16, 16, 16)
        root.setSpacing(16)

        # Header eliminado (sin textos de bienvenida)
        head = QVBoxLayout()

        # Nav
        nav = QVBoxLayout()
        nav.setSpacing(6)

        btn_home = QPushButton(" Home")
        btn_home.setIcon(QIcon("assets/icons/cil-home.png"))
        btn_home.clicked.connect(lambda: self.stack_layout.setCurrentIndex(0))
        btn_home.setStyleSheet("text-align: left; padding: 8px 12px; border-radius:8px;")

        btn_players = QPushButton(" Players")
        btn_players.setIcon(QIcon("assets/icons/cil-people.png"))
        btn_players.clicked.connect(lambda: self.stack_layout.setCurrentIndex(1))
        btn_players.setStyleSheet("text-align: left; padding: 8px 12px; background-color: transparent; border-radius:8px;")

        btn_matches = QPushButton(" Matches")
        btn_matches.setIcon(QIcon("assets/icons/cil-list.png"))
        btn_matches.clicked.connect(self._open_matches_page)
        btn_matches.setStyleSheet("text-align: left; padding: 8px 12px; background-color: transparent; border-radius:8px;")

        btn_profile = QPushButton(" Profile")
        btn_profile.setIcon(QIcon("assets/icons/cil-user.png"))
        btn_profile.clicked.connect(lambda: self.stack_layout.setCurrentIndex(2))
        btn_profile.setStyleSheet("text-align: left; padding: 8px 12px; background-color: transparent; border-radius:8px;")

        nav.addWidget(btn_home)
        nav.addWidget(btn_players)
        nav.addWidget(btn_matches)

        # Assemble
        root.addLayout(head)
        root.addLayout(nav)
        root.addStretch()

        bottom = QVBoxLayout()
        div = QFrame(); div.setFixedHeight(1); div.setStyleSheet("background-color: rgba(255,255,255,0.14);")
        bottom.addWidget(div)
        bottom.addSpacing(8)
        bottom.addWidget(btn_profile)

        # Menú de perfil (migrado desde TopBar)
        self.profile_menu = QMenu()
        action_config = QAction(QIcon("assets/icons/cil-settings.png"), "Configuración", self)
        action_config.triggered.connect(lambda: self.stack_layout.setCurrentIndex(2))
        action_switch_user = QAction(QIcon("assets/icons/cil-user-transfer.png"), "Cambiar usuario", self)
        action_switch_user.triggered.connect(self._action_switch_user)
        action_logout = QAction(QIcon("assets/icons/cil-unfollow.png"), "Cerrar sesión", self)
        action_logout.triggered.connect(self._action_logout)
        self.profile_menu.addAction(action_config)
        self.profile_menu.addAction(action_switch_user)
        self.profile_menu.addAction(action_logout)
        btn_profile.clicked.connect(lambda: self._show_profile_menu(btn_profile))

        root.addLayout(bottom)
        panel.setLayout(root)
        return panel

    def create_dashboard_page(self):
        page = QWidget()
        layout = QVBoxLayout()
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(0)

        # Fila superior: botones por continente (carga diferida)
        QTimer.singleShot(0, lambda: self._load_continents_bar_async(layout))
        
        # Logo en overlay (carga diferida) - más pequeño y más arriba
        QTimer.singleShot(0, lambda: self._setup_logo_overlay(parent_widget=page,
                                 img_path="assets/images/Generated Image October 24, 2025 - 3_23PM.png",
                                 height=160,
                                 top_margin=0))

        # Carrusel con placeholder ultra-rápido (pegado al borde superior)
        self.carousel_box = QVBoxLayout()
        self.carousel_box.setContentsMargins(0, -16, 0, 0)
        self.carousel_box.setSpacing(0)
        layout.addLayout(self.carousel_box)

        # Placeholder ultra-rápido - solo texto
        ph_label = QLabel("⚽ Cargando competiciones...")
        ph_label.setStyleSheet("color:#cfd5db; padding:0px;")
        ph_label.setAlignment(Qt.AlignCenter)
        self.carousel_box.addWidget(ph_label)

        # Cargar datos inmediatamente después de mostrar la UI
        QTimer.singleShot(1, self._load_initial_data_async)
        layout.addSpacing(0)

        # Tarjetas estadísticas con valores por defecto (sin iconos pesados)
        stats_layout = QHBoxLayout()
        stats_layout.setSpacing(20)
        stats_layout.setAlignment(Qt.AlignCenter)
        card1 = self.create_stat_card_fast("👥", "Jugadores", 8)
        card2 = self.create_stat_card_fast("🏆", "Ligas", 0)
        card3 = self.create_stat_card_fast("⚽", "Goles", 12)
        stats_layout.addWidget(card1)
        stats_layout.addWidget(card2)
        stats_layout.addWidget(card3)
        layout.addLayout(stats_layout)
        layout.addStretch()
        
        # Guardar referencia a la tarjeta de ligas para actualizarla
        self.ligas_card = card2
        
        page.setLayout(layout)
        return page

    def _load_continents_bar_async(self, layout):
        """Carga la barra de continentes de forma asíncrona."""
        continents_bar = self._create_continents_bar()
        layout.insertLayout(0, continents_bar)

    def _create_continents_bar(self) -> QHBoxLayout:
        bar = QHBoxLayout()
        bar.setContentsMargins(16, 8, 16, 0)
        bar.setSpacing(18)

        # Definir 5 continentes (agrupando América en uno)
        continents = [
            ("África", "africa"),
            ("América", "americas"),
            ("Asia", "asia"),
            ("Europa", "europe"),
            ("Oceanía", "oceania"),
        ]

        for label, key in continents:
            btn = QPushButton(label)
            btn.setProperty("continent", True)
            btn.setCursor(Qt.PointingHandCursor)
            # Tipografía: mayúsculas y espaciado tipo CSS
            f = QFont("Arial")
            f.setCapitalization(QFont.AllUppercase)
            try:
                f.setLetterSpacing(QFont.AbsoluteSpacing, 3)
            except Exception:
                pass
            f.setPointSizeF(12.0)
            btn.setFont(f)
            # Estilo aproximado al CSS: color base semitransparente, hover verde con glow
            btn.setStyleSheet(
                """
                QPushButton[continent="true"] {
                    background-color: transparent;
                    border: none;
                    padding: 4px 6px;
                    color: rgba(255,255,255,0.6);
                }
                QPushButton[continent="true"]:hover {
                    color: #37FF8B;
                }
                QPushButton[continent="true"]:pressed {
                    color: #2ad676;
                }
                """
            )
            # Glow verde al hover (sombra difusa sin desplazamiento)
            try:
                glow = QGraphicsDropShadowEffect(self)
                glow.setOffset(0, 0)
                glow.setBlurRadius(0)
                glow.setColor(QColor("#37FF8B"))
                btn.setGraphicsEffect(glow)

                def _enter_event(e, eff=glow):
                    try:
                        eff.setBlurRadius(28)
                    except Exception:
                        pass
                    return QPushButton.enterEvent(btn, e)

                def _leave_event(e, eff=glow):
                    try:
                        eff.setBlurRadius(0)
                    except Exception:
                        pass
                    return QPushButton.leaveEvent(btn, e)

                btn.enterEvent = _enter_event
                btn.leaveEvent = _leave_event
            except Exception:
                pass

            # Placeholder: acciones al hacer clic (filtrar carrusel en el futuro)
            btn.clicked.connect(lambda _=False, k=key: self._on_continent_clicked(k))
            bar.addWidget(btn)

        bar.addStretch()
        return bar

    def _on_continent_clicked(self, key: str):
        # En el futuro: filtrar competiciones por continente. Por ahora, solo feedback minimalista.
        try:
            QMessageBox.information(self, "Continente", f"Seleccionaste: {key}")
        except Exception:
            pass

    def create_players_page(self):
        page = QWidget()
        layout = QVBoxLayout()
        title = QLabel(" Lista de jugadores:")
        title.setStyleSheet("font-weight: bold; font-size: 16px;")
        self.player_list = QListWidget()
        self.player_list.addItems([
            "Lionel Messi", "Cristiano Ronaldo", "Kylian Mbappé",
            "Erling Haaland", "Kevin De Bruyne", "Neymar Jr.",
            "Vinícius Jr.", "Luka Modrić"
        ])
        self.player_list.itemClicked.connect(self.show_player_details)
        layout.addWidget(title)
        layout.addWidget(self.player_list)
        page.setLayout(layout)
        return page

    def create_config_page(self):
        page = QWidget()
        layout = QVBoxLayout()
        label = QLabel("⚙️ Configuración (en desarrollo)")
        label.setAlignment(Qt.AlignCenter)
        label.setStyleSheet("font-size: 16px;")
        layout.addStretch()
        layout.addWidget(label)
        layout.addStretch()
        page.setLayout(layout)
        return page

    def show_player_details(self, item):
        QMessageBox.information(self, "Jugador seleccionado", f"Seleccionaste a {item.text()}")

    def create_stat_card(self, icon_name, title, value):
        from qtawesome import icon

        card = QFrame()
        card.setFixedSize(240, 120)
        card.setProperty("glass", True)

        layout = QVBoxLayout()
        layout.setAlignment(Qt.AlignCenter)

        icon_label = QLabel()
        icon_label.setPixmap(icon(icon_name, color="#e5e7eb").pixmap(20, 20))
        icon_label.setAlignment(Qt.AlignCenter)

        title_label = QLabel(title)
        title_label.setStyleSheet("font-size: 12px; color: #d1d5db;")
        title_label.setAlignment(Qt.AlignCenter)

        value_label = QLabel(str(value))
        value_label.setStyleSheet("font-size: 22px; font-weight: 700;")
        value_label.setAlignment(Qt.AlignCenter)

        layout.addWidget(icon_label)
        layout.addWidget(value_label)
        layout.addWidget(title_label)

        card.setLayout(layout)
        return card

    def create_stat_card_fast(self, icon_text, title, value):
        """Crea una tarjeta estadística rápida usando emojis en lugar de iconos pesados."""
        card = QFrame()
        card.setFixedSize(240, 120)
        card.setProperty("glass", True)

        layout = QVBoxLayout()
        layout.setAlignment(Qt.AlignCenter)

        icon_label = QLabel(icon_text)
        icon_label.setStyleSheet("font-size: 24px;")
        icon_label.setAlignment(Qt.AlignCenter)

        title_label = QLabel(title)
        title_label.setStyleSheet("font-size: 12px; color: #d1d5db;")
        title_label.setAlignment(Qt.AlignCenter)

        value_label = QLabel(str(value))
        value_label.setStyleSheet("font-size: 22px; font-weight: 700;")
        value_label.setAlignment(Qt.AlignCenter)

        layout.addWidget(icon_label)
        layout.addWidget(value_label)
        layout.addWidget(title_label)

        card.setLayout(layout)
        return card

    def create_grouped_by_country(self, competitions: list):
        # Agrupa competiciones por país y pinta secciones, cada sección es una fila horizontal scrolleable
        from collections import defaultdict
        groups = defaultdict(list)
        for c in competitions or []:
            country = c.get("country_name") or "International"
            groups[country].append(c)
        # Ordenar países alfabéticamente
        countries = sorted(groups.keys(), key=lambda x: (x is None, str(x).lower()))

        container = QWidget()
        root = QVBoxLayout()
        root.setContentsMargins(0, 0, 0, 0)
        root.setSpacing(8)

        for country in countries:
            # Encabezado de país
            hdr = QLabel(str(country))
            hdr.setStyleSheet("font-weight: 700; color: #d1d5db; padding: 2px 4px;")
            root.addWidget(hdr)

            # Fila scrolleable con tarjetas
            scroll = QScrollArea()
            scroll.setWidgetResizable(True)
            scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
            scroll.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
            vp = QWidget()
            h = QHBoxLayout()
            h.setContentsMargins(0, 0, 0, 0)
            h.setSpacing(6)
            for comp in groups[country]:
                h.addWidget(self.create_competition_card(comp))
            h.addStretch()
            vp.setLayout(h)
            scroll.setWidget(vp)
            root.addWidget(scroll)

        container.setLayout(root)
        return container

    # ---------- Fondo con imagen + blur + overlay de color ----------
    def _init_background(self):
        self.setAutoFillBackground(True)
        # Cargar imagen con múltiples rutas de fallback
        self.bg_pixmap = QPixmap()
        for path in ("assets/images/22432.jpg", "assets/backgrounds/stadium.jpg", "assets/images/stadium.jpg"):
            try:
                pm = QPixmap(path)
                if not pm.isNull():
                    self.bg_pixmap = pm
                    break
            except Exception:
                pass
        # Arranque instantáneo: fondo sólido para evitar bloqueos iniciales
        try:
            self._set_solid_background(QColor(10, 12, 16))
        except Exception:
            pass
        # Pintado diferido del fondo: primero rápido (baja resolución), luego alta calidad
        QTimer.singleShot(get_config("background", "fast_load_delay", 0), self._update_background_fast)
        QTimer.singleShot(get_config("background", "quality_load_delay", 100), self._update_background)

    def _update_background(self):
        if not getattr(self, 'bg_pixmap', QPixmap()).isNull():
            wnd = self.size()
            if self._bg_cache_size != wnd:
                scaled = self.bg_pixmap.scaled(wnd, Qt.KeepAspectRatioByExpanding, Qt.SmoothTransformation)
                blurred = self._blur_pixmap(scaled, self.blur_radius)
                canvas = QPixmap(wnd)
                canvas.fill(Qt.black)
                p = QPainter(canvas)
                x = (wnd.width() - blurred.width()) // 2
                y = (wnd.height() - blurred.height()) // 2
                p.drawPixmap(x, y, blurred)
                # Overlay degradado sutil azul/violeta para realzar vidrio
                grad_overlay = QImage(wnd, QImage.Format_ARGB32_Premultiplied)
                grad_overlay.fill(Qt.transparent)
                p2 = QPainter(grad_overlay)
                from PySide6.QtGui import QLinearGradient
                g = QLinearGradient(0, 0, wnd.width(), wnd.height())
                g.setColorAt(0.0, QColor(29, 111, 242, 70))
                g.setColorAt(1.0, QColor(155, 81, 224, 50))
                p2.fillRect(0, 0, wnd.width(), wnd.height(), g)
                p2.end()
                p.drawImage(0, 0, grad_overlay)
                p.end()
                pal = self.palette()
                pal.setBrush(QPalette.Window, QBrush(canvas))
                self.setPalette(pal)
                self._bg_cache_pixmap = canvas
                self._bg_cache_size = wnd
            else:
                pal = self.palette()
                pal.setBrush(QPalette.Window, QBrush(self._bg_cache_pixmap))
                self.setPalette(pal)

    def _update_background_fast(self):
        # Versión rápida: reduce resolución antes del blur y reescala, para liberar el arranque
        if not getattr(self, 'bg_pixmap', QPixmap()).isNull():
            wnd = self.size()
            if wnd.width() <= 0 or wnd.height() <= 0:
                return
            # Escalado previo a menor tamaño para reducir costo del blur
            target = QSize(max(1, wnd.width() // 3), max(1, wnd.height() // 3))
            scaled_small = self.bg_pixmap.scaled(target, Qt.KeepAspectRatioByExpanding, Qt.SmoothTransformation)
            blurred_small = self._blur_pixmap(scaled_small, max(2, self.blur_radius // 2))
            # Reescalar al tamaño de ventana
            blurred = blurred_small.scaled(wnd, Qt.KeepAspectRatioByExpanding, Qt.SmoothTransformation)
            canvas = QPixmap(wnd)
            canvas.fill(Qt.black)
            p = QPainter(canvas)
            x = (wnd.width() - blurred.width()) // 2
            y = (wnd.height() - blurred.height()) // 2
            p.drawPixmap(x, y, blurred)
            # Overlay más ligero para versión rápida
            grad_overlay = QImage(wnd, QImage.Format_ARGB32_Premultiplied)
            grad_overlay.fill(Qt.transparent)
            p2 = QPainter(grad_overlay)
            from PySide6.QtGui import QLinearGradient
            g = QLinearGradient(0, 0, wnd.width(), wnd.height())
            g.setColorAt(0.0, QColor(29, 111, 242, 50))
            g.setColorAt(1.0, QColor(155, 81, 224, 35))
            p2.fillRect(0, 0, wnd.width(), wnd.height(), g)
            p2.end()
            p.drawImage(0, 0, grad_overlay)
            p.end()
            pal = self.palette()
            pal.setBrush(QPalette.Window, QBrush(canvas))
            self.setPalette(pal)

    def _set_solid_background(self, color: QColor):
        # Fija un color sólido como fondo inmediato (cero coste de blur)
        canvas = QPixmap(max(1, self.width()), max(1, self.height()))
        try:
            canvas.fill(color)
        except Exception:
            canvas.fill(Qt.black)
        pal = self.palette()
        pal.setBrush(QPalette.Window, QBrush(canvas))
        self.setPalette(pal)

    def _blur_pixmap(self, pix: QPixmap, radius: int) -> QPixmap:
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

    def _fit_pixmap_to_box(self, src: QPixmap, box_size: QSize, margin: int = 2) -> QPixmap:
        # Devuelve un QPixmap del tamaño exacto de la caja, con el logo centrado sin deformar
        w, h = max(1, box_size.width()), max(1, box_size.height())
        canvas = QPixmap(w, h)
        canvas.fill(Qt.transparent)
        if src.isNull():
            return canvas
        target = QSize(max(1, w - 2 * margin), max(1, h - 2 * margin))
        scaled = src.scaled(target, Qt.KeepAspectRatio, Qt.SmoothTransformation)
        x = (w - scaled.width()) // 2
        y = (h - scaled.height()) // 2
        p = QPainter(canvas)
        try:
            p.drawPixmap(x, y, scaled)
        finally:
            p.end()
        return canvas

    def _ensure_default_crests(self):
        base = Path("assets/crests")
        # No priorizar archivos "oficiales"; usar el que el usuario coloque (se elegirá el de mayor tamaño)
        try:
            base.mkdir(parents=True, exist_ok=True)
        except Exception:
            return
        defs = [
            ("uefa_champions_league.png", "UCL", QColor(24, 64, 196), QColor(255, 255, 255)),
            ("premier_league.png", "PL", QColor(112, 25, 230), QColor(255, 255, 255)),
            ("uefa_europa_league.png", "UEL", QColor(212, 93, 0), QColor(255, 255, 255)),
            ("uefa_conference_league.png", "UECL", QColor(0, 140, 114), QColor(255, 255, 255)),
            ("laliga.png", "LaLiga", QColor(220, 38, 38), QColor(255, 255, 255)),
            ("bundesliga.png", "BUND", QColor(239, 68, 68), QColor(255, 255, 255)),
            ("serie_a.png", "SERIE A", QColor(0, 122, 204), QColor(255, 255, 255)),
            ("ligue1.png", "L1", QColor(33, 33, 33), QColor(255, 255, 0)),
            ("uefa_euro.png", "EURO", QColor(0, 153, 255), QColor(255, 255, 255)),
            ("copa_america.png", "CA", QColor(0, 96, 170), QColor(255, 255, 255)),
            ("world_cup.png", "WC", QColor(40, 167, 69), QColor(255, 255, 255)),
            ("u20_world_cup.png", "U20", QColor(56, 189, 248), QColor(17, 24, 39)),
            ("u17_world_cup.png", "U17", QColor(96, 165, 250), QColor(17, 24, 39)),
            ("womens_world_cup.png", "WWC", QColor(236, 72, 153), QColor(255, 255, 255)),
            ("libertadores.png", "LIB", QColor(139, 92, 246), QColor(255, 255, 255)),
            ("sudamericana.png", "SUD", QColor(59, 130, 246), QColor(255, 255, 255)),
            ("mls.png", "MLS", QColor(31, 41, 55), QColor(255, 255, 255)),
            ("liga_mx.png", "LIGA MX", QColor(34, 197, 94), QColor(17, 24, 39)),
            ("eredivisie.png", "ERED", QColor(30, 64, 175), QColor(255, 255, 255)),
            ("primeira_liga.png", "LIGA PT", QColor(79, 70, 229), QColor(255, 255, 255)),
            ("brasileirao.png", "BRA", QColor(16, 185, 129), QColor(17, 24, 39)),
        ]
        for fname, text, bg, fg in defs:
            path = base / fname
            if path.exists():
                continue
            img = QImage(200, 200, QImage.Format_ARGB32)
            img.fill(bg)
            p = QPainter(img)
            try:
                p.setPen(fg)
                f = QFont("Arial", 90, QFont.Black)
                p.setFont(f)
                p.drawText(0, 0, img.width(), img.height(), Qt.AlignCenter, text)
            finally:
                p.end()
            img.save(str(path), "PNG")

    def _download_official_crests(self):
        base = Path("assets/crests")
        try:
            base.mkdir(parents=True, exist_ok=True)
        except Exception:
            return
        # Mapa de slugs a URLs PNG (miniaturas de Wikipedia/Commons en formato PNG)
        urls = {
            "uefa_champions_league": "https://upload.wikimedia.org/wikipedia/en/thumb/f/f4/UEFA_Champions_League_logo_2.svg/320px-UEFA_Champions_League_logo_2.svg.png",
            "premier_league": "https://upload.wikimedia.org/wikipedia/en/thumb/f/f2/Premier_League_Logo.svg/320px-Premier_League_Logo.svg.png",
            "laliga": "https://upload.wikimedia.org/wikipedia/en/thumb/1/13/LaLiga_logo_2023.svg/320px-LaLiga_logo_2023.svg.png",
            "bundesliga": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/Bundesliga_logo_%282017%29.svg/320px-Bundesliga_logo_%282017%29.svg.png",
            "serie_a": "https://upload.wikimedia.org/wikipedia/en/thumb/e/e1/Serie_A_logo_%282019%29.svg/320px-Serie_A_logo_%282019%29.svg.png",
            "ligue1": "https://upload.wikimedia.org/wikipedia/en/thumb/5/5e/Ligue1_Uber_Eats_logo.svg/320px-Ligue1_Uber_Eats_logo.svg.png",
            "uefa_euro": "https://upload.wikimedia.org/wikipedia/en/thumb/4/4e/UEFA_Euro_2024_logo.svg/320px-UEFA_Euro_2024_logo.svg.png",
            "copa_america": "https://upload.wikimedia.org/wikipedia/en/thumb/f/f5/Copa_Am%C3%A9rica_logo_without_sponsors.svg/320px-Copa_Am%C3%A9rica_logo_without_sponsors.svg.png",
            "world_cup": "https://upload.wikimedia.org/wikipedia/commons/thumb/6/6d/FIFA_World_Cup_Trophy.png/320px-FIFA_World_Cup_Trophy.png",
            "womens_world_cup": "https://upload.wikimedia.org/wikipedia/en/thumb/3/32/FIFA_Women%27s_World_Cup_2023_logo.svg/320px-FIFA_Women%27s_World_Cup_2023_logo.svg.png",
            "u20_world_cup": "https://upload.wikimedia.org/wikipedia/en/thumb/8/8a/FIFA_U-20_World_Cup_logo.svg/320px-FIFA_U-20_World_Cup_logo.svg.png",
            "u17_world_cup": "https://upload.wikimedia.org/wikipedia/en/thumb/9/9a/FIFA_U-17_World_Cup_logo.svg/320px-FIFA_U-17_World_Cup_logo.svg.png",
            "uefa_europa_league": "https://upload.wikimedia.org/wikipedia/en/thumb/0/03/UEFA_Europa_League_logo.svg/320px-UEFA_Europa_League_logo.svg.png",
            "uefa_conference_league": "https://upload.wikimedia.org/wikipedia/en/thumb/7/74/UEFA_Europa_Conference_League_logo.svg/320px-UEFA_Europa_Conference_League_logo.svg.png",
            "libertadores": "https://upload.wikimedia.org/wikipedia/en/thumb/c/cd/CONMEBOL_Libertadores_logo.svg/320px-CONMEBOL_Libertadores_logo.svg.png",
            "sudamericana": "https://upload.wikimedia.org/wikipedia/en/thumb/3/30/Copa_Sudamericana_logo.svg/320px-Copa_Sudamericana_logo.svg.png",
            "mls": "https://upload.wikimedia.org/wikipedia/en/thumb/7/76/Major_League_Soccer_logo.svg/320px-Major_League_Soccer_logo.svg.png",
            "liga_mx": "https://upload.wikimedia.org/wikipedia/en/thumb/c/c1/Liga_MX_logo.svg/320px-Liga_MX_logo.svg.png",
            "eredivisie": "https://upload.wikimedia.org/wikipedia/en/thumb/5/5c/Eredivisie_logo.svg/320px-Eredivisie_logo.svg.png",
            "primeira_liga": "https://upload.wikimedia.org/wikipedia/en/thumb/b/b3/Liga_Portugal_logo.svg/320px-Liga_Portugal_logo.svg.png",
            "brasileirao": "https://upload.wikimedia.org/wikipedia/en/thumb/5/5a/Campeonato_Brasileiro_S%C3%A9rie_A_logo.svg/320px-Campeonato_Brasileiro_S%C3%A9rie_A_logo.svg.png",
        }
        headers = {"User-Agent": "Mozilla/5.0"}
        for slug, url in urls.items():
            dst = base / f"{slug}.png"
            try:
                r = requests.get(url, headers=headers, timeout=8)
                if r.status_code == 200 and r.content:
                    with open(dst, "wb") as f:
                        f.write(r.content)
                    if getattr(self, '_debug_slug', False):
                        print(f"[download] '{slug}' <- {url} -> '{dst}'")
            except Exception:
                continue

    # ----- Logo overlay helpers -----
    def _setup_logo_overlay(self, parent_widget: QWidget, img_path: str, height: int = 180, top_margin: int = 16):
        # Crea un QLabel superpuesto para el logo sin interferir con el carrusel
        self.logo_label = QLabel(parent_widget)
        self.logo_label.setAttribute(Qt.WA_TransparentForMouseEvents, True)
        pix = self._load_logo_pixmap(img_path)
        if pix.isNull():
            pix = QPixmap(img_path)
        if not pix.isNull():
            pix = pix.scaledToHeight(height, Qt.SmoothTransformation)
            self.logo_label.setPixmap(pix)
        self._logo_top_margin = top_margin
        self._position_logo(parent_widget)

    def resizeEvent(self, event):
        self._update_background()
        try:
            # Reposicionar logo overlay al cambiar tamaño
            if hasattr(self, 'dashboard_page') and self.dashboard_page is not None:
                self._position_logo(self.dashboard_page)
        except Exception:
            pass
        return super().resizeEvent(event)

    def create_competitions_carousel(self, competitions):
        container = QWidget()
        v = QVBoxLayout()
        v.setContentsMargins(0, -4, 0, 0)
        v.setSpacing(0)

        # Sin botones de navegación para un look más limpio

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        scroll.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        viewport = QWidget()
        h = QHBoxLayout()
        h.setContentsMargins(0, 0, 0, 0)
        h.setSpacing(6)

        # Repetir elementos para que el carrusel se sienta lleno y animado (optimizado)
        base = list(competitions or [])
        items = []
        if base:
            # Usar configuraciones para mejor rendimiento
            max_items = get_config("carousel", "max_items", 48)
            repetition_factor = get_config("carousel", "repetition_factor", 2)
            target_len = max(12, len(base) * repetition_factor)
            while len(items) < min(max_items, target_len):
                items.extend(base)
        for comp in items:
            h.addWidget(self.create_competition_card(comp))
        h.addStretch()

        viewport.setLayout(h)
        scroll.setWidget(viewport)

        # Desplazamiento solo automático y por hover (sin botones)

        # Auto-scroll infinito con QTimer
        timer = QTimer(scroll)
        timer.setInterval(get_config("carousel", "scroll_interval", 50))

        def tick():
            bar = scroll.horizontalScrollBar()
            if bar.maximum() <= 0:
                return
            val = bar.value() + 1
            if val >= bar.maximum():
                bar.setValue(0)
            else:
                bar.setValue(val)
        timer.timeout.connect(tick)
        timer.start()
        self.carousel_timer = timer
        self.carousel_scroll = scroll

        # Pausa al pasar el mouse
        def _enter(e):
            timer.stop()
            return QScrollArea.enterEvent(scroll, e)

        def _leave(e):
            timer.start()
            return QScrollArea.leaveEvent(scroll, e)

        scroll.enterEvent = _enter
        scroll.leaveEvent = _leave

        # v.addLayout(controls)  # Eliminado
        v.addWidget(scroll)
        container.setLayout(v)
        return container

    def create_competitions_carousel_fast(self, competitions):
        """Crea un carrusel rápido con menos elementos y sin efectos pesados."""
        container = QWidget()
        v = QVBoxLayout()
        v.setContentsMargins(0, -4, 0, 0)
        v.setSpacing(0)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        scroll.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        viewport = QWidget()
        h = QHBoxLayout()
        h.setContentsMargins(0, 0, 0, 0)
        h.setSpacing(6)

        # Solo elementos básicos sin repetición para velocidad
        for comp in competitions:
            h.addWidget(self.create_competition_card_fast(comp))
        h.addStretch()

        viewport.setLayout(h)
        scroll.setWidget(viewport)

        # Auto-scroll más lento para mejor rendimiento
        timer = QTimer(scroll)
        timer.setInterval(80)  # Más lento

        def tick():
            bar = scroll.horizontalScrollBar()
            if bar.maximum() <= 0:
                return
            val = bar.value() + 1
            if val >= bar.maximum():
                bar.setValue(0)
            else:
                bar.setValue(val)
        timer.timeout.connect(tick)
        timer.start()
        self.carousel_timer = timer
        self.carousel_scroll = scroll

        # Pausa al pasar el mouse
        def _enter(e):
            timer.stop()
            return QScrollArea.enterEvent(scroll, e)

        def _leave(e):
            timer.start()
            return QScrollArea.leaveEvent(scroll, e)

        scroll.enterEvent = _enter
        scroll.leaveEvent = _leave

        v.addWidget(scroll)
        container.setLayout(v)
        return container

    def _latest_season_per_competition(self, competitions: list) -> list:
        latest = {}
        for c in competitions or []:
            cid = c.get("competition_id")
            sid = c.get("season_id", 0)
            if cid is None:
                continue
            prev = latest.get(cid)
            if not prev or sid > prev.get("season_id", 0):
                latest[cid] = c
        # Ordenar por season_id desc para mostrar lo más reciente primero
        return sorted(latest.values(), key=lambda x: x.get("season_id", 0), reverse=True)

    def _season_year_start(self, season_name: str) -> int:
        s = (season_name or "").strip()
        # formatos: "2022/2023" o "2023"
        import re
        m = re.search(r"(\d{4})", s)
        try:
            return int(m.group(1)) if m else 0
        except Exception:
            return 0

    def _filter_relevant_competitions(self, competitions: list) -> list:
        if not competitions:
            return []
        keywords = [
            "world cup", "champions league", "premier league", "la liga",
            "bundesliga", "serie a", "ligue 1", "copa america", "uefa euro"
        ]
        out = []
        for c in competitions:
            name = (c.get("competition_name") or "").lower()
            season = c.get("season_name") or ""
            if self._season_year_start(season) < 2020:
                continue
            if any(k in name for k in keywords):
                out.append(c)
        # fallback: si quedara vacío, devuelve recientes desde 2020
        out = out or [c for c in competitions if self._season_year_start(c.get("season_name") or "") >= 2020]
        # Ordenar: más reciente primero y luego por nombre
        def sort_key(c):
            year = self._season_year_start(c.get("season_name") or "")
            name = (c.get("competition_name") or "").lower()
            return (-year, name)
        return sorted(out, key=sort_key)

    def create_competition_card(self, comp):
        name = comp.get("competition_name", "")
        country = comp.get("country_name", "")
        season = comp.get("season_name", "")
        comp_id = comp.get("competition_id")
        season_id = comp.get("season_id")

        card = QFrame()
        card.setFixedSize(90, 120)
        card.setProperty("glass", True)
        outer = QVBoxLayout()
        outer.setContentsMargins(4, 4, 4, 4)
        outer.setSpacing(3)

        cover = QLabel()
        cover.setFixedSize(82, 50)
        cover.setAlignment(Qt.AlignCenter)
        cover.setStyleSheet("border: none; border-radius: 6px; background-color: rgba(0,0,0,0);")
        
        # Mostrar placeholder inmediato
        try:
            ph = QPixmap("assets/images/22432.jpg")
            if not ph.isNull():
                cover.setPixmap(self._fit_pixmap_to_box(ph, QSize(82, 50), margin=3))
                cover.setScaledContents(False)
        except Exception:
            pass
        key = (name, 82, 50)
        pix = self._image_cache.get(key)
        if pix is None or pix.isNull():
            pix = self._get_competition_pixmap(name, QSize(82, 50))
        if not pix.isNull():
            cover.setPixmap(pix)
            cover.setScaledContents(False)
        outer.addWidget(cover)

        title = QLabel(name)
        title.setStyleSheet("font-size: 10px; font-weight: 700;")
        subtitle = QLabel(f"{country}\n{season}")
        subtitle.setStyleSheet("color: #9ca3af; font-size: 9px;")

        outer.addWidget(title)
        outer.addWidget(subtitle)
        outer.addStretch()

        # Tooltip simple
        cover.setToolTip("Escudo de la competición")
        # Hacer la tarjeta completa clickeable
        if comp_id is not None and season_id is not None:
            # Navegar a la página de partidos dentro del dashboard
            def open_matches(_=None, cid=comp_id, sid=season_id, title=name):
                self._show_matches_page(cid, sid, title)
            card.mousePressEvent = lambda e: open_matches()
            # Tooltip y cursor de mano
            from PySide6.QtGui import QCursor
            card.setToolTip(f"{name} — {country} {season}")
            card.setCursor(QCursor(Qt.PointingHandCursor))
        

        card.setLayout(outer)
        return card

    def create_competition_card_fast(self, comp):
        """Crea una tarjeta de competición rápida sin imágenes pesadas."""
        name = comp.get("competition_name", "")
        country = comp.get("country_name", "")
        season = comp.get("season_name", "")
        comp_id = comp.get("competition_id")
        season_id = comp.get("season_id")

        card = QFrame()
        card.setFixedSize(90, 120)
        card.setProperty("glass", True)
        outer = QVBoxLayout()
        outer.setContentsMargins(4, 4, 4, 4)
        outer.setSpacing(3)

        # Solo texto - sin imágenes para velocidad
        cover = QLabel("⚽")
        cover.setFixedSize(82, 50)
        cover.setAlignment(Qt.AlignCenter)
        cover.setStyleSheet("font-size: 28px; color: #9ca3af;")
        outer.addWidget(cover)

        title = QLabel(name)
        title.setStyleSheet("font-size: 10px; font-weight: 700;")
        subtitle = QLabel(f"{country}\n{season}")
        subtitle.setStyleSheet("color: #9ca3af; font-size: 9px;")

        outer.addWidget(title)
        outer.addWidget(subtitle)
        outer.addStretch()

        # Hacer la tarjeta completa clickeable
        if comp_id is not None and season_id is not None:
            def open_matches(_=None, cid=comp_id, sid=season_id, title=name):
                self._show_matches_page(cid, sid, title)
            card.mousePressEvent = lambda e: open_matches()
            card.setToolTip(f"{name} — {country} {season}")
            from PySide6.QtGui import QCursor
            card.setCursor(QCursor(Qt.PointingHandCursor))

        card.setLayout(outer)
        return card

    def _show_matches_page(self, competition_id: int, season_id: int, title: str):
        from PySide6.QtWidgets import QVBoxLayout, QListWidget, QPushButton, QLabel
        w = QWidget()
        v = QVBoxLayout(w)
        v.setContentsMargins(16, 16, 16, 16)
        v.setSpacing(12)
        # Header
        hdr = QHBoxLayout()
        btn_back = QPushButton("← Volver")
        btn_back.clicked.connect(lambda: self.stack_layout.setCurrentWidget(self.dashboard_page))
        lbl = QLabel(f"Partidos — {title}")
        lbl.setStyleSheet("font-size:16px; font-weight:700;")
        hdr.addWidget(btn_back)
        hdr.addStretch()
        hdr.addWidget(lbl)
        hdr.addStretch()
        v.addLayout(hdr)

        lst = QListWidget()
        v.addWidget(lst)
        # Cargar fixtures por liga desde Sportmonks
        lst.addItem("Cargando partidos (Sportmonks)…")
        def _finish(payload, err):
            lst.clear()
            # Si venimos de una tarjeta estática (IDs 10000+), usar fixtures generales
            is_static = isinstance(competition_id, int) and competition_id >= 10000
            if is_static:
                from sportmonks_api import get_fixtures_any
                try:
                    payload = get_fixtures_any()
                except Exception as e:
                    lst.addItem(f"Sin datos disponibles ({e})")
                    return
            if err is not None or not isinstance(payload, dict):
                lst.addItem("Sin datos disponibles")
                return
            fixtures = payload.get("data") or []
            from PySide6.QtWidgets import QListWidgetItem
            from datetime import datetime
            def parse_dt(s):
                try:
                    return datetime.fromisoformat((s or "").replace("Z",""))
                except Exception:
                    return datetime.min
            # En tarjetas estáticas, hacer un filtro por nombre aproximado
            items = fixtures
            if is_static and title:
                t = title.lower()
                filt = []
                for f in fixtures:
                    lg = f.get("league") or {}
                    lname = (lg.get("name") if isinstance(lg, dict) else "") or ""
                    if lname and t in lname.lower():
                        filt.append(f)
                if filt:
                    items = filt
            items_sorted = sorted(items, key=lambda x: parse_dt(x.get("starting_at")), reverse=True)[:30]
            if not items_sorted:
                lst.addItem("Sin datos disponibles")
                return
            for f in items_sorted:
                name = f.get("name") or ""
                start = f.get("starting_at") or ""
                it = QListWidgetItem(f"{start} — {name}")
                it.setData(Qt.UserRole, f)
                lst.addItem(it)
        # Si el ID es estático, no llames por liga; el finish hará get_fixtures_any
        job = _ApiRunnable(get_league_fixtures, competition_id) if not (isinstance(competition_id, int) and competition_id >= 10000) else _ApiRunnable(lambda: {"data": []})
        job.signals.finished.connect(_finish)
        self.threadpool.start(job)

        lst.itemClicked.connect(self._on_match_item_clicked)
        self.matches_page = w
        self.stack_layout.insertWidget(3, self.matches_page)
        self.stack_layout.setCurrentWidget(self.matches_page)

    def _on_match_item_clicked(self, it):
        try:
            m = it.data(Qt.UserRole)
        except Exception:
            return
        if not isinstance(m, dict):
            return
        self._show_match_detail_page(m)

    def _show_match_detail_page(self, match: dict):
        from PySide6.QtWidgets import QVBoxLayout, QLabel, QPushButton, QHBoxLayout, QListWidget, QCheckBox
        if not isinstance(match, dict):
            return
        w = QWidget()
        v = QVBoxLayout(w)
        v.setContentsMargins(16, 16, 16, 16)
        v.setSpacing(12)
        # Detectar si es un objeto de StatsBomb (tiene match_id) o de Sportmonks (fixtures)
        is_statsbomb = "match_id" in match
        if is_statsbomb:
            home = match.get("home_team", {}).get("home_team_name", "")
            away = match.get("away_team", {}).get("away_team_name", "")
            date = match.get("match_date", "")
            hscore = match.get("home_score", "-")
            ascore = match.get("away_score", "-")
            match_id = match.get("match_id")
        else:
            # Sportmonks
            name = match.get("name") or "Partido"
            date = match.get("starting_at", "")
            home = ""
            away = ""
            hscore = "-"
            ascore = "-"
            match_id = None

        # Header con volver
        hdr = QHBoxLayout()
        btn_back = QPushButton("← Volver")
        btn_back.clicked.connect(lambda: self.stack_layout.setCurrentWidget(self.matches_page))
        if is_statsbomb:
            title_text = f"{home} {hscore} - {ascore} {away}"
        else:
            title_text = name
        title = QLabel(title_text)
        title.setStyleSheet("font-size:18px; font-weight:800;")
        hdr.addWidget(btn_back)
        hdr.addStretch()
        hdr.addWidget(title)
        hdr.addStretch()
        v.addLayout(hdr)

        v.addWidget(QLabel(f"Fecha: {date}"))
        if is_statsbomb:
            v.addWidget(QLabel(f"{home} vs {away}"))
            v.addWidget(QLabel(f"Marcador: {hscore} - {ascore}"))
        else:
            # Información básica para Sportmonks (sin eventos)
            lg = match.get("league") or {}
            lg_name = lg.get("name") if isinstance(lg, dict) else ""
            if lg_name:
                v.addWidget(QLabel(f"Competición: {lg_name}"))

        # Eventos + filtros (deshabilitado en modo Sportmonks-only)
        lst = QListWidget()
        v.addWidget(lst)
        self._events_cache = []

        filters = QHBoxLayout()
        chk_goals = QCheckBox("Goles"); chk_goals.setChecked(True)
        chk_cards = QCheckBox("Tarjetas"); chk_cards.setChecked(True)
        chk_subs = QCheckBox("Sustituciones"); chk_subs.setChecked(False)
        filters.addWidget(chk_goals)
        filters.addWidget(chk_cards)
        filters.addWidget(chk_subs)
        filters.addStretch()
        v.addLayout(filters)

        def apply_filters():
            lst.clear()
            if not self._events_cache:
                lst.addItem("Sin eventos disponibles")
                return
            allowed = set()
            if chk_goals.isChecked():
                allowed.add("Goal")
            if chk_cards.isChecked():
                allowed.update(["Yellow Card", "Red Card"])
            if chk_subs.isChecked():
                allowed.add("Substitution")
            for ev in self._events_cache:
                t = ev.get("type", {}).get("name")
                if t not in allowed:
                    continue
                minute = ev.get("minute", 0)
                sec = ev.get("second", 0)
                player = ev.get("player", {}).get("name", "")
                team = ev.get("team", {}).get("name", "")
                extra = ""
                if t == "Goal":
                    extra = ev.get("shot", {}).get("outcome", {}).get("name", "")
                elif t == "Substitution":
                    repl = ev.get("substitution", {}).get("replacement", {}).get("name", "")
                    extra = f"entra {repl}"
                lst.addItem(f"{minute:02d}:{sec:02d} {team} — {player} — {t} {extra}")

        if is_statsbomb:
            chk_goals.stateChanged.connect(apply_filters)
            chk_cards.stateChanged.connect(apply_filters)
            chk_subs.stateChanged.connect(apply_filters)
            apply_filters()
        else:
            # Si es Sportmonks, no hay eventos; mostrar mensaje
            lst.addItem("Eventos no disponibles para esta fuente de datos")

        # Acciones
        actions = QHBoxLayout()
        btn_open_json = QPushButton("Abrir JSON")
        if is_statsbomb and match_id is not None:
            events_url = f"https://raw.githubusercontent.com/statsbomb/open-data/master/data/events/{match_id}.json"
            btn_open_json.clicked.connect(lambda _, u=events_url: QDesktopServices.openUrl(QUrl(u)))
        else:
            # Mostrar el JSON del objeto Sportmonks
            import json as _json
            btn_open_json.clicked.connect(lambda _, payload=match: self._open_temp_json(_json.dumps(payload, ensure_ascii=False, indent=2)))
        actions.addWidget(btn_open_json)
        actions.addStretch()
        v.addLayout(actions)

        self.match_detail_page = w
        self.stack_layout.insertWidget(4, self.match_detail_page)
        self.stack_layout.setCurrentWidget(self.match_detail_page)

    # ---------- Imagen por competición (cacheada) ----------
    def _get_competition_pixmap(self, name: str, size) -> QPixmap:
        key = (name, size.width(), size.height())
        if key in self._image_cache:
            return self._image_cache[key]
        path = self._map_competition_to_image_path(name)
        # Cache en disco de la versión escalada para arranques futuros
        fname = (name or "").lower().replace(" ", "_") or "crest"
        cache_path = self._crest_cache_dir / f"{fname}_{size.width()}x{size.height()}.png"
        pix = QPixmap()
        try:
            import os
            src_mtime = os.path.getmtime(path) if Path(path).exists() else 0
            cache_mtime = os.path.getmtime(cache_path) if cache_path.exists() else -1
        except Exception:
            src_mtime = 0
            cache_mtime = -1

        if cache_path.exists() and cache_mtime >= src_mtime:
            pix.load(str(cache_path))
        else:
            src = QPixmap(path)
            if not src.isNull():
                pix = self._fit_pixmap_to_box(src, size, margin=4)
                try:
                    if not pix.isNull():
                        pix.save(str(cache_path), "PNG")
                except Exception:
                    pass
        self._image_cache[key] = pix
        return pix

    def _map_competition_to_image_path(self, name: str) -> str:
        # Genera un slug desde el nombre y busca el archivo en assets/crests con extensiones comunes
        import re
        n = (name or "").strip().lower()
        # Eliminar prefijos comunes
        n = n.replace("uefa ", "").replace("conmebol ", "").replace("fifa ", "")
        # Normalizar puntuación y espacios: solo a-z0-9 y _
        slug = re.sub(r"[^a-z0-9]+", "_", n).strip("_")
        # Reducciones por palabra clave (maneja 1._bundesliga, etc.)
        if "bundesliga" in slug or "bundes_liga" in slug:
            slug = "bundesliga"
        if "premier_league" in slug or "premier" in slug and "league" in slug:
            slug = "premier_league"
        if "la_liga" in slug or slug == "laliga":
            slug = "laliga"
        if slug.startswith("ligue_1") or slug == "ligue1":
            slug = "ligue1"
        if "serie_a" in slug:
            slug = "serie_a"
        if "europa_league" in slug:
            slug = "europa_league"
        if "conference_league" in slug:
            slug = "conference_league"
        if "euro" in slug and "uefa" in (name or "").lower():
            slug = "uefa_euro"
        if "women" in slug and "world_cup" in slug:
            slug = "womens_world_cup"
        if "world_cup" in slug and ("u20" in slug or "u_20" in slug):
            slug = "u20_world_cup"
        if "world_cup" in slug and ("u17" in slug or "u_17" in slug):
            slug = "u17_world_cup"
        if "libertadores" in slug:
            slug = "libertadores"
        if "sudamericana" in slug:
            slug = "sudamericana"

        # Conjunto de candidatos (prioriza nombres genéricos que podrías tener en disco)
        candidates = [slug]
        alt = {
            "champions_league": ["uefa_champions_league"],
            "uefa_champions_league": ["champions_league"],
            "europa_league": ["uefa_europa_league"],
            "uefa_europa_league": ["europa_league"],
            "conference_league": ["uefa_conference_league"],
            "uefa_conference_league": ["conference_league"],
            "laliga": ["la_liga"],
            "la_liga": ["laliga"],
            "ligue1": ["ligue_1"],
            "ligue_1": ["ligue1"],
        }
        for a in alt.get(slug, []):
            if a not in candidates:
                candidates.append(a)
        base = Path("assets/crests")
        # Buscar el archivo existente con mayor tamaño entre candidatos y extensiones
        best_path = None
        best_size = -1
        exts = (".png", ".jpg", ".jpeg", ".webp")
        for cand in candidates:
            for ext in exts:
                p = base / f"{cand}{ext}"
                if p.exists():
                    try:
                        sz = p.stat().st_size
                    except Exception:
                        sz = 0
                    if sz > best_size:
                        best_size = sz
                        best_path = p
        if best_path is not None:
            try:
                if getattr(self, '_debug_slug', False):
                    print(f"[crest] name='{name}' -> slug='{slug}' -> '{best_path}' (selected)")
            except Exception:
                pass
            return str(best_path)
        try:
            if getattr(self, '_debug_slug', False):
                print(f"[crest] name='{name}' -> slug='{slug}' -> NOT FOUND (using placeholder)")
        except Exception:
            pass
        return "assets/images/22432.jpg"

    def _position_logo(self, parent_widget: QWidget):
        if not hasattr(self, 'logo_label') or self.logo_label is None:
            return
        pm = self.logo_label.pixmap()
        if pm is None or pm.isNull():
            return
        w = pm.width()
        h = pm.height()
        pw = parent_widget.width()
        x = max(0, (pw - w) // 2)
        y = max(0, getattr(self, '_logo_top_margin', 16))
        self.logo_label.setGeometry(x, y, w, h)
        self.logo_label.raise_()

    def _load_logo_pixmap(self, path: str) -> QPixmap:
        """Carga el logo e intenta quitar fondos muy claros (blancos/grises) haciéndolos transparentes."""
        img = QImage(path)
        if img.isNull():
            return QPixmap()
        img = img.convertToFormat(QImage.Format_ARGB32)
        w, h = img.width(), img.height()
        for y in range(h):
            for x in range(w):
                c = img.pixelColor(x, y)
                r, g, b, a = c.red(), c.green(), c.blue(), c.alpha()
                if max(r, g, b) > 200 and (max(r, g, b) - min(r, g, b) < 18):
                    c.setAlpha(0)
                else:
                    c.setAlpha(a)
                img.setPixelColor(x, y, c)
        return QPixmap.fromImage(img)

    def _build_logo_with_text(self, path: str, text: str) -> QPixmap:
        # 1) Cargar y quitar fondo claro
        base_pix = self._load_logo_pixmap(path)
        if base_pix.isNull():
            return base_pix
        w, h = base_pix.width(), base_pix.height()
        # 2) Recortar parte inferior (texto original) ~20%
        crop_h = int(h * 0.8)
        logo_img = base_pix.toImage().copy(0, 0, w, crop_h)
        # 3) Crear lienzo con área para nuevo texto
        text_area = int(crop_h * 0.35)
        canvas = QPixmap(max(w, 1), crop_h + text_area)
        canvas.fill(Qt.transparent)
        p = QPainter(canvas)
        try:
            # Dibujar logo centrado horizontalmente
            scaled_logo = QPixmap.fromImage(logo_img)
            # Mantener ancho original dentro del canvas
            target_w = min(scaled_logo.width(), canvas.width())
            target_h = scaled_logo.height()
            x = (canvas.width() - target_w) // 2
            p.drawPixmap(x, 0, scaled_logo)
            # Texto
            f = QFont("Plus Jakarta Sans", max(10, text_area // 3), QFont.Bold)
            p.setFont(f)
            p.setPen(QColor(255, 255, 255))
            rect_y = crop_h
            p.drawText(0, rect_y, canvas.width(), text_area, Qt.AlignHCenter | Qt.AlignVCenter, text)
        finally:
            p.end()
        return canvas

    # ----- Async helpers -----
    def _build_competitions_from_fixtures(self, fixtures: list) -> list:
        """Construye una lista de competiciones únicas a partir de los fixtures de Sportmonks."""
        if not fixtures:
            return []
        
        competitions = {}
        for fixture in fixtures:
            league = fixture.get("league", {})
            if not isinstance(league, dict):
                continue
                
            league_id = league.get("id")
            league_name = league.get("name", "Competición desconocida")
            country = league.get("country", {})
            country_name = country.get("name", "Internacional") if isinstance(country, dict) else "Internacional"
            
            if league_id and league_id not in competitions:
                competitions[league_id] = {
                    "competition_id": league_id,
                    "season_id": 0,  # Sportmonks no siempre incluye season_id en fixtures
                    "competition_name": league_name,
                    "country_name": country_name,
                    "season_name": "2024/2025"  # Valor por defecto
                }
        
        return list(competitions.values())

    def _load_initial_data_async(self):
        """Carga los datos iniciales desde Sportmonks (fixtures del equipo) para poblar el carrusel."""
        # Failsafe: marcar que aún no se ha reemplazado el placeholder
        self._carousel_loaded = False
        def _finish(payload, err):
            try:
                comps = []
                if err is None and isinstance(payload, dict):
                    fixtures = payload.get("data") or []
                    comps = self._build_competitions_from_fixtures(fixtures)
                # Fallback si no hay comps del equipo
                if not comps:
                    from sportmonks_api import get_fixtures_any, test_api_connection
                    try:
                        # Primero probar la conexión
                        test_result = test_api_connection()
                        if not test_result["success"]:
                            raise Exception(test_result["message"])
                        any_payload = get_fixtures_any()
                        fixtures = any_payload.get("data") or []
                        comps = self._build_competitions_from_fixtures(fixtures)
                    except Exception as e:
                        comps = []
                        # Mostrar error específico de conexión
                        error_msg = str(e)
                        if "autenticación" in error_msg.lower() or "token" in error_msg.lower():
                            error_msg = "Error de autenticación: Configura tu token de Sportmonks en api_config.txt"
                        elif "api" in error_msg.lower():
                            error_msg = "Error de API: Verifica tu conexión a internet y el token de Sportmonks"
                        else:
                            error_msg = f"Error: {error_msg}"
                        
                        msg = QLabel(f"⚠️ {error_msg}\n\nPara obtener un token gratuito:\n1. Ve a https://www.sportmonks.com/football-api\n2. Regístrate y obtén tu token\n3. Configúralo en api_config.txt")
                        msg.setStyleSheet("color:#fbbf24; padding:16px; font-size:12px;")
                        msg.setWordWrap(True)
                        try:
                            while self.carousel_box.count():
                                it = self.carousel_box.takeAt(0)
                                w = it.widget()
                                if w is not None:
                                    w.setParent(None)
                        except Exception:
                            pass
                        self.carousel_box.addWidget(msg)
                        self._carousel_loaded = True
                        return
                
                # Actualizar tarjeta de ligas
                if hasattr(self, 'ligas_card'):
                    for child in self.ligas_card.findChildren(QLabel):
                        try:
                            # encontrar el QLabel numérico de la tarjeta y actualizarlo
                            int(child.text())
                            child.setText(str(len(comps)))
                            break
                        except Exception:
                            continue
                # Carrusel mínimo (con imágenes)
                if comps:
                    carousel = self.create_competitions_carousel(comps[:12])
                    try:
                        while self.carousel_box.count():
                            it = self.carousel_box.takeAt(0)
                            w = it.widget()
                            if w is not None:
                                w.setParent(None)
                    except Exception:
                        pass
                    self.carousel_box.addWidget(carousel)
                    self._carousel_loaded = True
                else:
                    detail = ""
                    if err is not None:
                        detail = str(err)
                    msg = QLabel("No se encontraron competiciones para mostrar. Verifica el team_id o el plan de la API." + (f"\nDetalle: {detail[:180]}" if detail else ""))
                    msg.setStyleSheet("color:#cfd5db; padding:16px;")
                    try:
                        while self.carousel_box.count():
                            it = self.carousel_box.takeAt(0)
                            w = it.widget()
                            if w is not None:
                                w.setParent(None)
                    except Exception:
                        pass
                    self.carousel_box.addWidget(msg)
                    self._carousel_loaded = True
            finally:
                QTimer.singleShot(200, self._load_full_carousel_async)
        # Failsafe: si en 5s no se reemplaza el placeholder, mostrar contenido estático
        def _ensure():
            if not getattr(self, '_carousel_loaded', False):
                try:
                    while self.carousel_box.count():
                        it = self.carousel_box.takeAt(0)
                        w = it.widget()
                        if w is not None:
                            w.setParent(None)
                except Exception:
                    pass
                # Contenido estático mínimo para no dejar vacío
                comps_static = [
                    {"competition_id": 10001, "season_id": 0, "competition_name": "Premier League", "country_name": "England", "season_name": ""},
                    {"competition_id": 10002, "season_id": 0, "competition_name": "LaLiga", "country_name": "Spain", "season_name": ""},
                    {"competition_id": 10003, "season_id": 0, "competition_name": "Serie A", "country_name": "Italy", "season_name": ""},
                    {"competition_id": 10004, "season_id": 0, "competition_name": "Bundesliga", "country_name": "Germany", "season_name": ""},
                    {"competition_id": 10005, "season_id": 0, "competition_name": "Ligue 1", "country_name": "France", "season_name": ""},
                    {"competition_id": 10006, "season_id": 0, "competition_name": "UEFA Champions League", "country_name": "Europe", "season_name": ""},
                ]
                carousel = self.create_competitions_carousel(comps_static)
                self.carousel_box.addWidget(carousel)
                # Actualizar tarjeta de ligas si existe
                if hasattr(self, 'ligas_card'):
                    for child in self.ligas_card.findChildren(QLabel):
                        try:
                            int(child.text()); child.setText(str(len(comps_static))); break
                        except Exception:
                            continue
                self._carousel_loaded = True
        QTimer.singleShot(5000, _ensure)
        # Usar fixtures generales para asegurar datos, independiente del team_id
        from sportmonks_api import get_fixtures_any
        job = _ApiRunnable(get_fixtures_any)
        job.signals.finished.connect(_finish)
        self.threadpool.start(job)

    def _load_full_carousel_async(self):
        """Carga el carrusel completo usando fixtures de Sportmonks (agrupados por liga)."""
        def _finish(payload, err):
            if err is not None or not isinstance(payload, dict):
                return
            fixtures = payload.get("data") or []
            comps = self._build_competitions_from_fixtures(fixtures)
            if not comps:
                from sportmonks_api import get_fixtures_any
                try:
                    any_payload = get_fixtures_any()
                    fixtures = any_payload.get("data") or []
                    comps = self._build_competitions_from_fixtures(fixtures)
                except Exception:
                    comps = []
            if not comps:
                # Mostrar mensaje si no hay datos
                try:
                    while self.carousel_box.count():
                        it = self.carousel_box.takeAt(0)
                        w = it.widget()
                        if w is not None:
                            w.setParent(None)
                except Exception:
                    pass
                msg = QLabel("No hay datos de competiciones disponibles ahora mismo.")
                msg.setStyleSheet("color:#cfd5db; padding:16px;")
                self.carousel_box.addWidget(msg)
                return
            carousel = self.create_competitions_carousel(comps)
            try:
                while self.carousel_box.count():
                    it = self.carousel_box.takeAt(0)
                    w = it.widget()
                    if w is not None:
                        w.setParent(None)
            except Exception:
                pass
            self.carousel_box.addWidget(carousel)
        job = _ApiRunnable(get_team_fixtures, self.team_id)
        job.signals.finished.connect(_finish)
        self.threadpool.start(job)
    
    def _load_external_data_async(self):
        """Carga datos externos después de mostrar la UI inicial."""
        # En modo Sportmonks-only no hay cargas externas adicionales aquí
        return

    def _load_competitions_async(self):
        class _Signals(QObject):
            result = Signal(object)
        # Mantener referencia viva al objeto de señales
        self._comp_sig = _Signals()
        def _on_result(data):
            # Obsoleto con Sportmonks; no hacer nada
            pass
        self._comp_sig.result.connect(_on_result)

        class _Job(QRunnable):
            def run(self_nonlocal):
                # Ya no usamos StatsBomb; emitir lista vacía
                if hasattr(self, '_comp_sig') and self._comp_sig is not None:
                    self._comp_sig.result.emit([])
        self.threadpool.start(_Job())

    def _on_competitions_loaded(self, competitions):
        # Método mantenido por compatibilidad; ya no se usa.
        return

    # ----- Cargar competiciones desde Sportmonks (a partir de fixtures del equipo) -----
    def _load_competitions_from_sportmonks_async(self):
        job = _ApiRunnable(get_team_fixtures, self.team_id)
        job.signals.finished.connect(self._on_smonks_fixtures_loaded)
        self.threadpool.start(job)

    def _on_smonks_fixtures_loaded(self, payload, err):
        if err is not None or not isinstance(payload, dict):
            return
        fixtures = payload.get("data") or []
        comps = self._build_competitions_from_fixtures(fixtures)
        if not comps:
            return
        car = self.create_competitions_carousel(comps)
        try:
            while self.carousel_box.count():
                it = self.carousel_box.takeAt(0)
                w = it.widget()
                if w is not None:
                    w.setParent(None)
        except Exception:
            pass
        self.carousel_box.addWidget(car)

    def _load_competition_image_async(self, name: str, size: QSize, cache_key, target_label: QLabel):
        """Carga la imagen de una competición de forma asíncrona."""
        class _Signals(QObject):
            result = Signal(QPixmap)
        sig = _Signals()
        
        def _on_result(pix: QPixmap):
            if not pix.isNull():
                self._image_cache[cache_key] = pix
                target_label.setPixmap(pix)
                target_label.setScaledContents(False)
        
        sig.result.connect(_on_result)

        class _Job(QRunnable):
            def run(self_nonlocal):
                pix = self._get_competition_pixmap(name, size)
                sig.result.emit(pix)
        
        self.threadpool.start(_Job())

    def _load_image_async(self, path: str, size: QSize, cache_key, target_label: QLabel | None):
        class _Signals(QObject):
            result = Signal(QPixmap)
        sig = _Signals()
        def _on_result(pix: QPixmap):
            # Cachear siempre; pintar si hay label
            if not pix.isNull():
                self._image_cache[cache_key] = pix
                if target_label is not None:
                    target_label.setPixmap(pix)
                    target_label.setScaledContents(True)
            self._downloads_inflight = max(0, self._downloads_inflight - 1)
        sig.result.connect(_on_result)

        # Throttle descargas concurrentes
        if self._downloads_inflight >= self._downloads_max:
            QTimer.singleShot(200, lambda: self._load_image_async(path, size, cache_key, target_label))
            return

        class _Job(QRunnable):
            def run(self_nonlocal):
                p = QPixmap()
                try:
                    # Caché en disco (copiamos desde assets/crests si existe)
                    fname = cache_key[0].lower().replace(" ", "_") or "crest"
                    cache_path = (self._crest_cache_dir / f"{fname}_{size.width()}x{size.height()}.png")
                    if cache_path.exists():
                        p.load(str(cache_path))
                    else:
                        src = Path(path)
                        if src.exists():
                            p.load(str(src))
                            if not p.isNull():
                                p_scaled = p.scaled(size, Qt.KeepAspectRatioByExpanding, Qt.SmoothTransformation)
                                try:
                                    p_scaled.save(str(cache_path), "PNG")
                                except Exception:
                                    pass
                        else:
                            p = QPixmap()
                except Exception:
                    p = QPixmap("assets/images/22432.jpg")
                if not p.isNull():
                    p = p.scaled(size, Qt.KeepAspectRatioByExpanding, Qt.SmoothTransformation)
                sig.result.emit(p)
        self._downloads_inflight += 1
        self.threadpool.start(_Job())

# Eliminada precarga en arranque para acelerar la apertura del dashboard
    # Eliminada precarga en arranque para acelerar la apertura del dashboard

    # ------- Perfil menu helpers -------
    def _show_profile_menu(self, btn: QPushButton):
        pos = btn.mapToGlobal(btn.rect().bottomRight())
        self.profile_menu.exec_(pos)

    def _action_switch_user(self):
        from login import LoginWindow
        self.close()
        self.login = LoginWindow()
        self.login.show()

    # Pausar auto-scroll al perder foco de ventana
    def eventFilter(self, obj, event):
        from PySide6.QtCore import QEvent
        if getattr(self, 'carousel_timer', None) is not None:
            if event.type() == QEvent.WindowActivate:
                self.carousel_timer.start()
            elif event.type() == QEvent.WindowDeactivate:
                self.carousel_timer.stop()
        return super().eventFilter(obj, event)

    def _open_matches_page(self):
        self.stack_layout.setCurrentWidget(self.matches_page)
        self._render_matches_loading()
        self._load_matches_async()

    def _render_matches_loading(self):
        try:
            while self.matches_layout.count():
                it = self.matches_layout.takeAt(0)
                w = it.widget()
                if w is not None:
                    w.setParent(None)
        except Exception:
            pass
        lbl = QLabel("Cargando partidos…")
        lbl.setStyleSheet("color:#cfd5db; padding:8px;")
        self.matches_layout.addWidget(lbl)
        self.matches_layout.addStretch()

    def _load_matches_async(self):
        job = _ApiRunnable(get_team_schedule_or_fixtures, self.team_id)
        job.signals.finished.connect(self._on_matches_loaded)
        self.threadpool.start(job)

    def _on_matches_loaded(self, data, err):
        if err is not None:
            msg = QLabel(f"Error al cargar Sportmonks: {str(err)}")
            try:
                while self.matches_layout.count():
                    it = self.matches_layout.takeAt(0)
                    w = it.widget()
                    if w is not None:
                        w.setParent(None)
            except Exception:
                pass
            self.matches_layout.addWidget(msg)
            self.matches_layout.addStretch()
            return
        self._render_matches(data)

    def _render_matches(self, payload):
        try:
            while self.matches_layout.count():
                it = self.matches_layout.takeAt(0)
                w = it.widget()
                if w is not None:
                    w.setParent(None)
        except Exception:
            pass
        title = QLabel("Matches — Sportmonks (team 3468)")
        title.setStyleSheet("font-size:16px; font-weight:700;")
        self.matches_layout.addWidget(title)

        from PySide6.QtWidgets import QScrollArea, QWidget, QVBoxLayout, QTextEdit
        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        inner = QWidget()
        iv = QVBoxLayout(inner)

        te = QTextEdit()
        te.setReadOnly(True)
        try:
            raw = json.dumps(payload, ensure_ascii=False, indent=2)
        except Exception:
            raw = str(payload)
        if len(raw) > 12000:
            raw = raw[:12000] + "\n…"
        te.setPlainText(raw)
        iv.addWidget(te)
        scroll.setWidget(inner)
        self.matches_layout.addWidget(scroll)
        self.matches_layout.addStretch()
    def _action_logout(self):
        from login import LoginWindow
        self.close()
        self.login = LoginWindow()
        self.login.show()


if __name__ == "__main__":
    app = QApplication(sys.argv)
    apply_dark_gray_gradient_theme(app)
    window = DashboardWindow("UsuarioPrueba")
    window.show()
    sys.exit(app.exec())