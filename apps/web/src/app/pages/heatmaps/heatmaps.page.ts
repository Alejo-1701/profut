import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { FootballService } from '../../football/football.service';
import {
  DataSource,
  formatDataSourceLabel,
  HeatmapLayer,
  HeatmapSummary,
  LeagueSummary,
  MatchListItem,
  MatchPlayerItem,
  PlayerProfileDetail,
} from '../../football/football.models';
import { LeaguePickerComponent } from '../../shared/league-picker/league-picker.component';
import { PitchHeatmapComponent } from '../../shared/pitch-heatmap/pitch-heatmap.component';
import { PlayerAvatarComponent } from '../../shared/player-avatar/player-avatar.component';
import { PlayerProfileModalComponent } from '../../shared/player-profile-modal/player-profile-modal.component';
import { TeamCrestComponent } from '../../shared/team-crest/team-crest.component';
import { FavoritesService } from '../../shared/favorites/favorites.service';

type TeamSideFilter = 'all' | 'home' | 'away';

@Component({
  selector: 'app-heatmaps-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    LeaguePickerComponent,
    PitchHeatmapComponent,
    TeamCrestComponent,
    PlayerAvatarComponent,
    PlayerProfileModalComponent,
  ],
  template: `
    <div class="flex flex-col gap-gutter-md md:gap-gutter-lg">
      <!-- Page Header -->
      <section class="flex flex-wrap items-end justify-between gap-gutter-sm md:gap-gutter-md">
        <div class="flex flex-col gap-gutter-xs">
          <h1 class="font-headline text-headline-md md:text-headline-lg text-on-surface">
            <span class="md:hidden">Mapas de calor</span>
            <span class="hidden md:inline">Estudio de mapas de calor por partido</span>
          </h1>
          <p class="font-body text-body-sm md:text-body-md text-on-surface-variant">
            Elige una competición, selecciona un partido y explora el mapa de calor de cualquier jugador en cancha.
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

      <!-- Step 1: League Filter Dock -->
      <app-league-picker
        [leagues]="leagues"
        [selectedLeagueId]="selectedLeagueId"
        [allowAll]="true"
        (leagueChange)="selectLeague($event)"
      ></app-league-picker>

      <!-- Step 2: Match Selector Dock -->
      <section
        aria-label="Selector de partido"
        class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-sm p-gutter-sm md:p-gutter-md flex flex-col gap-gutter-sm"
      >
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-sm">
          <div class="flex items-center gap-gutter-xs">
            <span class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">sports_soccer</span>
            <h2 class="font-title text-title-md text-on-surface">
              Seleccionar partido
            </h2>
            <span class="rounded-full bg-surface-container-high text-on-surface-variant px-2 py-0.5 font-stat text-[11px] tabular-nums">
              {{ filteredMatches().length }}
            </span>
          </div>

          <label class="relative w-full sm:w-64">
            <span class="sr-only">Buscar partido</span>
            <span class="material-symbols-outlined text-[16px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
            <input
              [(ngModel)]="matchQuery"
              type="search"
              placeholder="Buscar equipo en partidos..."
              class="w-full rounded-full bg-surface-container-low border border-outline-variant/50 pl-8 pr-7 py-1.5 font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <button
              *ngIf="matchQuery"
              type="button"
              (click)="matchQuery = ''"
              aria-label="Limpiar búsqueda de partido"
              class="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
            >
              <span class="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
            </button>
          </label>
        </div>

        <div *ngIf="loadingMatches" class="flex items-center gap-gutter-sm py-gutter-sm text-body-sm text-on-surface-variant">
          <span class="material-symbols-outlined text-[18px] animate-spin text-primary" aria-hidden="true">progress_activity</span>
          <span>Cargando partidos disponibles...</span>
        </div>

        <div
          *ngIf="!loadingMatches && matchesError"
          class="flex flex-wrap items-center justify-between gap-gutter-sm py-gutter-xs"
        >
          <span class="font-body text-body-sm text-primary">{{ matchesError }}</span>
          <button
            type="button"
            (click)="loadMatches()"
            class="rounded-full bg-primary text-on-primary px-gutter-md py-1 font-label text-label-sm"
          >
            Reintentar
          </button>
        </div>

        <div
          *ngIf="!loadingMatches && !matchesError && filteredMatches().length === 0"
          class="py-gutter-sm text-body-sm text-on-surface-variant"
        >
          No se encontraron partidos para esta búsqueda.
        </div>

        <!-- Horizontal Match Cards Strip -->
        <div
          *ngIf="!loadingMatches && filteredMatches().length > 0"
          class="flex items-stretch gap-gutter-xs overflow-x-auto pb-1 scroll-smooth"
        >
          <button
            *ngFor="let m of filteredMatches()"
            type="button"
            (click)="selectMatch(m)"
            class="shrink-0 w-[238px] text-left rounded-lg p-2.5 border transition-all duration-state-change flex flex-col gap-1.5"
            [ngClass]="selectedMatchId === m.id
              ? 'bg-primary/10 border-primary ring-1 ring-primary/40 shadow-sm'
              : 'bg-surface-container-low/70 hover:bg-surface-container-high border-outline-variant/40'"
          >
            <div class="flex items-center justify-between gap-1">
              <span class="font-label text-[11px] text-on-surface-variant truncate">
                {{ m.competition }}
              </span>
              <span
                class="rounded-full px-2 py-0.5 font-label text-[10px] shrink-0"
                [ngClass]="statusPillClass(m)"
              >
                {{ shortStatus(m) }}
              </span>
            </div>

            <div class="flex items-center justify-between gap-1.5">
              <div class="flex items-center gap-1.5 min-w-0 flex-1">
                <app-team-crest
                  [logoUrl]="m.homeTeam.logoUrl"
                  [abbr]="m.homeTeam.shortName"
                  [name]="m.homeTeam.name"
                  size="xs"
                  tone="primary"
                ></app-team-crest>
                <span class="font-label text-label-sm text-on-surface truncate">{{ m.homeTeam.shortName }}</span>
              </div>

              <span class="font-stat text-stat-sm text-on-surface tabular-nums shrink-0 px-1">
                {{ isUpcoming(m.status) ? m.time : (m.homeScore + ' - ' + m.awayScore) }}
              </span>

              <div class="flex items-center justify-end gap-1.5 min-w-0 flex-1">
                <span class="font-label text-label-sm text-on-surface truncate">{{ m.awayTeam.shortName }}</span>
                <app-team-crest
                  [logoUrl]="m.awayTeam.logoUrl"
                  [abbr]="m.awayTeam.shortName"
                  [name]="m.awayTeam.name"
                  size="xs"
                  tone="secondary"
                ></app-team-crest>
              </div>
            </div>
          </button>
        </div>
      </section>

      <!-- Loading / Error for Match Players & Heatmaps -->
      <div
        *ngIf="loadingHeatmaps"
        class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 flex items-center gap-gutter-sm text-body-md text-on-surface-variant"
      >
        <span class="material-symbols-outlined text-[20px] animate-spin text-primary" aria-hidden="true">progress_activity</span>
        <span>Cargando jugadores y mapas de calor del partido...</span>
      </div>

      <div
        *ngIf="!loadingHeatmaps && heatmapsError"
        class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-primary/30 flex flex-wrap items-center justify-between gap-gutter-sm"
      >
        <p class="font-body text-body-md text-primary">{{ heatmapsError }}</p>
        <button
          type="button"
          (click)="retryHeatmaps()"
          class="rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm"
        >
          Reintentar
        </button>
      </div>

      <!-- Step 3: Player Selector + Interactive Pitch Heatmap -->
      <ng-container *ngIf="!loadingHeatmaps && !heatmapsError && activeMatch">
        <!-- Selected Match Mini-Scoreboard -->
        <section
          aria-label="Partido seleccionado"
          class="bg-surface-container-low/80 rounded-xl px-gutter-md py-gutter-sm border border-outline-variant/40 flex flex-wrap items-center justify-between gap-gutter-sm"
        >
          <div class="flex items-center gap-gutter-sm flex-wrap">
            <div class="flex items-center gap-gutter-xs">
              <app-team-crest
                [logoUrl]="activeMatch.homeTeam.logoUrl"
                [abbr]="activeMatch.homeTeam.shortName"
                [name]="activeMatch.homeTeam.name"
                size="sm"
                tone="primary"
              ></app-team-crest>
              <span class="font-title text-body-md md:text-title-md text-on-surface">{{ activeMatch.homeTeam.name }}</span>
            </div>

            <span class="font-stat text-title-md text-primary tabular-nums px-1">
              {{ isUpcoming(activeMatch.status) ? 'vs' : (activeMatch.homeScore + ' - ' + activeMatch.awayScore) }}
            </span>

            <div class="flex items-center gap-gutter-xs">
              <app-team-crest
                [logoUrl]="activeMatch.awayTeam.logoUrl"
                [abbr]="activeMatch.awayTeam.shortName"
                [name]="activeMatch.awayTeam.name"
                size="sm"
                tone="secondary"
              ></app-team-crest>
              <span class="font-title text-body-md md:text-title-md text-on-surface">{{ activeMatch.awayTeam.name }}</span>
            </div>
          </div>

          <div class="flex items-center gap-gutter-xs text-body-sm text-on-surface-variant">
            <span class="rounded-full px-2.5 py-0.5 font-label text-[11px]" [ngClass]="statusPillClass(activeMatch)">
              {{ activeMatch.status }}
            </span>
            <span>{{ activeMatch.competition }} · {{ shortDate(activeMatch.date) }}</span>
          </div>
        </section>

        <div
          *ngIf="players.length === 0"
          class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-body-md text-on-surface-variant"
        >
          Este partido aún no tiene alineaciones ni plantilla disponible para generar mapas de calor. Selecciona otro partido arriba.
        </div>

        <div *ngIf="players.length > 0" class="grid grid-cols-12 gap-gutter-md lg:gap-gutter-lg items-start">
          <!-- Left Column: Player Selector for Selected Match -->
          <aside class="col-span-12 lg:col-span-4 flex flex-col gap-gutter-md">
            <article class="bg-surface-container-lowest rounded-xl p-gutter-md lg:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-sm">
              <div class="flex items-center justify-between gap-gutter-xs">
                <h2 class="font-title text-title-md text-on-surface">
                  Jugadores del partido
                </h2>
                <span class="font-stat text-[11px] text-on-surface-variant tabular-nums">
                  {{ filteredPlayers().length }} / {{ players.length }}
                </span>
              </div>

              <!-- Team Side Filter Tabs -->
              <div class="grid grid-cols-3 gap-1 p-1 rounded-full bg-surface-container-low border border-outline-variant/40">
                <button
                  type="button"
                  (click)="teamFilter = 'all'"
                  class="rounded-full py-1 px-2 font-label text-[12px] transition-colors duration-state-change truncate"
                  [ngClass]="teamFilter === 'all' ? 'bg-surface-container-lowest text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'"
                >
                  Todos
                </button>
                <button
                  type="button"
                  (click)="teamFilter = 'home'"
                  class="rounded-full py-1 px-2 font-label text-[12px] transition-colors duration-state-change truncate"
                  [ngClass]="teamFilter === 'home' ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'"
                >
                  {{ activeMatch.homeTeam.shortName }}
                </button>
                <button
                  type="button"
                  (click)="teamFilter = 'away'"
                  class="rounded-full py-1 px-2 font-label text-[12px] transition-colors duration-state-change truncate"
                  [ngClass]="teamFilter === 'away' ? 'bg-secondary text-on-secondary shadow-sm' : 'text-on-surface-variant hover:text-on-surface'"
                >
                  {{ activeMatch.awayTeam.shortName }}
                </button>
              </div>

              <!-- Player Search -->
              <label class="relative block">
                <span class="sr-only">Buscar jugador</span>
                <span class="material-symbols-outlined text-[16px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
                <input
                  [(ngModel)]="playerQuery"
                  type="search"
                  placeholder="Filtrar jugador o posición..."
                  class="w-full rounded-full bg-surface-container-low border border-outline-variant/50 pl-8 pr-7 py-1.5 font-body text-body-sm text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
                <button
                  *ngIf="playerQuery"
                  type="button"
                  (click)="playerQuery = ''"
                  aria-label="Limpiar búsqueda de jugador"
                  class="absolute right-2 top-1/2 -translate-y-1/2 text-on-surface-variant hover:text-on-surface"
                >
                  <span class="material-symbols-outlined text-[15px]" aria-hidden="true">close</span>
                </button>
              </label>

              <!-- Scrollable Players List -->
              <div class="max-h-[420px] overflow-y-auto flex flex-col gap-1.5 pr-0.5">
                <div
                  *ngFor="let player of filteredPlayers()"
                  class="w-full rounded-lg p-2 flex items-center justify-between gap-gutter-sm border transition-all duration-state-change"
                  [ngClass]="selectedPlayerId === player.playerId
                    ? (player.isHome === false
                        ? 'bg-secondary/10 border-secondary/50 text-on-surface'
                        : 'bg-primary/10 border-primary/50 text-on-surface')
                    : 'bg-surface-container-low/60 hover:bg-surface-container-high border-transparent'"
                >
                  <button
                    type="button"
                    (click)="selectPlayer(player.playerId)"
                    class="flex items-center justify-between gap-gutter-sm min-w-0 flex-1 text-left"
                  >
                    <div class="flex items-center gap-2 min-w-0">
                      <app-player-avatar
                        [photoUrl]="player.photoUrl"
                        [name]="player.playerName"
                        size="sm"
                        [tone]="player.isHome === false ? 'secondary' : 'primary'"
                      ></app-player-avatar>
                      <div class="min-w-0">
                        <p class="font-label text-label-sm text-on-surface truncate">
                          <span *ngIf="player.jerseyNumber" class="font-stat text-[11px] text-on-surface-variant mr-1">#{{ player.jerseyNumber }}</span>
                          {{ player.playerName }}
                        </p>
                        <span class="font-body text-[11px] text-on-surface-variant block truncate">
                          {{ player.teamName }} · {{ player.position }}
                        </span>
                      </div>
                    </div>

                    <div class="flex flex-col items-end shrink-0">
                      <span
                        class="font-stat text-[12px] tabular-nums"
                        [ngClass]="selectedPlayerId === player.playerId ? (player.isHome === false ? 'text-secondary' : 'text-primary') : 'text-on-surface-variant'"
                      >
                        {{ player.touches }} toq.
                      </span>
                      <span *ngIf="player.rating" class="font-stat text-[10px] text-on-surface-variant tabular-nums">
                        ★ {{ player.rating | number:'1.1-1' }}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    (click)="togglePlayerFavorite($event, player)"
                    class="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-surface-container-high transition-colors duration-state-change shrink-0"
                    [attr.aria-label]="isPlayerFavorite(player.playerId) ? 'Quitar jugador favorito' : 'Guardar jugador favorito'"
                    [attr.title]="isPlayerFavorite(player.playerId) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
                  >
                    <span
                      class="material-symbols-outlined text-[18px]"
                      [class.icon-filled]="isPlayerFavorite(player.playerId)"
                      [ngClass]="isPlayerFavorite(player.playerId) ? 'text-primary' : 'text-on-surface-variant'"
                      aria-hidden="true"
                    >star</span>
                  </button>
                </div>
              </div>
            </article>
          </aside>

          <!-- Right Column: Pitch Canvas + Tactical Zone Breakdown -->
          <div class="col-span-12 lg:col-span-8 flex flex-col gap-gutter-md" *ngIf="activeHeatmap">
            <section class="bg-surface-container-lowest rounded-xl p-gutter-md lg:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
              <!-- Player Header -->
              <header class="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div class="flex items-center gap-gutter-sm min-w-0">
                  <app-player-avatar
                    [photoUrl]="activePlayer()?.photoUrl"
                    [name]="activeHeatmap.playerName"
                    size="md"
                    [tone]="activePlayer()?.isHome === false ? 'secondary' : 'primary'"
                  ></app-player-avatar>
                  <div class="min-w-0">
                    <h2 class="font-headline text-headline-md text-on-surface truncate">
                      {{ activeHeatmap.playerName }}
                    </h2>
                    <p class="font-body text-body-sm text-on-surface-variant truncate">
                      {{ activeHeatmap.teamName }} · {{ activeHeatmap.position }} · {{ totalTouches(activeHeatmap) }} toques · {{ activeHeatmap.xg | number:'1.2-2' }} xG
                    </p>
                  </div>
                </div>

                <div class="flex items-center gap-gutter-xs shrink-0">
                  <button
                    *ngIf="activePlayer()"
                    type="button"
                    (click)="toggleActivePlayerFavorite()"
                    class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/50 text-on-surface transition-colors duration-state-change"
                    [attr.aria-label]="isPlayerFavorite(activeHeatmap.playerId) ? 'Quitar jugador favorito' : 'Guardar jugador favorito'"
                    [attr.title]="isPlayerFavorite(activeHeatmap.playerId) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
                  >
                    <span
                      class="material-symbols-outlined text-[18px]"
                      [class.icon-filled]="isPlayerFavorite(activeHeatmap.playerId)"
                      [ngClass]="isPlayerFavorite(activeHeatmap.playerId) ? 'text-primary' : 'text-on-surface-variant'"
                      aria-hidden="true"
                    >star</span>
                  </button>
                  <button
                    type="button"
                    (click)="openPlayerProfile(activeHeatmap.playerId)"
                    class="inline-flex items-center gap-1 rounded-full bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/50 px-3 py-1.5 font-label text-label-sm text-on-surface transition-colors duration-state-change"
                  >
                    <span class="material-symbols-outlined text-[16px]" aria-hidden="true">person</span>
                    <span>Ver ficha</span>
                  </button>
                </div>
              </header>

              <!-- Layer Toggle + Attack Direction -->
              <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div class="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container-low border border-outline-variant/40">
                  <button
                    type="button"
                    (click)="showShots = false"
                    class="rounded-full px-3 py-1 font-label text-label-sm transition-colors duration-state-change"
                    [ngClass]="!showShots ? 'bg-surface-container-lowest text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'"
                  >
                    Zonas de toque
                  </button>
                  <button
                    type="button"
                    (click)="showShots = true"
                    class="rounded-full px-3 py-1 font-label text-label-sm transition-colors duration-state-change"
                    [ngClass]="showShots ? 'bg-surface-container-lowest text-on-surface shadow-sm' : 'text-on-surface-variant hover:text-on-surface'"
                  >
                    Zonas + Remates
                  </button>
                </div>

                <span class="font-label text-label-sm text-on-surface-variant inline-flex items-center gap-gutter-xs">
                  Dirección de ataque
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
                </span>
              </div>

              <!-- Interactive SVG Football Pitch -->
              <app-pitch-heatmap
                [points]="activeHeatmap.points"
                [palette]="activePlayer()?.isHome === false ? 'teal' : 'warm'"
                [showShots]="showShots"
                [ariaLabel]="'Mapa de calor de ' + activeHeatmap.playerName"
              ></app-pitch-heatmap>

              <!-- Tactical Summary & Intensity Legend -->
              <div class="flex flex-wrap items-center justify-between gap-gutter-md pt-gutter-xs">
                <p class="font-body text-body-sm text-on-surface-variant flex-1 min-w-[220px]">
                  {{ activeHeatmap.summary }}
                </p>
                <div class="flex items-center gap-gutter-sm shrink-0">
                  <span class="inline-flex items-center gap-gutter-xs">
                    <span class="w-2.5 h-2.5 rounded-full bg-heat-low"></span>
                    <span class="font-body text-body-sm text-on-surface-variant">Baja</span>
                  </span>
                  <span class="inline-flex items-center gap-gutter-xs">
                    <span class="w-2.5 h-2.5 rounded-full bg-heat-mid"></span>
                    <span class="font-body text-body-sm text-on-surface-variant">Media</span>
                  </span>
                  <span class="inline-flex items-center gap-gutter-xs">
                    <span class="w-2.5 h-2.5 rounded-full bg-heat-high"></span>
                    <span class="font-body text-body-sm text-on-surface-variant">Alta</span>
                  </span>
                </div>
              </div>
            </section>

            <!-- Zone Distribution Card with Progress Bars -->
            <article class="bg-surface-container-low rounded-xl p-gutter-md lg:p-gutter-lg border border-outline-variant/40 flex flex-col gap-gutter-sm">
              <div class="flex items-center justify-between gap-gutter-sm">
                <h3 class="font-title text-title-md text-on-surface">Distribución territorial por tercios</h3>
                <span class="font-stat text-stat-sm text-on-surface-variant tabular-nums">
                  {{ totalTouches(activeHeatmap) }} toques totales
                </span>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                <div
                  *ngFor="let zone of orderedZones(activeHeatmap)"
                  class="bg-surface-container-lowest rounded-lg p-gutter-sm border border-outline-variant/30 flex flex-col gap-1.5"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="font-label text-[12px] text-on-surface-variant">{{ zoneLabel(zone.zone) }}</span>
                    <span class="font-stat text-stat-md tabular-nums" [ngClass]="zoneColor(zone.zone)">{{ zone.percent }}%</span>
                  </div>
                  <div class="h-2 w-full rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      class="h-full rounded-full transition-all duration-300"
                      [ngClass]="zoneBarClass(zone.zone)"
                      [style.width.%]="zone.percent"
                    ></div>
                  </div>
                  <span class="font-body text-[11px] text-on-surface-variant tabular-nums">
                    {{ zone.touches }} toques
                  </span>
                </div>
              </div>
            </article>
          </div>
        </div>
      </ng-container>

      <!-- Full Player Profile Modal -->
      <app-player-profile-modal
        *ngIf="profileModalPlayer"
        [player]="profileModalPlayer"
        [profile]="activeProfile ?? undefined"
        [loading]="loadingProfile"
        [isUpcomingMatch]="activeMatch ? isUpcoming(activeMatch.status) : false"
        [tone]="activePlayer()?.isHome === false ? 'secondary' : 'primary'"
        (close)="closePlayerProfile()"
      ></app-player-profile-modal>
    </div>
  `,
})
export class HeatmapsPage implements OnInit {
  leagues: LeagueSummary[] = [];
  selectedLeagueId: number | null = null;
  matches: MatchListItem[] = [];
  selectedMatchId: number | null = null;
  activeMatch: MatchListItem | null = null;
  source: DataSource | null = null;

