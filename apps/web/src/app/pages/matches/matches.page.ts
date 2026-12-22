import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FootballService } from '../../football/football.service';
import { LeagueSummary, MatchListItem } from '../../football/football.models';
import { LeaguePickerComponent } from '../../shared/league-picker/league-picker.component';
import { MatchDetailPanelComponent } from '../../shared/match-detail-panel/match-detail-panel.component';
import { TeamCrestComponent } from '../../shared/team-crest/team-crest.component';
import { FavoritesService } from '../../shared/favorites/favorites.service';
import { AuthService } from '../../auth/auth.service';

type MatchKind = 'live' | 'upcoming' | 'finished';
type StatusFilter = 'all' | MatchKind;

interface CompetitionGroup {
  name: string;
  matches: MatchListItem[];
}

@Component({
  selector: 'app-matches-page',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink, TeamCrestComponent, MatchDetailPanelComponent, LeaguePickerComponent],
  template: `
    <div class="flex flex-col gap-gutter-md md:gap-gutter-lg">
      <!-- VIEW 1: Match Cards List (Visible on Load, Grouped by Competition & Ordered by Status) -->
      <div *ngIf="!selectedMatchId" class="flex flex-col gap-gutter-md md:gap-gutter-lg">
        <section class="flex flex-wrap items-end justify-between gap-gutter-sm md:gap-gutter-md">
          <div class="flex flex-col gap-gutter-xs">
            <h1 class="font-headline text-headline-md md:text-headline-lg text-on-surface">Partidos</h1>
            <p class="font-body text-body-sm md:text-body-md text-on-surface-variant">
              <span class="md:hidden">En vivo, próximos y finalizados por competición</span>
              <span class="hidden md:inline">
                Ordenados por estado en cada competición: en vivo, próximos y finalizados. Selecciona una tarjeta para ver estadísticas y mapa de calor.
              </span>
            </p>
          </div>

          <div class="flex items-center gap-gutter-xs shrink-0">
            <button
              type="button"
              (click)="loadMatches(false)"
              [disabled]="loadingList || refreshing"
              title="Actualizar marcadores en vivo"
              class="inline-flex items-center gap-1.5 rounded-full bg-surface-container-low hover:bg-surface-container-high text-on-surface border border-outline-variant/40 px-gutter-sm md:px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change disabled:opacity-60"
            >
              <span
                class="material-symbols-outlined text-[16px]"
                [class.animate-spin]="refreshing"
                aria-hidden="true"
              >refresh</span>
              <span class="hidden sm:inline">{{ refreshing ? 'Actualizando...' : 'Actualizar' }}</span>
            </button>

            <span
              *ngIf="source"
              class="hidden md:inline-flex items-center rounded-full px-gutter-md py-gutter-xs font-label text-label-sm"
              [ngClass]="source !== 'fallback' ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface-variant'"
            >
              Fuente: {{ sourceLabel() }}
            </span>
          </div>
        </section>

        <!-- Dynamic Competition Filter Dock -->
        <app-league-picker
          [leagues]="leagues"
          [selectedLeagueId]="selectedLeagueId"
          [allowAll]="true"
          (leagueChange)="selectLeague($event)"
        ></app-league-picker>

        <!-- Status Segmented Control + Quick Search Bar -->
        <section
          *ngIf="!loadingList && !listError && matches.length > 0"
          aria-label="Filtros de partidos"
          class="flex flex-col md:flex-row md:items-center justify-between gap-gutter-sm"
        >
          <div class="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container-low border border-outline-variant/40 overflow-x-auto no-scrollbar max-w-full">
            <button
              *ngFor="let tab of statusTabs()"
              type="button"
              (click)="statusFilter = tab.key"
              class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-label-sm shrink-0 transition-all duration-state-change"
              [ngClass]="statusFilter === tab.key
                ? (tab.key === 'live'
                    ? 'bg-secondary text-on-secondary shadow-sm'
                    : 'bg-surface-container-lowest text-on-surface shadow-sm ring-1 ring-outline-variant/40')
                : 'text-on-surface-variant hover:text-on-surface'"
            >
              <span
                *ngIf="tab.key === 'live'"
                class="w-2 h-2 rounded-full shrink-0"
                [ngClass]="tab.count > 0
                  ? (statusFilter === 'live' ? 'bg-on-secondary animate-pulse' : 'bg-secondary animate-pulse')
                  : 'bg-outline-variant'"
                aria-hidden="true"
              ></span>
              <span>{{ tab.label }}</span>
              <span
                class="font-stat text-[11px] tabular-nums rounded-full px-1.5 py-0.5"
                [ngClass]="statusFilter === tab.key
                  ? (tab.key === 'live' ? 'bg-black/15 text-on-secondary' : 'bg-primary/10 text-primary')
                  : 'bg-surface-container-high text-on-surface-variant'"
              >
                {{ tab.count }}
              </span>
            </button>
          </div>

          <div class="flex items-center gap-gutter-xs w-full md:w-auto">
            <button
              type="button"
              (click)="favoritesOnly = !favoritesOnly"
              class="inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-label text-label-sm border transition-all duration-state-change shrink-0"
              [ngClass]="favoritesOnly
                ? 'bg-primary text-on-primary border-primary shadow-sm'
                : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant/50 hover:text-on-surface hover:bg-surface-container-low'"
              [attr.aria-pressed]="favoritesOnly"
              title="Mostrar solo partidos de tus favoritos"
            >
              <span class="material-symbols-outlined text-[16px]" [class.icon-filled]="favoritesOnly" aria-hidden="true">star</span>
              <span>Favoritos</span>
            </button>

            <label class="relative flex-1 md:min-w-[280px]">
              <span class="sr-only">Buscar equipo o estadio</span>
              <span class="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
              <input
                [(ngModel)]="searchQuery"
                type="search"
                placeholder="Buscar equipo, liga o estadio..."
                class="w-full rounded-full bg-surface-container-lowest border border-outline-variant/50 pl-9 pr-9 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
              <button
                *ngIf="searchQuery"
                type="button"
                (click)="searchQuery = ''"
                aria-label="Limpiar búsqueda de partidos"
                class="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-surface-container-high text-on-surface-variant"
              >
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
              </button>
            </label>
          </div>
        </section>

        <!-- Loading / Error states for match list -->
        <div
          *ngIf="loadingList"
          class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 flex items-center gap-gutter-sm text-body-md text-on-surface-variant"
        >
          <span class="material-symbols-outlined text-[20px] animate-spin text-primary" aria-hidden="true">progress_activity</span>
          <span>Cargando partidos...</span>
        </div>

        <div *ngIf="listError" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-primary/30 flex flex-wrap items-center justify-between gap-gutter-sm">
          <p class="font-body text-body-md text-primary">{{ listError }}</p>
          <button type="button" (click)="loadMatches()" class="rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm">
            Reintentar
          </button>
        </div>

        <ng-container *ngIf="!loadingList && !listError">
          <!-- Auto-Scrolling Results Carousel (Already Played Matches) -->
          <section *ngIf="finishedMatches().length > 0 && statusFilter === 'all' && !searchQuery.trim()" aria-label="Resultados recientes" class="flex flex-col gap-gutter-xs">
          <div class="flex items-center justify-between gap-gutter-sm">
            <div class="flex items-center gap-gutter-xs">
              <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">history</span>
              <h2 class="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                Resultados recientes
              </h2>
            </div>
            <span class="font-body text-body-sm text-on-surface-variant">
              {{ finishedMatches().length }} finalizados · Pasa el cursor para pausar
            </span>
          </div>

          <div class="results-ticker relative overflow-hidden rounded-lg bg-surface-container-low border border-outline-variant/40 py-gutter-sm">
            <div [ngClass]="finishedMatches().length >= 3 ? 'results-ticker-track gap-gutter-sm px-gutter-sm' : 'flex gap-gutter-sm px-gutter-sm overflow-x-auto'">
              <button
                *ngFor="let item of tickerItems()"
                type="button"
                (click)="openMatch(item.id)"
                class="shrink-0 bg-surface-container-lowest hover:bg-surface-container-high rounded-md px-gutter-md py-gutter-sm border border-outline-variant/40 shadow-sm flex flex-col gap-gutter-xs min-w-[215px] text-left transition-colors duration-state-change"
              >
                <div class="flex items-center justify-between gap-gutter-sm">
                  <span class="font-label text-[11px] text-on-surface-variant truncate max-w-[130px]">
                    {{ item.competition }}
                  </span>
                  <span class="font-stat text-[11px] text-on-surface-variant tabular-nums">
                    {{ shortDate(item.date) }}
                  </span>
                </div>

                <div class="flex items-center justify-between gap-gutter-sm">
                  <div class="flex items-center gap-gutter-xs min-w-0">
                    <app-team-crest
                      [logoUrl]="item.homeTeam.logoUrl"
                      [abbr]="item.homeTeam.shortName"
                      [name]="item.homeTeam.name"
                      size="xs"
                      tone="primary"
                    ></app-team-crest>
                    <span class="font-label text-label-sm text-on-surface">{{ item.homeTeam.shortName }}</span>
                  </div>

                  <span class="font-stat text-stat-md text-primary tabular-nums px-gutter-xs">
                    {{ item.homeScore }} - {{ item.awayScore }}
                  </span>

                  <div class="flex items-center gap-gutter-xs min-w-0">
                    <span class="font-label text-label-sm text-on-surface">{{ item.awayTeam.shortName }}</span>
                    <app-team-crest
                      [logoUrl]="item.awayTeam.logoUrl"
                      [abbr]="item.awayTeam.shortName"
                      [name]="item.awayTeam.name"
                      size="xs"
                      tone="secondary"
                    ></app-team-crest>
                  </div>
                </div>
              </button>
            </div>
          </div>
        </section>

        <div
          *ngIf="matches.length === 0"
          class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-body-md text-on-surface-variant"
        >
          No hay partidos disponibles en este rango para la competición seleccionada.
        </div>

        <div
          *ngIf="matches.length > 0 && competitionGroups().length === 0"
          class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm"
        >
          <div class="flex flex-col gap-1">
            <p class="font-body text-body-md text-on-surface-variant">
              {{ favoritesOnly && !hasAnyFavorites()
                ? 'Aún no tienes favoritos. Marca ligas o equipos para ver aquí sus partidos.'
                : (favoritesOnly
                  ? 'No hay partidos actuales para tus equipos o ligas favoritas.'
                  : 'No hay partidos que coincidan con el filtro actual.') }}
            </p>
            <a
              *ngIf="favoritesOnly && !hasAnyFavorites()"
              routerLink="/perfil"
              class="inline-flex items-center gap-1 font-label text-label-lg text-primary hover:underline"
            >
              <span>Ir a mi perfil</span>
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
            </a>
          </div>
          <button
            type="button"
            (click)="resetFilters()"
            class="inline-flex items-center gap-1.5 rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm self-start sm:self-auto"
          >
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">restart_alt</span>
            <span>Limpiar filtros</span>
          </button>
        </div>

        <!-- Competition Sections -->
        <section
          *ngFor="let group of competitionGroups()"
          [attr.aria-label]="group.name"
          class="flex flex-col gap-gutter-xs md:gap-gutter-sm"
        >
          <!-- Desktop Competition Header -->
          <div class="hidden md:flex items-center justify-between border-b border-outline-variant/40 pb-gutter-xs">
            <h2 class="font-headline text-headline-md text-on-surface">{{ group.name }}</h2>
            <span class="font-label text-label-sm text-on-surface-variant">
              {{ group.matches.length }} {{ group.matches.length === 1 ? 'partido' : 'partidos' }}
            </span>
          </div>

          <!-- Mobile Competition Header -->
          <h2 class="md:hidden font-label text-label-lg text-on-surface">{{ group.name }}</h2>

          <!-- Desktop Cards Grid -->
          <div
            class="hidden md:grid grid-cols-1 sm:grid-cols-2 gap-gutter-md items-stretch"
            [ngClass]="group.matches.length >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'"
          >
            <button
              *ngFor="let match of group.matches"
              type="button"
              (click)="openMatch(match.id)"
              class="text-left bg-surface-container-lowest hover:bg-surface-container-low rounded-lg p-gutter-md shadow-sm flex flex-col justify-between gap-gutter-md transition-colors duration-state-change"
              [ngClass]="matchKind(match) === 'live' ? 'border border-secondary/50' : 'border border-outline-variant/40'"
            >
              <div class="flex items-center justify-between gap-gutter-xs">
                <span class="rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm" [ngClass]="statusPillClass(match)">
                  {{ match.status }}
                </span>
                <span class="font-stat text-stat-sm text-on-surface-variant tabular-nums">
                  {{ shortDate(match.date) }}
                </span>
              </div>

              <div class="flex flex-col gap-gutter-xs">
                <div class="flex items-center justify-between gap-gutter-sm">
                  <div class="flex items-center gap-gutter-sm min-w-0">
                    <app-team-crest
                      [logoUrl]="match.homeTeam.logoUrl"
                      [abbr]="match.homeTeam.shortName"
                      [name]="match.homeTeam.name"
                      size="sm"
                      tone="primary"
                    ></app-team-crest>
                    <span class="font-label text-label-lg text-on-surface truncate">{{ match.homeTeam.name }}</span>
                  </div>
                  <span class="font-stat tabular-nums shrink-0" [ngClass]="scoreTextClass(match, 'home')">
                    {{ matchKind(match) === 'upcoming' ? '—' : match.homeScore }}
                  </span>
                </div>
                <div class="flex items-center justify-between gap-gutter-sm">
                  <div class="flex items-center gap-gutter-sm min-w-0">
                    <app-team-crest
                      [logoUrl]="match.awayTeam.logoUrl"
                      [abbr]="match.awayTeam.shortName"
                      [name]="match.awayTeam.name"
                      size="sm"
                      tone="secondary"
                    ></app-team-crest>
                    <span class="font-label text-label-lg text-on-surface truncate">{{ match.awayTeam.name }}</span>
                  </div>
                  <span class="font-stat tabular-nums shrink-0" [ngClass]="scoreTextClass(match, 'away')">
                    {{ matchKind(match) === 'upcoming' ? '—' : match.awayScore }}
                  </span>
                </div>
              </div>

              <span class="font-body text-body-sm pt-gutter-xs border-t border-outline-variant/30" [ngClass]="ctaClass(match)">
                {{ matchKind(match) === 'upcoming' ? 'Ver previa táctica →' : 'Abrir estadísticas y mapa →' }}
              </span>
            </button>
          </div>

          <!-- Mobile Stacked Cards -->
          <div class="flex md:hidden flex-col gap-gutter-xs">
            <button
              *ngFor="let match of group.matches"
              type="button"
              (click)="openMatch(match.id)"
              class="w-full text-left bg-surface-container-lowest rounded-lg p-gutter-md shadow-sm flex flex-col gap-gutter-xs transition-colors duration-state-change active:bg-surface-container-low"
              [ngClass]="matchKind(match) === 'live' ? 'border border-secondary/50' : 'border border-outline-variant/40'"
            >
              <div class="flex items-center justify-between gap-gutter-xs">
                <span class="rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm" [ngClass]="statusPillClass(match)">
                  {{ mobileStatusLabel(match) }}
                </span>
                <span class="font-body text-body-sm" [ngClass]="ctaClass(match)">
                  {{ matchKind(match) === 'upcoming' ? 'Previa →' : 'Abrir →' }}
                </span>
              </div>

              <div class="flex items-center justify-between gap-gutter-sm">
                <div class="flex items-center gap-gutter-xs min-w-0">
                  <app-team-crest
                    [logoUrl]="match.homeTeam.logoUrl"
                    [abbr]="match.homeTeam.shortName"
                    [name]="match.homeTeam.name"
                    size="xs"
                    tone="primary"
                  ></app-team-crest>
                  <span class="font-title text-title-md text-on-surface truncate">
                    {{ match.homeTeam.name }} vs {{ match.awayTeam.name }}
                  </span>
                  <app-team-crest
                    [logoUrl]="match.awayTeam.logoUrl"
                    [abbr]="match.awayTeam.shortName"
                    [name]="match.awayTeam.name"
                    size="xs"
                    tone="secondary"
                  ></app-team-crest>
                </div>
                <span class="font-stat tabular-nums shrink-0" [ngClass]="mobileScoreClass(match)">
                  {{ matchKind(match) === 'upcoming' ? '—' : (match.homeScore + ' - ' + match.awayScore) }}
                </span>
              </div>
            </button>
          </div>
        </section>
        </ng-container>
      </div>

      <!-- VIEW 2: Match Detail View -->
      <app-match-detail-panel
        *ngIf="selectedMatchId"
        [matchId]="selectedMatchId"
        backLabel="Volver a partidos"
        (back)="closeDetail()"
      ></app-match-detail-panel>
    </div>
  `,
})
export class MatchesPage implements OnInit, OnDestroy {
  leagues: LeagueSummary[] = [];
  selectedLeagueId: number | null = null;
  statusFilter: StatusFilter = 'all';
  searchQuery = '';
  favoritesOnly = false;
  matches: MatchListItem[] = [];
  selectedMatchId: number | null = null;
  source = '';
  loadingList = true;
  refreshing = false;
  listError = '';
  private pollTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly football: FootballService,
    private readonly route: ActivatedRoute,
    readonly favorites: FavoritesService,
    private readonly auth: AuthService,
  ) {}

  ngOnInit(): void {
    const leagueIdParam = this.route.snapshot.queryParamMap.get('leagueId');
    const parsedLeagueId = leagueIdParam ? Number(leagueIdParam) : NaN;
    if (Number.isFinite(parsedLeagueId) && parsedLeagueId > 0) {
      this.selectedLeagueId = parsedLeagueId;
    } else {
      const defaultLeagueId = this.auth.currentUser()?.defaultLeagueId;
      if (typeof defaultLeagueId === 'number' && Number.isFinite(defaultLeagueId) && defaultLeagueId > 0) {
        this.selectedLeagueId = defaultLeagueId;
      }
    }

    this.loadMatches(true);
    this.pollTimer = setInterval(() => {
      if (!this.selectedMatchId && !this.loadingList && !this.refreshing) {
        this.loadMatches(false);
      }
    }, 45_000);
  }

  ngOnDestroy(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  selectLeague(leagueId: number | null): void {
    if (this.selectedLeagueId === leagueId) return;
    this.selectedLeagueId = leagueId;
    this.statusFilter = 'all';
    this.loadMatches(true);
  }

  resetFilters(): void {
    this.statusFilter = 'all';
    this.searchQuery = '';
    this.favoritesOnly = false;
  }

  hasAnyFavorites(): boolean {
    return (
      this.favorites.leagues().length > 0 ||
      this.favorites.teams().length > 0
    );
  }

  isFavoriteMatch(match: MatchListItem): boolean {
    const leagueId = match.leagueId;
    const favLeague = typeof leagueId === 'number' && this.favorites.isFavorite('league', leagueId);
    const favHome = this.favorites.isFavorite('team', match.homeTeam.id);
    const favAway = this.favorites.isFavorite('team', match.awayTeam.id);
    return !!favLeague || favHome || favAway;
  }

  statusTabs(): Array<{ key: StatusFilter; label: string; count: number }> {
    let live = 0;
    let upcoming = 0;
    let finished = 0;
    for (const m of this.matches) {
      const k = this.matchKind(m);
      if (k === 'live') live += 1;
      else if (k === 'upcoming') upcoming += 1;
      else finished += 1;
    }
    return [
      { key: 'all', label: 'Todos', count: this.matches.length },
      { key: 'live', label: 'En vivo', count: live },
      { key: 'upcoming', label: 'Próximos', count: upcoming },
      { key: 'finished', label: 'Finalizados', count: finished },
    ];
  }

  loadMatches(showSpinner = true): void {
    if (showSpinner) {
      this.loadingList = true;
    } else {
      this.refreshing = true;
    }
    this.listError = '';
    this.football.getMatches(this.selectedLeagueId ?? undefined).subscribe({
      next: (res) => {
        this.matches = res.matches;
        if (res.leagues?.length) {
          this.leagues = res.leagues;
        }
        this.source = res.source;
        this.loadingList = false;
        this.refreshing = false;
      },
      error: () => {
        this.loadingList = false;
        this.refreshing = false;
        if (showSpinner) {
          this.listError = 'No se pudieron cargar los partidos.';
        }
      },
    });
  }

  sourceLabel(): string {
    if (this.source === 'hybrid') return 'SportMonks + Football-Data';
    if (this.source === 'football-data') return 'Football-Data';
    if (this.source === 'sportmonks') return 'SportMonks';
    if (this.source === 'api-football') return 'API-Football';
    return 'Datos locales';
  }

  openMatch(id: number): void {
    this.selectedMatchId = id;
  }

  closeDetail(): void {
    this.selectedMatchId = null;
  }

  matchKind(match: MatchListItem): MatchKind {
    const s = (match.status || '').toLowerCase();
    if (s.includes('vivo') || s.includes('live') || s.includes('inplay')) return 'live';
    if (s.includes('próximo') || s.includes('proximo') || s.includes('ns') || s.includes('programado')) {
      return 'upcoming';
    }
    return 'finished';
  }

  private statusOrder(match: MatchListItem): number {
    const k = this.matchKind(match);
    if (k === 'live') return 0;
    if (k === 'upcoming') return 1;
    return 2;
  }

  finishedMatches(): MatchListItem[] {
    return this.matches
      .filter((m) => this.matchKind(m) === 'finished')
      .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  }

  tickerItems(): MatchListItem[] {
    const list = this.finishedMatches().slice(0, 14);
    return list.length >= 3 ? [...list, ...list] : list;
  }

  competitionGroups(): CompetitionGroup[] {
    const q = this.searchQuery.trim().toLowerCase();
    const groups = new Map<string, MatchListItem[]>();
    for (const match of this.matches) {
      if (this.statusFilter !== 'all' && this.matchKind(match) !== this.statusFilter) {
        continue;
      }
      if (this.favoritesOnly && !this.isFavoriteMatch(match)) {
        continue;
      }
      if (q) {
        const haystack = `${match.homeTeam.name} ${match.awayTeam.name} ${match.competition} ${match.venue}`.toLowerCase();
        if (!haystack.includes(q)) continue;
      }
      const comp = (match.competition || 'Competición').split('·')[0].trim() || 'Competición';
      const existing = groups.get(comp) ?? [];
      existing.push(match);
      groups.set(comp, existing);
    }

    return Array.from(groups.entries()).map(([name, list]) => ({
      name,
      matches: [...list].sort((a, b) => this.statusOrder(a) - this.statusOrder(b)),
    }));
  }

  statusPillClass(match: MatchListItem): string {
    const k = this.matchKind(match);
    if (k === 'live') return 'bg-secondary text-on-secondary';
    if (k === 'upcoming') return 'bg-tertiary-container text-on-tertiary-container';
    return 'bg-surface-container-high text-on-surface-variant';
  }

  mobileStatusLabel(match: MatchListItem): string {
    const k = this.matchKind(match);
    if (k === 'live') return match.status;
    if (k === 'upcoming') return `Próximo · ${this.shortDate(match.date)} ${match.time}`.trim();
    return `Finalizado · ${this.shortDate(match.date)}`;
  }

  ctaClass(match: MatchListItem): string {
    const k = this.matchKind(match);
    if (k === 'live') return 'text-secondary';
    if (k === 'upcoming') return 'text-on-surface-variant';
    return 'text-primary';
  }

  scoreTextClass(match: MatchListItem, side: 'home' | 'away'): string {
    const k = this.matchKind(match);
    if (k === 'upcoming') return 'text-stat-md text-on-surface-variant';
    if (k === 'live') {
      const leading =
        side === 'home' ? match.homeScore >= match.awayScore : match.awayScore >= match.homeScore;
      return leading ? 'text-stat-lg text-secondary' : 'text-stat-lg text-on-surface-variant';
    }
    const winner =
      side === 'home' ? match.homeScore >= match.awayScore : match.awayScore > match.homeScore;
    return winner ? 'text-stat-lg text-primary' : 'text-stat-lg text-on-surface-variant';
  }

  mobileScoreClass(match: MatchListItem): string {
    const k = this.matchKind(match);
    if (k === 'upcoming') return 'text-stat-md text-on-surface-variant';
    if (k === 'live') return 'text-stat-lg text-secondary';
    return 'text-stat-lg text-primary';
  }

  shortDate(raw: string): string {
    if (!raw) return '';
    const parts = raw.split('-');
    if (parts.length !== 3) return raw;
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const m = Number(parts[1]) - 1;
    return `${Number(parts[2])} ${months[m] ?? parts[1]}`;
  }
}
