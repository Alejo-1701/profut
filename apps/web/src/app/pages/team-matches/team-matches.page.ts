import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FootballService } from '../../football/football.service';
import { MatchListItem, TeamProfile } from '../../football/football.models';
import { MatchDetailPanelComponent } from '../../shared/match-detail-panel/match-detail-panel.component';
import { TeamCrestComponent } from '../../shared/team-crest/team-crest.component';
import { FavoritesService } from '../../shared/favorites/favorites.service';

type MatchKind = 'live' | 'upcoming' | 'finished';
type StatusFilter = 'all' | MatchKind;

interface CompetitionGroup {
  name: string;
  matches: MatchListItem[];
}

@Component({
  selector: 'app-team-matches-page',
  standalone: true,
  imports: [CommonModule, RouterLink, TeamCrestComponent, MatchDetailPanelComponent],
  template: `
    <div class="flex flex-col gap-gutter-md md:gap-gutter-lg">
      <!-- VIEW 1: Team Profile + Match Cards -->
      <ng-container *ngIf="!selectedMatchId">
        <div class="flex items-center justify-between gap-gutter-md">
          <a
            routerLink="/equipos"
            class="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface px-gutter-md py-gutter-xs font-label text-label-sm md:text-label-lg transition-colors duration-state-change"
          >
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
            <span>Volver a equipos</span>
          </a>

          <span
            *ngIf="source"
            class="hidden md:inline-flex items-center rounded-full px-gutter-md py-gutter-xs font-label text-label-sm"
            [ngClass]="source !== 'fallback' ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface-variant'"
          >
            Fuente: {{ source === 'hybrid' ? 'SportMonks + Football-Data' : (source === 'football-data' ? 'Football-Data' : (source === 'sportmonks' ? 'SportMonks' : (source === 'api-football' ? 'API-Football' : 'Datos locales'))) }}
          </span>
        </div>

        <!-- Loading / Error -->
        <div *ngIf="loading" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-body-md text-on-surface-variant">
          Cargando partidos del equipo...
        </div>
        <div *ngIf="error" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-primary/30 flex flex-wrap items-center justify-between gap-gutter-sm">
          <p class="font-body text-body-md text-primary">{{ error }}</p>
          <button type="button" (click)="load()" class="rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm">
            Reintentar
          </button>
        </div>

        <ng-container *ngIf="!loading && !error && team">
          <!-- Club Profile Hero -->
          <section aria-label="Perfil del club" class="bg-surface-container-lowest rounded-lg p-gutter-md md:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-wrap items-center justify-between gap-gutter-md">
            <div class="flex items-center gap-gutter-md min-w-0">
              <app-team-crest
                [logoUrl]="team.logoUrl"
                [abbr]="team.crest"
                [name]="team.name"
                size="lg"
                tone="primary"
              ></app-team-crest>
              <div class="min-w-0">
                <div class="flex items-center gap-gutter-sm">
                  <h1 class="font-headline text-headline-md md:text-headline-lg text-on-surface truncate">{{ team.name }}</h1>
                  <button
                    type="button"
                    (click)="toggleTeamFavorite()"
                    class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/40 transition-colors duration-state-change shrink-0"
                    [attr.aria-label]="isTeamFavorite() ? 'Quitar equipo favorito' : 'Guardar equipo favorito'"
                    [attr.title]="isTeamFavorite() ? 'Quitar de favoritos' : 'Guardar en favoritos'"
                  >
                    <span
                      class="material-symbols-outlined text-[20px]"
                      [class.icon-filled]="isTeamFavorite()"
                      [ngClass]="isTeamFavorite() ? 'text-primary' : 'text-on-surface-variant'"
                      aria-hidden="true"
                    >star</span>
                  </button>
                </div>
                <p class="font-body text-body-sm md:text-body-md text-on-surface-variant">
                  {{ team.country }} · {{ team.venue }}<span *ngIf="team.founded"> · Fundado {{ team.founded }}</span>
                </p>
              </div>
            </div>

            <div class="flex items-center gap-gutter-sm">
              <div class="bg-surface-container-low rounded-md px-gutter-md py-gutter-xs border border-outline-variant/30 text-center">
                <span class="block font-label text-[11px] text-on-surface-variant">Partidos</span>
                <span class="font-stat text-stat-md text-on-surface tabular-nums">{{ matches.length }}</span>
              </div>
              <div class="bg-surface-container-low rounded-md px-gutter-md py-gutter-xs border border-outline-variant/30 text-center">
                <span class="block font-label text-[11px] text-on-surface-variant">Próximos</span>
                <span class="font-stat text-stat-md text-tertiary tabular-nums">{{ countByKind('upcoming') }}</span>
              </div>
              <div class="bg-surface-container-low rounded-md px-gutter-md py-gutter-xs border border-outline-variant/30 text-center">
                <span class="block font-label text-[11px] text-on-surface-variant">Jugados</span>
                <span class="font-stat text-stat-md text-primary tabular-nums">{{ countByKind('finished') }}</span>
              </div>
            </div>
          </section>

          <!-- Status Filter Pills -->
          <div class="flex items-center gap-gutter-xs overflow-x-auto pb-gutter-xs">
            <button
              type="button"
              (click)="statusFilter = 'all'"
              class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 transition-colors duration-state-change"
              [ngClass]="statusFilter === 'all' ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'"
            >
              Todos ({{ matches.length }})
            </button>
            <button
              *ngIf="countByKind('live') > 0"
              type="button"
              (click)="statusFilter = 'live'"
              class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 transition-colors duration-state-change"
              [ngClass]="statusFilter === 'live' ? 'bg-secondary text-on-secondary' : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'"
            >
              En vivo ({{ countByKind('live') }})
            </button>
            <button
              type="button"
              (click)="statusFilter = 'upcoming'"
              class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 transition-colors duration-state-change"
              [ngClass]="statusFilter === 'upcoming' ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'"
            >
              Próximos ({{ countByKind('upcoming') }})
            </button>
            <button
              type="button"
              (click)="statusFilter = 'finished'"
              class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 transition-colors duration-state-change"
              [ngClass]="statusFilter === 'finished' ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-on-surface-variant hover:text-on-surface'"
            >
              Finalizados ({{ countByKind('finished') }})
            </button>
          </div>

          <div *ngIf="filteredMatches().length === 0" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-body-md text-on-surface-variant">
            No hay partidos para este filtro.
          </div>

          <!-- Competition Groups (Same Card Style as Partidos) -->
          <section
            *ngFor="let group of competitionGroups()"
            [attr.aria-label]="group.name"
            class="flex flex-col gap-gutter-xs md:gap-gutter-sm"
          >
            <div class="hidden md:flex items-center justify-between border-b border-outline-variant/40 pb-gutter-xs">
              <h2 class="font-headline text-headline-md text-on-surface">{{ group.name }}</h2>
              <span class="font-label text-label-sm text-on-surface-variant">
                {{ group.matches.length }} {{ group.matches.length === 1 ? 'partido' : 'partidos' }}
              </span>
            </div>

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
                      <span
                        class="font-label text-label-lg truncate"
                        [ngClass]="match.homeTeam.id === team.id ? 'text-primary' : 'text-on-surface'"
                      >
                        {{ match.homeTeam.name }}
                      </span>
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
                      <span
                        class="font-label text-label-lg truncate"
                        [ngClass]="match.awayTeam.id === team.id ? 'text-primary' : 'text-on-surface'"
                      >
                        {{ match.awayTeam.name }}
                      </span>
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
      </ng-container>

      <!-- VIEW 2: Match Detail View (Stats + Heatmap + Players) -->
      <app-match-detail-panel
        *ngIf="selectedMatchId"
        [matchId]="selectedMatchId"
        [backLabel]="'Volver a partidos de ' + (team?.name || 'equipo')"
        (back)="closeDetail()"
      ></app-match-detail-panel>
    </div>
  `,
})
export class TeamMatchesPage implements OnInit {
  teamId = 0;
  team: TeamProfile | null = null;
  matches: MatchListItem[] = [];
  source = '';
  loading = true;
  error = '';
  statusFilter: StatusFilter = 'all';
  selectedMatchId: number | null = null;

