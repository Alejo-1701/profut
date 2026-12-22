import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { FootballService } from '../../football/football.service';
import { LeagueSummary, PlayerProfileDetail } from '../../football/football.models';
import { FavoritesService } from '../../shared/favorites/favorites.service';
import { FavoriteItem } from '../../shared/favorites/favorites.models';
import { ThemeService } from '../../shared/theme/theme.service';
import { TeamCrestComponent } from '../../shared/team-crest/team-crest.component';
import { PlayerAvatarComponent } from '../../shared/player-avatar/player-avatar.component';
import { PlayerProfileModalComponent } from '../../shared/player-profile-modal/player-profile-modal.component';

type ProfileTab = 'leagues' | 'teams' | 'players';

@Component({
  selector: 'app-profile-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    TeamCrestComponent,
    PlayerAvatarComponent,
    PlayerProfileModalComponent,
  ],
  template: `
    <div class="flex flex-col gap-gutter-md md:gap-gutter-lg">
      <section class="flex flex-wrap items-end justify-between gap-gutter-sm md:gap-gutter-md">
        <div class="flex flex-col gap-gutter-xs">
          <h1 class="font-headline text-headline-md md:text-headline-lg text-on-surface">Perfil</h1>
          <p class="font-body text-body-sm md:text-body-md text-on-surface-variant">
            Configura tu cuenta, tu apariencia y los favoritos que quieres tener a mano.
          </p>
        </div>
        <span class="rounded-full bg-surface-container-low border border-outline-variant/40 px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface-variant">
          {{ favorites.counts().leagues + favorites.counts().teams + favorites.counts().players }} favoritos
        </span>
      </section>

      <div class="grid grid-cols-12 gap-gutter-md md:gap-gutter-lg items-start">
        <!-- Left column: profile + security -->
        <div class="col-span-12 lg:col-span-5 flex flex-col gap-gutter-md md:gap-gutter-lg">
          <!-- Profile card -->
          <article class="bg-surface-container-lowest rounded-lg p-gutter-md md:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
            <div class="flex items-start gap-gutter-md">
              <div class="relative shrink-0">
                <div class="w-20 h-20 md:w-24 md:h-24 rounded-full overflow-hidden bg-primary/10 text-primary border border-outline-variant/40 flex items-center justify-center">
                  <img
                    *ngIf="avatarPreview()"
                    [src]="avatarPreview()!"
                    alt="Foto de perfil"
                    class="w-full h-full object-cover"
                  />
                  <span *ngIf="!avatarPreview()" class="font-headline text-headline-md md:text-headline-lg">
                    {{ initials() }}
                  </span>
                </div>
                <label
                  class="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-primary text-on-primary border-2 border-surface-container-lowest inline-flex items-center justify-center cursor-pointer hover:bg-primary-container transition-colors duration-state-change"
                  title="Cambiar foto de perfil"
                >
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">photo_camera</span>
                  <input type="file" accept="image/*" class="sr-only" (change)="onAvatarSelected($event)" />
                </label>
              </div>

              <div class="min-w-0 flex-1">
                <p class="font-title text-title-md text-on-surface truncate">{{ displayNameValue() || auth.currentUser()?.username || 'Usuario' }}</p>
                <p class="font-body text-body-sm text-on-surface-variant truncate">{{ auth.currentUser()?.email || 'Sin correo registrado' }}</p>
                <p class="font-body text-[12px] text-on-surface-variant mt-1">
                  Foto cuadrada recomendada. Se comprime automáticamente.
                </p>
                <button
                  *ngIf="avatarPreview()"
                  type="button"
                  (click)="removeAvatar()"
                  class="mt-2 inline-flex items-center gap-1 rounded-full bg-surface-container-low hover:bg-surface-container-high border border-outline-variant/40 px-3 py-1 font-label text-label-sm text-on-surface-variant hover:text-on-surface transition-colors duration-state-change"
                >
                  <span class="material-symbols-outlined text-[14px]" aria-hidden="true">delete</span>
                  <span>Quitar foto</span>
                </button>
              </div>
            </div>

            <div class="flex flex-col gap-gutter-sm">
              <label class="flex flex-col gap-1">
                <span class="font-label text-label-sm text-on-surface">Nombre visible</span>
                <input
                  [(ngModel)]="displayNameDraft"
                  type="text"
                  maxlength="60"
                  placeholder="Cómo quieres que te veamos"
                  class="w-full rounded-md bg-surface-container-low border border-outline-variant/50 px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1">
                <span class="font-label text-label-sm text-on-surface">Correo electrónico</span>
                <input
                  [(ngModel)]="emailDraft"
                  type="email"
                  placeholder="tu@correo.com"
                  class="w-full rounded-md bg-surface-container-low border border-outline-variant/50 px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </label>

              <label class="flex flex-col gap-1">
                <div class="flex items-center justify-between gap-gutter-sm">
                  <span class="font-label text-label-sm text-on-surface">Biografía corta</span>
                  <span class="font-stat text-[11px] text-on-surface-variant tabular-nums">{{ (bioDraft || '').length }}/160</span>
                </div>
                <textarea
                  [(ngModel)]="bioDraft"
                  rows="3"
                  maxlength="160"
                  placeholder="Cuéntanos qué ligas o equipos sigues..."
                  class="w-full rounded-md bg-surface-container-low border border-outline-variant/50 px-gutter-md py-2.5 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none resize-none"
                ></textarea>
              </label>

              <label class="flex flex-col gap-1">
                <span class="font-label text-label-sm text-on-surface">Liga por defecto al abrir Partidos</span>
                <select
                  [(ngModel)]="defaultLeagueIdDraft"
                  class="w-full rounded-md bg-surface-container-low border border-outline-variant/50 px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                >
                  <option [ngValue]="null">Sin liga por defecto</option>
                  <option *ngFor="let league of leagues()" [ngValue]="league.id">
                    {{ league.name }}{{ league.country ? ' · ' + league.country : '' }}
                  </option>
                </select>
              </label>
            </div>

            <div class="flex flex-wrap items-center gap-gutter-sm pt-gutter-xs border-t border-outline-variant/30">
              <button
                type="button"
                (click)="saveProfile()"
                [disabled]="savingProfile()"
                class="inline-flex items-center gap-2 rounded-full bg-primary text-on-primary px-gutter-lg py-2.5 font-label text-label-lg hover:bg-primary-container disabled:opacity-60 transition-colors duration-state-change"
              >
                <span class="material-symbols-outlined text-[18px]" [class.animate-spin]="savingProfile()" aria-hidden="true">
                  {{ savingProfile() ? 'progress_activity' : 'check_circle' }}
                </span>
                <span>{{ savingProfile() ? 'Guardando...' : 'Guardar cambios' }}</span>
              </button>
              <p *ngIf="profileMessage()" class="font-body text-body-sm text-secondary">{{ profileMessage() }}</p>
              <p *ngIf="profileError()" class="font-body text-body-sm text-primary">{{ profileError() }}</p>
            </div>
          </article>

          <!-- Security & appearance -->
          <article class="bg-surface-container-lowest rounded-lg p-gutter-md md:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
            <div class="flex items-center justify-between gap-gutter-sm">
              <div>
                <h2 class="font-title text-title-md text-on-surface">Seguridad y apariencia</h2>
                <p class="font-body text-body-sm text-on-surface-variant">Controla tu acceso y el tema visual.</p>
              </div>
              <span class="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">lock</span>
            </div>

            <div class="flex items-center justify-between gap-gutter-md rounded-md bg-surface-container-low p-gutter-md border border-outline-variant/30">
              <div>
                <p class="font-label text-label-lg text-on-surface">Tema oscuro</p>
                <p class="font-body text-body-sm text-on-surface-variant">Cambia entre modo claro y oscuro.</p>
              </div>
              <button
                type="button"
                (click)="theme.toggle()"
                class="inline-flex items-center gap-2 rounded-full px-gutter-md py-2 font-label text-label-sm border transition-colors duration-state-change"
                [ngClass]="theme.isDark() ? 'bg-primary text-on-primary border-primary' : 'bg-surface-container-lowest text-on-surface border-outline-variant/50'"
              >
                <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ theme.isDark() ? 'dark_mode' : 'light_mode' }}</span>
                <span>{{ theme.isDark() ? 'Activado' : 'Desactivado' }}</span>
              </button>
            </div>

            <div class="border-t border-outline-variant/30 pt-gutter-sm">
              <button
                type="button"
                (click)="showPasswordForm = !showPasswordForm"
                class="w-full flex items-center justify-between gap-gutter-sm text-left"
              >
                <div>
                  <p class="font-label text-label-lg text-on-surface">Cambiar contraseña</p>
                  <p class="font-body text-body-sm text-on-surface-variant">Actualiza tu contraseña cuando lo necesites.</p>
                </div>
                <span class="material-symbols-outlined text-[20px] text-on-surface-variant" aria-hidden="true">
                  {{ showPasswordForm ? 'close' : 'edit' }}
                </span>
              </button>

              <div *ngIf="showPasswordForm" class="mt-gutter-md flex flex-col gap-gutter-sm">
                <label class="flex flex-col gap-1">
                  <span class="font-label text-label-sm text-on-surface">Contraseña actual</span>
                  <input
                    [(ngModel)]="currentPassword"
                    type="password"
                    autocomplete="current-password"
                    class="w-full rounded-md bg-surface-container-low border border-outline-variant/50 px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>
                <label class="flex flex-col gap-1">
                  <span class="font-label text-label-sm text-on-surface">Nueva contraseña</span>
                  <input
                    [(ngModel)]="newPassword"
                    type="password"
                    autocomplete="new-password"
                    class="w-full rounded-md bg-surface-container-low border border-outline-variant/50 px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>
                <label class="flex flex-col gap-1">
                  <span class="font-label text-label-sm text-on-surface">Confirmar nueva contraseña</span>
                  <input
                    [(ngModel)]="confirmPassword"
                    type="password"
                    autocomplete="new-password"
                    class="w-full rounded-md bg-surface-container-low border border-outline-variant/50 px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  />
                </label>
                <div class="flex flex-wrap items-center gap-gutter-sm">
                  <button
                    type="button"
                    (click)="savePassword()"
                    [disabled]="savingPassword()"
                    class="inline-flex items-center gap-2 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface px-gutter-md py-2 font-label text-label-sm border border-outline-variant/40 disabled:opacity-60 transition-colors duration-state-change"
                  >
                    <span class="material-symbols-outlined text-[16px]" [class.animate-spin]="savingPassword()" aria-hidden="true">
                      {{ savingPassword() ? 'progress_activity' : 'lock' }}
                    </span>
                    <span>{{ savingPassword() ? 'Actualizando...' : 'Actualizar contraseña' }}</span>
                  </button>
                  <p *ngIf="passwordMessage()" class="font-body text-body-sm text-secondary">{{ passwordMessage() }}</p>
                  <p *ngIf="passwordError()" class="font-body text-body-sm text-primary">{{ passwordError() }}</p>
                </div>
              </div>
            </div>
          </article>
        </div>

        <!-- Right column: favorites -->
        <article class="col-span-12 lg:col-span-7 bg-surface-container-lowest rounded-lg p-gutter-md md:p-gutter-lg shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md">
          <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 class="font-title text-title-md md:font-headline md:text-headline-md text-on-surface">Mis favoritos</h2>
              <p class="font-body text-body-sm text-on-surface-variant">Guarda ligas, equipos y jugadores para encontrarlos rápido.</p>
            </div>
          </div>

          <div class="inline-flex items-center gap-1 p-1 rounded-full bg-surface-container-low border border-outline-variant/40 w-full sm:w-auto overflow-x-auto no-scrollbar">
            <button
              *ngFor="let tab of tabs"
              type="button"
              (click)="activeTab = tab.key"
              class="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-label text-label-sm shrink-0 transition-all duration-state-change"
              [ngClass]="activeTab === tab.key ? 'bg-surface-container-lowest text-on-surface shadow-sm ring-1 ring-outline-variant/40' : 'text-on-surface-variant hover:text-on-surface'"
            >
              <span>{{ tab.label }}</span>
              <span class="font-stat text-[11px] tabular-nums rounded-full px-1.5 py-0.5"
                [ngClass]="activeTab === tab.key ? 'bg-primary/10 text-primary' : 'bg-surface-container-high text-on-surface-variant'">
                {{ tabCount(tab.key) }}
              </span>
            </button>
          </div>

          <!-- Leagues tab -->
          <div *ngIf="activeTab === 'leagues'" class="flex flex-col gap-gutter-sm">
            <div class="flex flex-col sm:flex-row sm:items-center gap-gutter-sm">
              <label class="flex-1 flex flex-col gap-1">
                <span class="font-label text-label-sm text-on-surface">Añadir liga</span>
                <select
                  [(ngModel)]="leagueToAdd"
                  class="w-full rounded-md bg-surface-container-low border border-outline-variant/50 px-gutter-md py-2.5 font-body text-body-md text-on-surface focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                >
                  <option [ngValue]="null">Selecciona una liga...</option>
                  <option *ngFor="let league of availableLeaguesToAdd()" [ngValue]="league.id">
                    {{ league.name }}{{ league.country ? ' · ' + league.country : '' }}
                  </option>
                </select>
              </label>
              <button
                type="button"
                (click)="addLeagueFavorite()"
                [disabled]="!leagueToAdd"
                class="sm:self-end inline-flex items-center justify-center gap-1.5 rounded-full bg-primary text-on-primary px-gutter-md py-2.5 font-label text-label-sm hover:bg-primary-container disabled:opacity-50 transition-colors duration-state-change"
              >
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">star</span>
                <span>Guardar liga</span>
              </button>
            </div>

            <div *ngIf="favorites.leagues().length === 0" class="rounded-lg bg-surface-container-low/70 border border-outline-variant/30 p-gutter-lg text-center">
              <p class="font-body text-body-md text-on-surface-variant">Aún no tienes ligas favoritas.</p>
              <p class="font-body text-body-sm text-on-surface-variant mt-1">Elige una liga arriba o márcala desde Partidos/Equipos.</p>
            </div>

            <div *ngFor="let fav of favorites.leagues()" class="flex items-center justify-between gap-gutter-sm rounded-lg bg-surface-container-low/60 border border-outline-variant/30 p-gutter-sm">
              <div class="flex items-center gap-gutter-sm min-w-0">
                <span class="w-10 h-10 rounded-full bg-white border border-outline-variant/30 flex items-center justify-center overflow-hidden shrink-0 p-1">
                  <img *ngIf="fav.imageUrl" [src]="fav.imageUrl" [alt]="fav.name" class="w-full h-full object-contain" />
                  <span *ngIf="!fav.imageUrl" class="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">emoji_events</span>
                </span>
                <div class="min-w-0">
                  <p class="font-label text-label-lg text-on-surface truncate">{{ fav.name }}</p>
                  <p class="font-body text-body-sm text-on-surface-variant truncate">{{ fav.subtitle || 'Competición' }}</p>
                </div>
              </div>
              <div class="flex items-center gap-gutter-xs shrink-0">
                <a
                  [routerLink]="['/partidos']"
                  [queryParams]="{ leagueId: fav.externalId }"
                  class="inline-flex items-center gap-1 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface px-3 py-1.5 font-label text-label-sm border border-outline-variant/40 transition-colors duration-state-change"
                >
                  <span class="material-symbols-outlined text-[15px]" aria-hidden="true">open_in_new</span>
                  <span class="hidden sm:inline">Ver partidos</span>
                </a>
                <button
                  type="button"
                  (click)="removeFavorite(fav)"
                  class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-primary border border-outline-variant/40 transition-colors duration-state-change"
                  aria-label="Quitar liga favorita"
                  title="Quitar"
                >
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Teams tab -->
          <div *ngIf="activeTab === 'teams'" class="flex flex-col gap-gutter-sm">
            <div *ngIf="favorites.teams().length === 0" class="rounded-lg bg-surface-container-low/70 border border-outline-variant/30 p-gutter-lg text-center">
              <p class="font-body text-body-md text-on-surface-variant">Aún no tienes equipos favoritos.</p>
              <a routerLink="/equipos" class="mt-2 inline-flex items-center gap-1 font-label text-label-lg text-primary hover:underline">
                <span>Explorar equipos</span>
                <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
              </a>
            </div>

            <div *ngFor="let fav of favorites.teams()" class="flex items-center justify-between gap-gutter-sm rounded-lg bg-surface-container-low/60 border border-outline-variant/30 p-gutter-sm">
              <button type="button" (click)="openTeam(fav)" class="flex items-center gap-gutter-sm min-w-0 text-left flex-1">
                <app-team-crest [logoUrl]="fav.imageUrl || undefined" [abbr]="teamAbbr(fav)" [name]="fav.name" size="sm" tone="primary"></app-team-crest>
                <div class="min-w-0">
                  <p class="font-label text-label-lg text-on-surface truncate">{{ fav.name }}</p>
                  <p class="font-body text-body-sm text-on-surface-variant truncate">{{ fav.subtitle || 'Equipo' }}</p>
                </div>
              </button>
              <div class="flex items-center gap-gutter-xs shrink-0">
                <button
                  type="button"
                  (click)="openTeam(fav)"
                  class="inline-flex items-center gap-1 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface px-3 py-1.5 font-label text-label-sm border border-outline-variant/40 transition-colors duration-state-change"
                >
                  <span class="material-symbols-outlined text-[15px]" aria-hidden="true">open_in_new</span>
                  <span class="hidden sm:inline">Ver equipo</span>
                </button>
                <button
                  type="button"
                  (click)="removeFavorite(fav)"
                  class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-primary border border-outline-variant/40 transition-colors duration-state-change"
                  aria-label="Quitar equipo favorito"
                  title="Quitar"
                >
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                </button>
              </div>
            </div>
          </div>

          <!-- Players tab -->
          <div *ngIf="activeTab === 'players'" class="flex flex-col gap-gutter-sm">
            <div *ngIf="favorites.players().length === 0" class="rounded-lg bg-surface-container-low/70 border border-outline-variant/30 p-gutter-lg text-center">
              <p class="font-body text-body-md text-on-surface-variant">Aún no tienes jugadores favoritos.</p>
              <div class="mt-2 flex items-center justify-center gap-gutter-sm flex-wrap">
                <a routerLink="/mapas-calor" class="inline-flex items-center gap-1 font-label text-label-lg text-primary hover:underline">
                  <span>Ir a mapas de calor</span>
                  <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
                </a>
                <span class="text-on-surface-variant">·</span>
                <a routerLink="/partidos" class="inline-flex items-center gap-1 font-label text-label-lg text-primary hover:underline">
                  <span>Ver partidos</span>
                  <span class="material-symbols-outlined text-[16px]" aria-hidden="true">arrow_forward</span>
                </a>
              </div>
            </div>

            <div *ngFor="let fav of favorites.players()" class="flex items-center justify-between gap-gutter-sm rounded-lg bg-surface-container-low/60 border border-outline-variant/30 p-gutter-sm">
              <button type="button" (click)="openPlayerFavorite(fav)" class="flex items-center gap-gutter-sm min-w-0 text-left flex-1">
                <app-player-avatar [photoUrl]="fav.imageUrl || undefined" [name]="fav.name" size="sm" tone="primary"></app-player-avatar>
                <div class="min-w-0">
                  <p class="font-label text-label-lg text-on-surface truncate">{{ fav.name }}</p>
                  <p class="font-body text-body-sm text-on-surface-variant truncate">{{ fav.subtitle || 'Jugador' }}</p>
                </div>
              </button>
              <div class="flex items-center gap-gutter-xs shrink-0">
                <button
                  type="button"
                  (click)="openPlayerFavorite(fav)"
                  class="inline-flex items-center gap-1 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface px-3 py-1.5 font-label text-label-sm border border-outline-variant/40 transition-colors duration-state-change"
                >
                  <span class="material-symbols-outlined text-[15px]" aria-hidden="true">visibility</span>
                  <span class="hidden sm:inline">Ver ficha</span>
                </button>
                <button
                  type="button"
                  (click)="removeFavorite(fav)"
                  class="inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-high hover:bg-surface-container-highest text-on-surface-variant hover:text-primary border border-outline-variant/40 transition-colors duration-state-change"
                  aria-label="Quitar jugador favorito"
                  title="Quitar"
                >
                  <span class="material-symbols-outlined text-[18px]" aria-hidden="true">delete</span>
                </button>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>

    <app-player-profile-modal
      *ngIf="selectedPlayer()"
      [player]="selectedPlayer()!"
      [profile]="selectedPlayerProfile() ?? undefined"
      [loading]="playerModalLoading()"
      [isUpcomingMatch]="false"
      [tone]="'primary'"
      (close)="closePlayerModal()"
    ></app-player-profile-modal>
  `,
})
export class ProfilePage implements OnInit {
  readonly tabs: Array<{ key: ProfileTab; label: string }> = [
    { key: 'leagues', label: 'Ligas' },
    { key: 'teams', label: 'Equipos' },
    { key: 'players', label: 'Jugadores' },
  ];

