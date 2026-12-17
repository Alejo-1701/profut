import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FootballService } from '../../football/football.service';
import { HeatmapDetailResponse, HeatmapSummary } from '../../football/football.models';

@Component({
  selector: 'app-heatmaps-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="space-y-6">
      <div>
        <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Territorio</p>
        <h1 class="mt-2 font-headline text-4xl font-bold tracking-tight">Mapas de Calor</h1>
        <p class="mt-2 text-on-surface-variant">Zonas de influencia y distribución por tercios.</p>
      </div>

      <p *ngIf="loading" class="text-on-surface-variant">Cargando mapas de calor...</p>
      <p *ngIf="error" class="rounded-xl bg-red-50 px-4 py-3 text-sm text-primary">{{ error }}</p>

      <div class="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div class="space-y-3">
          <button *ngFor="let player of players" type="button" (click)="select(player.playerId)"
            class="w-full rounded-2xl border px-4 py-4 text-left transition"
            [ngClass]="selectedId === player.playerId ? 'border-primary bg-surface-container-lowest ring-1 ring-primary/20' : 'border-outline-variant/30 bg-surface-container-lowest hover:bg-surface-container-low'">
            <p class="font-headline text-lg font-semibold">{{ player.playerName }}</p>
            <p class="text-sm text-on-surface-variant">{{ player.teamName }} · {{ player.position }}</p>
            <p class="mt-2 font-mono text-xs tabular-nums text-on-surface-variant">xG {{ player.xg }} · {{ player.touches }} toques</p>
          </button>
        </div>

        <div class="rounded-2xl bg-surface-container-lowest p-5 ring-1 ring-outline-variant/30" *ngIf="detail">
          <div class="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p class="font-mono text-xs uppercase tracking-[0.2em] text-secondary">Jugador</p>
              <h2 class="mt-2 font-headline text-3xl font-bold">{{ detail.heatmap.playerName }}</h2>
              <p class="text-on-surface-variant">{{ detail.heatmap.teamName }} · {{ detail.heatmap.position }}</p>
            </div>
            <p class="max-w-md text-sm text-on-surface-variant">{{ detail.heatmap.summary }}</p>
          </div>

          <div class="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
            <div class="rounded-2xl bg-pitch-turf p-4">
              <svg viewBox="0 0 100 100" class="h-auto w-full">
                <rect x="1" y="1" width="98" height="98" fill="none" stroke="#E6F2EB" stroke-opacity="0.6" />
                <line x1="50" y1="1" x2="50" y2="99" stroke="#E6F2EB" stroke-opacity="0.6" />
                <circle cx="50" cy="50" r="12" fill="none" stroke="#E6F2EB" stroke-opacity="0.6" />
                <circle *ngFor="let p of detail.heatmap.points" [attr.cx]="p.x" [attr.cy]="p.y" [attr.r]="8 + p.intensity * 8" [attr.fill]="p.intensity > 0.8 ? '#DC2626' : (p.intensity > 0.65 ? '#F59E0B' : '#0F766E')" [attr.fill-opacity]="0.35 + p.intensity * 0.25" />
              </svg>
            </div>

            <div>
              <h3 class="font-headline text-xl font-semibold">Distribución por tercios</h3>
              <div class="mt-4 space-y-4">
                <div *ngFor="let zone of detail.heatmap.zones">
                  <div class="mb-1 flex items-center justify-between text-sm">
                    <span>{{ zone.zone }}</span>
                    <span class="font-mono tabular-nums text-on-surface-variant">{{ zone.touches }} toques · {{ zone.percent }}%</span>
                  </div>
                  <div class="h-2 rounded-full bg-surface-container-high">
                    <div class="h-2 rounded-full" [ngClass]="zone.zone === 'Ofensivo' ? 'bg-heat-high' : (zone.zone === 'Medio' ? 'bg-heat-mid' : 'bg-heat-low')" [style.width.%]="zone.percent"></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class HeatmapsPage implements OnInit {
  players: HeatmapSummary[] = [];
  selectedId: number | null = null;
  detail: HeatmapDetailResponse | null = null;
  loading = true;
  error = '';

  constructor(private readonly football: FootballService) {}

  ngOnInit(): void {
    this.football.getHeatmaps().subscribe({
      next: (res) => {
        this.players = res.players;
        this.loading = false;
        if (this.players.length > 0) {
          this.select(this.players[0].playerId);
        }
      },
      error: () => {
        this.error = 'No se pudieron cargar los mapas de calor.';
        this.loading = false;
      },
    });
  }

  select(playerId: number): void {
    this.selectedId = playerId;
    this.football.getHeatmap(playerId).subscribe({
      next: (res) => (this.detail = res),
      error: () => (this.error = 'No se pudo cargar el detalle del mapa de calor.'),
    });
  }
}