  players: HeatmapSummary[] = [];
  private heatmapsByPlayer = new Map<number, HeatmapLayer>();
  selectedPlayerId: number | null = null;
  activeHeatmap: HeatmapLayer | null = null;

  matchQuery = '';
  playerQuery = '';
  teamFilter: TeamSideFilter = 'all';
  showShots = false;

  loadingMatches = true;
  matchesError = '';
  loadingHeatmaps = false;
  heatmapsError = '';

  profileModalPlayer: MatchPlayerItem | null = null;
  loadingProfile = false;
  activeProfile: PlayerProfileDetail | null = null;

  private pendingMatchId: number | null = null;
  private pendingPlayerId: number | null = null;

  constructor(
    private readonly football: FootballService,
    private readonly route: ActivatedRoute,
    readonly favorites: FavoritesService,
  ) {}

  ngOnInit(): void {
    const qp = this.route.snapshot.queryParamMap;
    const mid = Number(qp.get('matchId'));
    const pid = Number(qp.get('playerId'));
    if (Number.isFinite(mid) && mid > 0) this.pendingMatchId = mid;
    if (Number.isFinite(pid) && pid > 0) this.pendingPlayerId = pid;

    this.loadMatches();
  }

  sourceLabel(): string {
    return formatDataSourceLabel(this.source);
  }

