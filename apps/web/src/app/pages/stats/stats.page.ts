import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FootballService } from '../../football/football.service';
import { LeagueSummary, StatsResponse } from '../../football/football.models';
import { LeaguePickerComponent } from '../../shared/league-picker/league-picker.component';
import { TeamCrestComponent } from '../../shared/team-crest/team-crest.component';

@Component({
  selector: 'app-stats-page',
  standalone: true,
  imports: [CommonModule, TeamCrestComponent, LeaguePickerComponent],
  template: `
    <div class="flex flex-col gap-gutter-md md:gap-gutter-lg">
      <!-- Page Header -->
      <section class="flex flex-wrap items-end justify-between gap-gutter-sm md:gap-gutter-md">
        <div class="flex flex-col gap-gutter-xs">
          <h1 class="font-headline text-headline-md md:text-headline-lg text-on-surface">
            <span class="md:hidden">Estadísticas de liga</span>
            <span class="hidden md:inline">Estadísticas avanzadas</span>
          </h1>
          <p class="font-body text-body-sm md:text-body-md text-on-surface-variant">
            <span class="md:hidden">Promedios y líderes de {{ activeLeagueName() }}</span>
            <span class="hidden md:inline">Métricas ofensivas, eficiencia de tiro y líderes de {{ activeLeagueName() }}.</span>
          </p>
        </div>

        <span
          *ngIf="stats"
          class="hidden md:inline-flex items-center rounded-full px-gutter-md py-gutter-xs font-label text-label-sm"
          [ngClass]="stats.source !== 'fallback' ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface-variant'"
        >
          Fuente: {{ stats.source === 'hybrid' ? 'SportMonks + Football-Data' : (stats.source === 'football-data' ? 'Football-Data' : (stats.source === 'sportmonks' ? 'SportMonks' : (stats.source === 'api-football' ? 'API-Football' : 'Datos locales'))) }}
        </span>
      </section>

      <!-- Dynamic League Selector (All API Leagues + Search Explorer) -->
      <app-league-picker
        [leagues]="leagues"
        [selectedLeagueId]="selectedLeagueId"
        [allowAll]="false"
        (leagueChange)="onLeagueSelected($event)"
      ></app-league-picker>

      <!-- Loading / Error -->
      <div *ngIf="loading" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-body-md text-on-surface-variant">
        Cargando estadísticas de temporada...
      </div>
      <div *ngIf="error" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-primary/30 flex flex-wrap items-center justify-between gap-gutter-sm">
        <p class="font-body text-body-md text-primary">{{ error }}</p>
        <button type="button" (click)="load()" class="rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm">
          Reintentar
        </button>
      </div>

      <ng-container *ngIf="stats && !loading">
        <!-- Season KPI Cards -->
        <section aria-label="Indicadores globales" class="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm md:gap-gutter-md items-stretch">
          <article
            *ngFor="let metric of stats.advancedMetrics; let i = index"
            class="bg-surface-container-lowest rounded-lg p-gutter-md md:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-xs"
          >
            <span class="font-label text-label-sm text-on-surface-variant">{{ metric.label }}</span>
            <span class="font-stat text-stat-lg tabular-nums" [ngClass]="kpiColor(i)">{{ metric.value }}</span>
            <span class="hidden md:inline font-body text-body-sm text-on-surface-variant">{{ metric.context }}</span>
          </article>
        </section>

        <!-- Club Comparison + Leaders Split -->
        <div class="grid grid-cols-12 gap-gutter-md md:gap-gutter-lg items-start">
          <!-- Left: Team Attacking Efficiency -->
          <article class="col-span-12 lg:col-span-5 bg-surface-container-lowest rounded-lg p-gutter-md md:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-sm md:gap-gutter-md">
            <header class="flex items-center justify-between gap-gutter-sm">
              <h2 class="font-title text-title-md md:font-headline md:text-headline-md text-on-surface">Producción ofensiva (xG)</h2>
              <span class="hidden md:inline font-label text-label-sm text-on-surface-variant">{{ activeLeagueName() }}</span>
            </header>

            <div class="flex flex-col gap-gutter-sm md:gap-gutter-md">
              <div *ngFor="let row of stats.xgTable; let i = index" class="flex flex-col gap-gutter-xs">
                <div class="flex items-center justify-between gap-gutter-sm">
                  <div class="flex items-center gap-gutter-xs min-w-0">
                    <app-team-crest
                      [logoUrl]="row.logoUrl"
                      [abbr]="row.crest"
                      [name]="row.teamName"
                      size="xs"
                      [tone]="i === 0 ? 'primary' : (i === 1 ? 'secondary' : 'neutral')"
                    ></app-team-crest>
                    <span class="font-body text-body-sm md:font-label md:text-label-lg text-on-surface truncate">{{ row.teamName }}</span>
                  </div>
                  <span class="font-stat text-stat-sm md:text-stat-md tabular-nums shrink-0" [ngClass]="barTextColor(i)">
                    {{ row.xg | number:'1.1-1' }} xG · {{ row.goals }} GF
                  </span>
                </div>
                <div class="h-2.5 md:h-3 w-full rounded-full bg-surface-container-high overflow-hidden">
                  <div class="h-full rounded-full" [ngClass]="barBgColor(i)" [style.width.%]="(row.xg / maxXg()) * 100"></div>
                </div>
              </div>
            </div>
          </article>

          <!-- Right: Leaders Table (PC) & Cards (Mobile) -->
          <section class="col-span-12 lg:col-span-7 flex flex-col gap-gutter-sm">
            <!-- Desktop Standard Table -->
            <div class="hidden md:block w-full overflow-x-auto bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-sm">
              <div class="px-gutter-lg py-gutter-md border-b border-outline-variant/30 flex items-center justify-between">
                <h2 class="font-headline text-headline-md text-on-surface">Líderes de la competición</h2>
                <span class="font-label text-label-sm text-on-surface-variant">{{ activeLeagueName() }}</span>
              </div>
              <table class="w-full text-left border-collapse">
                <thead>
                  <tr class="border-b border-outline-variant/40 bg-surface-container-low">
                    <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">Nombre</th>
                    <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">Competición</th>
                    <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">Detalle</th>
                    <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">Valor</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-outline-variant/30">
                  <tr *ngFor="let leader of stats.leaders; let i = index" class="hover:bg-surface-container-low/60 transition-colors duration-state-change">
                    <td class="px-gutter-md py-gutter-sm">
                      <span class="font-label text-label-lg text-on-surface">{{ leader.playerName }}</span>
                    </td>
                    <td class="px-gutter-md py-gutter-sm">
                      <span class="font-body text-body-sm text-on-surface-variant">{{ leader.teamName }}</span>
                    </td>
                    <td class="px-gutter-md py-gutter-sm">
                      <span class="font-body text-body-sm text-on-surface-variant">{{ leader.metric }}</span>
                    </td>
                    <td class="px-gutter-md py-gutter-sm text-right">
                      <span class="font-stat text-stat-md tabular-nums" [ngClass]="leaderColor(i)">
                        {{ leader.value }}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <!-- Mobile Leaders Cards -->
            <div class="flex md:hidden flex-col gap-gutter-sm">
              <h2 class="font-title text-title-md text-on-surface">Líderes</h2>
              <article
                *ngFor="let leader of stats.leaders; let i = index"
                class="bg-surface-container-lowest rounded-lg p-gutter-md border border-outline-variant/40 flex items-center justify-between gap-gutter-sm"
              >
                <div>
                  <h3 class="font-label text-label-lg text-on-surface">{{ leader.playerName }}</h3>
                  <p class="font-body text-body-sm text-on-surface-variant">{{ leader.teamName }} · {{ leader.metric }}</p>
                </div>
                <span class="font-stat text-stat-lg tabular-nums" [ngClass]="leaderColor(i)">
                  {{ leader.value }}
                </span>
              </article>
            </div>
          </section>
        </div>
      </ng-container>
    </div>
  `,
})
export class StatsPage implements OnInit {
  leagues: LeagueSummary[] = [];
  selectedLeagueId: number | null = null;
  stats: StatsResponse | null = null;
  loading = true;
  error = '';

