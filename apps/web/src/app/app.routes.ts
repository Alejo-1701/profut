import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'partidos' },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./pages/register/register.page').then((m) => m.RegisterPage),
  },
  {
    path: 'forgot-password',
    loadComponent: () =>
      import('./pages/forgot-password/forgot-password.page').then(
        (m) => m.ForgotPasswordPage,
      ),
  },
  {
    path: '',
    loadComponent: () =>
      import('./shell/app-shell.component').then((m) => m.AppShellComponent),
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', redirectTo: 'partidos', pathMatch: 'full' },
      {
        path: 'partidos',
        loadComponent: () =>
          import('./pages/matches/matches.page').then((m) => m.MatchesPage),
      },
      {
        path: 'equipos',
        loadComponent: () =>
          import('./pages/teams/teams.page').then((m) => m.TeamsPage),
      },
      {
        path: 'equipos/:teamId',
        loadComponent: () =>
          import('./pages/team-matches/team-matches.page').then(
            (m) => m.TeamMatchesPage,
          ),
      },
      {
        path: 'estadisticas',
        loadComponent: () =>
          import('./pages/stats/stats.page').then((m) => m.StatsPage),
      },
      {
        path: 'jugadores',
        loadComponent: () =>
          import('./pages/players/players.page').then((m) => m.PlayersPage),
      },
      { path: 'mapas-calor', redirectTo: 'jugadores', pathMatch: 'full' },
      {
        path: 'perfil',
        loadComponent: () =>
          import('./pages/profile/profile.page').then((m) => m.ProfilePage),
      },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