  selectLeague(leagueId: number | null): void {
    if (this.selectedLeagueId === leagueId) return;
    this.selectedLeagueId = leagueId;
    this.matchQuery = '';
    this.pendingMatchId = null;
    this.pendingPlayerId = null;
    this.loadMatches();
  }

  loadMatches(): void {
    this.loadingMatches = true;
    this.matchesError = '';
    this.football.getMatches(this.selectedLeagueId ?? undefined).subscribe({
      next: (res) => {
        this.matches = res.matches ?? [];
        if (res.leagues?.length) {
          this.leagues = res.leagues;
        }
        this.source = res.source;
        this.loadingMatches = false;

        if (this.pendingMatchId) {
          const targetId = this.pendingMatchId;
          this.pendingMatchId = null;
          const found = this.matches.find((m) => m.id === targetId);
          if (found) {
            this.selectMatch(found);
          } else {
            this.loadMatchHeatmaps(targetId);
          }
          return;
        }

        const preferred =
          this.matches.find((m) => m.status.startsWith('En vivo')) ??
          this.matches.find((m) => m.status === 'Finalizado') ??
          this.matches[0];

        if (preferred) {
          this.selectMatch(preferred);
        } else {
          this.activeMatch = null;
          this.selectedMatchId = null;
          this.players = [];
          this.activeHeatmap = null;
        }
      },
      error: () => {
        this.loadingMatches = false;
        this.matchesError = 'No se pudieron cargar los partidos.';
      },
    });
  }

