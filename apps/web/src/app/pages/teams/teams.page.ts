import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FootballService } from '../../football/football.service';
import { LeagueSummary, StandingRow, TeamCard } from '../../football/football.models';
import { LeaguePickerComponent } from '../../shared/league-picker/league-picker.component';
import { TeamCrestComponent } from '../../shared/team-crest/team-crest.component';
import { FavoritesService } from '../../shared/favorites/favorites.service';

@Component({
  selector: 'app-teams-page',
  standalone: true,
  imports: [CommonModule, FormsModule, TeamCrestComponent, LeaguePickerComponent],
  template: `
    <div class="flex flex-col gap-gutter-md md:gap-gutter-lg">
      <!-- Page Header -->
      <section class="flex flex-wrap items-center md:items-end justify-between gap-gutter-sm md:gap-gutter-md">
        <div class="flex flex-col gap-gutter-xs">
          <h1 class="font-headline text-headline-md md:text-headline-lg text-on-surface">
            <span class="md:hidden">Equipos</span>
            <span class="hidden md:inline">Equipos y clasificación</span>
          </h1>
          <p class="font-body text-body-sm md:text-body-md text-on-surface-variant">
            <span class="md:hidden">Clasificación y forma de {{ activeLeagueName() }}</span>
            <span class="hidden md:inline">
              Rendimiento colectivo, forma reciente y tabla general de {{ activeLeagueName() }} {{ activeSeasonName() }}.
            </span>
          </p>
        </div>

        <span class="md:hidden rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm">
          {{ activeSeasonName() }}
        </span>
      </section>

      <!-- Dynamic League Selector (All Leagues from API + Search Explorer) -->
      <app-league-picker
        [leagues]="leagues"
        [selectedLeagueId]="selectedLeagueId"
        [allowAll]="false"
        (leagueChange)="onLeagueSelected($event)"
      ></app-league-picker>

      <!-- Loading / Error -->
      <div *ngIf="loading" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-body-md text-on-surface-variant">
        Cargando equipos y clasificación...
      </div>
      <div *ngIf="error" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-primary/30 flex flex-wrap items-center justify-between gap-gutter-sm">
        <p class="font-body text-body-md text-primary">{{ error }}</p>
        <button type="button" (click)="load()" class="rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm">
          Reintentar
        </button>
      </div>

      <ng-container *ngIf="!loading && !error">
        <!-- Featured Club Cards Grid (2 cols mobile, 4 cols desktop) -->
        <section aria-label="Clubes destacados" class="grid grid-cols-2 lg:grid-cols-4 gap-gutter-sm md:gap-gutter-md items-stretch">
          <div
            *ngFor="let team of featuredCards(); let i = index"
            class="relative bg-surface-container-lowest hover:bg-surface-container-low rounded-lg shadow-sm border border-outline-variant/40 hover:border-primary/50 h-full transition-colors duration-state-change"
          >
            <button
              type="button"
              (click)="toggleTeamFavorite($event, team)"
              class="absolute top-2 right-2 z-10 inline-flex items-center justify-center w-8 h-8 rounded-full bg-surface-container-lowest/90 hover:bg-surface-container-high border border-outline-variant/40 transition-colors duration-state-change"
              [attr.aria-label]="isTeamFavorite(team.id) ? 'Quitar equipo favorito' : 'Guardar equipo favorito'"
              [attr.title]="isTeamFavorite(team.id) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
            >
              <span
                class="material-symbols-outlined text-[18px]"
                [class.icon-filled]="isTeamFavorite(team.id)"
                [ngClass]="isTeamFavorite(team.id) ? 'text-primary' : 'text-on-surface-variant'"
                aria-hidden="true"
              >star</span>
            </button>
            <button
              type="button"
              (click)="openTeam(team.id)"
              class="w-full h-full text-left p-gutter-md md:p-gutter-lg flex flex-col justify-between gap-gutter-xs md:gap-gutter-md"
            >
            <!-- Mobile Card Layout -->
            <div class="flex md:hidden items-center justify-between">
              <app-team-crest
                [logoUrl]="team.logoUrl"
                [abbr]="team.crest"
                [name]="team.name"
                size="sm"
                [tone]="crestTone(i)"
              ></app-team-crest>
              <span class="font-stat text-stat-lg tabular-nums" [ngClass]="accentTextClass(i)">
                {{ pointsFor(team) }}
              </span>
            </div>
            <div class="md:hidden flex flex-col gap-gutter-xs">
              <h2 class="font-title text-title-md text-on-surface leading-tight">{{ team.name }}</h2>
              <span class="font-body text-body-sm text-on-surface-variant">{{ mobileSummaryFor(team) }}</span>
            </div>

            <!-- Desktop Card Layout -->
            <div class="hidden md:flex items-center justify-between gap-gutter-sm">
              <div class="flex items-center gap-gutter-sm min-w-0">
                <app-team-crest
                  [logoUrl]="team.logoUrl"
                  [abbr]="team.crest"
                  [name]="team.name"
                  size="md"
                  [tone]="crestTone(i)"
                ></app-team-crest>
                <div class="min-w-0">
                  <h2 class="font-title text-title-md text-on-surface truncate">{{ team.name }}</h2>
                  <span class="font-body text-body-sm text-on-surface-variant">{{ positionLabelFor(team, i) }} · {{ team.country }}</span>
                </div>
              </div>
              <span class="font-stat text-stat-lg tabular-nums shrink-0" [ngClass]="accentTextClass(i)">
                {{ pointsFor(team) }}
              </span>
            </div>

            <div class="hidden md:grid grid-cols-2 gap-gutter-sm pt-gutter-sm border-t border-outline-variant/30">
              <div>
                <span class="font-body text-body-sm text-on-surface-variant">Goles (GF/GC)</span>
                <p class="font-stat text-stat-md text-on-surface tabular-nums">{{ goalsRatioFor(team) }}</p>
              </div>
              <div>
                <span class="font-body text-body-sm text-on-surface-variant">Dif. goles</span>
                <p class="font-stat text-stat-md text-on-surface tabular-nums">{{ goalDiffLabelFor(team) }}</p>
              </div>
            </div>
            <span class="font-body text-body-sm text-primary pt-gutter-xs border-t border-outline-variant/30">
              Ver partidos →
            </span>
            </button>
          </div>
        </section>

        <!-- Standings Table Section -->
        <section aria-label="Tabla de clasificación" class="flex flex-col gap-gutter-sm">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm md:gap-gutter-md">
            <div>
              <h2 class="font-title text-title-md md:font-headline md:text-headline-md text-on-surface">
                Clasificación general · {{ activeLeagueName() }}
              </h2>
              <span class="hidden md:inline font-body text-body-sm text-on-surface-variant">
                {{ standings.length }} clubes · Fuente: {{ source === 'hybrid' ? 'SportMonks + Football-Data' : (source === 'football-data' ? 'Football-Data' : (source === 'sportmonks' ? 'SportMonks' : (source === 'api-football' ? 'API-Football' : 'Datos locales'))) }}
              </span>
            </div>

            <label class="relative block w-full sm:max-w-xs">
              <span class="sr-only">Buscar equipo</span>
              <span class="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
              <input
                [(ngModel)]="query"
                type="search"
                placeholder="Buscar equipo..."
                class="w-full rounded-full bg-surface-container-lowest border border-outline-variant/60 pl-9 pr-gutter-md py-gutter-xs font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </label>
          </div>

          <!-- Desktop Standard Table -->
          <div class="hidden md:block w-full overflow-x-auto bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-sm">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-outline-variant/40 bg-surface-container-low">
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">#</th>
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">Equipo</th>
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">PJ</th>
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">G</th>
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">E</th>
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">P</th>
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">DG</th>
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">Forma</th>
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">Pts</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-outline-variant/30">
                <tr
                  *ngFor="let row of filteredStandings()"
                  (click)="openTeam(row.teamId)"
                  class="cursor-pointer hover:bg-surface-container-low/80 transition-colors duration-state-change"
                >
                  <td class="px-gutter-md py-gutter-sm">
                    <span
                      class="font-stat text-stat-md tabular-nums"
                      [ngClass]="row.position === 1 ? 'text-primary' : (row.position === 2 ? 'text-secondary' : 'text-on-surface-variant')"
                    >
                      {{ row.position }}
                    </span>
                  </td>
                  <td class="px-gutter-md py-gutter-sm">
                    <div class="flex items-center gap-gutter-sm">
                      <app-team-crest
                        [logoUrl]="row.logoUrl"
                        [abbr]="row.crest"
                        [name]="row.teamName"
                        size="sm"
                        [tone]="row.position === 1 ? 'primary' : (row.position === 2 ? 'secondary' : 'neutral')"
                      ></app-team-crest>
                      <span class="font-label text-label-lg text-on-surface">{{ row.teamName }}</span>
                      <button
                        type="button"
                        (click)="toggleStandingFavorite($event, row)"
                        class="inline-flex items-center justify-center w-7 h-7 rounded-full hover:bg-surface-container-high transition-colors duration-state-change"
                        [attr.aria-label]="isTeamFavorite(row.teamId) ? 'Quitar equipo favorito' : 'Guardar equipo favorito'"
                        [attr.title]="isTeamFavorite(row.teamId) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
                      >
                        <span
                          class="material-symbols-outlined text-[16px]"
                          [class.icon-filled]="isTeamFavorite(row.teamId)"
                          [ngClass]="isTeamFavorite(row.teamId) ? 'text-primary' : 'text-on-surface-variant'"
                          aria-hidden="true"
                        >star</span>
                      </button>
                    </div>
                  </td>
                  <td class="px-gutter-md py-gutter-sm text-right">
                    <span class="font-stat text-stat-md text-on-surface-variant tabular-nums">{{ row.played }}</span>
                  </td>
                  <td class="px-gutter-md py-gutter-sm text-right">
                    <span class="font-stat text-stat-md text-on-surface tabular-nums">{{ row.won }}</span>
                  </td>
                  <td class="px-gutter-md py-gutter-sm text-right">
                    <span class="font-stat text-stat-md text-on-surface-variant tabular-nums">{{ row.drawn }}</span>
                  </td>
                  <td class="px-gutter-md py-gutter-sm text-right">
                    <span class="font-stat text-stat-md text-on-surface-variant tabular-nums">{{ row.lost }}</span>
                  </td>
                  <td class="px-gutter-md py-gutter-sm text-right">
                    <span class="font-stat text-stat-md text-secondary tabular-nums">{{ formatDiff(row.goalsFor - row.goalsAgainst) }}</span>
                  </td>
                  <td class="px-gutter-md py-gutter-sm">
                    <div class="flex gap-gutter-xs">
                      <span
                        *ngFor="let f of row.form"
                        class="flex h-6 w-6 items-center justify-center rounded-full font-stat text-[11px] tabular-nums"
                        [ngClass]="f === 'W' ? 'bg-secondary-container text-on-secondary-container' : (f === 'D' ? 'bg-surface-container-high text-on-surface-variant' : 'bg-surface-variant text-primary')"
                      >
                        {{ f }}
                      </span>
                    </div>
                  </td>
                  <td class="px-gutter-md py-gutter-sm text-right">
                    <span
                      class="font-stat text-stat-md tabular-nums"
                      [ngClass]="row.position === 1 ? 'text-primary' : (row.position === 2 ? 'text-secondary' : 'text-on-surface')"
                    >
                      {{ row.points }}
                    </span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Mobile Standings List -->
          <div class="md:hidden bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-sm overflow-hidden">
            <div class="bg-surface-container-low px-gutter-md py-gutter-sm border-b border-outline-variant/40 grid grid-cols-[24px_1fr_36px_44px_36px_32px] gap-gutter-xs items-center">
              <span class="font-label text-label-sm text-on-surface-variant">#</span>
              <span class="font-label text-label-sm text-on-surface-variant">Equipo</span>
              <span class="font-label text-label-sm text-on-surface-variant text-right">PJ</span>
              <span class="font-label text-label-sm text-on-surface-variant text-right">DG</span>
              <span class="font-label text-label-sm text-on-surface-variant text-right">Pts</span>
              <span class="font-label text-label-sm text-on-surface-variant text-right">Fav</span>
            </div>
            <div class="divide-y divide-outline-variant/30">
              <div
                *ngFor="let row of filteredStandings()"
                class="w-full px-gutter-md py-gutter-sm grid grid-cols-[24px_1fr_36px_44px_36px_32px] gap-gutter-xs items-center hover:bg-surface-container-low transition-colors duration-state-change"
              >
                <span
                  class="font-stat text-stat-md tabular-nums"
                  [ngClass]="row.position === 1 ? 'text-primary' : (row.position === 2 ? 'text-secondary' : 'text-on-surface-variant')"
                >
                  {{ row.position }}
                </span>
                <button type="button" (click)="openTeam(row.teamId)" class="flex items-center gap-gutter-xs min-w-0 text-left">
                  <app-team-crest
                    [logoUrl]="row.logoUrl"
                    [abbr]="row.crest"
                    [name]="row.teamName"
                    size="xs"
                    [tone]="row.position === 1 ? 'primary' : (row.position === 2 ? 'secondary' : 'neutral')"
                  ></app-team-crest>
                  <span class="font-label text-label-lg text-on-surface truncate">{{ row.teamName }}</span>
                </button>
                <span class="font-stat text-stat-sm text-on-surface-variant text-right tabular-nums">{{ row.played }}</span>
                <span class="font-stat text-stat-sm text-on-surface text-right tabular-nums">{{ formatDiff(row.goalsFor - row.goalsAgainst) }}</span>
                <span
                  class="font-stat text-stat-md text-right tabular-nums"
                  [ngClass]="row.position === 1 ? 'text-primary' : (row.position === 2 ? 'text-secondary' : 'text-on-surface')"
                >
                  {{ row.points }}
                </span>
                <button
                  type="button"
                  (click)="toggleStandingFavorite($event, row)"
                  class="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-surface-container-high transition-colors duration-state-change justify-self-end"
                  [attr.aria-label]="isTeamFavorite(row.teamId) ? 'Quitar equipo favorito' : 'Guardar equipo favorito'"
                  [attr.title]="isTeamFavorite(row.teamId) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
                >
                  <span
                    class="material-symbols-outlined text-[18px]"
                    [class.icon-filled]="isTeamFavorite(row.teamId)"
                    [ngClass]="isTeamFavorite(row.teamId) ? 'text-primary' : 'text-on-surface-variant'"
                    aria-hidden="true"
                  >star</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </ng-container>
    </div>
  `,
})
export class TeamsPage implements OnInit {
  leagues: LeagueSummary[] = [];
  selectedLeagueId: number | null = null;
  featured: TeamCard[] = [];
  standings: StandingRow[] = [];
  source = '';
  query = '';
  loading = true;
  error = '';

