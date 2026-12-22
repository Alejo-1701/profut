import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  HeatmapDetailResponse,
  HeatmapsResponse,
  LeagueSummary,
  MatchDetail,
  MatchesResponse,
  PlayerDetailResponse,
  PlayersDirectoryResponse,
  StatsResponse,
  TeamMatchesResponse,
  TeamsResponse,
} from './football.models';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class FootballService {
  private readonly apiUrl = environment.apiUrl;

  constructor(private readonly http: HttpClient) {}

  getLeagues(): Observable<{ source: string; leagues: LeagueSummary[] }> {
    return this.http.get<{ source: string; leagues: LeagueSummary[] }>(
      `${this.apiUrl}/football/leagues`,
    );
  }

  getMatches(leagueId?: number): Observable<MatchesResponse> {
    const query = leagueId ? `?leagueId=${leagueId}` : '';
    return this.http.get<MatchesResponse>(`${this.apiUrl}/football/matches${query}`);
  }

  getMatch(id: number): Observable<MatchDetail> {
    return this.http.get<MatchDetail>(`${this.apiUrl}/football/matches/${id}`);
  }

  getTeams(leagueId?: number): Observable<TeamsResponse> {
    const query = leagueId ? `?leagueId=${leagueId}` : '';
    return this.http.get<TeamsResponse>(`${this.apiUrl}/football/teams${query}`);
  }

  getTeamMatches(teamId: number): Observable<TeamMatchesResponse> {
    return this.http.get<TeamMatchesResponse>(`${this.apiUrl}/football/teams/${teamId}/matches`);
  }

  getStats(leagueId?: number): Observable<StatsResponse> {
    const query = leagueId ? `?leagueId=${leagueId}` : '';
    return this.http.get<StatsResponse>(`${this.apiUrl}/football/stats${query}`);
  }

  getHeatmaps(matchId?: number): Observable<HeatmapsResponse> {
    const query = matchId ? `?matchId=${matchId}` : '';
    return this.http.get<HeatmapsResponse>(`${this.apiUrl}/football/heatmaps${query}`);
  }

  getHeatmap(playerId: number, matchId?: number): Observable<HeatmapDetailResponse> {
    const query = matchId ? `?matchId=${matchId}` : '';
    return this.http.get<HeatmapDetailResponse>(
      `${this.apiUrl}/football/heatmaps/${playerId}${query}`,
    );
  }

  getPlayers(params?: { q?: string; leagueId?: number; teamId?: number }): Observable<PlayersDirectoryResponse> {
    const search = new URLSearchParams();
    if (params?.q?.trim()) search.set('q', params.q.trim());
    if (typeof params?.leagueId === 'number') search.set('leagueId', String(params.leagueId));
    if (typeof params?.teamId === 'number') search.set('teamId', String(params.teamId));
    const query = search.toString();
    return this.http.get<PlayersDirectoryResponse>(
      `${this.apiUrl}/football/players${query ? `?${query}` : ''}`,
    );
  }

  getPlayer(playerId: number): Observable<PlayerDetailResponse> {
    return this.http.get<PlayerDetailResponse>(
      `${this.apiUrl}/football/players/${playerId}`,
    );
  }
}
