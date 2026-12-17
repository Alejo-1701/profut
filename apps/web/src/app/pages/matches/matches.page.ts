import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FootballService } from '../../football/football.service';
import { MatchDetail, MatchListItem, HeatPoint } from '../../football/football.models';
import { PitchHeatmapComponent } from '../../shared/pitch-heatmap/pitch-heatmap.component';

type MobileTab = 'stats' | 'tactica' | 'heatmap' | 'jugadores';
type HeatFilter = 'local' | 'visitante' | 'ambos';

@Component({
  selector: 'app-matches-page',
  standalone: true,
  imports: [CommonModule, PitchHeatmapComponent],
  template: `
    <section class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Jornada</p>
          <h1 class="mt-2 font-headline text-4xl font-bold tracking-tight">Análisis de Partido</h1>
          <p class="mt-2 text-on-surface-variant">Lectura editorial, táctica y territorial del encuentro.</p>
        </div>
        <div class="flex items-center gap-2" *ngIf="source">
          <span class="rounded-full px-3 py-1 text-xs font-medium" [ngClass]="source === 'sportmonks' ? 'bg-secondary-container text-secondary' : 'bg-surface-container-high text-on-surface-variant'">
            Fuente: {{ source === 'sportmonks' ? 'SportMonks' : 'Fallback' }}
          </span>
        </div>
      </div>

      <div *ngIf="loadingList" class="rounded-2xl bg-surface-container-lowest p-6 text-on-surface-variant ring-1 ring-outline-variant/30">Cargando partidos...</div>
      <div *ngIf="listError" class="rounded-2xl bg-red-50 p-6 ring-1 ring-red-100">
        <p class="text-sm text-primary">{{ listError }}</p>
        <button type="button" (click)="loadMatches()" class="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white">Reintentar</button>
      </div>

      <div *ngIf="!loadingList && matches.length" class="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <button *ngFor="let match of matches" type="button" (click)="selectMatch(match.id)"
          class="rounded-2xl border p-4 text-left transition"
          [ngClass]="selectedMatchId === match.id ? 'border-primary bg-surface-container-lowest ring-1 ring-primary/20' : 'border-outline-variant/30 bg-surface-container-lowest hover:bg-surface-container-low'">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono text-xs tabular-nums text-on-surface-variant">{{ match.date }}</span>
            <span class="text-xs font-medium" [ngClass]="match.status.includes('vivo') ? 'text-secondary' : 'text-on-surface-variant'">{{ match.status }}</span>
          </div>
          <div class="mt-3 flex items-center justify-between gap-2">
            <span class="font-headline text-base font-semibold">{{ match.homeTeam.shortName }}</span>
            <span class="font-mono text-xl font-medium tabular-nums">{{ match.homeScore }} - {{ match.awayScore }}</span>
            <span class="font-headline text-base font-semibold">{{ match.awayTeam.shortName }}</span>
          </div>
          <p class="mt-2 font-mono text-xs tabular-nums text-on-surface-variant">xG {{ match.homeXg }} - {{ match.awayXg }}</p>
        </button>
      </div>

      <div *ngIf="loadingDetail" class="rounded-2xl bg-surface-container-lowest p-6 text-on-surface-variant ring-1 ring-outline-variant/30">Cargando análisis del partido...</div>
      <div *ngIf="detailError" class="rounded-2xl bg-red-50 p-6 ring-1 ring-red-100">
        <p class="text-sm text-primary">{{ detailError }}</p>
        <button type="button" (click)="retryDetail()" class="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white">Reintentar</button>
      </div>

      <ng-container *ngIf="detail && !loadingDetail">
        <article class="rounded-2xl bg-surface-container-lowest p-6 ring-1 ring-outline-variant/30 sm:p-8">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p class="font-mono text-xs uppercase tracking-[0.18em] text-on-surface-variant">{{ detail.competition }}</p>
              <p class="mt-2 text-sm text-on-surface-variant">{{ detail.venue }} · {{ detail.date }} · {{ detail.time }}</p>
            </div>
            <span class="rounded-full bg-surface-container-low px-3 py-1 text-xs font-medium text-secondary">{{ detail.status }}</span>
          </div>

          <div class="mt-8 grid gap-6 lg:grid-cols-[1fr_auto_1fr] lg:items-end">
            <div>
              <p class="font-headline text-2xl font-bold sm:text-3xl">{{ detail.homeTeam.name }}</p>
              <p class="mt-1 font-mono text-sm uppercase tracking-wide text-primary">Local</p>
            </div>
            <div class="text-center">
              <div class="flex items-center justify-center gap-4">
                <span class="font-headline text-6xl font-bold tabular-nums tracking-tight text-primary sm:text-7xl">{{ detail.homeScore }}</span>
                <span class="font-headline text-3xl font-medium text-on-surface-variant">-</span>
                <span class="font-headline text-6xl font-bold tabular-nums tracking-tight text-secondary sm:text-7xl">{{ detail.awayScore }}</span>
              </div>
              <p class="mt-3 font-mono text-sm tabular-nums text-on-surface-variant">xG {{ detail.homeXg }} - {{ detail.awayXg }}</p>
            </div>
            <div class="lg:text-right">
              <p class="font-headline text-2xl font-bold sm:text-3xl">{{ detail.awayTeam.name }}</p>
              <p class="mt-1 font-mono text-sm uppercase tracking-wide text-secondary">Visitante</p>
            </div>
          </div>
        </article>

        <div class="flex gap-2 overflow-x-auto md:hidden">
          <button *ngFor="let tab of mobileTabs" type="button" (click)="activeTab = tab.id"
            class="whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium"
            [ngClass]="activeTab === tab.id ? 'bg-primary text-white' : 'bg-surface-container-low text-on-surface-variant'">
            {{ tab.label }}
          </button>
        </div>

        <div class="grid gap-6 xl:grid-cols-2">
          <article class="rounded-2xl bg-surface-container-lowest p-6 ring-1 ring-outline-variant/30" [ngClass]="{'hidden md:block': activeTab !== 'stats'}">
            <div class="mb-5 flex items-center justify-between">
              <h2 class="font-headline text-2xl font-semibold">Comparativa de equipo</h2>
              <div class="flex gap-4 text-xs font-medium">
                <span class="flex items-center gap-2"><span class="h-2.5 w-2.5 rounded-full bg-primary"></span>Local</span>
                <span class="flex items-center gap-2"><span class="h-2.5 w-2.5 rounded-full bg-secondary"></span>Visitante</span>
              </div>
            </div>
            <div class="space-y-4">
              <div *ngFor="let stat of detail.stats">
                <div class="mb-1 flex items-center justify-between gap-3 text-sm">
                  <span class="font-mono tabular-nums text-primary">{{ formatStat(stat.home, stat.format) }}</span>
                  <span class="text-on-surface-variant">{{ stat.label }}</span>
                  <span class="font-mono tabular-nums text-secondary">{{ formatStat(stat.away, stat.format) }}</span>
                </div>
                <div class="grid grid-cols-2 gap-2">
                  <div class="flex justify-end rounded-full bg-surface-container-high">
                    <div class="h-2 rounded-full bg-primary" [style.width.%]="barWidth(stat.home, stat.away)"></div>
                  </div>
                  <div class="rounded-full bg-surface-container-high">
                    <div class="h-2 rounded-full bg-secondary" [style.width.%]="barWidth(stat.away, stat.home)"></div>
                  </div>
                </div>
              </div>
            </div>
          </article>

          <article class="rounded-2xl bg-surface-container-lowest p-6 ring-1 ring-outline-variant/30" [ngClass]="{'hidden md:block': activeTab !== 'tactica'}">
            <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Lectura táctica</p>
            <h2 class="mt-2 font-headline text-2xl font-semibold">Claves del encuentro</h2>
            <p class="mt-4 leading-7 text-on-surface-variant">{{ detail.tacticalNote }}</p>
            <div class="mt-6 grid gap-3 sm:grid-cols-2">
              <div class="rounded-xl bg-surface-container-low p-4">
                <p class="text-xs uppercase tracking-wide text-on-surface-variant">Equipo local</p>
                <p class="mt-2 font-headline text-lg font-semibold">{{ detail.homeTeam.name }}</p>
                <p class="mt-1 font-mono text-sm tabular-nums text-primary">xG {{ detail.homeXg }}</p>
              </div>
              <div class="rounded-xl bg-surface-container-low p-4">
                <p class="text-xs uppercase tracking-wide text-on-surface-variant">Equipo visitante</p>
                <p class="mt-2 font-headline text-lg font-semibold">{{ detail.awayTeam.name }}</p>
                <p class="mt-1 font-mono text-sm tabular-nums text-secondary">xG {{ detail.awayXg }}</p>
              </div>
            </div>
          </article>
        </div>

        <div class="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <article class="rounded-2xl bg-surface-container-lowest p-6 ring-1 ring-outline-variant/30" [ngClass]="{'hidden md:block': activeTab !== 'heatmap'}">
            <div class="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Mapa de calor</p>
                <h2 class="mt-2 font-headline text-2xl font-semibold">Territorio y presión</h2>
              </div>
              <div class="flex gap-2">
                <button type="button" (click)="heatFilter='local'" class="rounded-full px-3 py-1.5 text-xs font-medium" [ngClass]="heatFilter==='local' ? 'bg-primary text-white' : 'bg-surface-container-low text-on-surface-variant'">Local</button>
                <button type="button" (click)="heatFilter='visitante'" class="rounded-full px-3 py-1.5 text-xs font-medium" [ngClass]="heatFilter==='visitante' ? 'bg-secondary text-white' : 'bg-surface-container-low text-on-surface-variant'">Visitante</button>
                <button type="button" (click)="heatFilter='ambos'" class="rounded-full px-3 py-1.5 text-xs font-medium" [ngClass]="heatFilter==='ambos' ? 'bg-on-surface text-white' : 'bg-surface-container-low text-on-surface-variant'">Ambos</button>
              </div>
            </div>
            <div class="mt-5">
              <app-pitch-heatmap [points]="activeHeatPoints()"></app-pitch-heatmap>
            </div>
            <p class="mt-3 text-xs text-on-surface-variant">Vista: {{ heatFilter }} · {{ detail.heatmap.teamName }}</p>
          </article>

          <article class="rounded-2xl bg-surface-container-lowest p-6 ring-1 ring-outline-variant/30" [ngClass]="{'hidden md:block': activeTab !== 'jugadores'}">
            <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Jugadores destacados</p>
            <h2 class="mt-2 font-headline text-2xl font-semibold">Influencia en el partido</h2>
            <div class="mt-5 space-y-3">
              <div *ngFor="let player of detail.keyPlayers" class="flex items-center justify-between gap-4 rounded-xl bg-surface-container-low px-4 py-3">
                <div>
                  <p class="font-medium">{{ player.name }}</p>
                  <p class="text-xs text-on-surface-variant">{{ player.teamName }} · {{ player.position }}</p>
                </div>
                <div class="text-right">
                  <p class="font-mono text-sm font-medium tabular-nums">xG {{ player.xg }}</p>
                  <p class="font-mono text-xs tabular-nums text-on-surface-variant">{{ player.touches }} toques</p>
                </div>
              </div>
            </div>
          </article>
        </div>
      </ng-container>
    </section>
  `,
})
export class MatchesPage implements OnInit {
  matches: MatchListItem[] = [];
  selectedMatchId: number | null = null;
  detail: MatchDetail | null = null;
  source = '';
  loadingList = true;
  loadingDetail = false;
  listError = '';
  detailError = '';
  activeTab: MobileTab = 'stats';
  heatFilter: HeatFilter = 'local';
  readonly mobileTabs: Array<{ id: MobileTab; label: string }> = [
    { id: 'stats', label: 'Stats' },
    { id: 'tactica', label: 'Lectura táctica' },
    { id: 'heatmap', label: 'Mapa de calor' },
    { id: 'jugadores', label: 'Jugadores' },
  ];