  activeTab: ProfileTab = 'leagues';
  displayNameDraft = '';
  emailDraft = '';
  bioDraft = '';
  defaultLeagueIdDraft: number | null = null;
  avatarPreview = signal<string | null>(null);
  private avatarDirty = false;

  leagues = signal<LeagueSummary[]>([]);
  leagueToAdd: number | null = null;

  savingProfile = signal(false);
  profileMessage = signal('');
  profileError = signal('');

  showPasswordForm = false;
  currentPassword = '';
  newPassword = '';
  confirmPassword = '';
  savingPassword = signal(false);
  passwordMessage = signal('');
  passwordError = signal('');

  selectedPlayer = signal<{
    id: number;
    name: string;
    teamName: string;
    position: string;
    jerseyNumber?: number;
    isStarter: boolean;
    photoUrl?: string;
  } | null>(null);
  selectedPlayerProfile = signal<PlayerProfileDetail | null>(null);
  playerModalLoading = signal(false);

  constructor(
    readonly auth: AuthService,
    readonly favorites: FavoritesService,
    readonly theme: ThemeService,
    private readonly football: FootballService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.syncFromUser();
    this.favorites.getProfile().subscribe({
      next: () => this.syncFromUser(),
      error: () => {
        // fallback: keep local user state; favorites service may already be loaded
        this.syncFromUser();
      },
    });
    this.football.getLeagues().subscribe({
      next: (res) => this.leagues.set(res.leagues ?? []),
      error: () => this.leagues.set([]),
    });
  }

