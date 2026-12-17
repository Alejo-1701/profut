import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../auth/auth.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    <div class="min-h-screen bg-surface text-on-surface">
      <header class="border-b border-outline-variant/40 bg-surface-container-lowest/90 backdrop-blur">
        <div class="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div class="flex items-center gap-3">
            <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white font-headline font-bold">CD</div>
            <div>
              <p class="font-headline text-lg font-bold tracking-tight">CampoData</p>
              <p class="text-xs text-on-surface-variant">Análisis táctico de fútbol</p>
            </div>
          </div>

          <nav class="hidden items-center gap-6 md:flex">
            <a routerLink="/partidos" routerLinkActive="text-primary border-b-2 border-primary" class="pb-1 text-sm font-medium text-on-surface-variant hover:text-primary">Análisis de Partido</a>
            <a routerLink="/equipos" routerLinkActive="text-primary border-b-2 border-primary" class="pb-1 text-sm font-medium text-on-surface-variant hover:text-primary">Equipos</a>
            <a routerLink="/estadisticas" routerLinkActive="text-primary border-b-2 border-primary" class="pb-1 text-sm font-medium text-on-surface-variant hover:text-primary">Estadísticas</a>
            <a routerLink="/mapas-calor" routerLinkActive="text-primary border-b-2 border-primary" class="pb-1 text-sm font-medium text-on-surface-variant hover:text-primary">Mapas de Calor</a>
          </nav>

          <div class="flex items-center gap-3">
            <span class="hidden text-sm text-on-surface-variant sm:inline">{{ username }}</span>
            <button type="button" (click)="logout()" class="rounded-full border border-outline-variant px-4 py-2 text-sm font-medium hover:bg-surface-container-low">
              Salir
            </button>
          </div>
        </div>

        <nav class="flex gap-2 overflow-x-auto border-t border-outline-variant/30 px-4 py-3 md:hidden">
          <a routerLink="/partidos" routerLinkActive="bg-primary text-white border-primary" class="whitespace-nowrap rounded-full border border-outline-variant px-3 py-1.5 text-xs font-medium">Partidos</a>
          <a routerLink="/equipos" routerLinkActive="bg-primary text-white border-primary" class="whitespace-nowrap rounded-full border border-outline-variant px-3 py-1.5 text-xs font-medium">Equipos</a>
          <a routerLink="/estadisticas" routerLinkActive="bg-primary text-white border-primary" class="whitespace-nowrap rounded-full border border-outline-variant px-3 py-1.5 text-xs font-medium">Estadísticas</a>
          <a routerLink="/mapas-calor" routerLinkActive="bg-primary text-white border-primary" class="whitespace-nowrap rounded-full border border-outline-variant px-3 py-1.5 text-xs font-medium">Mapas de Calor</a>
        </nav>
      </header>

      <main class="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <router-outlet />
      </main>
    </div>
  `,
})
export class AppShellComponent implements OnInit {
  username = 'Usuario';

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    const current = this.auth.currentUser();
    if (current) {
      this.username = current.username;
      return;
    }
    this.auth.me().subscribe({
      next: (user) => {
        this.auth.setCurrentUser(user);
        this.username = user.username;
      },
      error: () => {
        this.auth.logout();
        void this.router.navigateByUrl('/login');
      },
    });
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