  filteredMatches(): MatchListItem[] {
    const q = this.matchQuery.trim().toLowerCase();
    const list = !q
      ? this.matches
      : this.matches.filter((m) =>
          `${m.homeTeam.name} ${m.awayTeam.name} ${m.competition}`.toLowerCase().includes(q),
        );
    return list.slice(0, 24);
  }

  selectMatch(match: MatchListItem): void {
    if (this.selectedMatchId === match.id && this.players.length > 0) return;
    this.selectedMatchId = match.id;
    this.activeMatch = match;
    this.teamFilter = 'all';
    this.playerQuery = '';
    this.loadMatchHeatmaps(match.id);
  }

  private loadMatchHeatmaps(matchId: number): void {
    this.selectedMatchId = matchId;
    this.loadingHeatmaps = true;
    this.heatmapsError = '';

    this.football.getHeatmaps(matchId).subscribe({
      next: (res) => {
        this.source = res.source;
        if (res.match) {
          this.activeMatch = res.match;
        }
        this.players = res.players ?? [];
        this.heatmapsByPlayer.clear();
        for (const layer of res.heatmaps ?? []) {
          this.heatmapsByPlayer.set(layer.playerId, layer);
        }
        this.loadingHeatmaps = false;

        if (this.players.length > 0) {
          const requested =
            this.pendingPlayerId && this.players.some((p) => p.playerId === this.pendingPlayerId)
              ? this.pendingPlayerId
              : this.players[0].playerId;
          this.pendingPlayerId = null;
          this.selectPlayer(requested);
        } else {
          this.selectedPlayerId = null;
          this.activeHeatmap = null;
        }
      },
      error: () => {
        this.loadingHeatmaps = false;
        this.heatmapsError = 'No se pudieron cargar los mapas de calor de este partido.';
      },
    });
  }