  constructor(
    private readonly football: FootballService,
    private readonly router: Router,
    readonly favorites: FavoritesService,
  ) {}

  openTeam(teamId: number): void {
    if (!teamId) return;
    void this.router.navigate(['/equipos', teamId]);
  }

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
    this.football.getTeams(leagueId ?? this.selectedLeagueId ?? undefined).subscribe({
      next: (res) => {
        this.leagues = res.leagues ?? [];
        this.selectedLeagueId = res.selectedLeagueId ?? this.leagues[0]?.id ?? null;
        this.featured = res.featured;
        this.standings = res.standings;
        this.source = res.source;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.error = 'No se pudieron cargar los equipos.';
      },
    });
  }

  activeLeagueName(): string {
    return this.leagues.find((l) => l.id === this.selectedLeagueId)?.name ?? 'Competición';
  }

  activeSeasonName(): string {
    return this.leagues.find((l) => l.id === this.selectedLeagueId)?.seasonName ?? '2026/27';
  }

  featuredCards(): TeamCard[] {
    return this.filteredTeams().slice(0, 4);
  }

  filteredTeams(): TeamCard[] {
    const q = this.query.trim().toLowerCase();
    if (!q) return this.featured;
    return this.featured.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.shortName.toLowerCase().includes(q) ||
        t.league.toLowerCase().includes(q),
    );
  }

  filteredStandings(): StandingRow[] {
    const q = this.query.trim().toLowerCase();
    if (!q) return this.standings;
    return this.standings.filter((s) => s.teamName.toLowerCase().includes(q));
  }

  private standingFor(team: TeamCard): StandingRow | undefined {
    return this.standings.find(
      (s) =>
        s.crest.toLowerCase() === team.crest.toLowerCase() ||
        s.teamName.toLowerCase().includes(team.name.toLowerCase()) ||
        team.name.toLowerCase().includes(s.teamName.toLowerCase()),
    );
  }

  pointsFor(team: TeamCard): string {
    const s = this.standingFor(team);
    return s ? String(s.points) : '—';
  }

  positionLabelFor(team: TeamCard, index: number): string {
    const s = this.standingFor(team);
    return `${s ? s.position : index + 1}º`;
  }

  goalsRatioFor(team: TeamCard): string {
    const s = this.standingFor(team);
    return s ? `${s.goalsFor} / ${s.goalsAgainst}` : '—';
  }

  goalDiffLabelFor(team: TeamCard): string {
    const s = this.standingFor(team);
    return s ? this.formatDiff(s.goalsFor - s.goalsAgainst) : '—';
  }

  mobileSummaryFor(team: TeamCard): string {
    const s = this.standingFor(team);
    if (!s) return team.league;
    return `${s.played} PJ · ${this.formatDiff(s.goalsFor - s.goalsAgainst)} DG`;
  }

  formatDiff(diff: number): string {
    return diff > 0 ? `+${diff}` : String(diff);
  }

  crestTone(index: number): 'primary' | 'secondary' | 'tertiary' | 'neutral' {
    if (index === 0) return 'primary';
    if (index === 1) return 'secondary';
    if (index === 2) return 'tertiary';
    return 'neutral';
  }

  badgeClass(index: number): string {
    if (index === 0) return 'bg-primary text-on-primary';
    if (index === 1) return 'bg-secondary text-on-secondary';
    if (index === 2) return 'bg-tertiary text-on-tertiary';
    return 'bg-surface-container-highest text-on-surface';
  }

  accentTextClass(index: number): string {
    if (index === 0) return 'text-primary';
    if (index === 1) return 'text-secondary';
    if (index === 2) return 'text-tertiary';
    return 'text-on-surface';
  }

  isTeamFavorite(teamId: number): boolean {
    return this.favorites.isFavorite('team', teamId);
  }

  toggleTeamFavorite(event: Event, team: { id: number; name: string; shortName?: string; crest?: string; logoUrl?: string; league?: string; leagueId?: number }): void {
    event.preventDefault();
    event.stopPropagation();
    const leagueName = team.league || this.activeLeagueName();
    this.favorites.toggleFavorite({
      type: 'team',
      externalId: team.id,
      name: team.name,
      subtitle: leagueName,
      imageUrl: team.logoUrl ?? null,
      metadata: {
        shortName: team.shortName ?? team.name,
        abbr: team.crest ?? (team.shortName ?? team.name).slice(0, 3).toUpperCase(),
        leagueId: team.leagueId ?? this.selectedLeagueId ?? null,
      },
    });
  }

  toggleStandingFavorite(event: Event, row: StandingRow): void {
    event.preventDefault();
    event.stopPropagation();
    this.favorites.toggleFavorite({
      type: 'team',
      externalId: row.teamId,
      name: row.teamName,
      subtitle: this.activeLeagueName(),
      imageUrl: row.logoUrl ?? null,
      metadata: {
        shortName: row.teamName,
        abbr: row.crest,
        leagueId: this.selectedLeagueId ?? null,
      },
    });
  }
}
