import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FootballService } from '../../football/football.service';
import {
  HeatmapLayer,
  HeatPoint,
  HeatZone,
  MatchDetail,
  MatchPlayerItem,
  PlayerProfileDetail,
} from '../../football/football.models';
import { PitchHeatmapComponent } from '../pitch-heatmap/pitch-heatmap.component';
import { PlayerAvatarComponent } from '../player-avatar/player-avatar.component';
import { PlayerProfileModalComponent } from '../player-profile-modal/player-profile-modal.component';
import { TeamCrestComponent } from '../team-crest/team-crest.component';
import { FavoritesService } from '../favorites/favorites.service';

type MobileTab = 'mapa' | 'stats' | 'jugadores';
type HeatTeam = 'local' | 'visitante' | 'ambos';
type HeatLayer = 'toques' | 'presion' | 'tiros';

@Component({
  selector: 'app-match-detail-panel',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    PitchHeatmapComponent,
    TeamCrestComponent,
    PlayerAvatarComponent,
    PlayerProfileModalComponent,
  ],
  template: `
    <div class="flex flex-col gap-gutter-md md:gap-gutter-lg">
      <!-- Back Button -->
      <div class="flex items-center justify-between gap-gutter-md">
        <button
          type="button"
          (click)="back.emit()"
          class="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface px-gutter-md py-gutter-xs font-label text-label-sm md:text-label-lg transition-colors duration-state-change"
        >
          <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
          <span>{{ backLabel }}</span>
        </button>
      </div>

      <!-- Loading / Error -->
      <div *ngIf="loading" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-outline-variant/40 text-body-md text-on-surface-variant">
        Cargando análisis del partido...
      </div>
      <div *ngIf="error" class="bg-surface-container-lowest rounded-lg p-gutter-lg border border-primary/30 flex flex-wrap items-center justify-between gap-gutter-sm">
        <p class="font-body text-body-md text-primary">{{ error }}</p>
        <button type="button" (click)="loadDetail()" class="rounded-full bg-primary text-on-primary px-gutter-md py-gutter-xs font-label text-label-sm">
          Reintentar
        </button>
      </div>

      <ng-container *ngIf="detail && !loading">
        <!-- Match Scoreboard Hero -->
        <section aria-label="Marcador del partido" class="bg-surface-container-lowest rounded-lg p-gutter-md md:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-sm md:gap-gutter-md">
          <!-- Meta Top Row -->
          <div class="flex flex-wrap items-center justify-between gap-gutter-sm md:border-b md:border-outline-variant/30 md:pb-gutter-sm">
            <div class="flex items-center gap-gutter-sm">
              <span class="inline-flex items-center gap-gutter-xs rounded-full bg-secondary-container text-on-secondary-container px-gutter-sm md:px-gutter-md py-gutter-xs font-label text-label-sm">
                {{ detail.status }}
              </span>
              <span class="hidden md:inline font-body text-body-sm text-on-surface-variant">
                {{ detail.venue }} · {{ shortDate(detail.date) }} · {{ detail.time }}
              </span>
            </div>
            <span class="md:hidden font-stat text-stat-sm text-on-surface-variant tabular-nums">
              {{ isUpcoming(detail.status) ? 'xG prom.' : 'xG' }} {{ detail.homeXg | number:'1.2-2' }} - {{ detail.awayXg | number:'1.2-2' }}
            </span>
            <span class="hidden md:inline font-label text-label-sm text-on-surface-variant">
              {{ detail.competition }}
            </span>
          </div>

          <!-- Desktop Scoreboard Row -->
          <div class="hidden md:grid grid-cols-12 items-center gap-gutter-md py-gutter-xs">
            <div class="col-span-5 flex items-center justify-end gap-gutter-md text-right min-w-0">
              <div class="flex flex-col min-w-0">
                <h2 class="font-headline text-headline-md text-on-surface">{{ detail.homeTeam.name }}</h2>
                <span class="font-body text-body-sm text-on-surface-variant">Local · {{ detail.homeTeam.shortName }}</span>
              </div>
              <app-team-crest
                [logoUrl]="detail.homeTeam.logoUrl"
                [abbr]="detail.homeTeam.shortName"
                [name]="detail.homeTeam.name"
                size="lg"
                tone="primary"
              ></app-team-crest>
            </div>

            <div class="col-span-2 flex flex-col items-center justify-center">
              <div class="flex items-center gap-gutter-sm">
                <span class="font-display text-display-lg text-primary tabular-nums">
                  {{ isUpcoming(detail.status) ? '—' : detail.homeScore }}
                </span>
                <span class="font-headline text-headline-md text-on-surface-variant">-</span>
                <span class="font-display text-display-lg text-secondary tabular-nums">
                  {{ isUpcoming(detail.status) ? '—' : detail.awayScore }}
                </span>
              </div>
              <span class="font-stat text-stat-sm text-on-surface-variant tabular-nums">
                {{ isUpcoming(detail.status) ? 'xG prom.' : 'xG' }} {{ detail.homeXg | number:'1.2-2' }} - {{ detail.awayXg | number:'1.2-2' }}
              </span>
            </div>

            <div class="col-span-5 flex items-center justify-start gap-gutter-md text-left min-w-0">
              <app-team-crest
                [logoUrl]="detail.awayTeam.logoUrl"
                [abbr]="detail.awayTeam.shortName"
                [name]="detail.awayTeam.name"
                size="lg"
                tone="secondary"
              ></app-team-crest>
              <div class="flex flex-col min-w-0">
                <h2 class="font-headline text-headline-md text-on-surface">{{ detail.awayTeam.name }}</h2>
                <span class="font-body text-body-sm text-on-surface-variant">Visitante · {{ detail.awayTeam.shortName }}</span>
              </div>
            </div>
          </div>

          <!-- Mobile Compact Scoreboard Row -->
          <div class="grid md:hidden grid-cols-[1fr_auto_1fr] items-center gap-gutter-sm py-gutter-xs">
            <div class="flex flex-col items-center gap-gutter-xs text-center min-w-0">
              <app-team-crest
                [logoUrl]="detail.homeTeam.logoUrl"
                [abbr]="detail.homeTeam.shortName"
                [name]="detail.homeTeam.name"
                size="md"
                tone="primary"
              ></app-team-crest>
              <span class="font-title text-title-md text-on-surface leading-tight">{{ detail.homeTeam.name }}</span>
            </div>

            <div class="flex items-center justify-center gap-gutter-xs px-gutter-xs">
              <span class="font-display text-display-lg-mobile text-primary tabular-nums">
                {{ isUpcoming(detail.status) ? '—' : detail.homeScore }}
              </span>
              <span class="font-headline text-headline-md text-on-surface-variant">-</span>
              <span class="font-display text-display-lg-mobile text-secondary tabular-nums">
                {{ isUpcoming(detail.status) ? '—' : detail.awayScore }}
              </span>
            </div>

            <div class="flex flex-col items-center gap-gutter-xs text-center min-w-0">
              <app-team-crest
                [logoUrl]="detail.awayTeam.logoUrl"
                [abbr]="detail.awayTeam.shortName"
                [name]="detail.awayTeam.name"
                size="md"
                tone="secondary"
              ></app-team-crest>
              <span class="font-title text-title-md text-on-surface leading-tight">{{ detail.awayTeam.name }}</span>
            </div>
          </div>

          <!-- Key Players / Highlights Strip (only show match xG when match is played/live) -->
          <div *ngIf="!isUpcoming(detail.status) && detail.keyPlayers.length" class="flex flex-wrap items-center justify-center gap-gutter-sm md:gap-gutter-lg pt-gutter-xs md:pt-gutter-sm border-t border-outline-variant/30">
            <span *ngFor="let p of detail.keyPlayers.slice(0, 3)" class="inline-flex items-center gap-gutter-xs font-body text-body-sm text-on-surface">
              <span
                class="material-symbols-outlined text-[16px]"
                [ngClass]="p.teamName === detail.homeTeam.name ? 'text-primary' : 'text-secondary'"
                aria-hidden="true"
              >sports_soccer</span>
              <span
                *ngIf="p.xg !== undefined"
                class="font-stat text-stat-sm tabular-nums"
                [ngClass]="p.teamName === detail.homeTeam.name ? 'text-primary' : 'text-secondary'"
              >{{ p.xg | number:'1.2-2' }} xG</span>
              <span>{{ p.name }}</span>
            </span>
          </div>
          <div *ngIf="isUpcoming(detail.status)" class="flex items-center justify-center gap-gutter-xs pt-gutter-xs md:pt-gutter-sm border-t border-outline-variant/30 font-body text-body-sm text-on-surface-variant">
            <span class="material-symbols-outlined text-[16px] text-tertiary" aria-hidden="true">schedule</span>
            <span>Partido aún no disputado · {{ detail.venue }} · {{ shortDate(detail.date) }} {{ detail.time }}</span>
          </div>
        </section>

        <!-- Mobile Section Tabs -->
        <div role="tablist" aria-label="Secciones del partido" class="md:hidden grid grid-cols-3 gap-gutter-xs rounded-full bg-surface-container-high p-gutter-xs">
          <button
            role="tab"
            type="button"
            (click)="activeTab = 'mapa'"
            [attr.aria-selected]="activeTab === 'mapa'"
            class="inline-flex items-center justify-center gap-gutter-xs rounded-full py-gutter-xs px-gutter-sm font-label text-label-sm transition-colors duration-state-change"
            [ngClass]="activeTab === 'mapa' ? 'bg-surface-container-lowest text-on-surface shadow-sm' : 'text-on-surface-variant'"
          >
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">local_fire_department</span>
            <span>Mapa</span>
          </button>
          <button
            role="tab"
            type="button"
            (click)="activeTab = 'stats'"
            [attr.aria-selected]="activeTab === 'stats'"
            class="inline-flex items-center justify-center gap-gutter-xs rounded-full py-gutter-xs px-gutter-sm font-label text-label-sm transition-colors duration-state-change"
            [ngClass]="activeTab === 'stats' ? 'bg-surface-container-lowest text-on-surface shadow-sm' : 'text-on-surface-variant'"
          >
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">bar_chart</span>
            <span>Stats</span>
          </button>
          <button
            role="tab"
            type="button"
            (click)="activeTab = 'jugadores'"
            [attr.aria-selected]="activeTab === 'jugadores'"
            class="inline-flex items-center justify-center gap-gutter-xs rounded-full py-gutter-xs px-gutter-sm font-label text-label-sm transition-colors duration-state-change"
            [ngClass]="activeTab === 'jugadores' ? 'bg-surface-container-lowest text-on-surface shadow-sm' : 'text-on-surface-variant'"
          >
            <span class="material-symbols-outlined text-[18px]" aria-hidden="true">groups</span>
            <span>Jugadores</span>
          </button>
        </div>

        <!-- Two-Column Tactical Workspace -->
        <div class="grid grid-cols-12 gap-gutter-md md:gap-gutter-lg items-start">
          <!-- Left Column: Team Statistics + Tactical Summary -->
          <div
            class="col-span-12 lg:col-span-5 flex-col gap-gutter-md md:gap-gutter-lg"
            [ngClass]="activeTab === 'stats' ? 'flex' : 'hidden md:flex'"
          >
            <article class="bg-surface-container-lowest rounded-lg p-gutter-md md:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
              <header class="flex items-center justify-between gap-gutter-sm">
                <h3 class="font-title text-title-md md:font-headline md:text-headline-md text-on-surface">Estadísticas de equipo</h3>
                <span class="font-label text-label-sm text-on-surface-variant">
                  {{ isUpcoming(detail.status) ? 'Previa' : '90 min' }}
                </span>
              </header>

              <div class="flex flex-col gap-gutter-md">
                <div *ngFor="let stat of detail.stats" class="flex flex-col gap-gutter-xs">
                  <div class="flex items-center justify-between gap-gutter-sm">
                    <span class="font-stat text-stat-md text-primary tabular-nums">{{ formatStat(stat.home, stat.format) }}</span>
                    <span class="font-label text-label-sm text-on-surface-variant text-center">{{ stat.label }}</span>
                    <span class="font-stat text-stat-md text-secondary tabular-nums">{{ formatStat(stat.away, stat.format) }}</span>
                  </div>
                  <div class="h-2.5 w-full rounded-full bg-surface-container-high overflow-hidden flex gap-0.5">
                    <div class="bg-primary h-full rounded-l-full" [style.width.%]="barWidth(stat.home, stat.away)"></div>
                    <div class="bg-secondary h-full rounded-r-full" [style.width.%]="barWidth(stat.away, stat.home)"></div>
                  </div>
                </div>
              </div>
            </article>

            <!-- Tactical Summary Card -->
            <article class="bg-surface-container-low rounded-lg p-gutter-md md:p-gutter-lg border border-outline-variant/40 flex flex-col gap-gutter-md">
              <header class="flex items-center justify-between gap-gutter-sm">
                <h3 class="font-title text-title-md text-on-surface">Lectura táctica</h3>
                <span class="material-symbols-outlined text-primary text-[20px]" aria-hidden="true">insights</span>
              </header>
              <p class="font-body text-body-md text-on-surface-variant">{{ detail.tacticalNote }}</p>
              <div class="grid grid-cols-3 gap-gutter-sm">
                <div class="bg-surface-container-lowest rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col">
                  <span class="font-label text-label-sm text-on-surface-variant">xG Local</span>
                  <span class="font-stat text-stat-lg text-primary tabular-nums">{{ detail.homeXg | number:'1.2-2' }}</span>
                </div>
                <div class="bg-surface-container-lowest rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col">
                  <span class="font-label text-label-sm text-on-surface-variant">Zona ofen.</span>
                  <span class="font-stat text-stat-lg text-on-surface tabular-nums">{{ offensiveZonePercent() }}%</span>
                </div>
                <div class="bg-surface-container-lowest rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col">
                  <span class="font-label text-label-sm text-on-surface-variant">xG Visit.</span>
                  <span class="font-stat text-stat-lg text-secondary tabular-nums">{{ detail.awayXg | number:'1.2-2' }}</span>
                </div>
              </div>
            </article>
          </div>

          <!-- Right Column: Interactive Heatmap (+ Mobile Quick Stats Preview) -->
          <div
            class="col-span-12 lg:col-span-7 flex-col gap-gutter-md md:gap-gutter-lg"
            [ngClass]="activeTab === 'mapa' ? 'flex' : 'hidden md:flex'"
          >
            <article class="bg-surface-container-lowest rounded-lg p-gutter-md md:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-sm md:gap-gutter-md">
              <header class="flex flex-wrap items-center justify-between gap-gutter-sm md:gap-gutter-md">
                <div>
                  <div class="flex items-center gap-gutter-sm">
                    <h3 class="font-title text-title-md md:font-headline md:text-headline-md text-on-surface">
                      {{ activePlayerHeatmap ? ('Mapa de calor · ' + activePlayerHeatmap.playerName) : 'Mapa de calor' }}
                    </h3>
                    <a
                      [routerLink]="['/mapas-calor']"
                      [queryParams]="{ matchId: detail.id, playerId: selectedHeatPlayerId || undefined }"
                      class="hidden sm:inline-flex items-center gap-1 rounded-full bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/40 px-2.5 py-0.5 font-label text-[11px] text-primary transition-colors duration-state-change"
                    >
                      <span>Estudio completo</span>
                      <span class="material-symbols-outlined text-[14px]" aria-hidden="true">open_in_new</span>
                    </a>
                  </div>
                  <p class="hidden md:block font-body text-body-sm text-on-surface-variant">
                    {{ activePlayerHeatmap
                      ? (activePlayerHeatmap.teamName + ' · ' + activePlayerHeatmap.position + ' · ' + activePlayerHeatmap.summary)
                      : 'Densidad de acciones e influencia territorial sobre el campo' }}
                  </p>
                </div>

                <!-- Team Switcher -->
                <div role="tablist" aria-label="Equipo en mapa de calor" class="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-high p-gutter-xs">
                  <button
                    role="tab"
                    type="button"
                    (click)="selectTeamHeat('local')"
                    [attr.aria-selected]="!selectedHeatPlayerId && heatFilter === 'local'"
                    class="rounded-full px-gutter-sm md:px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                    [ngClass]="!selectedHeatPlayerId && heatFilter === 'local' ? 'bg-primary text-on-primary' : 'text-on-surface-variant hover:text-on-surface'"
                  >
                    <span class="md:hidden">{{ detail.homeTeam.shortName }}</span>
                    <span class="hidden md:inline">{{ detail.homeTeam.name }}</span>
                  </button>
                  <button
                    role="tab"
                    type="button"
                    (click)="selectTeamHeat('visitante')"
                    [attr.aria-selected]="!selectedHeatPlayerId && heatFilter === 'visitante'"
                    class="rounded-full px-gutter-sm md:px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                    [ngClass]="!selectedHeatPlayerId && heatFilter === 'visitante' ? 'bg-secondary text-on-secondary' : 'text-on-surface-variant hover:text-on-surface'"
                  >
                    <span class="md:hidden">{{ detail.awayTeam.shortName }}</span>
                    <span class="hidden md:inline">{{ detail.awayTeam.name }}</span>
                  </button>
                  <button
                    role="tab"
                    type="button"
                    (click)="selectTeamHeat('ambos')"
                    [attr.aria-selected]="!selectedHeatPlayerId && heatFilter === 'ambos'"
                    class="hidden sm:inline-flex rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                    [ngClass]="!selectedHeatPlayerId && heatFilter === 'ambos' ? 'bg-inverse-surface text-inverse-on-surface' : 'text-on-surface-variant hover:text-on-surface'"
                  >
                    Ambos
                  </button>
                </div>
              </header>

              <!-- Individual Player Heatmap Selector Strip -->
              <div *ngIf="detail.keyPlayers.length > 0" class="flex items-center gap-gutter-xs overflow-x-auto no-scrollbar pb-0.5">
                <span class="font-label text-[11px] text-on-surface-variant uppercase tracking-wider shrink-0 mr-1">
                  Jugador:
                </span>
                <button
                  type="button"
                  (click)="clearPlayerHeat()"
                  class="rounded-full px-2.5 py-1 font-label text-[12px] shrink-0 border transition-colors duration-state-change"
                  [ngClass]="!selectedHeatPlayerId
                    ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface'
                    : 'bg-surface-container-low hover:bg-surface-container-high text-on-surface-variant border-outline-variant/40'"
                >
                  Equipo
                </button>
                <button
                  *ngFor="let p of detail.keyPlayers"
                  type="button"
                  (click)="selectPlayerHeat(p)"
                  class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-label text-[12px] shrink-0 border transition-colors duration-state-change"
                  [ngClass]="selectedHeatPlayerId === p.id
                    ? (p.teamName === detail.awayTeam.name
                        ? 'bg-secondary text-on-secondary border-secondary shadow-sm'
                        : 'bg-primary text-on-primary border-primary shadow-sm')
                    : 'bg-surface-container-low hover:bg-surface-container-high text-on-surface border-outline-variant/40'"
                >
                  <span *ngIf="p.jerseyNumber" class="font-stat text-[10px] opacity-80">#{{ p.jerseyNumber }}</span>
                  <span>{{ p.name }}</span>
                </button>
              </div>

              <!-- Metric Layer Pills -->
              <div class="hidden sm:flex flex-wrap items-center justify-between gap-gutter-sm">
                <div class="flex flex-wrap items-center gap-gutter-xs">
                  <button
                    type="button"
                    (click)="heatLayer = 'toques'"
                    class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                    [ngClass]="heatLayer === 'toques'
                      ? 'bg-surface-container-high text-on-surface border border-outline-variant/50'
                      : 'bg-surface-container-lowest text-on-surface-variant hover:text-on-surface border border-outline-variant/40'"
                  >
                    Zonas de toque
                  </button>
                  <button
                    type="button"
                    (click)="heatLayer = 'presion'"
                    class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                    [ngClass]="heatLayer === 'presion'
                      ? 'bg-surface-container-high text-on-surface border border-outline-variant/50'
                      : 'bg-surface-container-lowest text-on-surface-variant hover:text-on-surface border border-outline-variant/40'"
                  >
                    Presión alta
                  </button>
                  <button
                    type="button"
                    (click)="heatLayer = 'tiros'"
                    class="rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change"
                    [ngClass]="heatLayer === 'tiros'
                      ? 'bg-surface-container-high text-on-surface border border-outline-variant/50'
                      : 'bg-surface-container-lowest text-on-surface-variant hover:text-on-surface border border-outline-variant/40'"
                  >
                    Mapa de tiros
                  </button>
                </div>
                <span class="font-label text-label-sm text-on-surface-variant inline-flex items-center gap-gutter-xs">
                  Ataque <span class="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
                </span>
              </div>

              <!-- Interactive SVG Football Pitch -->
              <app-pitch-heatmap
                [points]="primaryHeatPoints()"
                [secondaryPoints]="secondaryHeatPoints()"
                [palette]="heatPalette()"
                [showShots]="heatLayer === 'tiros'"
              ></app-pitch-heatmap>

              <!-- Legend & Zone Breakdown -->
              <div class="grid grid-cols-1 sm:grid-cols-2 items-center gap-gutter-sm md:gap-gutter-md pt-gutter-xs">
                <div class="hidden sm:flex items-center gap-gutter-sm">
                  <span class="font-label text-label-sm text-on-surface-variant">Intensidad:</span>
                  <span class="inline-flex items-center gap-gutter-xs">
                    <span class="w-3 h-3 rounded-full bg-heat-low"></span>
                    <span class="font-body text-body-sm text-on-surface-variant">Baja</span>
                  </span>
                  <span class="inline-flex items-center gap-gutter-xs">
                    <span class="w-3 h-3 rounded-full bg-heat-mid"></span>
                    <span class="font-body text-body-sm text-on-surface-variant">Media</span>
                  </span>
                  <span class="inline-flex items-center gap-gutter-xs">
                    <span class="w-3 h-3 rounded-full bg-heat-high"></span>
                    <span class="font-body text-body-sm text-on-surface-variant">Alta</span>
                  </span>
                </div>

                <div class="flex items-center justify-between sm:justify-end gap-gutter-md">
                  <span
                    *ngFor="let z of activeHeatZones()"
                    class="font-stat text-stat-sm tabular-nums"
                    [ngClass]="z.zone === 'Ofensivo' ? 'text-on-surface' : 'text-on-surface-variant'"
                  >
                    {{ z.zone }} {{ z.percent }}%
                  </span>
                </div>
              </div>
            </article>

            <!-- Mobile Quick Team Stats Preview -->
            <article class="md:hidden bg-surface-container-lowest rounded-lg p-gutter-md shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-sm">
              <h3 class="font-title text-title-md text-on-surface">Estadísticas clave</h3>
              <div *ngFor="let stat of detail.stats.slice(0, 3)" class="flex flex-col gap-gutter-xs">
                <div class="flex justify-between">
                  <span class="font-stat text-stat-md text-primary tabular-nums">{{ formatStat(stat.home, stat.format) }}</span>
                  <span class="font-label text-label-sm text-on-surface-variant">{{ stat.label }}</span>
                  <span class="font-stat text-stat-md text-secondary tabular-nums">{{ formatStat(stat.away, stat.format) }}</span>
                </div>
                <div class="h-2 w-full rounded-full bg-surface-container-high overflow-hidden flex gap-0.5">
                  <div class="bg-primary h-full" [style.width.%]="barWidth(stat.home, stat.away)"></div>
                  <div class="bg-secondary h-full" [style.width.%]="barWidth(stat.away, stat.home)"></div>
                </div>
              </div>
            </article>
          </div>
        </div>

        <!-- Players Performance Table (with Player Photos & Modal Profile) -->
        <section
          aria-label="Rendimiento individual de jugadores"
          class="flex-col gap-gutter-sm"
          [ngClass]="activeTab === 'jugadores' ? 'flex' : 'hidden md:flex'"
        >
          <div class="hidden md:flex items-center justify-between gap-gutter-md">
            <div class="flex items-center gap-gutter-sm">
              <h3 class="font-headline text-headline-md text-on-surface">
                {{ isUpcoming(detail.status) ? 'Plantillas previstas' : 'Jugadores destacados' }}
              </h3>
              <span
                *ngIf="isUpcoming(detail.status)"
                class="rounded-full bg-tertiary-container text-on-tertiary-container px-gutter-sm py-gutter-xs font-label text-label-sm"
              >
                Sin disputar aún
              </span>
            </div>
            <span class="font-body text-body-sm text-on-surface-variant">
              Selecciona un jugador para abrir su ficha completa (clubes, fichajes y trayectoria)
            </span>
          </div>

          <!-- Desktop Table -->
          <div class="hidden md:block w-full overflow-x-auto bg-surface-container-lowest rounded-lg border border-outline-variant/40 shadow-sm">
            <table class="w-full text-left border-collapse">
              <thead>
                <tr class="border-b border-outline-variant/40 bg-surface-container-low">
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">Jugador</th>
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">Equipo</th>
                  <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">Pos.</th>
                  <ng-container *ngIf="!isUpcoming(detail.status)">
                    <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">Toques</th>
                    <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">xG</th>
                    <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">Nota</th>
                  </ng-container>
                  <ng-container *ngIf="isUpcoming(detail.status)">
                    <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">Dorsal</th>
                    <th scope="col" class="px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant text-right">Estado</th>
                  </ng-container>
                  <th scope="col" class="px-gutter-sm py-gutter-sm w-10"><span class="sr-only">Ver ficha</span></th>
                </tr>
              </thead>
              <tbody class="divide-y divide-outline-variant/30">
                <tr
                  *ngFor="let player of detail.keyPlayers"
                  (click)="openPlayerModal(player)"
                  class="cursor-pointer hover:bg-surface-container-low/80 transition-colors duration-state-change"
                >
                  <td class="px-gutter-md py-gutter-sm">
                    <div class="flex items-center gap-gutter-sm">
                      <app-player-avatar
                        [photoUrl]="player.photoUrl"
                        [name]="player.name"
                        size="sm"
                        [tone]="player.teamName === detail.homeTeam.name ? 'primary' : 'secondary'"
                      ></app-player-avatar>
                      <div class="flex flex-col min-w-0">
                        <span class="font-body text-body-md text-on-surface font-semibold truncate">{{ player.name }}</span>
                        <span *ngIf="player.jerseyNumber || player.minutesPlayed" class="font-stat text-[11px] text-on-surface-variant tabular-nums">
                          <span *ngIf="player.jerseyNumber">Dorsal #{{ player.jerseyNumber }}</span>
                          <span *ngIf="player.jerseyNumber && player.minutesPlayed"> · </span>
                          <span *ngIf="player.minutesPlayed">{{ player.minutesPlayed }}'</span>
                        </span>
                      </div>
                    </div>
                  </td>
                  <td class="px-gutter-md py-gutter-sm">
                    <span
                      class="inline-flex items-center rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm"
                      [ngClass]="player.teamName === detail.homeTeam.name
                        ? 'bg-surface-variant text-on-surface-variant'
                        : 'bg-secondary-container text-on-secondary-container'"
                    >
                      {{ player.teamName }}
                    </span>
                  </td>
                  <td class="px-gutter-md py-gutter-sm">
                    <span class="font-body text-body-sm text-on-surface-variant">{{ player.position }}</span>
                  </td>
                  <ng-container *ngIf="!isUpcoming(detail.status)">
                    <td class="px-gutter-md py-gutter-sm text-right">
                      <span class="font-stat text-stat-md text-on-surface tabular-nums">{{ player.touches ?? '—' }}</span>
                    </td>
                    <td class="px-gutter-md py-gutter-sm text-right">
                      <span class="font-stat text-stat-md text-on-surface tabular-nums">
                        {{ player.xg !== undefined ? (player.xg | number:'1.2-2') : '—' }}
                      </span>
                    </td>
                    <td class="px-gutter-md py-gutter-sm text-right">
                      <span
                        class="font-stat text-stat-md tabular-nums"
                        [ngClass]="player.teamName === detail.homeTeam.name ? 'text-primary' : 'text-secondary'"
                      >
                        {{ displayRating(player) }}
                      </span>
                    </td>
                  </ng-container>
                  <ng-container *ngIf="isUpcoming(detail.status)">
                    <td class="px-gutter-md py-gutter-sm text-right">
                      <span class="font-stat text-stat-md text-on-surface tabular-nums">
                        {{ player.jerseyNumber ? '#' + player.jerseyNumber : '—' }}
                      </span>
                    </td>
                    <td class="px-gutter-md py-gutter-sm text-right">
                      <span class="font-label text-label-sm text-on-surface-variant">Disponible</span>
                    </td>
                  </ng-container>
                  <td class="px-gutter-sm py-gutter-sm text-right">
                    <div class="inline-flex items-center gap-1">
                      <button
                        type="button"
                        (click)="togglePlayerFavorite($event, player)"
                        class="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-surface-container-high transition-colors duration-state-change"
                        [attr.aria-label]="isPlayerFavorite(player) ? 'Quitar jugador favorito' : 'Guardar jugador favorito'"
                        [attr.title]="isPlayerFavorite(player) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
                      >
                        <span
                          class="material-symbols-outlined text-[18px]"
                          [class.icon-filled]="isPlayerFavorite(player)"
                          [ngClass]="isPlayerFavorite(player) ? 'text-primary' : 'text-on-surface-variant'"
                          aria-hidden="true"
                        >star</span>
                      </button>
                      <span class="material-symbols-outlined text-[18px] text-on-surface-variant" aria-hidden="true">chevron_right</span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- Mobile Player Cards (Opens Modal on Tap) -->
          <div class="flex md:hidden flex-col gap-gutter-sm">
            <div
              *ngFor="let player of detail.keyPlayers"
              class="w-full bg-surface-container-lowest hover:bg-surface-container-low rounded-lg p-gutter-md border border-outline-variant/40 flex items-center justify-between gap-gutter-sm transition-colors duration-state-change"
            >
              <button
                type="button"
                (click)="openPlayerModal(player)"
                class="flex items-center gap-gutter-sm min-w-0 flex-1 text-left"
              >
                <app-player-avatar
                  [photoUrl]="player.photoUrl"
                  [name]="player.name"
                  size="md"
                  [tone]="player.teamName === detail.homeTeam.name ? 'primary' : 'secondary'"
                ></app-player-avatar>
                <div class="min-w-0">
                  <h3 class="font-title text-title-md text-on-surface truncate">{{ player.name }}</h3>
                  <p class="font-body text-body-sm text-on-surface-variant truncate">
                    {{ player.teamName }} · {{ player.position }}<span *ngIf="player.jerseyNumber"> · #{{ player.jerseyNumber }}</span>
                  </p>
                </div>
              </button>
              <div class="flex items-center gap-gutter-xs shrink-0">
                <span
                  *ngIf="!isUpcoming(detail.status)"
                  class="font-stat text-stat-lg tabular-nums"
                  [ngClass]="player.teamName === detail.homeTeam.name ? 'text-primary' : 'text-secondary'"
                >
                  {{ displayRating(player) }}
                </span>
                <span
                  *ngIf="isUpcoming(detail.status)"
                  class="font-label text-label-sm text-primary"
                >
                  Ver ficha
                </span>
                <button
                  type="button"
                  (click)="togglePlayerFavorite($event, player)"
                  class="inline-flex items-center justify-center w-8 h-8 rounded-full hover:bg-surface-container-high transition-colors duration-state-change"
                  [attr.aria-label]="isPlayerFavorite(player) ? 'Quitar jugador favorito' : 'Guardar jugador favorito'"
                  [attr.title]="isPlayerFavorite(player) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
                >
                  <span
                    class="material-symbols-outlined text-[18px]"
                    [class.icon-filled]="isPlayerFavorite(player)"
                    [ngClass]="isPlayerFavorite(player) ? 'text-primary' : 'text-on-surface-variant'"
                    aria-hidden="true"
                  >star</span>
                </button>
                <span class="material-symbols-outlined text-[18px] text-on-surface-variant" aria-hidden="true">chevron_right</span>
              </div>
            </div>
          </div>
        </section>

        <!-- Player Full Profile Modal -->
        <app-player-profile-modal
          *ngIf="selectedPlayer"
          [player]="selectedPlayer"
          [profile]="profileFor(selectedPlayer.id)"
          [loading]="loadingPlayerId === selectedPlayer.id"
          [isUpcomingMatch]="isUpcoming(detail.status)"
          [tone]="selectedPlayer.teamName === detail.homeTeam.name ? 'primary' : 'secondary'"
          (close)="closePlayerModal()"
        ></app-player-profile-modal>
      </ng-container>
    </div>
  `,
})
export class MatchDetailPanelComponent implements OnChanges {
  @Input({ required: true }) matchId!: number;
  @Input() backLabel = 'Volver a partidos';
  @Output() back = new EventEmitter<void>();

