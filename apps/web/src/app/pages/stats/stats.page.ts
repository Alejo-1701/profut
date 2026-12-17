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
      <div>
        <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Métricas</p>
        <h1 class="mt-2 font-headline text-4xl font-bold tracking-tight">Estadísticas</h1>
        <p class="mt-2 text-on-surface-variant">Lectura avanzada de rendimiento colectivo e individual.</p>
      </div>

      <p *ngIf="loading" class="text-on-surface-variant">Cargando estadísticas...</p>
      <p *ngIf="error" class="rounded-xl bg-red-50 px-4 py-3 text-sm text-primary">{{ error }}</p>

      <div *ngIf="stats" class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article *ngFor="let metric of stats.advancedMetrics" class="rounded-2xl bg-surface-container-lowest p-5 ring-1 ring-outline-variant/30">
          <p class="text-sm text-on-surface-variant">{{ metric.label }}</p>
          <p class="mt-2 font-mono text-3xl font-medium tabular-nums text-on-surface">{{ metric.value }}</p>
          <p class="mt-2 text-xs text-on-surface-variant">{{ metric.context }}</p>
        </article>
      </div>

      <div *ngIf="stats" class="grid gap-6 lg:grid-cols-2">
        <div class="rounded-2xl bg-surface-container-lowest p-5 ring-1 ring-outline-variant/30">
          <h2 class="font-headline text-2xl font-semibold">xG acumulado por club</h2>
          <div class="mt-4 space-y-4">
            <div *ngFor="let row of stats.xgTable">
              <div class="mb-1 flex items-center justify-between text-sm">
                <span class="font-medium">{{ row.teamName }}</span>
                <span class="font-mono tabular-nums text-on-surface-variant">{{ row.xg }} xG / {{ row.goals }} goles</span>
              </div>
              <div class="h-2 rounded-full bg-surface-container-high">
                <div class="h-2 rounded-full bg-primary" [style.width.%]="(row.xg / 65) * 100"></div>
              </div>
            </div>
          </div>
        </div>

        <div class="rounded-2xl bg-surface-container-lowest p-5 ring-1 ring-outline-variant/30">
          <h2 class="font-headline text-2xl font-semibold">Líderes individuales</h2>
          <div class="mt-4 space-y-3">
            <div *ngFor="let leader of stats.leaders" class="flex items-center justify-between rounded-xl bg-surface-container-low px-4 py-3">
              <div class="flex items-center gap-3">
                <span class="font-mono text-sm tabular-nums text-primary">#{{ leader.rank }}</span>
                <div>
                  <p class="font-medium">{{ leader.playerName }}</p>
                  <p class="text-xs text-on-surface-variant">{{ leader.teamName }}</p>
                </div>
              </div>
              <div class="text-right">
                <p class="font-mono font-medium tabular-nums">{{ leader.value }}</p>
                <p class="text-xs text-on-surface-variant">{{ leader.metric }}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class StatsPage implements OnInit {
  stats: StatsResponse | null = null;
  loading = true;
  error = '';

  constructor(private readonly football: FootballService) {}

  ngOnInit(): void {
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
}
