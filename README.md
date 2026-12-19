<p align="center">
  <img src="apps/web/src/assets/logo-profut.png" alt="ProFut logo" width="180" />
</p>

# ProFut

Plataforma web para seguir fútbol 2026/27 con datos reales: marcadores en vivo, análisis táctico y una experiencia instalable en móvil.

[![NestJS](https://img.shields.io/badge/NestJS-10-E0234E?logo=nestjs&logoColor=white)](https://nestjs.com/)
[![Angular](https://img.shields.io/badge/Angular-17-DD0031?logo=angular&logoColor=white)](https://angular.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma_%2B_SQLite-ORM-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![PWA](https://img.shields.io/badge/PWA-Instalable-5A0FC8?logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

## Qué ofrece

- **Datos deportivos 2026/27 (híbrido):** integra SportMonks + football-data.org v4 para 13 competiciones top (Champions League, Premier League, La Liga, Serie A, Bundesliga, Ligue 1, Brasileirao, Eredivisie, Primeira Liga, Championship, Mundial 2026, Superliga, Premiership), con marcadores en vivo y auto-actualización cada 45s.
- **Exploración rápida:** filtros por competición, estado (En vivo / Próximos / Finalizados) y búsqueda.
- **Análisis visual:** estudio de mapas de calor por partido y jugador (hasta 22 jugadores por partido), distribución por tercios y mapa de remates.
- **Contexto competitivo:** tablas de clasificación, equipos, estadísticas avanzadas, goleadores y ficha completa de jugador.
- **Acceso seguro:** autenticación JWT, inicio/registro con Google (Google Identity Services) y recuperación de contraseña por código de 6 dígitos.
- **Lista para móvil:** PWA instalable en Android e iOS (manifest, iconos maskable, Angular Service Worker y botón “Instalar app”).

## Demo en producción

| Servicio | URL |
|---|---|
| Frontend / PWA | https://profut.amplify.app |
| API (Render) | https://profut.onrender.com |

> La API en Render (plan Free) puede tardar unos segundos en despertar tras inactividad.

## Estructura del monorepo

| Ruta | Rol |
|---|---|
| `apps/api` | API NestJS (auth, football, Prisma/SQLite). |
| `apps/web` | Web Angular 17 + Tailwind (UI, PWA). |
| `legacy/` | Código Python original conservado como referencia. |

## Inicio rápido (local)

### Requisitos

- Node.js y npm
- (Opcional) claves de APIs deportivas y Google para datos reales / login con Google

### 1) Instalar dependencias

```bash
npm install
```

### 2) Configurar entorno de la API

```bash
cp apps/api/.env.example apps/api/.env
# Edita apps/api/.env con tus valores locales (no compartas secretos)
```

### 3) Preparar base de datos (Prisma)

```bash
npm --prefix apps/api exec prisma migrate deploy
```

### 4) Levantar en desarrollo

```bash
npm run dev:api   # API en http://localhost:3001
npm run dev:web   # Web en http://localhost:4200
```

> La web consume la API en `http://localhost:3001` (configurable en `apps/web/src/environments/environment.ts`).

## Variables de entorno (`apps/api/.env`)

> Solo nombres y propósito. **Nunca** publiques tokens ni claves reales.

| Variable | Descripción | Requerida |
|---|---|:---:|
| `PORT` | Puerto de la API. | Opcional (default `3001`) |
| `CORS_ORIGIN` | Orígenes permitidos extra para CORS (separados por coma). | Opcional |
| `DATABASE_URL` | Conexión SQLite para Prisma. | Sí |
| `JWT_SECRET` | Secreto para firmar tokens JWT. | Sí |
| `JWT_EXPIRES_IN` | Expiración del JWT. | Opcional |
| `GOOGLE_CLIENT_ID` | Client ID de Google Identity Services (login Google). | Opcional |
| `RESEND_API_KEY` | API key de Resend para envío de código de recuperación. | Opcional |
| `MAIL_FROM` | Remitente de correo para recuperación. | Opcional |
| `SPORTMONKS_API_TOKEN` | Token de SportMonks (fuente de datos). | Opcional |
| `SPORTMONKS_BASE_URL` | Base URL de SportMonks. | Opcional |
| `FOOTBALL_DATA_API_KEY` | API key de football-data.org v4. | Opcional |
| `FOOTBALL_DATA_BASE_URL` | Base URL de football-data.org. | Opcional |
| `API_FOOTBALL_KEY` | API key de API-Football (respaldo secundario si no hay SportMonks ni football-data). | Opcional |
| `API_FOOTBALL_BASE_URL` | Base URL de API-Football. | Opcional |

## Endpoints principales

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/health` | Health check. |
| `GET` | `/auth/config` | Configuración pública de autenticación (Google OAuth). |
| `POST` | `/auth/register` | Registro de usuario. |
| `POST` | `/auth/login` | Login con credenciales (usuario o correo). |
| `POST` | `/auth/google` | Login/registro con Google (`id_token`). |
| `POST` | `/auth/forgot-password` | Solicitar código de recuperación (6 dígitos). |
| `POST` | `/auth/reset-password` | Restablecer contraseña con código. |
| `GET` | `/auth/me` | Perfil del usuario autenticado (JWT). |
| `GET` | `/football/leagues` | Competiciones disponibles. |
| `GET` | `/football/matches` | Partidos (filtro opcional `?leagueId=`). |
| `GET` | `/football/matches/:id` | Detalle de partido. |
| `GET` | `/football/teams` | Equipos y tabla de posiciones (`?leagueId=`). |
| `GET` | `/football/teams/:teamId/matches` | Partidos de un equipo. |
| `GET` | `/football/stats` | Estadísticas y líderes (`?leagueId=`). |
| `GET` | `/football/heatmaps` | Jugadores y mapas de calor por partido (`?matchId=`). |
| `GET` | `/football/heatmaps/:playerId` | Mapa de calor por jugador (`?matchId=`). |
| `GET` | `/football/players/:playerId` | Ficha de jugador. |

## Scripts útiles

| Comando | Qué hace |
|---|---|
| `npm run dev:api` | API en modo watch (`:3001`). |
| `npm run dev:web` | Web Angular en desarrollo (`:4200`). |
| `npm run build:api` | Build de la API. |
| `npm run build:web` | Build de producción de la web. |
| `npm run build` | Build de API + web. |
| `npm --prefix apps/api test` | Tests de la API. |

## Despliegue y PWA (notas rápidas)

- **HTTPS:** requerido para Service Worker/PWA en producción.
- **CORS:** la API permite localhost y `https://profut.amplify.app` por defecto; agrega orígenes extra con `CORS_ORIGIN` (separados por coma) en el entorno de despliegue.
- **Google login:** configura `GOOGLE_CLIENT_ID` y autoriza el origen de la web en Google Identity Services.
- **PWA:** el build de producción genera `ngsw-worker.js`, `ngsw.json` y `manifest.webmanifest` (verifica tras `npm run build:web`).

## Flujo de trabajo (Git Flow)

- `develop`: rama de integración.
- `main` y `QA`: ramas protegidas (solo vía PR/release).

---
Hecho con foco en claridad para que cualquier persona del equipo pueda correr, revisar y desplegar ProFut sin adivinar.
