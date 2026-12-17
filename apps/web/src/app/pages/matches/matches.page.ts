import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { FootballService } from '../../football/football.service';
import { MatchListItem } from '../../football/football.models';

@Component({
  selector: 'app-matches-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <section class="space-y-6">
      <div>
        <p class="font-mono text-xs uppercase tracking-[0.2em] text-primary">Jornada</p>
        <h1 class="mt-2 font-headline text-4xl font-bold tracking-tight">Análisis de Partido</h1>
        <p class="mt-2 text-on-surface-variant">Partidos disponibles para análisis táctico.</p>
      </div>

      <p *ngIf="loading" class="text-on-surface-variant">Cargando partidos...</p>
      <p *ngIf="error" class="rounded-xl bg-red-50 px-4 py-3 text-sm text-primary">{{ error }}</p>

      <div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <article *ngFor="let match of matches" class="rounded-2xl bg-surface-container-lowest p-5 ring-1 ring-outline-variant/30">
          <div class="flex items-center justify-between gap-3">
            <p class="text-xs font-medium uppercase tracking-wide text-on-surface-variant">{{ match.competition }}</p>
            <span class="rounded-full bg-surface-container-low px-3 py-1 text-xs font-medium text-secondary">{{ match.status }}</span>
          </div>
          <div class="mt-5 flex items-center justify-between gap-4">
            <div>
              <p class="font-headline text-lg font-semibold">{{ match.homeTeam.shortName }}</p>
              <p class="text-sm text-on-surface-variant">{{ match.homeTeam.name }}</p>
            </div>
            <div class="text-center">
              <p class="font-mono text-3xl font-medium tabular-nums">{{ match.homeScore }} - {{ match.awayScore }}</p>
              <p class="mt-1 font-mono text-xs tabular-nums text-on-surface-variant">xG {{ match.homeXg }} - {{ match.awayXg }}</p>
            </div>
            <div class="text-right">
              <p class="font-headline text-lg font-semibold">{{ match.awayTeam.shortName }}</p>
              <p class="text-sm text-on-surface-variant">{{ match.awayTeam.name }}</p>
            </div>
          </div>
          <p class="mt-4 text-sm text-on-surface-variant">{{ match.venue }} · {{ match.date }} · {{ match.time }}</p>
        </article>
      </div>
    </section>
  `,
})
export class MatchesPage implements OnInit {
  matches: MatchListItem[] = [];
  loading = true;
  error = '';

  constructor(private readonly football: FootballService) {}

  ngOnInit(): void {
    this.football.getMatches().subscribe({
      next: (res) => {
        this.matches = res.matches;
        this.loading = false;
      },
      error: () => {
        this.error = 'No se pudieron cargar los partidos.';
        this.loading = false;
      },
    });
  }
}
