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
    expect(result.leagues.length).toBeGreaterThan(0);
    expect(result.matches.length).toBeGreaterThan(0);
    expect(result.matches[0].homeTeam.name).toBeDefined();
    expect(result.matches[0].awayTeam.name).toBeDefined();
  });

  it('returns all leagues and real fixture scores/league names from SportMonks when token is active', async () => {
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
    const fetchMock = jest.fn().mockImplementation(async (url: string) => {
      if (url.includes('/leagues?')) {
        return {
          ok: true,
          json: async () => ({
            data: [
              { id: 8, name: 'Premier League', short_code: 'UK PL', country: { name: 'England' }, currentseason: { id: 28083, name: '2026/2027' } },
              { id: 82, name: 'Bundesliga', short_code: 'BL', country: { name: 'Germany' }, currentseason: { id: 28321, name: '2026/2027' } },
            ],
          }),
        };
      }
      if (url.includes('/livescores/inplay')) {
        return { ok: true, json: async () => ({ data: [] }) };
      }
      if (url.includes('/fixtures/between/')) {
        return {
          ok: true,
          json: async () => ({
            data: [
              {
                id: 5001,
                name: 'Arsenal vs Chelsea',
                starting_at: '2026-12-18 20:00:00',
                league: { id: 8, name: 'Premier League' },
                state: { short_name: 'FT' },
                venue: { name: 'Emirates Stadium' },
                participants: [
                  { id: 19, name: 'Arsenal', short_code: 'ARS', image_path: 'https://cdn.sportmonks.com/teams/19.png', meta: { location: 'home' } },
                  { id: 18, name: 'Chelsea', short_code: 'CHE', image_path: 'https://cdn.sportmonks.com/teams/18.png', meta: { location: 'away' } },
                ],
                scores: [
                  { description: 'CURRENT', score: { participant: 'home', goals: 2 } },
                  { description: 'CURRENT', score: { participant: 'away', goals: 1 } },
                ],
              },
            ],
          }),
        };
      }
      return { ok: false, json: async () => ({}) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const result = await serviceWithToken.getMatches();

    expect(result.source).toBe('sportmonks');
    expect(result.leagues.map((l) => l.name)).toEqual(['Premier League', 'Bundesliga']);
    expect(result.matches[0].competition).toBe('Premier League');
    expect(result.matches[0].homeTeam.logoUrl).toBe('https://cdn.sportmonks.com/teams/19.png');
    expect(result.matches[0].awayTeam.logoUrl).toBe('https://cdn.sportmonks.com/teams/18.png');
    expect(result.matches[0].homeScore).toBe(2);
    expect(result.matches[0].awayScore).toBe(1);
    expect(result.matches[0].status).toBe('Finalizado');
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

  it('returns team profile and matches by team id', async () => {
    const result = await service.getTeamMatches(1);

    expect(result.source).toBe('fallback');
    expect(result.team.id).toBe(1);
    expect(result.team.name).toContain('Real Madrid');
    expect(result.matches.length).toBeGreaterThan(0);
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

  it('returns player full profile from SportMonks when token is active', async () => {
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
          id: 4817,
          display_name: 'Loris Karius',
          image_path: 'https://cdn.sportmonks.com/players/4817.png',
          date_of_birth: '1993-06-22',
          height: 189,
          weight: 87,
          nationality: { name: 'Germany' },
          position: { name: 'Goalkeeper' },
          metadata: [{ type: { developer_name: 'PREFERRED_FOOT' }, values: 'right' }],
          teams: [
            {
              start: '2025-01-14',
              end: '2028-06-30',
              jersey_number: 1,
              team: { id: 67, name: 'Schalke 04', image_path: 'https://cdn.sportmonks.com/teams/67.png' },
            },
          ],
          transfers: [
            {
              date: '2022-09-12',
              amount: null,
              type: { name: 'Transfer' },
              fromteam: { id: 8, name: 'Liverpool', image_path: 'https://cdn.sportmonks.com/teams/8.png' },
              toteam: { id: 20, name: 'Newcastle United', image_path: 'https://cdn.sportmonks.com/teams/20.png' },
            },
          ],
          trophies: [
            { trophy: { name: 'Runner-up' }, league: { name: 'Premier League' }, season: { name: '2018/2019' } },
          ],
          statistics: [
            {
              season_id: 28321,
              season: { name: '2026/2027', league: { name: 'Bundesliga' } },
              details: [
                { type: { developer_name: 'APPEARANCES', name: 'Appearances' }, value: { total: 10 } },
                { type: { developer_name: 'CLEANSHEET', name: 'Cleansheets' }, value: { total: 3 } },
              ],
            },
          ],
        },
      }),
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const result = await serviceWithToken.getPlayerById(4817);

    expect(result.source).toBe('sportmonks');
    expect(result.player.name).toBe('Loris Karius');
    expect(result.player.photoUrl).toBe('https://cdn.sportmonks.com/players/4817.png');
    expect(result.player.heightCm).toBe(189);
    expect(result.player.preferredFoot).toBe('Derecho');
    expect(result.player.contractEnd).toBe('2028-06-30');
    expect(result.player.teams.map((t) => t.name)).toContain('Liverpool');
    expect(result.player.transfers.length).toBe(1);
    expect(result.player.trophies.length).toBe(1);
    expect(result.player.careerSeasons[0].league).toBe('Bundesliga');
  });

  it('uses API-Football when API_FOOTBALL_KEY is configured and sorts priority leagues first', async () => {
    const configWithApiFootball = {
      get: jest.fn((key: string, def?: string) => {
        const values: Record<string, string> = {
          API_FOOTBALL_KEY: 'api-football-test-key',
          API_FOOTBALL_BASE_URL: 'https://v3.football.api-sports.io',
          SPORTMONKS_API_TOKEN: '',
        };
        return values[key] ?? def;
      }),
    } as unknown as ConfigService;
    const svc = new FootballService(configWithApiFootball);
    const fetchMock = jest.fn().mockImplementation(async (url: string) => {
      if (url.includes('/leagues?current=true')) {
        return {
          ok: true,
          json: async () => ({
            response: [
              {
                league: { id: 239, name: 'Primera A', logo: 'https://media.api-sports.io/football/leagues/239.png' },
                country: { name: 'Colombia' },
                seasons: [{ year: 2026, current: true }],
              },
              {
                league: { id: 2, name: 'UEFA Champions League', logo: 'https://media.api-sports.io/football/leagues/2.png' },
                country: { name: 'World' },
                seasons: [{ year: 2026, current: true }],
              },
            ],
          }),
        };
      }
      if (url.includes('/fixtures?date=')) {
        return {
          ok: true,
          json: async () => ({
            response: [
              {
                fixture: { id: 9001, date: '2026-12-18T20:00:00+00:00', status: { short: 'FT' }, venue: { name: 'Atanasio Girardot' } },
                league: { id: 239, name: 'Primera A' },
                teams: {
                  home: { id: 1137, name: 'Atlético Nacional', logo: 'https://media.api-sports.io/football/teams/1137.png' },
                  away: { id: 1125, name: 'Millonarios', logo: 'https://media.api-sports.io/football/teams/1125.png' },
                },
                goals: { home: 2, away: 1 },
              },
            ],
          }),
        };
      }
      return { ok: true, json: async () => ({ response: [] }) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const result = await svc.getMatches();

    expect(result.source).toBe('api-football');
    expect(result.leagues[0].name).toBe('UEFA Champions League');
    expect(result.leagues[1].name).toBe('Primera A');
    expect(result.matches[0].homeTeam.name).toBe('Atlético Nacional');
    expect(result.matches[0].homeTeam.logoUrl).toContain('1137.png');
    expect(result.matches[0].homeScore).toBe(2);
  });

  it('merges SportMonks + football-data.org in hybrid mode, deduplicates PL/BL1, and prioritizes over API-Football', async () => {
    const hybridConfig = {
      get: jest.fn((key: string, def?: string) => {
        const values: Record<string, string> = {
          SPORTMONKS_API_TOKEN: 'sm-token',
          SPORTMONKS_BASE_URL: 'https://api.sportmonks.com/v3/football',
          FOOTBALL_DATA_API_KEY: 'fd-token',
          FOOTBALL_DATA_BASE_URL: 'https://api.football-data.org/v4',
          API_FOOTBALL_KEY: 'should-not-be-called',
          API_FOOTBALL_BASE_URL: 'https://v3.football.api-sports.io',
        };
        return values[key] ?? def;
      }),
    } as unknown as ConfigService;

    const hybridSvc = new FootballService(hybridConfig);
    const fetchMock = jest.fn().mockImplementation(async (url: string) => {
      if (url.includes('api-sports.io')) {
        throw new Error('API-Football should not be called when SportMonks/Football-Data are configured');
      }
      if (url.includes('api.sportmonks.com') && url.includes('/leagues?')) {
        return {
          ok: true,
          json: async () => ({
            data: [
              { id: 8, name: 'Premier League', short_code: 'PL', country: { name: 'England' }, currentseason: { id: 28083, name: '2026/2027' } },
              { id: 82, name: 'Bundesliga', short_code: 'BL', country: { name: 'Germany' }, currentseason: { id: 28321, name: '2026/2027' } },
              { id: 513, name: 'Premiership Play-Offs', short_code: 'PO', country: { name: 'Scotland' }, currentseason: { id: 29000, name: '2026/2027' } },
            ],
          }),
        };
      }
      if (url.includes('api.sportmonks.com') && url.includes('/livescores/inplay')) {
        return { ok: true, json: async () => ({ data: [] }) };
      }
      if (url.includes('api.sportmonks.com') && url.includes('/fixtures/between/')) {
        return {
          ok: true,
          json: async () => ({
            data: [
              {
                id: 19400101,
                name: 'Arsenal vs Chelsea',
                starting_at: '2026-12-18 20:00:00',
                league: { id: 8, name: 'Premier League' },
                state: { short_name: 'FT' },
                venue: { name: 'Emirates Stadium' },
                participants: [
                  { id: 19, name: 'Arsenal', short_code: 'ARS', meta: { location: 'home' } },
                  { id: 18, name: 'Chelsea', short_code: 'CHE', meta: { location: 'away' } },
                ],
                scores: [
                  { description: 'CURRENT', score: { participant: 'home', goals: 2 } },
                  { description: 'CURRENT', score: { participant: 'away', goals: 0 } },
                ],
              },
            ],
          }),
        };
      }
      if (url.includes('api.football-data.org/v4/competitions') && !url.includes('/standings') && !url.includes('/matches') && !url.includes('/scorers')) {
        return {
          ok: true,
          json: async () => ({
            competitions: [
              { id: 2001, code: 'CL', name: 'UEFA Champions League', emblem: 'https://crests.football-data.org/CL.png', area: { name: 'Europe' }, currentSeason: { id: 1, startDate: '2026-09-08', endDate: '2027-01-27' } },
              { id: 2014, code: 'PD', name: 'Primera Division', emblem: 'https://crests.football-data.org/PD.png', area: { name: 'Spain' }, currentSeason: { id: 2, startDate: '2026-08-16', endDate: '2027-05-30' } },
              { id: 2021, code: 'PL', name: 'Premier League', emblem: 'https://crests.football-data.org/PL.png', area: { name: 'England' }, currentSeason: { id: 3, startDate: '2026-08-21', endDate: '2027-05-30' } },
            ],
          }),
        };
      }
      if (url.includes('api.football-data.org/v4/matches?dateFrom=')) {
        return {
          ok: true,
          json: async () => ({
            matches: [
              {
                id: 512345,
                utcDate: '2026-12-18T20:00:00Z',
                status: 'FINISHED',
                competition: { id: 2014, code: 'PD', name: 'Primera Division' },
                homeTeam: { id: 86, name: 'Real Madrid CF', shortName: 'Real Madrid', tla: 'RMA', crest: 'https://crests.football-data.org/86.png' },
                awayTeam: { id: 81, name: 'FC Barcelona', shortName: 'Barça', tla: 'FCB', crest: 'https://crests.football-data.org/81.png' },
                score: { fullTime: { home: 3, away: 1 } },
              },
              {
                id: 512346,
                utcDate: '2026-12-18T19:00:00Z',
                status: 'FINISHED',
                competition: { id: 2021, code: 'PL', name: 'Premier League' },
                homeTeam: { id: 57, name: 'Arsenal FC', shortName: 'Arsenal', tla: 'ARS' },
                awayTeam: { id: 61, name: 'Chelsea FC', shortName: 'Chelsea', tla: 'CHE' },
                score: { fullTime: { home: 2, away: 0 } },
              },
            ],
          }),
        };
      }
      if (url.includes('api.football-data.org/v4/competitions/PD/standings')) {
        return {
          ok: true,
          json: async () => ({
            standings: [
              {
                type: 'TOTAL',
                table: [
                  {
                    position: 1,
                    team: { id: 86, name: 'Real Madrid CF', shortName: 'Real Madrid', tla: 'RMA', crest: 'https://crests.football-data.org/86.png' },
                    playedGames: 17,
                    won: 13,
                    draw: 3,
                    lost: 1,
                    goalsFor: 38,
                    goalsAgainst: 12,
                    points: 42,
                    form: 'W,W,D,W,W',
                  },
                ],
              },
            ],
          }),
        };
      }
      if (url.includes('api.football-data.org/v4/competitions/PD/scorers')) {
        return {
          ok: true,
          json: async () => ({
            scorers: [
              {
                player: { id: 3210, name: 'Kylian Mbappé' },
                team: { id: 86, name: 'Real Madrid CF' },
                playedMatches: 16,
                goals: 15,
                assists: 4,
              },
            ],
          }),
        };
      }
      if (url.includes('api.football-data.org/v4/persons/3210')) {
        return {
          ok: true,
          json: async () => ({
            id: 3210,
            name: 'Kylian Mbappé',
            nationality: 'France',
            dateOfBirth: '1998-12-20',
            position: 'Centre-Forward',
            shirtNumber: 9,
            currentTeam: { id: 86, name: 'Real Madrid CF', crest: 'https://crests.football-data.org/86.png' },
          }),
        };
      }
      return { ok: false, json: async () => ({}) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    // 1. Merged matches & deduplicated leagues
    const matchesRes = await hybridSvc.getMatches();
    expect(matchesRes.source).toBe('hybrid');
    expect(matchesRes.leagues.some((l) => l.id === 2001 && l.name === 'UEFA Champions League')).toBe(true);
    expect(matchesRes.leagues.some((l) => l.id === 8 && l.name === 'Premier League')).toBe(true);
    expect(matchesRes.leagues.some((l) => l.id === 2021)).toBe(false); // Deduplicated in favor of SportMonks PL
    expect(matchesRes.leagues.some((l) => l.id === 513)).toBe(false); // Play-Offs filtered
    expect(matchesRes.matches.length).toBe(2); // 1 from SportMonks + 1 La Liga from football-data (PL excluded)
    expect(matchesRes.matches.some((m) => m.id === 900512345 && m.competition === 'La Liga')).toBe(true);

    // 2. La Liga standings & stats routed to football-data.org
    const statsRes = await hybridSvc.getStats(2014);
    expect(statsRes.source).toBe('football-data');
    expect(statsRes.selectedLeagueId).toBe(2014);
    expect(statsRes.leaders[0].playerName).toBe('Kylian Mbappé');
    expect(statsRes.leaders[0].playerId).toBe(900003210);

    // 3. Encoded player ID routed straight to football-data.org
    const playerRes = await hybridSvc.getPlayerById(900003210);
    expect(playerRes.source).toBe('football-data');
    expect(playerRes.player.name).toBe('Kylian Mbappé');
    expect(playerRes.player.currentTeam?.name).toBe('Real Madrid CF');
  });

  it('detects live SportMonks matches with short_name 1st/2nd and displays live minute', async () => {
    const smConfig = {
      get: jest.fn((key: string, def?: string) => {
        const values: Record<string, string> = {
          SPORTMONKS_API_TOKEN: 'sm-token',
          SPORTMONKS_BASE_URL: 'https://api.sportmonks.com/v3/football',
        };
        return values[key] ?? def;
      }),
    } as unknown as ConfigService;

    const svc = new FootballService(smConfig);
    const fetchMock = jest.fn().mockImplementation(async (url: string) => {
      if (url.includes('/leagues?')) {
        return {
          ok: true,
          json: async () => ({
            data: [{ id: 82, name: 'Bundesliga', short_code: 'BL', country: { name: 'Germany' } }],
          }),
        };
      }
      if (url.includes('/livescores/inplay')) {
        return {
          ok: true,
          json: async () => ({
            data: [
              {
                id: 19735080,
                name: 'FC Bayern München vs Werder Bremen',
                starting_at: '2026-12-18 19:30:00',
                league: { id: 82, name: 'Bundesliga' },
                state: { short_name: '2nd', state: 'INPLAY_2ND_HALF', developer_name: 'INPLAY_2ND_HALF' },
                periods: [
                  { ticking: false, minutes: 45, description: '1st-half' },
                  { ticking: true, minutes: 88, description: '2nd-half' },
                ],
                participants: [
                  { id: 503, name: 'FC Bayern München', short_code: 'FCB', meta: { location: 'home' } },
                  { id: 82, name: 'Werder Bremen', short_code: 'SVW', meta: { location: 'away' } },
                ],
                scores: [
                  { description: 'CURRENT', score: { participant: 'home', goals: 2 } },
                  { description: 'CURRENT', score: { participant: 'away', goals: 0 } },
                ],
              },
            ],
          }),
        };
      }
      return { ok: true, json: async () => ({ data: [] }) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const res = await svc.getMatches();
    expect(res.matches[0].status).toBe("En vivo · 88'");
    expect(res.matches[0].homeScore).toBe(2);
    expect(res.matches[0].awayScore).toBe(0);
  });

  it('builds match-specific position-aware heatmaps for all players in a selected match', async () => {
    const res = await service.getHeatmaps(101);

    expect(res.match?.id).toBe(101);
    expect(res.players.length).toBeGreaterThan(0);
    expect(res.heatmaps?.length).toBe(res.players.length);

    const first = res.players[0];
    const detail = await service.getHeatmapByPlayer(first.playerId, 101);
    expect(detail.heatmap.playerId).toBe(first.playerId);
    expect(detail.heatmap.points.length).toBeGreaterThanOrEqual(6);
    const totalPct = detail.heatmap.zones.reduce((sum, z) => sum + z.percent, 0);
    expect(totalPct).toBe(100);
  });

  it('returns hybrid player directory search results and dedupes by normalized name', async () => {
    const configAll = {
      get: jest.fn((key: string, def?: string) => {
        const values: Record<string, string> = {
          SPORTMONKS_API_TOKEN: 'sm-token',
          SPORTMONKS_BASE_URL: 'https://api.sportmonks.com/v3/football',
          FOOTBALL_DATA_API_KEY: 'fd-token',
          FOOTBALL_DATA_BASE_URL: 'https://api.football-data.org/v4',
          API_FOOTBALL_KEY: 'af-token',
          API_FOOTBALL_BASE_URL: 'https://v3.football.api-sports.io',
        };
        return values[key] ?? def;
      }),
    } as unknown as ConfigService;
    const svc = new FootballService(configAll);

    const fetchMock = jest.fn().mockImplementation(async (url: string) => {
      // SportMonks player search
      if (url.includes('api.sportmonks.com') && url.includes('/players/search/haaland')) {
        return {
          ok: true,
          json: async () => ({
            data: [
              {
                id: 5001,
                display_name: 'Erling Haaland',
                image_path: 'https://cdn.sportmonks.com/haaland.png',
                date_of_birth: '2000-07-21',
                position: { name: 'Attacker' },
                nationality: { name: 'Norway' },
                teams: [{ jersey_number: 9, team: { id: 9, name: 'Manchester City', image_path: 'mci.png' } }],
              },
            ],
          }),
        };
      }
      // Football-Data competitions/teams (cached squads search may fetch top leagues)
      if (url.includes('api.football-data.org') && url.includes('/competitions/PL/teams')) {
        return {
          ok: true,
          json: async () => ({
            teams: [
              {
                id: 65,
                name: 'Manchester City',
                crest: 'city.png',
                squad: [
                  { id: 825, name: 'Erling Haaland', position: 'Offence', dateOfBirth: '2000-07-21', nationality: 'Norway', shirtNumber: 9 },
                ],
              },
            ],
          }),
        };
      }
      if (url.includes('api.football-data.org') && url.includes('/competitions/PL/scorers')) {
        return { ok: true, json: async () => ({ scorers: [{ player: { id: 825 }, goals: 18, assists: 5, playedMatches: 20 }] }) };
      }
      if (url.includes('api.football-data.org') && url.includes('/competitions/')) {
        // other competition teams/scorers return empty
        if (url.includes('/teams')) return { ok: true, json: async () => ({ teams: [] }) };
        if (url.includes('/scorers')) return { ok: true, json: async () => ({ scorers: [] }) };
        return { ok: true, json: async () => ({ competitions: [] }) };
      }
      // API-Football player profile search
      if (url.includes('api-sports.io') && url.includes('/players/profiles?search=haaland')) {
        return {
          ok: true,
          json: async () => ({
            response: [
              { player: { id: 1100, firstname: 'Erling', lastname: 'Haaland', age: 25, nationality: 'Norway', photo: 'af-haaland.png' } },
            ],
          }),
        };
      }
      // SportMonks leagues (used by getLeagues inside directory)
      if (url.includes('api.sportmonks.com') && url.includes('/leagues?')) {
        return { ok: true, json: async () => ({ data: [{ id: 8, name: 'Premier League', short_code: 'PL', country: { name: 'England' } }] }) };
      }
      // Football-Data leagues list
      if (url.includes('api.football-data.org') && url.endsWith('/competitions')) {
        return { ok: true, json: async () => ({ competitions: [] }) };
      }
      return { ok: true, json: async () => ({ data: [], response: [] }) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const result = await svc.getPlayersDirectory({ q: 'haaland' });

    expect(result.query).toBe('haaland');
    expect(result.players.length).toBeGreaterThan(0);
    // Deduped: only one Haaland
    const haalandEntries = result.players.filter((p) => p.name.toLowerCase().includes('haaland'));
    expect(haalandEntries.length).toBe(1);
    // Richest record should keep SportMonks identity but merge football-data stats/photo/team
    const haaland = haalandEntries[0];
    expect(haaland.name).toBe('Erling Haaland');
    expect(haaland.photoUrl).toBeTruthy();
    expect(haaland.teamName).toContain('Manchester');
    expect(['hybrid', 'sportmonks']).toContain(result.source);
  });

  it('returns league player directory explorer from football-data squads', async () => {
    const configFd = {
      get: jest.fn((key: string, def?: string) => {
        const values: Record<string, string> = {
          FOOTBALL_DATA_API_KEY: 'fd-token',
          FOOTBALL_DATA_BASE_URL: 'https://api.football-data.org/v4',
          SPORTMONKS_API_TOKEN: '',
          API_FOOTBALL_KEY: '',
        };
        return values[key] ?? def;
      }),
    } as unknown as ConfigService;
    const svc = new FootballService(configFd);

    const fetchMock = jest.fn().mockImplementation(async (url: string) => {
      if (url.includes('/competitions/PL/teams')) {
        return {
          ok: true,
          json: async () => ({
            teams: [
              {
                id: 57,
                name: 'Arsenal FC',
                crest: 'ars.png',
                squad: [
                  { id: 1, name: 'Bukayo Saka', position: 'Right Winger', nationality: 'England', dateOfBirth: '2001-09-05', shirtNumber: 7 },
                  { id: 2, name: 'Declan Rice', position: 'Defensive Midfield', nationality: 'England', dateOfBirth: '1999-01-14', shirtNumber: 41 },
                ],
              },
            ],
          }),
        };
      }
      if (url.includes('/competitions/PL/scorers')) {
        return { ok: true, json: async () => ({ scorers: [{ player: { id: 1 }, goals: 10, assists: 7, playedMatches: 22 }] }) };
      }
      if (url.includes('/competitions') && !url.includes('/teams') && !url.includes('/scorers') && !url.includes('/matches')) {
        return {
          ok: true,
          json: async () => ({
            competitions: [
              { id: 2021, code: 'PL', name: 'Premier League', emblem: 'pl.png', area: { name: 'England' }, currentSeason: { startDate: '2025-08-01', endDate: '2026-05-31' } },
            ],
          }),
        };
      }
      return { ok: true, json: async () => ({}) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const result = await svc.getPlayersDirectory({ leagueId: 2021 });

    expect(result.source).toBe('football-data');
    expect(result.selectedLeagueId).toBe(2021);
    expect(result.teams[0].name).toBe('Arsenal FC');
    expect(result.players.length).toBe(2);
    expect(result.players[0].name).toBe('Bukayo Saka'); // scorer first
    expect(result.players[0].goals).toBe(10);
  });

  it('routes API-Football namespaced player ids and falls back to profile endpoint', async () => {
    const configAf = {
      get: jest.fn((key: string, def?: string) => {
        const values: Record<string, string> = {
          API_FOOTBALL_KEY: 'af-token',
          API_FOOTBALL_BASE_URL: 'https://v3.football.api-sports.io',
          SPORTMONKS_API_TOKEN: '',
          FOOTBALL_DATA_API_KEY: '',
        };
        return values[key] ?? def;
      }),
    } as unknown as ConfigService;
    const svc = new FootballService(configAf);

    const fetchMock = jest.fn().mockImplementation(async (url: string) => {
      if (url.includes('/players?id=1100')) {
        // season-limited / no record
        return { ok: true, json: async () => ({ response: [], errors: { plan: 'Free plans do not have access to this season, try from 2021 to 2023.' } }) };
      }
      if (url.includes('/players/profiles?player=1100')) {
        return {
          ok: true,
          json: async () => ({
            response: [
              {
                player: {
                  id: 1100,
                  firstname: 'Erling',
                  lastname: 'Haaland',
                  age: 25,
                  birth: { date: '2000-07-21' },
                  nationality: 'Norway',
                  height: '194 cm',
                  weight: '88 kg',
                  photo: 'https://media.api-sports.io/football/players/1100.png',
                },
              },
            ],
          }),
        };
      }
      if (url.includes('/transfers?player=1100')) {
        return { ok: true, json: async () => ({ response: [] }) };
      }
      if (url.includes('/trophies?player=1100')) {
        return { ok: true, json: async () => ({ response: [] }) };
      }
      return { ok: true, json: async () => ({ response: [] }) };
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    const result = await svc.getPlayerById(800001100);

    expect(result.source).toBe('api-football');
    expect(result.player.id).toBe(800001100);
    expect(result.player.name).toContain('Haaland');
    expect(result.player.photoUrl).toContain('1100.png');
    expect(result.player.nationality).toBe('Norway');
  });
});