  constructor(private readonly football: FootballService) {}

  ngOnInit(): void {
    this.load();
  }

  onLeagueSelected(leagueId: number | null): void {
    if (leagueId !== null) this.selectLeague(leagueId);
  }

  selectLeague(leagueId: number): void {
    if (this.selectedLeagueId === leagueId) return;
    this.selectedLeagueId = leagueId;
    this.load(leagueId);
  }

  load(leagueId?: number): void {
    this.loading = true;
    this.error = '';
    this.football.getStats(leagueId ?? this.selectedLeagueId ?? undefined).subscribe({
      next: (res) => {
        this.stats = res;
        this.leagues = res.leagues ?? [];
        this.selectedLeagueId = res.selectedLeagueId ?? this.leagues[0]?.id ?? null;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.error = 'No se pudieron cargar las estadísticas.';
      },
    });
  }

  activeLeagueName(): string {
    return this.leagues.find((l) => l.id === this.selectedLeagueId)?.name ?? 'Competición';
  }

  maxXg(): number {
    if (!this.stats?.xgTable.length) return 1;
    return Math.max(...this.stats.xgTable.map((r) => Math.max(r.xg, r.goals)), 1);
  }

  kpiColor(index: number): string {
    const palette = ['text-primary', 'text-secondary', 'text-on-surface', 'text-tertiary'];
    return palette[index % palette.length];
  }

  barTextColor(index: number): string {
    const palette = ['text-primary', 'text-secondary', 'text-tertiary', 'text-on-surface', 'text-on-surface-variant'];
    return palette[index % palette.length];
  }

  barBgColor(index: number): string {
    const palette = ['bg-primary', 'bg-secondary', 'bg-tertiary', 'bg-inverse-surface', 'bg-outline'];
    return palette[index % palette.length];
  }

  leaderColor(index: number): string {
    if (index === 0) return 'text-primary';
    if (index === 1) return 'text-secondary';
    if (index === 2) return 'text-tertiary';
    return 'text-on-surface';
  }
}
