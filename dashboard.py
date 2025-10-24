from components.TopBarWidget import TopBarWidget

from PySide6.QtWidgets import (
    QWidget, QVBoxLayout, QHBoxLayout, QLabel,
    QPushButton, QListWidget, QMessageBox, QStackedLayout, QApplication,
    QFrame, QScrollArea, QMenu

)
from PySide6.QtGui import QIcon, QPixmap, QPalette, QBrush, QImage, QPainter, QColor, QAction, QDesktopServices, QFont
from PySide6.QtCore import Qt, QTimer, QUrl
from PySide6.QtWidgets import QGraphicsBlurEffect, QGraphicsScene, QGraphicsPixmapItem
from PySide6.QtCore import Qt, QTimer, QSize, QThreadPool, QRunnable, QObject, Signal
import qtawesome as qta
import sys
from statsbomb_api import get_competitions, get_matches, get_events
import requests
import os
from pathlib import Path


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
        self.sidebar_expanded = False
        self.blur_radius = 8
        self._bg_cache_size = None
        self._bg_cache_pixmap = None
        self._image_cache = {}
        self.threadpool = QThreadPool.globalInstance()
        self._downloads_inflight = 0
        self._downloads_max = 3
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
        # Fondo (imagen + blur + degradado)
        self._init_background()
        self.setLayout(self.main_layout)
        # Abrir a pantalla completa
        self.showFullScreen()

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

        btn_profile = QPushButton(" Profile")
        btn_profile.setIcon(QIcon("assets/icons/cil-user.png"))
        btn_profile.clicked.connect(lambda: self.stack_layout.setCurrentIndex(2))
        btn_profile.setStyleSheet("text-align: left; padding: 8px 12px; background-color: transparent; border-radius:8px;")

        nav.addWidget(btn_home)
        nav.addWidget(btn_players)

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
    
        # Obtener datos de la API de StatsBomb de forma segura
        try:
            competitions = get_competitions()
            num_ligas = len(competitions) if competitions else 0
        except Exception as e:
            print(f"Error al obtener competencias: {e}")
            num_ligas = 0  # Valor por defecto en caso de error
            competitions = []

        # Logo en overlay (no desplaza el carrusel)
        self._setup_logo_overlay(parent_widget=page,
                                 img_path="assets/images/Generated Image October 24, 2025 - 3_23PM.png",
                                 height=220,
                                 top_margin=0)

        # Carrusel inmediato con los datos ya obtenidos (y refresco asíncrono luego)
        self.carousel_box = QVBoxLayout()
        self.carousel_box.setContentsMargins(0, 0, 0, 0)
        self.carousel_box.setSpacing(0)
        layout.addLayout(self.carousel_box)

        competitions_latest_now = self._latest_season_per_competition(competitions)
        comps_now = self._filter_relevant_competitions(competitions_latest_now)
        if comps_now:
            self.carousel_box.addWidget(self.create_competitions_carousel(comps_now))
        else:
            self.carousel_holder = QWidget()
            ph = QVBoxLayout(self.carousel_holder)
            ph.setContentsMargins(0, 0, 0, 0)
            ph.setSpacing(0)
            ph_label = QLabel("Cargando competiciones…")
            ph_label.setStyleSheet("color:#cfd5db; padding:8px;")
            ph.addWidget(ph_label)
            self.carousel_box.addWidget(self.carousel_holder)

        # Refresco en segundo plano para asegurar datos recientes
        self._load_competitions_async()
        # Carga progresiva: expandir a 20 items tras 500 ms si hay más datos
        def _progressive_expand():
            comps = self._filter_relevant_competitions(competitions_latest_now)
            if comps and len(comps) >= len(comps_now):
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
        QTimer.singleShot(500, _progressive_expand)
        layout.addSpacing(8)

        # Tarjetas estadísticas debajo
        stats_layout = QHBoxLayout()
        stats_layout.setSpacing(20)
        stats_layout.setAlignment(Qt.AlignCenter)
        card1 = self.create_stat_card("fa5s.users", "Jugadores", 8)
        card2 = self.create_stat_card("fa5s.trophy", "Ligas", num_ligas)
        card3 = self.create_stat_card("fa5s.futbol", "Goles recientes", 12)
        stats_layout.addWidget(card1)
        stats_layout.addWidget(card2)
        stats_layout.addWidget(card3)
        layout.addLayout(stats_layout)
        layout.addStretch()
        
        page.setLayout(layout)
        return page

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
            h.setSpacing(2)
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
        self.bg_pixmap = QPixmap("assets/images/22432.jpg")
        self._update_background()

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
        v.setContentsMargins(0, 0, 0, 0)
        v.setSpacing(0)

        # Sin botones de navegación para un look más limpio

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setHorizontalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        scroll.setVerticalScrollBarPolicy(Qt.ScrollBarAlwaysOff)
        viewport = QWidget()
        h = QHBoxLayout()
        h.setContentsMargins(0, 0, 0, 0)
        h.setSpacing(2)

        # Repetir elementos para que el carrusel se sienta lleno y animado
        base = list(competitions or [])
        items = []
        if base:
            target_len = max(24, len(base) * 3)
            while len(items) < min(96, target_len):
                items.extend(base)
        for comp in items:
            h.addWidget(self.create_competition_card(comp))
        h.addStretch()

        viewport.setLayout(h)
        scroll.setWidget(viewport)

        # Desplazamiento solo automático y por hover (sin botones)

        # Auto-scroll infinito con QTimer
        timer = QTimer(scroll)
        timer.setInterval(35)  # un poco más lento

        def tick():
            bar = scroll.horizontalScrollBar()
            if bar.maximum() <= 0:
                return
            val = bar.value() + 1  # píxeles por tick (más lento)
            if val >= bar.maximum():
                bar.setValue(0)
            else:
                bar.setValue(val)

        timer.timeout.connect(tick)
        timer.start()
        # Guardar referencias para poder pausar/reanudar desde eventos de ventana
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
        card.setFixedSize(108, 140)
        card.setProperty("glass", True)
        outer = QVBoxLayout()
        outer.setContentsMargins(6, 6, 6, 6)
        outer.setSpacing(4)

        cover = QLabel()
        cover.setFixedSize(112, 64)
        cover.setAlignment(Qt.AlignCenter)
        cover.setStyleSheet("border: none; border-radius: 8px; background-color: rgba(0,0,0,0);")
        # Mostrar placeholder inmediato
        try:
            ph = QPixmap("assets/images/22432.jpg")
            if not ph.isNull():
                cover.setPixmap(self._fit_pixmap_to_box(ph, QSize(112, 64), margin=4))
                cover.setScaledContents(False)
        except Exception:
            pass
        key = (name, 112, 64)
        pix = self._image_cache.get(key)
        if pix is None or pix.isNull():
            pix = self._get_competition_pixmap(name, QSize(112, 64))
        if not pix.isNull():
            cover.setPixmap(pix)
            cover.setScaledContents(False)
        outer.addWidget(cover)

        title = QLabel(name)
        title.setStyleSheet("font-size: 11px; font-weight: 700;")
        subtitle = QLabel(f"{country}\n{season}")
        subtitle.setStyleSheet("color: #9ca3af; font-size: 10px;")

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

        matches = get_matches(competition_id, season_id)
        if not matches:
            lst.addItem("Sin datos disponibles")
        else:
            from PySide6.QtWidgets import QListWidgetItem
            # Ordenar por fecha descendente y limitar a 30 más recientes
            def parse_date(m):
                from datetime import datetime
                d = m.get("match_date") or ""
                try:
                    return datetime.fromisoformat(d)
                except Exception:
                    return datetime.min
            matches_sorted = sorted(matches, key=parse_date, reverse=True)[:30]
            for m in matches_sorted:
                home = m.get("home_team", {}).get("home_team_name", "")
                away = m.get("away_team", {}).get("away_team_name", "")
                date = m.get("match_date", "")
                item_text = f"{date} — {home} vs {away}"
                it = QListWidgetItem(item_text)
                it.setData(Qt.UserRole, m)
                lst.addItem(it)

        lst.itemClicked.connect(lambda it: self._show_match_detail_page(it.data(Qt.UserRole)))
        self.matches_page = w
        self.stack_layout.insertWidget(3, self.matches_page)
        self.stack_layout.setCurrentWidget(self.matches_page)

    def _show_match_detail_page(self, match: dict):
        from PySide6.QtWidgets import QVBoxLayout, QLabel, QPushButton, QHBoxLayout, QListWidget, QCheckBox
        w = QWidget()
        v = QVBoxLayout(w)
        v.setContentsMargins(16, 16, 16, 16)
        v.setSpacing(12)
        home = match.get("home_team", {}).get("home_team_name", "")
        away = match.get("away_team", {}).get("away_team_name", "")
        date = match.get("match_date", "")
        hscore = match.get("home_score", "-")
        ascore = match.get("away_score", "-")
        match_id = match.get("match_id")

        # Header con volver
        hdr = QHBoxLayout()
        btn_back = QPushButton("← Volver")
        btn_back.clicked.connect(lambda: self.stack_layout.setCurrentWidget(self.matches_page))
        title = QLabel(f"{home} {hscore} - {ascore} {away}")
        title.setStyleSheet("font-size:18px; font-weight:800;")
        hdr.addWidget(btn_back)
        hdr.addStretch()
        hdr.addWidget(title)
        hdr.addStretch()
        v.addLayout(hdr)

        v.addWidget(QLabel(f"Fecha: {date}"))
        v.addWidget(QLabel(f"{home} vs {away}"))
        v.addWidget(QLabel(f"Marcador: {hscore} - {ascore}"))

        # Eventos + filtros
        lst = QListWidget()
        v.addWidget(lst)
        self._events_cache = get_events(match_id) if match_id is not None else []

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

        chk_goals.stateChanged.connect(apply_filters)
        chk_cards.stateChanged.connect(apply_filters)
        chk_subs.stateChanged.connect(apply_filters)
        apply_filters()

        # Acciones
        actions = QHBoxLayout()
        btn_open_json = QPushButton("Abrir JSON de eventos")
        if match_id is not None:
            events_url = f"https://raw.githubusercontent.com/statsbomb/open-data/master/data/events/{match_id}.json"
            btn_open_json.clicked.connect(lambda _, u=events_url: QDesktopServices.openUrl(QUrl(u)))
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
    def _load_competitions_async(self):
        class _Signals(QObject):
            result = Signal(object)
        # Mantener referencia viva al objeto de señales
        self._comp_sig = _Signals()
        def _on_result(data):
            self._on_competitions_loaded(data)
        self._comp_sig.result.connect(_on_result)

        class _Job(QRunnable):
            def run(self_nonlocal):
                try:
                    comps = get_competitions()
                except Exception:
                    comps = []
                # Emitir usando la referencia guardada
                if hasattr(self, '_comp_sig') and self._comp_sig is not None:
                    self._comp_sig.result.emit(comps)
        self.threadpool.start(_Job())

    def _on_competitions_loaded(self, competitions):
        # Limpiar caché de imágenes para que actualicen los escudos
        self._image_cache = {}
        competitions_latest = self._latest_season_per_competition(competitions)
        # Usar todas las competiciones recientes (desde 2020)
        competitions_relevant = self._filter_relevant_competitions(competitions_latest)
        carousel = self.create_competitions_carousel(competitions_relevant)
        # Reemplazar cualquier widget previo en el contenedor del carrusel
        try:
            while self.carousel_box.count():
                it = self.carousel_box.takeAt(0)
                w = it.widget()
                if w is not None:
                    w.setParent(None)
        except Exception:
            pass
        self.carousel_box.addWidget(carousel)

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