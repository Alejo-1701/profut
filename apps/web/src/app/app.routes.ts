import { Routes } from '@angular/router';
import { authGuard } from './auth/auth.guard';
import { LoginPage } from './pages/login/login.page';
import { RegisterPage } from './pages/register/register.page';
import { ForgotPasswordPage } from './pages/forgot-password/forgot-password.page';
import { AppShellComponent } from './shell/app-shell.component';
import { MatchesPage } from './pages/matches/matches.page';
import { TeamsPage } from './pages/teams/teams.page';
import { TeamMatchesPage } from './pages/team-matches/team-matches.page';
import { StatsPage } from './pages/stats/stats.page';
import { HeatmapsPage } from './pages/heatmaps/heatmaps.page';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'partidos' },
  { path: 'login', component: LoginPage },
  { path: 'register', component: RegisterPage },
  { path: 'forgot-password', component: ForgotPasswordPage },
  {
    path: '',
    component: AppShellComponent,
    canActivate: [authGuard],
    children: [
      { path: 'dashboard', redirectTo: 'partidos', pathMatch: 'full' },
      { path: 'partidos', component: MatchesPage },
      { path: 'equipos', component: TeamsPage },
      { path: 'equipos/:teamId', component: TeamMatchesPage },
      { path: 'estadisticas', component: StatsPage },
      { path: 'mapas-calor', component: HeatmapsPage },
    ],
  },
  { path: '**', redirectTo: 'login' },
];