  constructor(
    private readonly route: ActivatedRoute,
    private readonly football: FootballService,
    readonly favorites: FavoritesService,
  ) {}

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const id = Number(params.get('teamId'));
      if (!Number.isFinite(id) || id <= 0) {
        this.error = 'Equipo no válido.';
        this.loading = false;
        return;
      }
      this.teamId = id;
      this.selectedMatchId = null;
      this.statusFilter = 'all';
      this.load();
    });
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.football.getTeamMatches(this.teamId).subscribe({
      next: (res) => {
        this.team = res.team;
        this.matches = res.matches;
        this.source = res.source;
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.error = 'No se pudieron cargar los partidos de este equipo.';
      },
    });
  }

  openMatch(matchId: number): void {
    this.selectedMatchId = matchId;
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

  countByKind(kind: MatchKind): number {
    return this.matches.filter((m) => this.matchKind(m) === kind).length;
  }

  filteredMatches(): MatchListItem[] {
    if (this.statusFilter === 'all') return this.matches;
    return this.matches.filter((m) => this.matchKind(m) === this.statusFilter);
  }

  private statusOrder(match: MatchListItem): number {
    const k = this.matchKind(match);
    if (k === 'live') return 0;
    if (k === 'upcoming') return 1;
    return 2;
  }

  competitionGroups(): CompetitionGroup[] {
    const groups = new Map<string, MatchListItem[]>();
    for (const match of this.filteredMatches()) {
      const comp = (match.competition || 'Competición').split('·')[0].trim() || 'Competición';
      const existing = groups.get(comp) ?? [];
      existing.push(match);
      groups.set(comp, existing);
    }

    return Array.from(groups.entries()).map(([name, list]) => ({
      name,
      matches: [...list].sort((a, b) => {
        const orderDiff = this.statusOrder(a) - this.statusOrder(b);
        if (orderDiff !== 0) return orderDiff;
        const kind = this.matchKind(a);
        if (kind === 'upcoming') {
          return (a.date + a.time).localeCompare(b.date + b.time);
        }
        return (b.date + b.time).localeCompare(a.date + a.time);
      }),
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

  isTeamFavorite(): boolean {
    return !!this.team && this.favorites.isFavorite('team', this.team.id);
  }

  toggleTeamFavorite(): void {
    if (!this.team) return;
    this.favorites.toggleFavorite({
      type: 'team',
      externalId: this.team.id,
      name: this.team.name,
      subtitle: this.team.country || 'Equipo',
      imageUrl: this.team.logoUrl ?? null,
      metadata: {
        shortName: this.team.shortName ?? this.team.name,
        abbr: this.team.crest ?? (this.team.shortName ?? this.team.name).slice(0, 3).toUpperCase(),
      },
    });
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
