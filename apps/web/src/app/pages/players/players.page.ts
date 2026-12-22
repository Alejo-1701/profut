import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, debounceTime, distinctUntilChanged } from 'rxjs';
import { FootballService } from '../../football/football.service';
import {
  DataSource,
  formatDataSourceLabel,
  LeagueSummary,
  PlayerDirectoryItem,
  PlayerProfileDetail,
} from '../../football/football.models';
import { LeaguePickerComponent } from '../../shared/league-picker/league-picker.component';
import { PlayerAvatarComponent } from '../../shared/player-avatar/player-avatar.component';
import { PlayerProfileModalComponent } from '../../shared/player-profile-modal/player-profile-modal.component';
import { TeamCrestComponent } from '../../shared/team-crest/team-crest.component';
import { FavoritesService } from '../../shared/favorites/favorites.service';

type PositionFilter = 'all' | 'Arquero' | 'Defensa' | 'Mediocampo' | 'Delantero';

@Component({
  selector: 'app-players-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LeaguePickerComponent,
    PlayerAvatarComponent,
    PlayerProfileModalComponent,
    TeamCrestComponent,
  ],
  template: `
    <div class="flex flex-col gap-gutter-md md:gap-gutter-lg">
      <!-- Header -->
      <section class="flex flex-wrap items-end justify-between gap-gutter-sm md:gap-gutter-md">
        <div class="flex flex-col gap-gutter-xs">
          <h1 class="font-headline text-headline-md md:text-headline-lg text-on-surface">Jugadores</h1>
          <p class="font-body text-body-sm md:text-body-md text-on-surface-variant">
            Busca futbolistas por nombre o explora plantillas por liga y club.
          </p>
        </div>
        <span
          *ngIf="source"
          class="hidden md:inline-flex items-center rounded-full px-gutter-md py-gutter-xs font-label text-label-sm"
          [ngClass]="source !== 'fallback' ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-high text-on-surface-variant'"
        >
          Fuente: {{ sourceLabel() }}
        </span>
      </section>

      <!-- Search bar -->
      <section class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-sm p-gutter-sm md:p-gutter-md flex flex-col gap-gutter-sm">
        <div class="flex flex-col sm:flex-row sm:items-center gap-gutter-sm">
          <label class="relative flex-1">
            <span class="sr-only">Buscar jugador</span>
            <span class="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
            <input
              [(ngModel)]="searchInput"
              (ngModelChange)="onSearchChange($event)"
              type="search"
              placeholder="Buscar jugador por nombre (ej. Haaland, Messi...)"
              class="w-full rounded-full bg-surface-container-low border border-outline-variant/50 pl-10 pr-10 py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <button
              *ngIf="searchInput"
              type="button"
              (click)="clearSearch()"
              aria-label="Limpiar búsqueda"
              class="absolute right-3 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
            >
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">close</span>
            </button>
          </label>
          <span class="font-body text-body-sm text-on-surface-variant shrink-0" *ngIf="activeQuery">
            Resultados para "<span class="text-on-surface font-semibold">{{ activeQuery }}</span>"
          </span>
        </div>

        <div *ngIf="!activeQuery" class="flex flex-wrap items-center gap-gutter-xs">
          <span class="font-label text-label-sm text-on-surface-variant mr-1">Sugerencias:</span>
          <button
            *ngFor="let s of suggestions"
            type="button"
            (click)="applySuggestion(s)"
            class="rounded-full bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/40 px-3 py-1 font-label text-label-sm text-on-surface transition-colors duration-state-change"
          >
            {{ s }}
          </button>
        </div>
      </section>

      <!-- Explorer filters (when no global search) -->
      <ng-container *ngIf="!activeQuery">
        <app-league-picker
          [leagues]="leagues"
          [selectedLeagueId]="selectedLeagueId"
          [allowAll]="false"
          (leagueChange)="selectLeague($event)"
        ></app-league-picker>

        <section class="flex flex-col md:flex-row md:items-center justify-between gap-gutter-sm">
          <div class="flex flex-wrap items-center gap-gutter-sm">
            <label *ngIf="teams.length > 0" class="flex items-center gap-gutter-xs">
              <span class="font-label text-label-sm text-on-surface-variant">Club:</span>
              <select
                [(ngModel)]="selectedTeamId"
                (ngModelChange)="onTeamChange($event)"
                class="rounded-full bg-surface-container-low border border-outline-variant/50 px-3 py-2 font-body text-body-sm text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none max-w-[240px]"
              >
                <option [ngValue]="null">Todos los clubes</option>
                <option *ngFor="let t of teams" [ngValue]="t.id">{{ t.name }}</option>
              </select>
            </label>
          </div>

          <div class="flex flex-wrap items-center gap-gutter-xs">
            <div class="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container-low border border-outline-variant/40 overflow-x-auto no-scrollbar">
              <button
                *ngFor="let pos of positionFilters"
                type="button"
                (click)="positionFilter = pos.key"
                class="inline-flex items-center rounded-full px-3 py-1.5 font-label text-label-sm shrink-0 transition-all duration-state-change"
                [ngClass]="positionFilter === pos.key ? 'bg-surface-container-lowest text-on-surface shadow-sm ring-1 ring-outline-variant/40' : 'text-on-surface-variant hover:text-on-surface'"
              >
                {{ pos.label }}
              </button>
            </div>

            <button
              type="button"
              (click)="favoritesOnly = !favoritesOnly"
              class="inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-label text-label-sm border transition-all duration-state-change shrink-0"
              [ngClass]="favoritesOnly ? 'bg-primary text-on-primary border-primary shadow-sm' : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant/50 hover:text-on-surface hover:bg-surface-container-low'"
              [attr.aria-pressed]="favoritesOnly"
              title="Mostrar solo jugadores favoritos"
            >
              <span class="material-symbols-outlined text-[16px]" [class.icon-filled]="favoritesOnly" aria-hidden="true">star</span>
              <span>Solo favoritos</span>
            </button>
          </div>
        </section>
      </ng-container>

      <section *ngIf="activeQuery" class="flex items-center justify-between gap-gutter-sm">
        <p class="font-body text-body-sm text-on-surface-variant">
          {{ filteredPlayers().length }} jugador{{ filteredPlayers().length === 1 ? '' : 'es' }}
        </p>
        <button
          type="button"
          (click)="favoritesOnly = !favoritesOnly"
          class="inline-flex items-center gap-1.5 rounded-full px-3 py-2 font-label text-label-sm border transition-all duration-state-change shrink-0"
          [ngClass]="favoritesOnly ? 'bg-primary text-on-primary border-primary shadow-sm' : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant/50 hover:text-on-surface hover:bg-surface-container-low'"
          [attr.aria-pressed]="favoritesOnly"
        >
          <span class="material-symbols-outlined text-[16px]" [class.icon-filled]="favoritesOnly" aria-hidden="true">star</span>
          <span>Solo favoritos</span>
        </button>
      </section>

      <!-- Loading / Error -->
      <div *ngIf="loading" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 flex items-center gap-gutter-sm text-body-md text-on-surface-variant">
        <span class="material-symbols-outlined text-[20px] animate-spin text-primary" aria-hidden="true">progress_activity</span>
        <span>{{ activeQuery ? 'Buscando jugadores...' : 'Cargando jugadores...' }}</span>
      </div>

      <div *ngIf="error && !loading" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-primary/30 flex flex-wrap items-center justify-between gap-gutter-sm">
        <p class="font-body text-body-md text-primary">{{ error }}</p>
        <button type="button" (click)="reload()" class="rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm">Reintentar</button>
      </div>

      <!-- Empty -->
      <div *ngIf="!loading && !error && filteredPlayers().length === 0" class="bg-surface-container-lowest rounded-lg p-gutter-xl border border-outline-variant/40 text-center flex flex-col items-center gap-gutter-sm">
        <span class="material-symbols-outlined text-[40px] text-on-surface-variant" aria-hidden="true">groups</span>
        <p class="font-title text-title-md text-on-surface">No encontramos jugadores</p>
        <p class="font-body text-body-md text-on-surface-variant max-w-md">
          {{ activeQuery ? 'Prueba con otro nombre o revisa la ortografía.' : (favoritesOnly ? 'No tienes jugadores favoritos en este filtro.' : 'No hay jugadores disponibles para este filtro por ahora.') }}
        </p>
        <button *ngIf="activeQuery" type="button" (click)="clearSearch()" class="mt-gutter-xs rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface px-gutter-md py-gutter-xs font-label text-label-sm border border-outline-variant/40">
          Limpiar búsqueda
        </button>
      </div>

      <!-- Grid -->
      <section *ngIf="!loading && !error && filteredPlayers().length > 0" aria-label="Listado de jugadores" class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-gutter-md">
        <article
          *ngFor="let player of filteredPlayers()"
          role="button"
          tabindex="0"
          (click)="openPlayer(player)"
          (keydown.enter)="openPlayer(player)"
          (keydown.space)="$event.preventDefault(); openPlayer(player)"
          class="group cursor-pointer bg-surface-container-lowest hover:bg-surface-container-low rounded-lg p-gutter-md border border-outline-variant/40 hover:border-outline-variant/70 shadow-sm text-left flex items-start gap-gutter-md transition-all duration-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <app-player-avatar [photoUrl]="player.photoUrl" [name]="player.name" size="lg" tone="primary"></app-player-avatar>

          <div class="min-w-0 flex-1 flex flex-col gap-1">
            <div class="flex items-start justify-between gap-gutter-xs">
              <div class="min-w-0">
                <p class="font-title text-title-md text-on-surface truncate group-hover:text-primary transition-colors">{{ player.name }}</p>
                <p class="font-body text-body-sm text-on-surface-variant truncate">{{ player.position }}<span *ngIf="player.jerseyNumber"> · #{{ player.jerseyNumber }}</span></p>
              </div>
              <button
                type="button"
                (click)="toggleFavorite($event, player)"
                class="inline-flex items-center justify-center w-9 h-9 rounded-full hover:bg-surface-container-high transition-colors duration-state-change shrink-0"
                [attr.aria-label]="isFavorite(player) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
                [attr.title]="isFavorite(player) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
              >
                <span class="material-symbols-outlined text-[20px]" [class.icon-filled]="isFavorite(player)" [ngClass]="isFavorite(player) ? 'text-primary' : 'text-on-surface-variant'" aria-hidden="true">star</span>
              </button>
            </div>

            <div class="flex items-center gap-gutter-xs min-w-0 text-body-sm text-on-surface-variant">
              <app-team-crest *ngIf="player.teamLogoUrl || player.teamName" [logoUrl]="player.teamLogoUrl" [name]="player.teamName" [abbr]="teamAbbr(player.teamName)" size="sm" tone="neutral" class="shrink-0"></app-team-crest>
              <span class="truncate">{{ player.teamName }}</span>
            </div>

            <div class="flex flex-wrap items-center gap-x-gutter-sm gap-y-1 font-body text-[12px] text-on-surface-variant">
              <span *ngIf="player.nationality" class="inline-flex items-center gap-1">
                <span class="material-symbols-outlined text-[14px]" aria-hidden="true">public</span>
                <span>{{ player.nationality }}</span>
              </span>
              <span *ngIf="player.age">{{ player.age }} años</span>
              <span *ngIf="player.leagueName" class="truncate">{{ player.leagueName }}</span>
            </div>

            <div *ngIf="player.goals !== undefined || player.assists !== undefined || player.appearances !== undefined" class="flex flex-wrap items-center gap-gutter-xs mt-1">
              <span *ngIf="player.goals !== undefined" class="rounded-full bg-surface-container-high px-2 py-0.5 font-stat text-[11px] text-on-surface tabular-nums">{{ player.goals }} goles</span>
              <span *ngIf="player.assists !== undefined" class="rounded-full bg-surface-container-high px-2 py-0.5 font-stat text-[11px] text-on-surface tabular-nums">{{ player.assists }} asist.</span>
              <span *ngIf="player.appearances !== undefined" class="rounded-full bg-surface-container-low px-2 py-0.5 font-stat text-[11px] text-on-surface-variant tabular-nums">{{ player.appearances }} PJ</span>
            </div>
          </div>

          <span class="material-symbols-outlined text-[18px] text-on-surface-variant self-center shrink-0" aria-hidden="true">chevron_right</span>
        </article>
      </section>

      <p *ngIf="!loading && !error && filteredPlayers().length > 0" class="font-body text-body-sm text-on-surface-variant text-center">
        Mostrando {{ filteredPlayers().length }} jugador{{ filteredPlayers().length === 1 ? '' : 'es' }}.
      </p>

      <app-player-profile-modal
        *ngIf="selectedPlayer"
        [player]="toModalPlayer(selectedPlayer)"
        [profile]="selectedProfile"
        [loading]="loadingProfile"
        [isUpcomingMatch]="false"
        tone="primary"
        (close)="closePlayer()"
      ></app-player-profile-modal>
    </div>
  `,
})
export class PlayersPage implements OnInit, OnDestroy {
  loading = true;
  error = '';
  source: DataSource | null = null;