  retryHeatmaps(): void {
    if (this.selectedMatchId) {
      this.loadMatchHeatmaps(this.selectedMatchId);
    }
  }

  filteredPlayers(): HeatmapSummary[] {
    const q = this.playerQuery.trim().toLowerCase();
    return this.players.filter((p) => {
      if (this.teamFilter === 'home' && p.isHome === false) return false;
      if (this.teamFilter === 'away' && p.isHome !== false) return false;
      if (!q) return true;
      return `${p.playerName} ${p.teamName} ${p.position}`.toLowerCase().includes(q);
    });
  }

  selectPlayer(playerId: number): void {
    this.selectedPlayerId = playerId;
    const cached = this.heatmapsByPlayer.get(playerId);
    if (cached) {
      this.activeHeatmap = cached;
      return;
    }
    this.football.getHeatmap(playerId, this.selectedMatchId ?? undefined).subscribe({
      next: (res) => {
        this.activeHeatmap = res.heatmap;
        this.heatmapsByPlayer.set(playerId, res.heatmap);
      },
    });
  }

  activePlayer(): HeatmapSummary | undefined {
    return this.players.find((p) => p.playerId === this.selectedPlayerId);
  }

  openPlayerProfile(playerId: number): void {
    const p = this.activePlayer();
    if (!p) return;
    this.profileModalPlayer = {
      id: p.playerId,
      name: p.playerName,
      teamId: p.teamId,
      teamName: p.teamName,
      position: p.position,
      photoUrl: p.photoUrl,
      jerseyNumber: p.jerseyNumber,
      rating: p.rating,
      minutesPlayed: p.minutesPlayed,
      xg: p.xg,
      touches: p.touches,
    };
    this.loadingProfile = true;
    this.activeProfile = null;
    this.football.getPlayer(playerId).subscribe({
      next: (res) => {
        this.activeProfile = res.player;
        this.loadingProfile = false;
      },
      error: () => {
        this.loadingProfile = false;
      },
    });
  }

