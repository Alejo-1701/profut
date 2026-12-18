import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  FEATURED_TEAMS,
  HEATMAPS,
  MATCHES,
  MATCH_LIST,
  STANDINGS,
  STATS_FALLBACK,
} from './football-fallback.data';
import {
  HeatmapDetailResponse,
  HeatmapsResponse,
  MatchDetail,
  MatchListItem,
  StatsResponse,
  TeamsResponse,
} from './football.types';

type SportmonksResponse = {
  data?: Array<Record<string, unknown>> | Record<string, unknown>;
};

@Injectable()
export class FootballService {
  private readonly token: string;
  private readonly baseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.token = this.config.get<string>('SPORTMONKS_API_TOKEN', '').trim();
    this.baseUrl = this.config
      .get<string>('SPORTMONKS_BASE_URL', 'https://api.sportmonks.com/v3/football')
      .replace(/\/$/, '');
  }

  private hasToken(): boolean {
    return this.token.length > 0;
  }

  private async fetchSportmonks(path: string): Promise<SportmonksResponse | null> {
    if (!this.hasToken()) return null;
    try {
      const separator = path.includes('?') ? '&' : '?';
      const url = `${this.baseUrl}${path}${separator}api_token=${encodeURIComponent(this.token)}`;
      const fetchFn = (globalThis as unknown as { fetch: (input: string, init?: unknown) => Promise<{ ok: boolean; json: () => Promise<unknown> }> }).fetch;
      const res = await fetchFn(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) return null;
      return (await res.json()) as SportmonksResponse;
    } catch {
      return null;
    }
  }

  async getMatches(): Promise<{ source: 'sportmonks' | 'fallback'; matches: MatchListItem[] }> {
    const remote = await this.fetchSportmonks('/fixtures?per_page=10');
    if (remote?.data && Array.isArray(remote.data) && remote.data.length > 0) {
      const mapped = this.mapFixturesToMatches(remote.data);
      if (mapped.length > 0) {
        return { source: 'sportmonks', matches: mapped };
      }
    }
    return { source: 'fallback', matches: MATCH_LIST };
  }

  async getMatchById(id: number): Promise<MatchDetail> {
    const local = MATCHES.find((m) => m.id === id);
    if (local) {
      if (this.hasToken()) {
        const remote = await this.fetchSportmonks(`/fixtures/${id}`);
        if (remote?.data) {
          return { ...local, source: 'sportmonks' };
        }
      }
      return local;
    }

    if (this.hasToken()) {
      const remote = await this.fetchSportmonks(`/fixtures/${id}`);
      const fixture = this.extractFixture(remote?.data);
      if (fixture) {
        return this.mapFixtureToMatchDetail(id, fixture);
      }
    }

    throw new NotFoundException('Match not found');
  }

  async getTeams(): Promise<TeamsResponse> {
    const remote = await this.fetchSportmonks('/teams?per_page=10');
    if (remote?.data && Array.isArray(remote.data) && remote.data.length > 0) {
      const featured = this.mapTeams(remote.data);
      if (featured.length > 0) {
        return { source: 'sportmonks', featured, standings: STANDINGS };
      }
    }
    return { source: 'fallback', featured: FEATURED_TEAMS, standings: STANDINGS };
  }

  async getStats(): Promise<StatsResponse> {
    // Advanced metrics (xG/PPDA/heat zones) use fallback unless a dedicated advanced feed is configured.
    if (this.hasToken()) {
      const remote = await this.fetchSportmonks('/leagues?per_page=1');
      if (remote?.data) {
        return { ...STATS_FALLBACK, source: 'fallback' };
      }
    }
    return STATS_FALLBACK;
  }

  async getHeatmaps(): Promise<HeatmapsResponse> {
    return {
      source: 'fallback',
      players: HEATMAPS.map((h) => ({
        playerId: h.playerId,
        playerName: h.playerName,
        teamId: h.teamId,
        teamName: h.teamName,
        position: h.position,
        xg: h.xg,
        touches: h.zones.reduce((sum, z) => sum + z.touches, 0),
      })),
    };
  }

  async getHeatmapByPlayer(playerId: number): Promise<HeatmapDetailResponse> {
    const heatmap = HEATMAPS.find((h) => h.playerId === playerId);
    if (!heatmap) {
      throw new NotFoundException('Heatmap not found');
    }
    return { source: 'fallback', heatmap };
  }

  private extractFixture(
    data: Array<Record<string, unknown>> | Record<string, unknown> | undefined,
  ): Record<string, unknown> | null {
    if (!data) return null;
    if (Array.isArray(data)) {
      const first = data[0];
      return first && typeof first === 'object' ? first : null;
    }
    return typeof data === 'object' ? data : null;
  }

  private mapFixtureToMatchDetail(
    id: number,
    fixture: Record<string, unknown>,
  ): MatchDetail {
    const template = MATCHES[0];
    const name = typeof fixture.name === 'string' ? fixture.name : `Fixture ${id}`;
    const [homeName, awayName] = name.includes(' vs ')
      ? name.split(' vs ').map((part) => part.trim())
      : [name, 'Rival'];
    const startingAt = typeof fixture.starting_at === 'string' ? fixture.starting_at : '';
    const date = startingAt.length >= 10 ? startingAt.slice(0, 10) : template.date;
    const time = startingAt.length >= 16 ? startingAt.slice(11, 16) : template.time;
    const status = typeof fixture.state === 'string' ? fixture.state : template.status;
    const venue =
      typeof fixture.venue_name === 'string' && fixture.venue_name.length > 0
        ? fixture.venue_name
        : template.venue;
    const competition =
      typeof fixture.league_name === 'string' && fixture.league_name.length > 0
        ? fixture.league_name
        : 'SportMonks Fixture';

    return {
      ...template,
      id,
      source: 'sportmonks',
      status,
      venue,
      date,
      time,
      competition,
      homeTeam: {
        ...template.homeTeam,
        id: id * 10 + 1,
        name: homeName || 'Home',
        shortName: (homeName || 'HOM').slice(0, 3).toUpperCase(),
        crest: (homeName || 'HOM').slice(0, 3).toUpperCase(),
      },
      awayTeam: {
        ...template.awayTeam,
        id: id * 10 + 2,
        name: awayName || 'Away',
        shortName: (awayName || 'AWY').slice(0, 3).toUpperCase(),
        crest: (awayName || 'AWY').slice(0, 3).toUpperCase(),
      },
      homeScore: 0,
      awayScore: 0,
      homeXg: 0,
      awayXg: 0,
      stats: template.stats.map((stat) => ({ ...stat })),
      keyPlayers: template.keyPlayers.map((player) => ({ ...player })),
      tacticalNote: template.tacticalNote,
      heatmap: {
        ...template.heatmap,
        points: template.heatmap.points.map((point) => ({ ...point })),
        zones: template.heatmap.zones.map((zone) => ({ ...zone })),
      },
    };
  }

  private mapFixturesToMatches(
    data: Array<Record<string, unknown>>,
  ): MatchListItem[] {
    return data.slice(0, 10).flatMap((item, index) => {
      const name = typeof item.name === 'string' ? item.name : null;
      const id = typeof item.id === 'number' ? item.id : 1000 + index;
      if (!name) return [];
      const [homeName, awayName] = name.includes(' vs ')
        ? name.split(' vs ')
        : [name, 'Rival'];
      return [
        {
          id,
          competition: 'SportMonks Fixture',
          status: typeof item.state === 'string' ? item.state : 'Programado',
          date:
            typeof item.starting_at === 'string'
              ? item.starting_at.slice(0, 10)
              : '2026-01-01',
          time:
            typeof item.starting_at === 'string' && item.starting_at.length >= 16
              ? item.starting_at.slice(11, 16)
              : '00:00',
          venue: 'Estadio por confirmar',
          homeTeam: {
            id: id * 10 + 1,
            name: homeName.trim(),
            shortName: homeName.trim().slice(0, 3).toUpperCase(),
            crest: homeName.trim().slice(0, 3).toUpperCase(),
            color: '#93000B',
          },
          awayTeam: {
            id: id * 10 + 2,
            name: awayName.trim(),
            shortName: awayName.trim().slice(0, 3).toUpperCase(),
            crest: awayName.trim().slice(0, 3).toUpperCase(),
            color: '#006A63',
          },
          homeScore: 0,
          awayScore: 0,
          homeXg: 0,
          awayXg: 0,
        },
      ];
    });
  }

  private mapTeams(data: Array<Record<string, unknown>>) {
    return data.slice(0, 8).flatMap((item, index) => {
      const name = typeof item.name === 'string' ? item.name : null;
      const id = typeof item.id === 'number' ? item.id : index + 1;
      if (!name) return [];
      return [
        {
          id,
          name,
          shortName: name.slice(0, 3).toUpperCase(),
          crest: name.slice(0, 3).toUpperCase(),
          color: index % 2 === 0 ? '#93000B' : '#006A63',
          league: 'SportMonks',
          country: 'Internacional',
        },
      ];
    });
  }
}