  displayNameValue(): string {
    return this.displayNameDraft;
  }

  initials(): string {
    const source = (this.displayNameDraft || this.auth.currentUser()?.username || 'U').trim();
    if (!source) return 'U';
    const parts = source.split(/\s+/).filter(Boolean);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
  }

  tabCount(tab: ProfileTab): number {
    if (tab === 'leagues') return this.favorites.leagues().length;
    if (tab === 'teams') return this.favorites.teams().length;
    return this.favorites.players().length;
  }

  availableLeaguesToAdd(): LeagueSummary[] {
    const favoriteIds = new Set(this.favorites.leagues().map((l) => l.externalId));
    return this.leagues().filter((l) => !favoriteIds.has(l.id));
  }

  onAvatarSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.profileError.set('');
    this.profileMessage.set('');

    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result ?? '');
      const img = new Image();
      img.onload = async () => {
        try {
          const dataUrl = await this.compressAvatar(img);
          this.avatarPreview.set(dataUrl);
          this.avatarDirty = true;
        } catch {
          this.profileError.set('No se pudo procesar la imagen. Prueba con otra foto.');
        }
      };
      img.onerror = () => this.profileError.set('No se pudo leer la imagen seleccionada.');
      img.src = src;
    };
    reader.onerror = () => this.profileError.set('No se pudo leer la imagen seleccionada.');
    reader.readAsDataURL(file);
    input.value = '';
  }

  removeAvatar(): void {
    this.avatarPreview.set(null);
    this.avatarDirty = true;
    this.profileMessage.set('');
    this.profileError.set('');
  }

  saveProfile(): void {
    this.savingProfile.set(true);
    this.profileError.set('');
    this.profileMessage.set('');

    const payload = {
      displayName: this.normalize(this.displayNameDraft),
      email: this.normalize(this.emailDraft),
      bio: this.normalize(this.bioDraft),
      defaultLeagueId: this.defaultLeagueIdDraft ?? null,
      ...(this.avatarDirty ? { avatarUrl: this.avatarPreview() } : {}),
    };

    this.favorites.updateProfile(payload).subscribe({
      next: () => {
        this.savingProfile.set(false);
        this.avatarDirty = false;
        this.profileMessage.set('Perfil actualizado correctamente.');
        this.syncFromUser();
      },
      error: (err: { error?: { message?: string | string[] } }) => {
        this.savingProfile.set(false);
        this.profileError.set(this.extractErrorMessage(err, 'No se pudo actualizar el perfil.'));
      },
    });
  }

  savePassword(): void {
    this.passwordError.set('');
    this.passwordMessage.set('');

    if (!this.newPassword || this.newPassword.trim().length < 6) {
      this.passwordError.set('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.passwordError.set('La confirmación no coincide con la nueva contraseña.');
      return;
    }

    this.savingPassword.set(true);
    const payload = {
      newPassword: this.newPassword,
      ...(this.currentPassword ? { currentPassword: this.currentPassword } : {}),
    };

    this.favorites.changePassword(payload).subscribe({
      next: (res) => {
        this.savingPassword.set(false);
        this.passwordMessage.set(res.message || 'Contraseña actualizada correctamente.');
        this.currentPassword = '';
        this.newPassword = '';
        this.confirmPassword = '';
      },
      error: (err: { error?: { message?: string | string[] } }) => {
        this.savingPassword.set(false);
        this.passwordError.set(this.extractErrorMessage(err, 'No se pudo actualizar la contraseña.'));
      },
    });
  }

  addLeagueFavorite(): void {
    if (!this.leagueToAdd) return;
    const league = this.leagues().find((l) => l.id === this.leagueToAdd);
    if (!league) return;
    this.favorites.toggleFavorite({
      type: 'league',
      externalId: league.id,
      name: league.name,
      subtitle: league.country,
      imageUrl: league.logoUrl ?? null,
      metadata: {
        shortCode: league.shortCode,
        seasonId: league.seasonId ?? null,
        seasonName: league.seasonName ?? null,
      },
    });
    this.leagueToAdd = null;
  }

  removeFavorite(fav: FavoriteItem): void {
    this.favorites.toggleFavorite({
      type: fav.type,
      externalId: fav.externalId,
      name: fav.name,
      subtitle: fav.subtitle ?? null,
      imageUrl: fav.imageUrl ?? null,
      metadata: fav.metadata ?? undefined,
    });
  }

  openTeam(fav: FavoriteItem): void {
    void this.router.navigate(['/equipos', fav.externalId]);
  }

  teamAbbr(fav: FavoriteItem): string {
    const meta = fav.metadata ?? {};
    const abbr = typeof meta['abbr'] === 'string' ? meta['abbr'] : '';
    if (abbr) return abbr;
    return fav.name.slice(0, 3).toUpperCase();
  }

  openPlayerFavorite(fav: FavoriteItem): void {
    const meta = fav.metadata ?? {};
    const teamName = typeof meta['teamName'] === 'string' ? meta['teamName'] : (fav.subtitle ?? '');
    const position = typeof meta['position'] === 'string' ? meta['position'] : 'Jugador';
    const jerseyNumber = typeof meta['shirtNumber'] === 'number' ? meta['shirtNumber'] : undefined;

    this.selectedPlayer.set({
      id: fav.externalId,
      name: fav.name,
      teamName,
      position,
      jerseyNumber,
      isStarter: true,
      photoUrl: fav.imageUrl ?? undefined,
    });
    this.selectedPlayerProfile.set(null);
    this.playerModalLoading.set(true);

    this.football.getPlayer(fav.externalId).subscribe({
      next: (res) => {
        this.selectedPlayerProfile.set(res.player);
        this.playerModalLoading.set(false);
      },
      error: () => {
        this.playerModalLoading.set(false);
      },
    });
  }

  closePlayerModal(): void {
    this.selectedPlayer.set(null);
    this.selectedPlayerProfile.set(null);
    this.playerModalLoading.set(false);
  }

  private syncFromUser(): void {
    const user = this.auth.currentUser();
    this.displayNameDraft = user?.displayName ?? '';
    this.emailDraft = user?.email ?? '';
    this.bioDraft = user?.bio ?? '';
    this.defaultLeagueIdDraft = user?.defaultLeagueId ?? null;
    if (!this.avatarDirty) {
      this.avatarPreview.set(user?.avatarUrl ?? null);
    }
  }

  private normalize(value: string | null | undefined): string | null {
    const trimmed = (value ?? '').trim();
    return trimmed ? trimmed : null;
  }

  private extractErrorMessage(
    err: { error?: { message?: string | string[] } },
    fallback: string,
  ): string {
    const message = err?.error?.message;
    if (Array.isArray(message)) return message.join(' ');
    if (typeof message === 'string' && message.trim()) return message;
    return fallback;
  }

  private async compressAvatar(img: HTMLImageElement): Promise<string> {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas context');

    const scale = Math.max(size / img.width, size / img.height);
    const drawWidth = img.width * scale;
    const drawHeight = img.height * scale;
    const offsetX = (size - drawWidth) / 2;
    const offsetY = (size - drawHeight) / 2;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(img, offsetX, offsetY, drawWidth, drawHeight);

    const tryExport = (type: string, quality: number): string =>
      canvas.toDataURL(type, quality);

    let dataUrl = tryExport('image/webp', 0.82);
    if (!dataUrl.startsWith('data:image/webp')) {
      dataUrl = tryExport('image/jpeg', 0.82);
    }

    let quality = 0.82;
    while (dataUrl.length > 80000 && quality > 0.4) {
      quality -= 0.08;
      dataUrl = dataUrl.startsWith('data:image/webp')
        ? tryExport('image/webp', quality)
        : tryExport('image/jpeg', quality);
    }

    if (dataUrl.length > 280000) {
      throw new Error('Avatar too large');
    }
    return dataUrl;
  }
}