  closePlayerProfile(): void {
    this.profileModalPlayer = null;
    this.activeProfile = null;
  }

  isPlayerFavorite(playerId: number): boolean {
    return this.favorites.isFavorite('player', playerId);
  }

  togglePlayerFavorite(event: Event, player: HeatmapSummary): void {
    event.preventDefault();
    event.stopPropagation();
    this.favorites.toggleFavorite({
      type: 'player',
      externalId: player.playerId,
      name: player.playerName,
      subtitle: [player.teamName, player.position].filter(Boolean).join(' · '),
      imageUrl: player.photoUrl ?? null,
      metadata: {
        teamId: player.teamId ?? null,
        teamName: player.teamName,
        position: player.position,
        shirtNumber: player.jerseyNumber ?? null,
        leagueId: this.selectedLeagueId ?? null,
      },
    });
  }

  toggleActivePlayerFavorite(): void {
    const player = this.activePlayer();
    if (!player) return;
    this.togglePlayerFavorite(new Event('click'), player);
  }

  isUpcoming(status: string): boolean {
    const s = (status || '').toLowerCase();
    return s.includes('próximo') || s.includes('proximo') || s.includes('ns');
  }

  shortStatus(match: MatchListItem): string {
    const s = (match.status || '').toLowerCase();
    if (s.includes('vivo') || s.includes('live')) return match.status;
    if (this.isUpcoming(match.status)) return this.shortDate(match.date);
    return 'FT';
  }

