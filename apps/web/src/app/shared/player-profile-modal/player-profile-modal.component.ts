import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { MatchPlayerItem, PlayerProfileDetail } from '../../football/football.models';
import { PlayerAvatarComponent } from '../player-avatar/player-avatar.component';
import { TeamCrestComponent } from '../team-crest/team-crest.component';
import { FavoritesService } from '../favorites/favorites.service';

@Component({
  selector: 'app-player-profile-modal',
  standalone: true,
  imports: [CommonModule, PlayerAvatarComponent, TeamCrestComponent],
  template: `
    <div
      class="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-gutter-sm sm:p-gutter-lg"
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="'Ficha de ' + (profile?.name || player.name)"
      (click)="close.emit()"
    >
      <div
        class="w-full max-w-3xl max-h-[90vh] bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-2xl flex flex-col overflow-hidden"
        (click)="$event.stopPropagation()"
      >
        <!-- Sticky Modal Header -->
        <header class="shrink-0 bg-surface-container-low/90 border-b border-outline-variant/40 px-gutter-md sm:px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
          <div class="flex items-center gap-gutter-md min-w-0">
            <app-player-avatar
              [photoUrl]="profile?.photoUrl || player.photoUrl"
              [name]="profile?.name || player.name"
              size="lg"
              [tone]="tone"
            ></app-player-avatar>

            <div class="flex flex-col gap-gutter-xs min-w-0">
              <div class="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm">
                <h2 class="font-headline text-headline-md text-on-surface truncate">
                  {{ profile?.name || player.name }}
                </h2>
                <span
                  *ngIf="profile?.jerseyNumber || player.jerseyNumber"
                  class="rounded-full bg-primary text-on-primary px-gutter-sm py-0.5 font-stat text-stat-sm tabular-nums"
                >
                  #{{ profile?.jerseyNumber || player.jerseyNumber }}
                </span>
              </div>

              <div class="flex flex-wrap items-center gap-gutter-xs text-body-sm text-on-surface-variant">
                <span class="rounded-full bg-surface-container-high px-gutter-sm py-0.5 font-label text-[11px] text-on-surface">
                  {{ profile?.detailedPosition || profile?.position || player.position }}
                </span>
                <span>·</span>
                <span>{{ profile?.nationality || 'Internacional' }}</span>
                <ng-container *ngIf="profile?.currentTeam">
                  <span>·</span>
                  <span class="inline-flex items-center gap-1 font-label text-on-surface">
                    <app-team-crest [logoUrl]="profile!.currentTeam!.logoUrl" [name]="profile!.currentTeam!.name" size="xs"></app-team-crest>
                    <span>{{ profile!.currentTeam!.name }}</span>
                  </span>
                </ng-container>
              </div>
            </div>
          </div>

          <div class="flex items-center gap-gutter-xs shrink-0">
            <button
              type="button"
              (click)="toggleFavorite()"
              [attr.aria-label]="isFavorite() ? 'Quitar jugador favorito' : 'Guardar jugador favorito'"
              [attr.title]="isFavorite() ? 'Quitar de favoritos' : 'Guardar en favoritos'"
              class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-lowest hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-outline-variant/40 transition-colors duration-state-change"
            >
              <span
                class="material-symbols-outlined text-[20px]"
                [class.icon-filled]="isFavorite()"
                [ngClass]="isFavorite() ? 'text-primary' : ''"
                aria-hidden="true"
              >star</span>
            </button>
            <button
              type="button"
              (click)="close.emit()"
              aria-label="Cerrar ficha del jugador"
              class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-lowest hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-outline-variant/40 transition-colors duration-state-change"
            >
              <span class="material-symbols-outlined text-[20px]" aria-hidden="true">close</span>
            </button>
          </div>
        </header>

        <!-- Scrollable Modal Body -->
        <div class="flex-1 overflow-y-auto p-gutter-md sm:p-gutter-lg flex flex-col gap-gutter-lg">
          <div *ngIf="loading" class="py-gutter-xl text-center font-body text-body-md text-on-surface-variant">
            Cargando ficha completa de {{ player.name }}...
          </div>

          <ng-container *ngIf="!loading">
            <!-- 1. Bio & Contractual Grid (Transfermarkt Style) -->
            <section class="flex flex-col gap-gutter-xs">
              <h3 class="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                Datos del jugador
              </h3>
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-gutter-sm">
                <div class="bg-surface-container-low rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col">
                  <span class="font-body text-[11px] text-on-surface-variant">Edad / Nacimiento</span>
                  <span class="font-stat text-stat-md text-on-surface tabular-nums">
                    {{ profile?.age ? (profile!.age + ' años') : '—' }}
                  </span>
                  <span *ngIf="profile?.dateOfBirth" class="font-stat text-[11px] text-on-surface-variant tabular-nums">
                    {{ profile!.dateOfBirth }}
                  </span>
                </div>
                <div class="bg-surface-container-low rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col">
                  <span class="font-body text-[11px] text-on-surface-variant">Nacionalidad</span>
                  <span class="font-label text-label-lg text-on-surface truncate">{{ profile?.nationality || '—' }}</span>
                </div>
                <div class="bg-surface-container-low rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col">
                  <span class="font-body text-[11px] text-on-surface-variant">Pie hábil</span>
                  <span class="font-label text-label-lg text-on-surface">{{ profile?.preferredFoot || '—' }}</span>
                </div>
                <div class="bg-surface-container-low rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col">
                  <span class="font-body text-[11px] text-on-surface-variant">Altura</span>
                  <span class="font-stat text-stat-md text-on-surface tabular-nums">
                    {{ profile?.heightCm ? (profile!.heightCm + ' cm') : '—' }}
                  </span>
                </div>
                <div class="bg-surface-container-low rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col">
                  <span class="font-body text-[11px] text-on-surface-variant">Peso</span>
                  <span class="font-stat text-stat-md text-on-surface tabular-nums">
                    {{ profile?.weightKg ? (profile!.weightKg + ' kg') : '—' }}
                  </span>
                </div>
                <div class="bg-surface-container-low rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col">
                  <span class="font-body text-[11px] text-on-surface-variant">Contrato hasta</span>
                  <span class="font-stat text-stat-md text-on-surface tabular-nums">{{ profile?.contractEnd || '—' }}</span>
                </div>
              </div>
            </section>

            <!-- 2. Equipos por los que ha pasado -->
            <section *ngIf="profile?.teams?.length" class="flex flex-col gap-gutter-xs">
              <h3 class="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                Equipos por los que ha pasado ({{ profile!.teams.length }})
              </h3>
              <div class="flex flex-wrap items-center gap-gutter-xs">
                <span
                  *ngFor="let club of profile!.teams; let first = first"
                  class="inline-flex items-center gap-gutter-xs rounded-full px-gutter-md py-gutter-xs border"
                  [ngClass]="first
                    ? 'bg-surface-container-low border-primary/50 text-on-surface'
                    : 'bg-surface-container-low/60 border-outline-variant/40 text-on-surface-variant'"
                >
                  <app-team-crest [logoUrl]="club.logoUrl" [name]="club.name" size="xs"></app-team-crest>
                  <span class="font-label text-label-sm">{{ club.name }}</span>
                  <span *ngIf="first" class="text-[10px] font-label text-primary">Actual</span>
                </span>
              </div>
            </section>

            <!-- 3. Historial de fichajes (Transfermarkt) -->
            <section *ngIf="profile?.transfers?.length" class="flex flex-col gap-gutter-xs">
              <h3 class="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                Historial de fichajes
              </h3>

              <!-- Desktop table -->
              <div class="hidden sm:block overflow-x-auto bg-surface-container-low/40 rounded-md border border-outline-variant/30">
                <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="border-b border-outline-variant/30 bg-surface-container-low">
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant">Fecha</th>
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant">Club origen</th>
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant">Club destino</th>
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant">Tipo</th>
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant text-right">Coste</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-outline-variant/20">
                    <tr *ngFor="let tr of profile!.transfers">
                      <td class="px-gutter-sm py-gutter-xs font-stat text-[12px] text-on-surface-variant tabular-nums whitespace-nowrap">{{ tr.date }}</td>
                      <td class="px-gutter-sm py-gutter-xs">
                        <div class="flex items-center gap-gutter-xs">
                          <app-team-crest [logoUrl]="tr.fromTeam.logoUrl" [name]="tr.fromTeam.name" size="xs"></app-team-crest>
                          <span class="font-body text-body-sm text-on-surface">{{ tr.fromTeam.name }}</span>
                        </div>
                      </td>
                      <td class="px-gutter-sm py-gutter-xs">
                        <div class="flex items-center gap-gutter-xs">
                          <app-team-crest [logoUrl]="tr.toTeam.logoUrl" [name]="tr.toTeam.name" size="xs"></app-team-crest>
                          <span class="font-body text-body-sm text-on-surface font-medium">{{ tr.toTeam.name }}</span>
                        </div>
                      </td>
                      <td class="px-gutter-sm py-gutter-xs">
                        <span class="rounded-full bg-surface-container-high px-gutter-sm py-0.5 font-label text-[11px] text-on-surface-variant">
                          {{ tr.type }}
                        </span>
                      </td>
                      <td class="px-gutter-sm py-gutter-xs text-right font-stat text-[12px] text-primary tabular-nums whitespace-nowrap">
                        {{ tr.fee || '—' }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <!-- Mobile stacked transfers -->
              <div class="flex sm:hidden flex-col gap-gutter-xs">
                <div
                  *ngFor="let tr of profile!.transfers.slice(0, 8)"
                  class="bg-surface-container-low rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col gap-1"
                >
                  <div class="flex items-center justify-between text-[11px]">
                    <span class="font-stat text-on-surface-variant tabular-nums">{{ tr.date }}</span>
                    <span class="font-label text-primary">{{ tr.fee || tr.type }}</span>
                  </div>
                  <div class="flex items-center gap-gutter-xs font-body text-body-sm text-on-surface">
                    <app-team-crest [logoUrl]="tr.fromTeam.logoUrl" [name]="tr.fromTeam.name" size="xs"></app-team-crest>
                    <span class="truncate">{{ tr.fromTeam.name }}</span>
                    <span class="text-on-surface-variant">→</span>
                    <app-team-crest [logoUrl]="tr.toTeam.logoUrl" [name]="tr.toTeam.name" size="xs"></app-team-crest>
                    <span class="font-semibold truncate">{{ tr.toTeam.name }}</span>
                  </div>
                </div>
              </div>
            </section>

            <!-- 4. Trayectoria por temporada -->
            <section *ngIf="profile?.careerSeasons?.length" class="flex flex-col gap-gutter-xs">
              <h3 class="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                Trayectoria por temporada
              </h3>
              <div class="overflow-x-auto bg-surface-container-low/40 rounded-md border border-outline-variant/30">
                <table class="w-full text-left border-collapse">
                  <thead>
                    <tr class="border-b border-outline-variant/30 bg-surface-container-low">
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant">Temp.</th>
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant">Competición</th>
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant text-right">PJ</th>
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant text-right">Min.</th>
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant text-right">G</th>
                      <th class="px-gutter-sm py-gutter-xs font-label text-[11px] text-on-surface-variant text-right">A</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-outline-variant/20">
                    <tr *ngFor="let row of profile!.careerSeasons">
                      <td class="px-gutter-sm py-gutter-xs font-stat text-[12px] text-on-surface tabular-nums whitespace-nowrap">{{ row.season }}</td>
                      <td class="px-gutter-sm py-gutter-xs font-body text-body-sm text-on-surface-variant">{{ row.league }}</td>
                      <td class="px-gutter-sm py-gutter-xs text-right font-stat text-[12px] text-on-surface tabular-nums">{{ row.appearances }}</td>
                      <td class="px-gutter-sm py-gutter-xs text-right font-stat text-[12px] text-on-surface-variant tabular-nums">{{ row.minutes }}</td>
                      <td class="px-gutter-sm py-gutter-xs text-right font-stat text-[12px] text-primary tabular-nums">{{ row.goals }}</td>
                      <td class="px-gutter-sm py-gutter-xs text-right font-stat text-[12px] text-secondary tabular-nums">{{ row.assists }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <!-- 5. Palmarés / Títulos -->
            <section *ngIf="profile?.trophies?.length" class="flex flex-col gap-gutter-xs">
              <h3 class="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                Palmarés
              </h3>
              <div class="flex flex-wrap gap-gutter-xs">
                <span
                  *ngFor="let tr of profile!.trophies"
                  class="inline-flex items-center gap-gutter-xs rounded-full bg-surface-container-low border border-outline-variant/40 px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface"
                >
                  <span class="material-symbols-outlined text-[15px] text-warning" aria-hidden="true">emoji_events</span>
                  <span>{{ tr.title }}<span *ngIf="tr.league"> · {{ tr.league }}</span><span *ngIf="tr.season"> ({{ tr.season }})</span></span>
                </span>
              </div>
            </section>

            <!-- 6. Rendimiento en este partido (solo si ya empezó/terminó) -->
            <section *ngIf="!isUpcomingMatch && player.matchStats?.length" class="flex flex-col gap-gutter-xs">
              <h3 class="font-label text-label-sm uppercase tracking-wider text-on-surface-variant">
                Rendimiento en este partido
              </h3>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-gutter-sm">
                <div
                  *ngFor="let ms of player.matchStats"
                  class="bg-surface-container-low rounded-md p-gutter-sm border border-outline-variant/30 flex flex-col"
                >
                  <span class="font-body text-[11px] text-on-surface-variant truncate">{{ ms.label }}</span>
                  <span class="font-stat text-stat-md text-on-surface tabular-nums">{{ ms.value }}</span>
                </div>
              </div>
            </section>
          </ng-container>
        </div>
      </div>
    </div>
  `,
})
export class PlayerProfileModalComponent {
  @Input({ required: true }) player!: MatchPlayerItem;
  @Input() profile?: PlayerProfileDetail;
  @Input() loading = false;
  @Input() isUpcomingMatch = false;
  @Input() tone: 'primary' | 'secondary' | 'neutral' = 'primary';
  @Output() close = new EventEmitter<void>();

  constructor(readonly favorites: FavoritesService) {}

  isFavorite(): boolean {
    return !!this.player && this.favorites.isFavorite('player', this.player.id);
  }

  toggleFavorite(): void {
    if (!this.player) return;
    const teamName = this.profile?.currentTeam?.name || this.player.teamName || '';
    const position = this.profile?.position || this.profile?.detailedPosition || this.player.position || 'Jugador';
    this.favorites.toggleFavorite({
      type: 'player',
      externalId: this.player.id,
      name: this.profile?.name || this.player.name,
      subtitle: [teamName, position].filter(Boolean).join(' · ') || position,
      imageUrl: this.profile?.photoUrl || this.player.photoUrl || null,
      metadata: {
        teamId: this.profile?.currentTeam?.id ?? this.player.teamId ?? null,
        teamName,
        position,
        shirtNumber: this.profile?.jerseyNumber ?? this.player.jerseyNumber ?? null,
      },
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close.emit();
  }
}