  leagues: LeagueSummary[] = [];
  selectedLeagueId: number | null = null;
  teams: Array<{ id: number; name: string; logoUrl?: string }> = [];
  selectedTeamId: number | null = null;

  players: PlayerDirectoryItem[] = [];

  searchInput = '';
  activeQuery = '';
  private readonly search$ = new Subject<string>();
  private searchSub?: Subscription;

  positionFilter: PositionFilter = 'all';
  favoritesOnly = false;

  readonly suggestions = ['Haaland', 'Mbappé', 'Messi', 'Lamine Yamal', 'Luis Díaz'];
  readonly positionFilters: Array<{ key: PositionFilter; label: string }> = [
    { key: 'all', label: 'Todos' },
    { key: 'Arquero', label: 'Arquero' },
    { key: 'Defensa', label: 'Defensa' },
    { key: 'Mediocampo', label: 'Mediocampo' },
    { key: 'Delantero', label: 'Delantero' },
  ];

  selectedPlayer: PlayerDirectoryItem | null = null;
  selectedProfile?: PlayerProfileDetail;
  loadingProfile = false;

  constructor(
    private readonly football: FootballService,
    readonly favorites: FavoritesService,
  ) {}

  ngOnInit(): void {
    this.searchSub = this.search$.pipe(debounceTime(350), distinctUntilChanged()).subscribe((q) => {
      this.activeQuery = q.trim();
      if (this.activeQuery.length >= 2) {
        this.loadPlayers();
      } else {
        this.activeQuery = '';
        this.loadPlayers();
      }
    });
    this.loadPlayers();
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  sourceLabel(): string {
    return formatDataSourceLabel(this.source);
  }

  onSearchChange(value: string): void {
    this.search$.next(value ?? '');
  }

  applySuggestion(value: string): void {
    this.searchInput = value;
    this.search$.next(value);
  }

  clearSearch(): void {
    this.searchInput = '';
    this.activeQuery = '';
    this.search$.next('');
  }

  selectLeague(leagueId: number | null): void {
    if (!leagueId || leagueId === this.selectedLeagueId) return;
    this.selectedLeagueId = leagueId;
    this.selectedTeamId = null;
    this.loadPlayers();
  }

  onTeamChange(_teamId: number | null): void {
    this.loadPlayers();
  }

  reload(): void {
    this.loadPlayers();
  }

  private loadPlayers(): void {
    this.loading = true;
    this.error = '';

    const params = this.activeQuery.length >= 2
      ? { q: this.activeQuery }
      : { leagueId: this.selectedLeagueId ?? undefined, teamId: this.selectedTeamId ?? undefined };

    this.football.getPlayers(params).subscribe({
      next: (res) => {
        this.source = res.source;
        this.leagues = res.leagues ?? [];
        this.selectedLeagueId = res.selectedLeagueId ?? this.selectedLeagueId;
        this.teams = res.teams ?? [];
        if (this.selectedTeamId && !this.teams.some((t) => t.id === this.selectedTeamId)) {
          this.selectedTeamId = null;
        }
        this.players = res.players ?? [];
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.error = this.activeQuery
          ? 'No se pudo completar la búsqueda de jugadores.'
          : 'No se pudieron cargar los jugadores.';
      },
    });
  }

  filteredPlayers(): PlayerDirectoryItem[] {
    let list = this.players;
    if (!this.activeQuery && this.positionFilter !== 'all') {
      list = list.filter((p) => this.matchesPosition(p.position, this.positionFilter));
    }
    if (this.favoritesOnly) {
      list = list.filter((p) => this.isFavorite(p));
    }
    return list;
  }

  private matchesPosition(position: string, filter: PositionFilter): boolean {
    const p = (position || '').toLowerCase();
    if (filter === 'Arquero') return /(arquero|porter|goalkeep)/i.test(p);
    if (filter === 'Defensa') return /(defen|back|lateral|zaguero)/i.test(p);
    if (filter === 'Mediocampo') return /(medio|midfield|pivote|interior|enganche|volante)/i.test(p);
    if (filter === 'Delantero') return /(delant|forward|attack|striker|wing|extremo|punta|ofensiv)/i.test(p);
    return true;
  }

  teamAbbr(name: string): string {
    const parts = (name || '').trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'FC';
    if (parts.length === 1) return parts[0].slice(0, 3).toUpperCase();
    return (parts[0][0] + parts[1][0] + (parts[2]?.[0] ?? '')).slice(0, 3).toUpperCase();
  }

  isFavorite(player: PlayerDirectoryItem): boolean {
    return this.favorites.isFavorite('player', player.id);
  }

  toggleFavorite(event: Event, player: PlayerDirectoryItem): void {
    event.preventDefault();
    event.stopPropagation();
    this.favorites.toggleFavorite({
      type: 'player',
      externalId: player.id,
      name: player.name,
      subtitle: [player.teamName, player.position].filter(Boolean).join(' · '),
      imageUrl: player.photoUrl ?? null,
      metadata: {
        teamId: player.teamId ?? null,
        teamName: player.teamName,
        position: player.position,
        shirtNumber: player.jerseyNumber ?? null,
        leagueId: this.selectedLeagueId,
      },
    });
  }

  openPlayer(player: PlayerDirectoryItem): void {
    this.selectedPlayer = player;
    this.selectedProfile = undefined;
    this.loadingProfile = true;
    this.football.getPlayer(player.id).subscribe({
      next: (res) => {
        this.selectedProfile = res.player;
        this.loadingProfile = false;
      },
      error: () => {
        this.loadingProfile = false;
      },
    });
  }

  closePlayer(): void {
    this.selectedPlayer = null;
    this.selectedProfile = undefined;
    this.loadingProfile = false;
  }

  toModalPlayer(player: PlayerDirectoryItem) {
    return {
      id: player.id,
      name: player.name,
      teamName: player.teamName,
      teamId: player.teamId,
      position: player.position,
      photoUrl: player.photoUrl,
      jerseyNumber: player.jerseyNumber,
    };
  }
}