  detail: MatchDetail | null = null;
  loading = true;
  error = '';
  activeTab: MobileTab = 'mapa';
  heatFilter: HeatTeam = 'local';
  heatLayer: HeatLayer = 'toques';
  selectedHeatPlayerId: number | null = null;
  activePlayerHeatmap: HeatmapLayer | null = null;
  private readonly playerHeatmaps = new Map<number, HeatmapLayer>();
  selectedPlayer: MatchPlayerItem | null = null;
  loadingPlayerId: number | null = null;
  private readonly playerProfiles = new Map<number, PlayerProfileDetail>();

  constructor(
    private readonly football: FootballService,
    readonly favorites: FavoritesService,
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['matchId'] && this.matchId) {
      this.activeTab = 'mapa';
      this.heatFilter = 'local';
      this.heatLayer = 'toques';
      this.selectedHeatPlayerId = null;
      this.activePlayerHeatmap = null;
      this.playerHeatmaps.clear();
      this.selectedPlayer = null;
      this.loadingPlayerId = null;
      this.loadDetail();
    }
  }

  selectTeamHeat(team: HeatTeam): void {
    this.heatFilter = team;
    this.selectedHeatPlayerId = null;
    this.activePlayerHeatmap = null;
  }

  clearPlayerHeat(): void {
    this.selectedHeatPlayerId = null;
    this.activePlayerHeatmap = null;
  }

  selectPlayerHeat(player: MatchPlayerItem): void {
    if (!this.detail) return;
    this.selectedHeatPlayerId = player.id;
    const cached = this.playerHeatmaps.get(player.id);
    if (cached) {
      this.activePlayerHeatmap = cached;
      return;
    }
    this.football.getHeatmap(player.id, this.detail.id).subscribe({
      next: (res) => {
        this.playerHeatmaps.set(player.id, res.heatmap);
        if (this.selectedHeatPlayerId === player.id) {
          this.activePlayerHeatmap = res.heatmap;
        }
      },
    });
  }

  heatPalette(): 'warm' | 'teal' {
    if (this.activePlayerHeatmap && this.detail) {
      return this.activePlayerHeatmap.teamName === this.detail.awayTeam.name ? 'teal' : 'warm';
    }
    return this.heatFilter === 'visitante' ? 'teal' : 'warm';
  }

  activeHeatZones(): HeatZone[] {
    if (this.activePlayerHeatmap) return this.activePlayerHeatmap.zones;
    return this.detail?.heatmap.zones ?? [];
  }

  openPlayerModal(player: MatchPlayerItem): void {
    this.selectedPlayer = player;
    if (this.playerProfiles.has(player.id)) return;

    this.loadingPlayerId = player.id;
    this.football.getPlayer(player.id).subscribe({
      next: (res) => {
        this.playerProfiles.set(player.id, res.player);
        if (this.loadingPlayerId === player.id) {
          this.loadingPlayerId = null;
        }
      },
      error: () => {
        if (this.loadingPlayerId === player.id) {
          this.loadingPlayerId = null;
        }
      },
    });
  }

  closePlayerModal(): void {
    this.selectedPlayer = null;
  }

  profileFor(playerId: number): PlayerProfileDetail | undefined {
    return this.playerProfiles.get(playerId);
  }

  isPlayerFavorite(player: MatchPlayerItem): boolean {
    return this.favorites.isFavorite('player', player.id);
  }

  togglePlayerFavorite(event: Event, player: MatchPlayerItem): void {
    event.preventDefault();
    event.stopPropagation();
    const profile = this.profileFor(player.id);
    this.favorites.toggleFavorite({
      type: 'player',
      externalId: player.id,
      name: player.name,
      subtitle: [player.teamName, player.position].filter(Boolean).join(' · '),
      imageUrl: profile?.photoUrl || player.photoUrl || null,
      metadata: {
        teamId: player.teamId ?? profile?.currentTeam?.id ?? null,
        teamName: player.teamName,
        position: player.position,
        shirtNumber: player.jerseyNumber ?? null,
        leagueId: this.detail?.leagueId ?? null,
      },
    });
  }

  displayRating(player: MatchPlayerItem): string {
    if (this.detail && this.isUpcoming(this.detail.status)) return '—';
    if (typeof player.rating === 'number' && player.rating > 0) {
      return player.rating.toFixed(1);
    }
    if (player.xg === undefined && player.touches === undefined) return '—';
    return this.playerRating(player.xg ?? 0, player.touches ?? 0);
  }

  loadDetail(): void {
    if (!this.matchId) return;
    this.loading = true;
    this.error = '';
    this.football.getMatch(this.matchId).subscribe({
      next: (res) => {
        this.detail = res;
        this.loading = false;
        if (typeof window !== 'undefined') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      },
      error: () => {
        this.loading = false;
        this.error = 'No se pudo cargar el análisis del partido.';
      },
    });
  }

  isUpcoming(status: string): boolean {
    const s = (status || '').toLowerCase();
    return s.includes('próximo') || s.includes('proximo') || s.includes('ns') || s.includes('programado');
  }

  shortDate(raw: string): string {
    if (!raw) return '';
    const parts = raw.split('-');
    if (parts.length !== 3) return raw;
    const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
    const m = Number(parts[1]) - 1;
    return `${Number(parts[2])} ${months[m] ?? parts[1]}`;
  }

  formatStat(value: number, format?: string): string {
    if (format === 'percent') return `${value}%`;
    if (format === 'decimal') return value.toFixed(2);
    return String(value);
  }

  barWidth(value: number, other: number): number {
    const total = value + other;
    if (total <= 0) return 50;
    return Math.round((value / total) * 100);
  }

  offensiveZonePercent(): number {
    const zone = this.detail?.heatmap.zones.find((z) => z.zone === 'Ofensivo');
    return zone ? zone.percent : 44;
  }

  playerRating(xg: number, touches: number): string {
    const score = Math.min(9.6, 7.2 + xg * 1.4 + Math.min(touches, 90) / 150);
    return score.toFixed(1);
  }

  private transformLayer(points: HeatPoint[]): HeatPoint[] {
    if (this.heatLayer === 'presion') {
      return points.map((p) => ({
        x: Math.min(92, p.x + 10),
        y: p.y,
        intensity: Math.min(1, p.intensity * 0.95),
      }));
    }
    return points;
  }

  primaryHeatPoints(): HeatPoint[] {
    if (this.activePlayerHeatmap) {
      return this.transformLayer(this.activePlayerHeatmap.points);
    }
    if (!this.detail) return [];
    const home = this.transformLayer(this.detail.heatmap.points);
    const away = this.transformLayer(
      this.detail.heatmap.points.map((p) => ({ x: 100 - p.x, y: 100 - p.y, intensity: p.intensity * 0.85 })),
    );
    if (this.heatFilter === 'visitante') return away;
    return home;
  }

  secondaryHeatPoints(): HeatPoint[] {
    if (this.activePlayerHeatmap) return [];
    if (!this.detail || this.heatFilter !== 'ambos') return [];
    return this.transformLayer(
      this.detail.heatmap.points.map((p) => ({ x: 100 - p.x, y: 100 - p.y, intensity: p.intensity * 0.85 })),
    );
  }
}
