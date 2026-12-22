import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { LeagueSummary } from '../../football/football.models';
import { FavoritesService } from '../favorites/favorites.service';

type RegionFilter = 'all' | 'top5' | 'europe' | 'international';

const TOP5_NAMES = ['premier league', 'la liga', 'serie a', 'bundesliga', 'ligue 1'];

@Component({
  selector: 'app-league-picker',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section
      *ngIf="leagues.length > 0"
      aria-label="Filtro de competiciones"
      class="bg-surface-container-lowest rounded-xl border border-outline-variant/40 shadow-sm p-gutter-sm md:p-gutter-md flex flex-col gap-gutter-sm"
    >
      <!-- Top Bar: Active Competition Summary + Explorer Toggle -->
      <div class="flex flex-wrap items-center justify-between gap-gutter-sm">
        <div class="flex items-center gap-gutter-sm min-w-0">
          <div
            class="w-8 h-8 rounded-full flex items-center justify-center shrink-0 border border-outline-variant/40"
            [ngClass]="activeLeague()?.logoUrl ? 'bg-white p-1 shadow-sm' : 'bg-primary/10 text-primary'"
          >
            <img
              *ngIf="activeLeague()?.logoUrl; else activeIcon"
              [src]="activeLeague()!.logoUrl"
              [alt]="activeLeague()!.name"
              class="w-full h-full object-contain"
            />
            <ng-template #activeIcon>
              <span class="material-symbols-outlined text-[18px]" aria-hidden="true">emoji_events</span>
            </ng-template>
          </div>

          <div class="min-w-0 flex flex-col">
            <div class="flex items-center gap-gutter-xs flex-wrap">
              <span class="font-title text-body-md md:text-title-md text-on-surface truncate">
                {{ activeLeague()?.name ?? 'Todas las competiciones' }}
              </span>
              <span
                *ngIf="activeLeague()?.seasonName"
                class="inline-flex items-center rounded-full bg-secondary-container/80 text-on-secondary-container px-2 py-0.5 font-stat text-[11px] tabular-nums"
              >
                {{ activeLeague()!.seasonName }}
              </span>
              <span
                *ngIf="!activeLeague()"
                class="inline-flex items-center rounded-full bg-surface-container-high text-on-surface-variant px-2 py-0.5 font-stat text-[11px] tabular-nums"
              >
                {{ leagues.length }} ligas
              </span>
            </div>
            <span class="font-body text-[11px] text-on-surface-variant truncate">
              {{ activeLeague() ? activeLeague()!.country : 'Selecciona una liga para enfocar partidos y estadísticas' }}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-gutter-xs shrink-0">
          <button
            *ngIf="allowAll && selectedLeagueId !== null"
            type="button"
            (click)="choose(null)"
            class="inline-flex items-center gap-1 rounded-full px-gutter-sm py-1.5 font-label text-label-sm bg-surface-container-low hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-outline-variant/40 transition-colors duration-state-change"
          >
            <span class="material-symbols-outlined text-[15px]" aria-hidden="true">restart_alt</span>
            <span class="hidden sm:inline">Ver todas</span>
          </button>

          <button
            type="button"
            (click)="toggleExplorer()"
            [attr.aria-expanded]="searchOpen"
            class="inline-flex items-center gap-1.5 rounded-full px-gutter-md py-1.5 font-label text-label-sm border transition-all duration-state-change"
            [ngClass]="searchOpen
              ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface shadow-sm'
              : 'bg-surface-container-low hover:bg-surface-container-high text-on-surface border-outline-variant/50'"
          >
            <span class="material-symbols-outlined text-[16px]" aria-hidden="true">
              {{ searchOpen ? 'close' : 'tune' }}
            </span>
            <span>{{ searchOpen ? 'Cerrar' : 'Explorar ligas' }}</span>
          </button>
        </div>
      </div>

      <!-- Tactile Competition Chips (Wrapped on Desktop so All Major Leagues Are Visible Immediately, Horizontal Rail on Mobile) -->
      <div class="relative flex items-center gap-gutter-xs">
        <div
          #rail
          class="flex-1 flex items-center md:flex-wrap gap-gutter-xs overflow-x-auto md:overflow-visible no-scrollbar py-0.5 scroll-smooth"
        >
          <button
            *ngIf="allowAll"
            type="button"
            (click)="choose(null)"
            class="group inline-flex items-center gap-gutter-xs rounded-full pl-2 pr-3 py-1.5 font-label text-label-sm shrink-0 border transition-all duration-state-change"
            [ngClass]="selectedLeagueId === null
              ? 'bg-primary text-on-primary border-primary shadow-sm shadow-primary/25'
              : 'bg-surface-container-low/80 hover:bg-surface-container-high text-on-surface border-outline-variant/40 hover:border-primary/40'"
          >
            <span
              class="w-5 h-5 rounded-full inline-flex items-center justify-center shrink-0"
              [ngClass]="selectedLeagueId === null ? 'bg-white/20 text-on-primary' : 'bg-surface-container-highest text-on-surface-variant'"
            >
              <span class="material-symbols-outlined text-[14px]" aria-hidden="true">public</span>
            </span>
            <span>Todas</span>
            <span
              class="font-stat text-[11px] tabular-nums rounded-full px-1.5 py-0.5"
              [ngClass]="selectedLeagueId === null ? 'bg-white/20 text-on-primary' : 'bg-surface-container-highest/80 text-on-surface-variant'"
            >
              {{ leagues.length }}
            </span>
          </button>

          <div
            *ngFor="let league of quickLeagues()"
            class="group inline-flex items-center gap-1 rounded-full pl-1.5 pr-1.5 py-1.5 font-label text-label-sm shrink-0 border transition-all duration-state-change"
            [ngClass]="selectedLeagueId === league.id
              ? 'bg-primary text-on-primary border-primary shadow-sm shadow-primary/25'
              : 'bg-surface-container-low/80 hover:bg-surface-container-high text-on-surface border-outline-variant/40 hover:border-primary/40'"
          >
            <button
              type="button"
              (click)="choose(league.id)"
              class="inline-flex items-center gap-2 min-w-0"
            >
              <span
                class="w-6 h-6 rounded-full inline-flex items-center justify-center shrink-0 overflow-hidden"
                [ngClass]="league.logoUrl ? 'bg-white p-0.5 ring-1 ring-black/5' : (selectedLeagueId === league.id ? 'bg-white/20 text-on-primary' : 'bg-surface-container-highest text-on-surface-variant')"
              >
                <img
                  *ngIf="league.logoUrl; else chipCode"
                  [src]="league.logoUrl"
                  [alt]="league.name"
                  loading="lazy"
                  class="w-full h-full object-contain"
                />
                <ng-template #chipCode>
                  <span class="font-stat text-[10px] font-bold">{{ league.shortCode.slice(0, 3) }}</span>
                </ng-template>
              </span>

              <span class="whitespace-nowrap">{{ league.name }}</span>
            </button>

            <button
              type="button"
              (click)="toggleLeagueFavorite($event, league)"
              class="inline-flex items-center justify-center w-6 h-6 rounded-full shrink-0 transition-colors duration-state-change"
              [ngClass]="selectedLeagueId === league.id ? 'hover:bg-white/15' : 'hover:bg-surface-container-highest'"
              [attr.aria-label]="isLeagueFavorite(league.id) ? 'Quitar liga favorita' : 'Guardar liga favorita'"
              [attr.title]="isLeagueFavorite(league.id) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
            >
              <span
                class="material-symbols-outlined text-[16px]"
                [class.icon-filled]="isLeagueFavorite(league.id)"
                [ngClass]="isLeagueFavorite(league.id) ? (selectedLeagueId === league.id ? 'text-on-primary' : 'text-primary') : (selectedLeagueId === league.id ? 'text-on-primary/80' : 'text-on-surface-variant')"
                aria-hidden="true"
              >star</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Expandable Search & Region Explorer Drawer -->
      <div
        *ngIf="searchOpen"
        class="filter-panel-enter pt-gutter-sm border-t border-outline-variant/35 flex flex-col gap-gutter-sm"
      >
        <div class="flex flex-col sm:flex-row sm:items-center gap-gutter-sm">
          <label class="relative flex-1">
            <span class="sr-only">Buscar liga o país</span>
            <span class="material-symbols-outlined text-[18px] text-on-surface-variant absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true">search</span>
            <input
              [(ngModel)]="query"
              type="search"
              placeholder="Buscar liga o país (ej. Champions, España, Premier, Brasil)..."
              class="w-full rounded-full bg-surface-container-low border border-outline-variant/60 pl-9 pr-9 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
            />
            <button
              *ngIf="query"
              type="button"
              (click)="query = ''"
              aria-label="Limpiar búsqueda"
              class="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full inline-flex items-center justify-center hover:bg-surface-container-high text-on-surface-variant"
            >
              <span class="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
            </button>
          </label>

          <div class="flex items-center gap-1 overflow-x-auto no-scrollbar shrink-0">
            <button
              *ngFor="let tab of regionTabs"
              type="button"
              (click)="region = tab.key"
              class="rounded-full px-3 py-1.5 font-label text-[12px] shrink-0 transition-colors duration-state-change"
              [ngClass]="region === tab.key
                ? 'bg-secondary-container text-on-secondary-container'
                : 'bg-surface-container-low hover:bg-surface-container-high text-on-surface-variant hover:text-on-surface'"
            >
              {{ tab.label }}
            </button>
          </div>
        </div>

        <div
          *ngIf="filteredLeagues().length === 0"
          class="rounded-lg bg-surface-container-low/70 p-gutter-md text-center font-body text-body-sm text-on-surface-variant"
        >
          No encontramos competiciones que coincidan con "{{ query }}".
        </div>

        <div
          *ngIf="filteredLeagues().length > 0"
          class="max-h-72 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-xs pr-0.5"
        >
          <div
            *ngFor="let league of filteredLeagues()"
            class="flex items-center justify-between gap-gutter-sm rounded-lg px-gutter-sm py-2.5 text-left border transition-all duration-state-change"
            [ngClass]="selectedLeagueId === league.id
              ? 'bg-primary text-on-primary border-primary shadow-sm'
              : 'bg-surface-container-low/60 hover:bg-surface-container-high text-on-surface border-outline-variant/30 hover:border-primary/40'"
          >
            <button
              type="button"
              (click)="choose(league.id); searchOpen = false"
              class="flex items-center gap-gutter-sm min-w-0 flex-1 text-left"
            >
              <span
                class="w-8 h-8 rounded-full inline-flex items-center justify-center shrink-0 overflow-hidden"
                [ngClass]="league.logoUrl ? 'bg-white p-1 ring-1 ring-black/5' : (selectedLeagueId === league.id ? 'bg-white/20 text-on-primary' : 'bg-surface-container-highest text-on-surface-variant')"
              >
                <img
                  *ngIf="league.logoUrl; else cardCode"
                  [src]="league.logoUrl"
                  [alt]="league.name"
                  loading="lazy"
                  class="w-full h-full object-contain"
                />
                <ng-template #cardCode>
                  <span class="font-stat text-[11px] font-bold">{{ league.shortCode.slice(0, 3) }}</span>
                </ng-template>
              </span>

              <div class="min-w-0 flex flex-col">
                <span class="font-label text-label-sm truncate">{{ league.name }}</span>
                <span
                  class="font-body text-[11px] truncate"
                  [ngClass]="selectedLeagueId === league.id ? 'text-on-primary/80' : 'text-on-surface-variant'"
                >
                  {{ league.country }}{{ league.seasonName ? ' · ' + league.seasonName : '' }}
                </span>
              </div>
            </button>

            <div class="flex items-center gap-1 shrink-0">
              <span
                *ngIf="selectedLeagueId === league.id"
                class="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >check_circle</span>
              <button
                type="button"
                (click)="toggleLeagueFavorite($event, league)"
                class="inline-flex items-center justify-center w-8 h-8 rounded-full transition-colors duration-state-change"
                [ngClass]="selectedLeagueId === league.id ? 'hover:bg-white/15' : 'hover:bg-surface-container-highest'"
                [attr.aria-label]="isLeagueFavorite(league.id) ? 'Quitar liga favorita' : 'Guardar liga favorita'"
                [attr.title]="isLeagueFavorite(league.id) ? 'Quitar de favoritos' : 'Guardar en favoritos'"
              >
                <span
                  class="material-symbols-outlined text-[18px]"
                  [class.icon-filled]="isLeagueFavorite(league.id)"
                  [ngClass]="isLeagueFavorite(league.id) ? (selectedLeagueId === league.id ? 'text-on-primary' : 'text-primary') : (selectedLeagueId === league.id ? 'text-on-primary/80' : 'text-on-surface-variant')"
                  aria-hidden="true"
                >star</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class LeaguePickerComponent {
  @Input() leagues: LeagueSummary[] = [];
  @Input() selectedLeagueId: number | null = null;
  @Input() allowAll = false;
  @Output() leagueChange = new EventEmitter<number | null>();

  readonly regionTabs: Array<{ key: RegionFilter; label: string }> = [
    { key: 'all', label: 'Todas' },
    { key: 'top5', label: 'Top 5' },
    { key: 'europe', label: 'Europa' },
    { key: 'international', label: 'América / Mundial' },
  ];

  searchOpen = false;
  query = '';
  region: RegionFilter = 'all';

  constructor(readonly favorites: FavoritesService) {}

  activeLeague(): LeagueSummary | undefined {
    if (this.selectedLeagueId === null) return undefined;
    return this.leagues.find((l) => l.id === this.selectedLeagueId);
  }

  quickLeagues(): LeagueSummary[] {
    return [...this.leagues].sort((a, b) => {
      const af = this.isLeagueFavorite(a.id) ? 1 : 0;
      const bf = this.isLeagueFavorite(b.id) ? 1 : 0;
      if (af !== bf) return bf - af;
      return 0;
    });
  }

  toggleExplorer(): void {
    this.searchOpen = !this.searchOpen;
    if (!this.searchOpen) {
      this.query = '';
      this.region = 'all';
    }
  }

  private matchesRegion(league: LeagueSummary): boolean {
    if (this.region === 'all') return true;
    const name = league.name.toLowerCase();
    const country = league.country.toLowerCase();

    if (this.region === 'top5') {
      return TOP5_NAMES.some((t) => name.includes(t));
    }
    if (this.region === 'international') {
      return (
        country.includes('brasil') ||
        country.includes('brazil') ||
        country.includes('mundial') ||
        country.includes('world') ||
        country.includes('colombia') ||
        country.includes('argentina') ||
        country.includes('méxico') ||
        country.includes('mexico') ||
        name.includes('world cup') ||
        name.includes('libertadores')
      );
    }
    return !(
      country.includes('brasil') ||
      country.includes('brazil') ||
      country.includes('mundial') ||
      country.includes('world') ||
      country.includes('colombia') ||
      country.includes('argentina')
    );
  }

  filteredLeagues(): LeagueSummary[] {
    const q = this.query.trim().toLowerCase();
    return this.leagues
      .filter((l) => {
        if (!this.matchesRegion(l)) return false;
        if (!q) return true;
        return (
          l.name.toLowerCase().includes(q) ||
          l.country.toLowerCase().includes(q) ||
          l.shortCode.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const af = this.isLeagueFavorite(a.id) ? 1 : 0;
        const bf = this.isLeagueFavorite(b.id) ? 1 : 0;
        if (af !== bf) return bf - af;
        return a.name.localeCompare(b.name);
      })
      .slice(0, 60);
  }

  isLeagueFavorite(leagueId: number): boolean {
    return this.favorites.isFavorite('league', leagueId);
  }

  toggleLeagueFavorite(event: Event, league: LeagueSummary): void {
    event.preventDefault();
    event.stopPropagation();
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
  }

  choose(id: number | null): void {
    this.leagueChange.emit(id);
  }
}
