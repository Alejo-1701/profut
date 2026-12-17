import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FootballService } from '../../football/football.service';
import { StandingRow, TeamCard } from '../../football/football.models';

@Component({
  selector: 'app-teams-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Clubes</p>
          <h1 class="mt-2 font-headline text-4xl font-bold tracking-tight">Equipos</h1>
          <p class="mt-2 text-on-surface-variant">Clubes destacados y clasificación general de la competición.</p>
        </div>
        <span *ngIf="source" class="rounded-full px-3 py-1 text-xs font-medium" [ngClass]="source === 'sportmonks' ? 'bg-secondary-container text-secondary' : 'bg-surface-container-high text-on-surface-variant'">
          Fuente: {{ source === 'sportmonks' ? 'SportMonks' : 'Fallback' }}
        </span>
      </div>

      <div *ngIf="loading" class="rounded-2xl bg-surface-container-lowest p-6 text-on-surface-variant ring-1 ring-outline-variant/30">Cargando equipos...</div>
      <div *ngIf="error" class="rounded-2xl bg-red-50 p-6 ring-1 ring-red-100">
        <p class="text-sm text-primary">{{ error }}</p>
        <button type="button" (click)="load()" class="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white">Reintentar</button>
      </div>

      <ng-container *ngIf="!loading && !error">
        <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <article *ngFor="let team of filteredTeams()" class="rounded-2xl bg-surface-container-lowest p-5 ring-1 ring-outline-variant/30">
            <div class="flex items-start justify-between gap-3">
              <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-container-low font-headline text-lg font-bold text-primary">{{ team.crest }}</div>
              <span class="rounded-full bg-surface-container-low px-2.5 py-1 font-mono text-[11px] tabular-nums text-on-surface-variant">{{ team.country }}</span>
            </div>
            <p class="mt-4 font-headline text-xl font-semibold">{{ team.name }}</p>
            <p class="mt-1 text-sm text-on-surface-variant">{{ team.league }}</p>
            <div class="mt-4 h-1 rounded-full bg-surface-container-high">
              <div class="h-1 rounded-full bg-primary" [style.width.%]="65 + (team.id % 4) * 8"></div>
            </div>
          </article>
        </div>

        <div class="rounded-2xl bg-surface-container-lowest p-5 ring-1 ring-outline-variant/30">
          <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 class="font-headline text-2xl font-semibold">Clasificación general</h2>
              <p class="mt-1 text-sm text-on-surface-variant">Rendimiento acumulado por equipo.</p>
            </div>
            <label class="block w-full sm:max-w-xs">
              <span class="sr-only">Buscar equipo</span>
              <input [(ngModel)]="query" type="search" placeholder="Buscar equipo..."
                class="w-full rounded-xl border border-outline-variant/60 bg-surface px-4 py-2.5 text-sm outline-none focus:border-primary" />
            </label>
          </div>

          <div class="mt-5 overflow-x-auto">
            <table class="min-w-full text-left text-sm">
              <thead class="border-b border-outline-variant/30 text-on-surface-variant">
                <tr>
                  <th class="px-3 py-3 font-medium">#</th>
                  <th class="px-3 py-3 font-medium">Equipo</th>
                  <th class="px-3 py-3 font-medium">PJ</th>
                  <th class="px-3 py-3 font-medium">G</th>
                  <th class="px-3 py-3 font-medium">E</th>
                  <th class="px-3 py-3 font-medium">P</th>
                  <th class="px-3 py-3 font-medium">GF</th>
                  <th class="px-3 py-3 font-medium">GC</th>
                  <th class="px-3 py-3 font-medium">Pts</th>
                  <th class="px-3 py-3 font-medium">Forma</th>
                </tr>
              </thead>
              <tbody>
                <tr *ngFor="let row of filteredStandings()" class="border-b border-outline-variant/15 last:border-0">
                  <td class="px-3 py-3 font-mono tabular-nums text-on-surface-variant">{{ row.position }}</td>
                  <td class="px-3 py-3">
                    <div class="flex items-center gap-3">
                      <span class="flex h-8 w-8 items-center justify-center rounded-lg bg-surface-container-low font-mono text-[11px] tabular-nums text-primary">{{ row.crest }}</span>
                      <span class="font-medium">{{ row.teamName }}</span>
                    </div>
                  </td>
                  <td class="px-3 py-3 font-mono tabular-nums">{{ row.played }}</td>
                  <td class="px-3 py-3 font-mono tabular-nums">{{ row.won }}</td>
                  <td class="px-3 py-3 font-mono tabular-nums">{{ row.drawn }}</td>
                  <td class="px-3 py-3 font-mono tabular-nums">{{ row.lost }}</td>
                  <td class="px-3 py-3 font-mono tabular-nums">{{ row.goalsFor }}</td>
                  <td class="px-3 py-3 font-mono tabular-nums">{{ row.goalsAgainst }}</td>
                  <td class="px-3 py-3 font-mono font-semibold tabular-nums text-primary">{{ row.points }}</td>
                  <td class="px-3 py-3">
                    <div class="flex gap-1">
                      <span *ngFor="let f of row.form" class="flex h-6 w-6 items-center justify-center rounded-full font-mono text-[10px] tabular-nums"
                        [ngClass]="f === 'W' ? 'bg-green-100 text-success' : (f === 'D' ? 'bg-amber-100 text-warning' : 'bg-red-100 text-primary')">{{ f }}</span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </ng-container>
    </section>
  `,
})
export class TeamsPage implements OnInit {
  teams: TeamCard[] = [];
  standings: StandingRow[] = [];
  source = '';
  loading = true;
  error = '';
  query = '';

  constructor(private readonly football: FootballService) {}

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.error = '';
    this.football.getTeams().subscribe({
      next: (res) => {
        this.teams = res.featured;
        this.standings = res.standings;
        this.source = res.source;
        this.loading = false;
      },
      error: () => {
        this.error = 'No se pudieron cargar los equipos.';
        this.loading = false;
      },
    });
  }

  filteredTeams(): TeamCard[] {
    const q = this.query.trim().toLowerCase();
    if (!q) return this.teams;
    return this.teams.filter((t) => t.name.toLowerCase().includes(q));
  }

  filteredStandings(): StandingRow[] {
    const q = this.query.trim().toLowerCase();
    if (!q) return this.standings;
    return this.standings.filter((r) => r.teamName.toLowerCase().includes(q));
  }
}
