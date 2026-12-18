import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { FootballService } from './football.service';

describe('FootballService', () => {
  const config = {
    get: jest.fn((key: string, def?: string) => {
      const values: Record<string, string> = {
        SPORTMONKS_API_TOKEN: '',
        SPORTMONKS_BASE_URL: 'https://api.sportmonks.com/v3/football',
      };
      return values[key] ?? def;
    }),
  } as unknown as ConfigService;

  let service: FootballService;

  beforeEach(() => {
    jest.restoreAllMocks();
    service = new FootballService(config);
  });

  it('returns fallback matches when no token is configured', async () => {
    const result = await service.getMatches();

    expect(result.source).toBe('fallback');
    expect(result.matches.length).toBeGreaterThan(0);
    expect(result.matches[0].homeTeam.name).toBeDefined();
    expect(result.matches[0].awayTeam.name).toBeDefined();
  });

  it('returns match detail by id', async () => {
    const match = await service.getMatchById(101);

    expect(match.id).toBe(101);
    expect(match.homeTeam.name).toContain('Real Madrid');
    expect(match.stats.length).toBeGreaterThan(0);
    expect(match.heatmap.points.length).toBeGreaterThan(0);
  });

  it('throws 404 when match does not exist', async () => {
    await service
      .getMatchById(999)
      .then(() => {
        throw new Error('expected NotFoundException');
      })
      .catch((error: unknown) => {
        expect(error).toBeInstanceOf(NotFoundException);
      });
  });

  it('returns mapped SportMonks match detail for unknown local id when token is active', async () => {
    const configWithToken = {
      get: jest.fn((key: string, def?: string) => {
        const values: Record<string, string> = {
          SPORTMONKS_API_TOKEN: 'test-token',
          SPORTMONKS_BASE_URL: 'https://api.sportmonks.com/v3/football',
        };
        return values[key] ?? def;
      }),
    } as unknown as ConfigService;
    const serviceWithToken = new FootballService(configWithToken);
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          id: 19158617,
          name: 'Team A vs Team B',
          starting_at: '2026-03-20 18:00:00',
          state: 'NS',
        },
      }),
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const match = await serviceWithToken.getMatchById(19158617);

    expect(match.source).toBe('sportmonks');
    expect(match.homeTeam.name).toBe('Team A');
    expect(match.awayTeam.name).toBe('Team B');
    expect(match.id).toBe(19158617);
  });

  it('throws 404 when token is active but SportMonks fixture is not found', async () => {
    const configWithToken = {
      get: jest.fn((key: string, def?: string) => {
        const values: Record<string, string> = {
          SPORTMONKS_API_TOKEN: 'test-token',
          SPORTMONKS_BASE_URL: 'https://api.sportmonks.com/v3/football',
        };
        return values[key] ?? def;
      }),
    } as unknown as ConfigService;
    const serviceWithToken = new FootballService(configWithToken);
    const fetchMock = jest.fn().mockResolvedValue({
      ok: false,
      json: async () => ({}),
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    await serviceWithToken
      .getMatchById(999999)
      .then(() => {
        throw new Error('expected NotFoundException');
      })
      .catch((error: unknown) => {
        expect(error).toBeInstanceOf(NotFoundException);
      });
  });

  it('returns teams and standings', async () => {
    const result = await service.getTeams();

    expect(result.source).toBe('fallback');
    expect(result.featured.length).toBeGreaterThan(0);
    expect(result.standings.length).toBeGreaterThan(0);
    expect(result.standings[0].position).toBe(1);
  });

  it('returns stats with xG table and leaders', async () => {
    const result = await service.getStats();

    expect(result.source).toBe('fallback');
    expect(result.advancedMetrics.length).toBeGreaterThan(0);
    expect(result.xgTable[0].xg).toBeDefined();
    expect(result.leaders[0].playerId).toBeDefined();
  });

  it('returns heatmap detail by player id', async () => {
    const result = await service.getHeatmapByPlayer(101);

    expect(result.source).toBe('fallback');
    expect(result.heatmap.playerName).toBe('Vinícius Jr.');
    expect(result.heatmap.zones.length).toBe(3);
  });

  it('throws 404 when heatmap player does not exist', async () => {
    await service
      .getHeatmapByPlayer(9999)
      .then(() => {
        throw new Error('expected NotFoundException');
      })
      .catch((error: unknown) => {
        expect(error).toBeInstanceOf(NotFoundException);
      });
  });
});
