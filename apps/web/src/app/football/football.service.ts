import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import {
  HeatmapDetailResponse,
  HeatmapSummary,
  MatchDetail,
  MatchListItem,
  StatsResponse,
  TeamsResponse,
} from './football.models';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class FootballService {
  private readonly apiUrl = environment.apiUrl;

  constructor(private readonly http: HttpClient) {}

  getMatches(): Observable<{ source: string; matches: MatchListItem[] }> {
    return this.http.get<{ source: string; matches: MatchListItem[] }>(
      `${this.apiUrl}/football/matches`,
    );
  }

  getMatch(id: number): Observable<MatchDetail> {
    return this.http.get<MatchDetail>(`${this.apiUrl}/football/matches/${id}`);
  }

  getTeams(): Observable<TeamsResponse> {
    return this.http.get<TeamsResponse>(`${this.apiUrl}/football/teams`);
  }

  getStats(): Observable<StatsResponse> {
    return this.http.get<StatsResponse>(`${this.apiUrl}/football/stats`);
  }

  getHeatmaps(): Observable<{ source: string; players: HeatmapSummary[] }> {
    return this.http.get<{ source: string; players: HeatmapSummary[] }>(
      `${this.apiUrl}/football/heatmaps`,
    );
  }

  getHeatmap(playerId: number): Observable<HeatmapDetailResponse> {
    return this.http.get<HeatmapDetailResponse>(
      `${this.apiUrl}/football/heatmaps/${playerId}`,
    );
  }
}
