import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FootballService } from '../../football/football.service';
import { StandingRow, TeamCard } from '../../football/football.models';

@Component({
  selector: 'app-teams-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="space-y-6">
      <div>
        <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Clubes</p>
        <h1 class="mt-2 font-headline text-4xl font-bold tracking-tight">Equipos</h1>
        <p class="mt-2 text-on-surface-variant">Clubes destacados y clasificación general.</p>
      </div>

      <p *ngIf="loading" class="text-on-surface-variant">Cargando equipos...</p>
      <p *ngIf="error" class="rounded-xl bg-red-50 px-4 py-3 text-sm text-primary">{{ error }}</p>

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article *ngFor="let team of teams" class="rounded-2xl bg-surface-container-lowest p-5 ring-1 ring-outline-variant/30">
          <div class="flex items-center gap-3">
            <div class="flex h-12 w-12 items-center justify-center rounded-xl bg-surface-container-low font-headline font-bold text-primary">{{ team.crest }}</div>
            <div>
              <p class="font-headline text-lg font-semibold">{{ team.name }}</p>
              <p class="text-sm text-on-surface-variant">{{ team.league }}</p>
            </div>
          </div>
        </article>
      </div>

      <div class="overflow-x-auto rounded-2xl bg-surface-container-lowest ring-1 ring-outline-variant/30">
        <table class="min-w-full text-left text-sm">
          <thead class="bg-surface-container-low text-on-surface-variant">
            <tr>
              <th class="px-4 py-3 font-medium">#</th>
              <th class="px-4 py-3 font-medium">Equipo</th>
              <th class="px-4 py-3 font-medium">PJ</th>
              <th class="px-4 py-3 font-medium">G</th>
              <th class="px-4 py-3 font-medium">E</th>
              <th class="px-4 py-3 font-medium">P</th>
              <th class="px-4 py-3 font-medium">GF</th>
              <th class="px-4 py-3 font-medium">GC</th>
              <th class="px-4 py-3 font-medium">Pts</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let row of standings" class="border-t border-outline-variant/20">
              <td class="px-4 py-3 font-mono tabular-nums">{{ row.position }}</td>
              <td class="px-4 py-3 font-medium">{{ row.teamName }}</td>
              <td class="px-4 py-3 font-mono tabular-nums">{{ row.played }}</td>
              <td class="px-4 py-3 font-mono tabular-nums">{{ row.won }}</td>
              <td class="px-4 py-3 font-mono tabular-nums">{{ row.drawn }}</td>
              <td class="px-4 py-3 font-mono tabular-nums">{{ row.lost }}</td>
              <td class="px-4 py-3 font-mono tabular-nums">{{ row.goalsFor }}</td>
              <td class="px-4 py-3 font-mono tabular-nums">{{ row.goalsAgainst }}</td>
              <td class="px-4 py-3 font-mono font-medium tabular-nums text-primary">{{ row.points }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  `,
})
export class TeamsPage implements OnInit {
  teams: TeamCard[] = [];
  standings: StandingRow[] = [];
  loading = true;
  error = '';

  constructor(private readonly football: FootballService) {}

  ngOnInit(): void {
    this.football.getTeams().subscribe({
      next: (res) => {
        this.teams = res.featured;
        this.standings = res.standings;
        this.loading = false;
      },
      error: () => {
        this.error = 'No se pudieron cargar los equipos.';
        this.loading = false;
      },
    });
  }
}
