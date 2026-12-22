import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { ThemeService } from '../shared/theme/theme.service';
import { PwaInstallService } from '../shared/pwa/pwa-install.service';
import { FavoritesService } from '../shared/favorites/favorites.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="min-h-screen bg-surface text-on-surface font-body flex flex-col pb-20 md:pb-0">
      <!-- Top App Bar (Shared Shell — PC & Mobile) -->
      <header class="sticky top-0 z-30 bg-surface-container-lowest border-b border-outline-variant/40">
        <div class="max-w-7xl mx-auto px-gutter-md md:px-page-margin h-14 md:h-16 flex items-center justify-between gap-gutter-sm md:gap-gutter-lg">
          <div class="flex items-center gap-gutter-md md:gap-gutter-xl">
            <a
              routerLink="/partidos"
              class="flex items-center gap-gutter-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            >
              <picture>
                <source srcset="assets/logo-profut-sm.webp" type="image/webp">
                <img src="assets/logo-profut-sm.png" alt="ProFut" width="128" height="111" decoding="async" class="h-10 md:h-11 w-auto object-contain drop-shadow-sm" />
              </picture>
              <span class="font-title text-title-md md:font-headline md:text-headline-md text-on-surface tracking-tight">ProFut</span>
            </a>

            <nav aria-label="Navegación principal" class="hidden md:flex items-center gap-gutter-xs">
              <a
                routerLink="/partidos"
                routerLinkActive
                #dPartidos="routerLinkActive"
                [attr.aria-current]="dPartidos.isActive ? 'page' : null"
                class="rounded-full px-gutter-md py-gutter-xs font-label text-label-lg transition-colors duration-state-change"
                [ngClass]="dPartidos.isActive ? 'bg-surface-container-high text-on-surface' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'"
              >
                Partidos
              </a>
              <a
                routerLink="/equipos"
                routerLinkActive
                #dEquipos="routerLinkActive"
                [attr.aria-current]="dEquipos.isActive ? 'page' : null"
                class="rounded-full px-gutter-md py-gutter-xs font-label text-label-lg transition-colors duration-state-change"
                [ngClass]="dEquipos.isActive ? 'bg-surface-container-high text-on-surface' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'"
              >
                Equipos
              </a>
              <a
                routerLink="/estadisticas"
                routerLinkActive
                #dStats="routerLinkActive"
                [attr.aria-current]="dStats.isActive ? 'page' : null"
                class="rounded-full px-gutter-md py-gutter-xs font-label text-label-lg transition-colors duration-state-change"
                [ngClass]="dStats.isActive ? 'bg-surface-container-high text-on-surface' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'"
              >
                Estadísticas
              </a>
              <a
                routerLink="/mapas-calor"
                routerLinkActive
                #dCalor="routerLinkActive"
                [attr.aria-current]="dCalor.isActive ? 'page' : null"
                class="rounded-full px-gutter-md py-gutter-xs font-label text-label-lg transition-colors duration-state-change"
                [ngClass]="dCalor.isActive ? 'bg-surface-container-high text-on-surface' : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low'"
              >
                Mapas de calor
              </a>
            </nav>
          </div>

          <div class="flex items-center gap-gutter-xs sm:gap-gutter-sm shrink-0">
            <button
              *ngIf="pwa.canInstall() || (pwa.showIosHint() && !iosHintDismissed)"
              type="button"
              (click)="onInstallClick()"
              class="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-2 font-label text-label-sm text-on-primary hover:bg-primary-container transition-colors duration-state-change"
              aria-label="Instalar app"
              title="Instalar app"
            >
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">download</span>
              <span class="hidden sm:inline">Instalar app</span>
              <span class="sm:hidden">Instalar</span>
            </button>

            <span class="hidden sm:inline-flex items-center rounded-full bg-surface-container-low px-gutter-sm md:px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface-variant border border-outline-variant/40">
              <span class="md:hidden">2026/27</span>
              <span class="hidden md:inline">Temporada 2026/27</span>
            </span>

            <button
              type="button"
              (click)="toggleTheme()"
              [attr.aria-label]="theme.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
              [attr.title]="theme.isDark() ? 'Modo claro' : 'Modo oscuro'"
              class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface-variant border border-outline-variant/40 hover:bg-surface-container-high hover:text-on-surface transition-colors duration-state-change"
            >
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ theme.isDark() ? 'light_mode' : 'dark_mode' }}</span>
            </button>

            <a
              routerLink="/perfil"
              class="inline-flex items-center gap-2 rounded-full bg-surface-container-low border border-outline-variant/40 pl-1 pr-2 sm:pr-3 py-1 hover:bg-surface-container-high transition-colors duration-state-change"
              [attr.title]="'Perfil de ' + displayName()"
              aria-label="Abrir perfil"
            >
              <span class="w-7 h-7 rounded-full overflow-hidden bg-primary/10 text-primary inline-flex items-center justify-center shrink-0 border border-outline-variant/30">
                <img
                  *ngIf="avatarUrl()"
                  [src]="avatarUrl()!"
                  alt="Foto de perfil"
                  class="w-full h-full object-cover"
                />
                <span *ngIf="!avatarUrl()" class="font-label text-[11px] font-semibold">
                  {{ userInitials() }}
                </span>
              </span>
              <span class="hidden lg:inline font-label text-label-sm text-on-surface max-w-[120px] truncate">
                {{ displayName() }}
              </span>
            </a>

            <button
              type="button"
              (click)="logout()"
              [attr.title]="'Cerrar sesión (' + displayName() + ')'"
              aria-label="Cerrar sesión"
              class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface-variant border border-outline-variant/40 hover:bg-surface-container-high hover:text-on-surface transition-colors duration-state-change"
            >
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
            </button>
          </div>
        </div>
      </header>

      <!-- Main Workspace -->
      <main class="flex-1 max-w-7xl w-full mx-auto px-gutter-md md:px-page-margin py-gutter-md md:py-gutter-lg flex flex-col gap-gutter-md md:gap-gutter-lg">
        <router-outlet />
      </main>

      <!-- iOS install hint -->
      <div *ngIf="showIosModal" class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
        <div class="w-full max-w-sm rounded-2xl bg-surface-container-lowest p-5 shadow-lg border border-outline-variant/40">
          <div class="flex items-start justify-between gap-3">
            <div>
              <p class="font-headline text-title-md text-on-surface">Instalar ProFut</p>
              <p class="mt-2 text-body-sm text-on-surface-variant">
                En iPhone/iPad: toca <span class="font-semibold text-on-surface">Compartir</span>
                <span class="material-symbols-outlined text-[16px] align-middle mx-1" aria-hidden="true">ios_share</span>
                y luego <span class="font-semibold text-on-surface">Añadir a pantalla de inicio</span>.
              </p>
            </div>
            <button type="button" (click)="closeIosModal()" class="text-on-surface-variant hover:text-on-surface p-1 rounded" aria-label="Cerrar">
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
            </button>
          </div>
          <button type="button" (click)="closeIosModal()" class="mt-4 w-full rounded-full bg-primary px-4 py-2.5 font-label text-label-lg text-on-primary hover:bg-primary-container">
            Entendido
          </button>
        </div>
      </div>

      <!-- Mobile Bottom Navigation (Shared Shell) -->
      <nav
        aria-label="Navegación inferior"
        class="md:hidden fixed bottom-0 inset-x-0 z-30 bg-surface-container-lowest border-t border-outline-variant/40 h-16 px-gutter-md grid grid-cols-4 items-center"
      >
        <a
          routerLink="/partidos"
          routerLinkActive
          #mPartidos="routerLinkActive"
          [attr.aria-current]="mPartidos.isActive ? 'page' : null"
          class="flex flex-col items-center justify-center gap-0.5 transition-colors duration-state-change"
          [ngClass]="mPartidos.isActive ? 'text-primary' : 'text-on-surface-variant'"
        >
          <span class="material-symbols-outlined text-[20px]" [class.icon-filled]="mPartidos.isActive" aria-hidden="true">sports_soccer</span>
          <span class="font-label text-label-sm">Partidos</span>
        </a>

        <a
          routerLink="/equipos"
          routerLinkActive
          #mEquipos="routerLinkActive"
          [attr.aria-current]="mEquipos.isActive ? 'page' : null"
          class="flex flex-col items-center justify-center gap-0.5 transition-colors duration-state-change"
          [ngClass]="mEquipos.isActive ? 'text-primary' : 'text-on-surface-variant'"
        >
          <span class="material-symbols-outlined text-[20px]" [class.icon-filled]="mEquipos.isActive" aria-hidden="true">shield</span>
          <span class="font-label text-label-sm">Equipos</span>
        </a>

        <a
          routerLink="/estadisticas"
          routerLinkActive
          #mStats="routerLinkActive"
          [attr.aria-current]="mStats.isActive ? 'page' : null"
          class="flex flex-col items-center justify-center gap-0.5 transition-colors duration-state-change"
          [ngClass]="mStats.isActive ? 'text-primary' : 'text-on-surface-variant'"
        >
          <span class="material-symbols-outlined text-[20px]" [class.icon-filled]="mStats.isActive" aria-hidden="true">bar_chart</span>
          <span class="font-label text-label-sm">Stats</span>
        </a>

        <a
          routerLink="/mapas-calor"
          routerLinkActive
          #mCalor="routerLinkActive"
          [attr.aria-current]="mCalor.isActive ? 'page' : null"
          class="flex flex-col items-center justify-center gap-0.5 transition-colors duration-state-change"
          [ngClass]="mCalor.isActive ? 'text-primary' : 'text-on-surface-variant'"
        >
          <span class="material-symbols-outlined text-[20px]" [class.icon-filled]="mCalor.isActive" aria-hidden="true">local_fire_department</span>
          <span class="font-label text-label-sm">Calor</span>
        </a>
      </nav>
    </div>
  `,
})
export class AppShellComponent implements OnInit {
  showIosModal = false;
  iosHintDismissed = false;

  constructor(
    readonly auth: AuthService,
    private readonly router: Router,
    readonly theme: ThemeService,
    readonly pwa: PwaInstallService,
    private readonly favorites: FavoritesService,
  ) {}

  displayName(): string {
    const user = this.auth.currentUser();
    return user?.displayName || user?.username || 'Usuario';
  }

  avatarUrl(): string | null {
    return this.auth.currentUser()?.avatarUrl ?? null;
  }

  userInitials(): string {
    const source = this.displayName().trim();
    if (!source) return 'U';
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }

  toggleTheme(): void {
    this.theme.toggle();
  }

  async onInstallClick(): Promise<void> {
    if (this.pwa.canInstall()) {
      await this.pwa.install();
      return;
    }
    if (this.pwa.showIosHint()) {
      this.showIosModal = true;
    }
  }

  closeIosModal(): void {
    this.showIosModal = false;
    this.iosHintDismissed = true;
    this.pwa.dismissIosHint();
  }

  ngOnInit(): void {
    const current = this.auth.currentUser();
    if (current) {
      this.favorites.load();
      return;
    }
    this.auth.me().subscribe({
      next: (user) => {
        this.auth.setCurrentUser(user);
        this.favorites.load();
      },
      error: (err: { status?: number }) => {
        if (err?.status === 401 || err?.status === 403) {
          this.auth.logout();
          this.favorites.clear();
          void this.router.navigateByUrl('/login');
        }
      },
    });
  }

  logout(): void {
    this.auth.logout();
    this.favorites.clear();
    void this.router.navigateByUrl('/login');
  }
}
