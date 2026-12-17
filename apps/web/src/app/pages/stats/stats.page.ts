import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FootballService } from '../../football/football.service';
import { StatsResponse } from '../../football/football.models';

@Component({
  selector: 'app-stats-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Métricas</p>
          <h1 class="mt-2 font-headline text-4xl font-bold tracking-tight">Estadísticas</h1>
          <p class="mt-2 text-on-surface-variant">Rendimiento avanzado de liga, modelo de xG y líderes individuales.</p>
        </div>
        <span *ngIf="stats" class="rounded-full px-3 py-1 text-xs font-medium" [ngClass]="stats.source === 'sportmonks' ? 'bg-secondary-container text-secondary' : 'bg-surface-container-high text-on-surface-variant'">
          Fuente: {{ stats.source === 'sportmonks' ? 'SportMonks' : 'Fallback' }}
        </span>
      </div>

      <div *ngIf="loading" class="rounded-2xl bg-surface-container-lowest p-6 text-on-surface-variant ring-1 ring-outline-variant/30">Cargando estadísticas...</div>
      <div *ngIf="error" class="rounded-2xl bg-red-50 p-6 ring-1 ring-red-100">
        <p class="text-sm text-primary">{{ error }}</p>
        <button type="button" (click)="load()" class="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white">Reintentar</button>
      </div>

      <ng-container *ngIf="stats && !loading">
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article *ngFor="let metric of stats.advancedMetrics" class="rounded-2xl bg-surface-container-lowest p-5 ring-1 ring-outline-variant/30">
            <p class="text-sm text-on-surface-variant">{{ metric.label }}</p>
            <p class="mt-2 font-mono text-3xl font-medium tabular-nums text-on-surface">{{ metric.value }}</p>
            <p class="mt-3 text-xs leading-5 text-on-surface-variant">{{ metric.context }}</p>
          </article>
        </div>

        <div class="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <article class="rounded-2xl bg-surface-container-lowest p-6 ring-1 ring-outline-variant/30">
            <div class="flex items-end justify-between gap-4">
              <div>
                <h2 class="font-headline text-2xl font-semibold">xG acumulado por club</h2>
                <p class="mt-1 text-sm text-on-surface-variant">Comparativa entre goles esperados y goles reales.</p>
              </div>
              <div class="flex gap-4 text-xs">
                <span class="flex items-center gap-2"><span class="h-2.5 w-2.5 rounded-full bg-primary"></span>xG</span>
                <span class="flex items-center gap-2"><span class="h-2.5 w-2.5 rounded-full bg-secondary"></span>Goles</span>
              </div>
            </div>

            <div class="mt-6 space-y-5">
              <div *ngFor="let row of stats.xgTable">
                <div class="mb-2 flex items-center justify-between gap-3 text-sm">
                  <span class="font-medium">{{ row.teamName }}</span>
                  <span class="font-mono text-xs tabular-nums text-on-surface-variant">{{ row.xg }} xG · {{ row.goals }} goles</span>
                </div>
                <div class="space-y-2">
                  <div class="h-2.5 rounded-full bg-surface-container-high">
                    <div class="h-2.5 rounded-full bg-primary" [style.width.%]="(row.xg / maxXg()) * 100"></div>
                  </div>
                  <div class="h-2.5 rounded-full bg-surface-container-high">
                    <div class="h-2.5 rounded-full bg-secondary" [style.width.%]="(row.goals / maxXg()) * 100"></div>
                  </div>
                </div>
              </div>
            </div>
          </article>

          <article class="rounded-2xl bg-surface-container-lowest p-6 ring-1 ring-outline-variant/30">
            <h2 class="font-headline text-2xl font-semibold">Líderes individuales</h2>
            <p class="mt-1 text-sm text-on-surface-variant">Jugadores con mayor impacto en el modelo ofensivo.</p>

            <div class="mt-5 space-y-3">
              <div *ngFor="let leader of stats.leaders" class="flex items-center justify-between gap-4 rounded-xl bg-surface-container-low px-4 py-4">
                <div class="flex items-center gap-4">
                  <span class="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-lowest font-mono text-sm font-medium tabular-nums text-primary">#{{ leader.rank }}</span>
                  <div>
                    <p class="font-medium">{{ leader.playerName }}</p>
                    <p class="text-xs text-on-surface-variant">{{ leader.teamName }} · {{ leader.metric }}</p>
                  </div>
                </div>
                <p class="font-mono text-xl font-medium tabular-nums">{{ leader.value }}</p>
              </div>
            </div>
          </article>
        </div>
      </ng-container>
    </section>
  `,
})
export class StatsPage implements OnInit {
  stats: StatsResponse | null = null;
  loading = true;
  error = '';

  constructor(private readonly football: FootballService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.football.getStats().subscribe({
      next: (res) => {
        this.stats = res;
        this.loading = false;
      },
      error: () => {
        this.error = 'No se pudieron cargar las estadísticas.';
        this.loading = false;
      },
    });
  }

  maxXg(): number {
    if (!this.stats) return 1;
    return Math.max(...this.stats.xgTable.map((r) => Math.max(r.xg, r.goals)), 1);
  }
}