  constructor(private readonly football: FootballService) {}

  ngOnInit(): void {
    this.loadMatches();
  }

  loadMatches(): void {
    this.loadingList = true;
    this.listError = '';
    this.football.getMatches().subscribe({
      next: (res) => {
        this.matches = res.matches;
        this.source = res.source;
        this.loadingList = false;
        if (this.matches.length > 0) {
          this.selectMatch(this.matches[0].id);
        }
      },
      error: () => {
        this.loadingList = false;
        this.listError = 'No se pudieron cargar los partidos.';
      },
    });
  }

  selectMatch(id: number): void {
    this.selectedMatchId = id;
    this.loadingDetail = true;
    this.detailError = '';
    this.football.getMatch(id).subscribe({
      next: (res) => {
        this.detail = res;
        this.source = res.source;
        this.loadingDetail = false;
      },
      error: () => {
        this.loadingDetail = false;
        this.detailError = 'No se pudo cargar el análisis del partido.';
      },
    });
  }

  retryDetail(): void {
    if (this.selectedMatchId) this.selectMatch(this.selectedMatchId);
  }

  formatStat(value: number, format?: string): string {
    if (format === 'percent') return `${value}%`;
    if (format === 'decimal') return value.toFixed(2);
    return String(value);
  }

  barWidth(value: number, other: number): number {
    const total = value + other;
    if (total <= 0) return 0;
    return (value / total) * 100;
  }

  activeHeatPoints(): HeatPoint[] {
    if (!this.detail) return [];
    const home = this.detail.heatmap.points;
    const away = home.map((p) => ({ x: 100 - p.x, y: 100 - p.y, intensity: p.intensity * 0.85 }));
    if (this.heatFilter === 'local') return home;
    if (this.heatFilter === 'visitante') return away;
    return [...home, ...away];
  }
}
