import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FootballService } from '../../football/football.service';
import { HeatmapDetailResponse, HeatmapSummary } from '../../football/football.models';
import { PitchHeatmapComponent } from '../../shared/pitch-heatmap/pitch-heatmap.component';

@Component({
  selector: 'app-heatmaps-page',
  standalone: true,
  imports: [CommonModule, PitchHeatmapComponent],
  template: `
    <section class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Territorio</p>
          <h1 class="mt-2 font-headline text-4xl font-bold tracking-tight">Mapas de Calor</h1>
          <p class="mt-2 text-on-surface-variant">Influencia espacial, zonas de toque y distribución por tercios.</p>
        </div>
        <span *ngIf="detail" class="rounded-full px-3 py-1 text-xs font-medium" [ngClass]="detail.source === 'sportmonks' ? 'bg-secondary-container text-secondary' : 'bg-surface-container-high text-on-surface-variant'">
          Fuente: {{ detail.source === 'sportmonks' ? 'SportMonks' : 'Fallback' }}
        </span>
      </div>

      <div *ngIf="loadingList" class="rounded-2xl bg-surface-container-lowest p-6 text-on-surface-variant ring-1 ring-outline-variant/30">Cargando jugadores...</div>
      <div *ngIf="listError" class="rounded-2xl bg-red-50 p-6 ring-1 ring-red-100">
        <p class="text-sm text-primary">{{ listError }}</p>
        <button type="button" (click)="loadPlayers()" class="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white">Reintentar</button>
      </div>

      <div *ngIf="!loadingList && !listError" class="grid gap-6 xl:grid-cols-[340px_1fr]">
        <aside class="space-y-3">
          <p class="font-mono text-xs uppercase tracking-[0.18em] text-on-surface-variant">Seleccionar jugador</p>
          <button *ngFor="let player of players" type="button" (click)="select(player.playerId)"
            class="w-full rounded-2xl border px-4 py-4 text-left transition"
            [ngClass]="selectedId === player.playerId ? 'border-primary bg-surface-container-lowest ring-1 ring-primary/20' : 'border-outline-variant/30 bg-surface-container-lowest hover:bg-surface-container-low'">
            <div class="flex items-start justify-between gap-3">
              <div>
                <p class="font-headline text-lg font-semibold">{{ player.playerName }}</p>
                <p class="text-sm text-on-surface-variant">{{ player.teamName }}</p>
                <p class="mt-1 text-xs text-on-surface-variant">{{ player.position }}</p>
              </div>
              <span class="rounded-full bg-surface-container-low px-2.5 py-1 font-mono text-[11px] tabular-nums text-primary">xG {{ player.xg }}</span>
            </div>
            <p class="mt-3 font-mono text-xs tabular-nums text-on-surface-variant">{{ player.touches }} toques registrados</p>
          </button>
        </aside>

        <div class="space-y-4">
          <div *ngIf="loadingDetail" class="rounded-2xl bg-surface-container-lowest p-6 text-on-surface-variant ring-1 ring-outline-variant/30">Cargando mapa de calor...</div>
          <div *ngIf="detailError" class="rounded-2xl bg-red-50 p-6 ring-1 ring-red-100">
            <p class="text-sm text-primary">{{ detailError }}</p>
            <button type="button" (click)="retryDetail()" class="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white">Reintentar</button>
          </div>

          <article *ngIf="detail && !loadingDetail" class="rounded-2xl bg-surface-container-lowest p-6 ring-1 ring-outline-variant/30">
            <div class="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p class="font-mono text-xs uppercase tracking-[0.2em] text-secondary">Jugador seleccionado</p>
                <h2 class="mt-2 font-headline text-3xl font-bold">{{ detail.heatmap.playerName }}</h2>
                <p class="mt-1 text-on-surface-variant">{{ detail.heatmap.teamName }} · {{ detail.heatmap.position }}</p>
              </div>
              <div class="max-w-md rounded-xl bg-surface-container-low p-4">
                <p class="text-sm leading-6 text-on-surface-variant">{{ detail.heatmap.summary }}</p>
              </div>
            </div>

            <div class="mt-6 grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
              <div>
                <div class="mb-3 flex items-center justify-between">
                  <h3 class="font-headline text-xl font-semibold">Zona de influencia</h3>
                  <div class="flex gap-3 text-xs text-on-surface-variant">
                    <span class="flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-heat-high"></span>Alta</span>
                    <span class="flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-heat-mid"></span>Media</span>
                    <span class="flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-heat-low"></span>Baja</span>
                  </div>
                </div>
                <app-pitch-heatmap [points]="detail.heatmap.points"></app-pitch-heatmap>
              </div>

              <div class="space-y-6">
                <div>
                  <h3 class="font-headline text-xl font-semibold">Distribución por tercios</h3>
                  <div class="mt-4 space-y-4">
                    <div *ngFor="let zone of detail.heatmap.zones">
                      <div class="mb-1 flex items-center justify-between text-sm">
                        <span class="font-medium">{{ zone.zone }}</span>
                        <span class="font-mono tabular-nums text-on-surface-variant">{{ zone.touches }} toques · {{ zone.percent }}%</span>
                      </div>
                      <div class="h-2.5 rounded-full bg-surface-container-high">
                        <div class="h-2.5 rounded-full" [ngClass]="zone.zone === 'Ofensivo' ? 'bg-heat-high' : (zone.zone === 'Medio' ? 'bg-heat-mid' : 'bg-heat-low')" [style.width.%]="zone.percent"></div>
                      </div>
                    </div>
                  </div>
                </div>

                <div class="grid grid-cols-2 gap-3">
                  <div class="rounded-xl bg-surface-container-low p-4">
                    <p class="text-xs uppercase tracking-wide text-on-surface-variant">Toques totales</p>
                    <p class="mt-2 font-mono text-2xl font-medium tabular-nums">{{ totalTouches(detail) }}</p>
                  </div>
                  <div class="rounded-xl bg-surface-container-low p-4">
                    <p class="text-xs uppercase tracking-wide text-on-surface-variant">Zonas activas</p>
                    <p class="mt-2 font-mono text-2xl font-medium tabular-nums">{{ detail.heatmap.points.length }}</p>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  `,
})
export class HeatmapsPage implements OnInit {
  players: HeatmapSummary[] = [];
  selectedId: number | null = null;
  detail: HeatmapDetailResponse | null = null;
  loadingList = true;
  loadingDetail = false;
  listError = '';
  detailError = '';

  constructor(private readonly football: FootballService) {}

  ngOnInit(): void {
    this.loadPlayers();
  }

  loadPlayers(): void {
    this.loadingList = true;
    this.listError = '';
    this.football.getHeatmaps().subscribe({
      next: (res) => {
        this.players = res.players;
        this.loadingList = false;
        if (this.players.length > 0) {
          this.select(this.players[0].playerId);
        }
      },
      error: () => {
        this.listError = 'No se pudieron cargar los jugadores.';
        this.loadingList = false;
      },
    });
  }

  select(playerId: number): void {
    this.selectedId = playerId;
    this.loadingDetail = true;
    this.detailError = '';
    this.football.getHeatmap(playerId).subscribe({
      next: (res) => {
        this.detail = res;
        this.loadingDetail = false;
      },
      error: () => {
        this.detailError = 'No se pudo cargar el detalle del mapa de calor.';
        this.loadingDetail = false;
      },
    });
  }

  retryDetail(): void {
    if (this.selectedId) this.select(this.selectedId);
  }

  totalTouches(detail: HeatmapDetailResponse): number {
    return detail.heatmap.zones.reduce((sum, z) => sum + z.touches, 0);
  }
}