  statusPillClass(match: MatchListItem): string {
    const s = (match.status || '').toLowerCase();
    if (s.includes('vivo') || s.includes('live')) return 'bg-secondary text-on-secondary';
    if (this.isUpcoming(match.status)) return 'bg-tertiary-container text-on-tertiary-container';
    return 'bg-surface-container-high text-on-surface-variant';
  }

  shortDate(iso: string): string {
    if (!iso || iso.length < 10) return iso;
    const parts = iso.slice(0, 10).split('-');
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const m = Number(parts[1]) - 1;
    return `${Number(parts[2])} ${months[m] ?? parts[1]}`;
  }

  totalTouches(layer: HeatmapLayer): number {
    return layer.zones.reduce((sum, z) => sum + z.touches, 0);
  }

  orderedZones(layer: HeatmapLayer) {
    const order: Record<string, number> = { Ofensivo: 0, Medio: 1, Defensivo: 2 };
    return [...layer.zones].sort((a, b) => (order[a.zone] ?? 9) - (order[b.zone] ?? 9));
  }

  zoneLabel(zone: string): string {
    if (zone === 'Ofensivo') return 'Último tercio';
    if (zone === 'Medio') return 'Zona de creación';
    return 'Campo propio';
  }

  zoneColor(zone: string): string {
    if (zone === 'Ofensivo') return 'text-primary';
    if (zone === 'Medio') return 'text-secondary';
    return 'text-on-surface-variant';
  }

  zoneBarClass(zone: string): string {
    if (zone === 'Ofensivo') return 'bg-primary';
    if (zone === 'Medio') return 'bg-secondary';
    return 'bg-outline';
  }
}
