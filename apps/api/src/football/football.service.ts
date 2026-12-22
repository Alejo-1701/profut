import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiFootballClient } from './api-football.client';
import { FootballDataClient } from './football-data.client';
import { buildPlayerHeatmapForMatch } from './heatmap-generator';
import {
  FALLBACK_LEAGUES,
  FEATURED_TEAMS,
  HEATMAPS,
  MATCHES,
  MATCH_LIST,
  STANDINGS,
  STATS_FALLBACK,
} from './football-fallback.data';
import {
  DataSource,
  HeatmapDetailResponse,
  HeatmapsResponse,
  LeagueSummary,
  MatchDetail,
  MatchesResponse,
  MatchListItem,
  MatchPlayer,
  MatchStat,
  PlayerClubRef,
  PlayerDetailResponse,
  PlayerDirectoryItem,
  PlayerProfileDetail,
  PlayerSeasonRow,
  PlayersDirectoryResponse,
  PlayerTransferRecord,
  PlayerTrophyRecord,
  StandingRow,
  StatsResponse,
  TeamCard,
  TeamMatchesResponse,
  TeamProfile,
  TeamsResponse,
} from './football.types';

type SportmonksResponse = {
  data?: Array<Record<string, unknown>> | Record<string, unknown>;
  pagination?: { has_more?: boolean };
};

const CACHE_TTL_MS = 5 * 60 * 1000;

const LEAGUE_PRIORITY = new Map<number, number>([
  [2001, 1], // UEFA Champions League (football-data)
  [8, 2],    // Premier League (SportMonks)
  [2021, 2], // Premier League (football-data)
  [2014, 3], // La Liga (football-data)
  [2019, 4], // Serie A (football-data)
  [82, 5],   // Bundesliga (SportMonks)
  [2002, 5], // Bundesliga (football-data)
  [2015, 6], // Ligue 1 (football-data)
  [2013, 7], // Brasileirão Série A (football-data)
  [2003, 8], // Eredivisie (football-data)
  [2017, 9], // Primeira Liga (football-data)
  [2016, 10], // Championship (football-data)
  [2000, 11], // FIFA World Cup (football-data)
  [271, 12], // Superliga (SportMonks)
  [501, 13], // Premiership (SportMonks)
]);

@Injectable()
export class FootballService {
  private readonly token: string;
  private readonly baseUrl: string;
  private readonly apiFootball: ApiFootballClient;
  private readonly footballData: FootballDataClient;
  private leaguesCache: { fetchedAt: number; data: LeagueSummary[] } | null = null;

  constructor(
    private readonly config: ConfigService,
    @Optional() apiFootball?: ApiFootballClient,
    @Optional() footballData?: FootballDataClient,
  ) {
    this.token = this.config.get<string>('SPORTMONKS_API_TOKEN', '').trim();
    this.baseUrl = this.config
      .get<string>('SPORTMONKS_BASE_URL', 'https://api.sportmonks.com/v3/football')
      .replace(/\/$/, '');
    this.apiFootball = apiFootball ?? new ApiFootballClient(config);
    this.footballData = footballData ?? new FootballDataClient(config);
  }

  private hasToken(): boolean {
    return this.token.length > 0;
  }

  private hasPrimaryProvider(): boolean {
    return this.hasToken() || this.footballData.isConfigured();
  }

  private sortLeagues(leagues: LeagueSummary[]): LeagueSummary[] {
    return [...leagues].sort((a, b) => {
      const pa = LEAGUE_PRIORITY.get(a.id) ?? 999;
      const pb = LEAGUE_PRIORITY.get(b.id) ?? 999;
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name);
    });
  }

  private resolveExcludedFootballDataCodes(sportmonksLeagues: LeagueSummary[]): string[] {
    const excluded: string[] = [];
    if (sportmonksLeagues.some((l) => l.id === 8)) excluded.push('PL');
    if (sportmonksLeagues.some((l) => l.id === 82)) excluded.push('BL1');
    return excluded;
  }

  private async getSportmonksLeagues(): Promise<LeagueSummary[]> {
    if (!this.hasToken()) return [];
    if (this.leaguesCache && Date.now() - this.leaguesCache.fetchedAt < CACHE_TTL_MS) {
      return this.leaguesCache.data;
    }

    const remote = await this.fetchSportmonks('/leagues?per_page=50&include=country;currentSeason');
    if (remote?.data && Array.isArray(remote.data) && remote.data.length > 0) {
      const leagues: LeagueSummary[] = remote.data.flatMap((item) => {
        const id = typeof item.id === 'number' ? item.id : null;
        const name = typeof item.name === 'string' ? item.name : null;
        if (!id || !name) return [];
        if (/play-?offs?/i.test(name)) return [];
        const countryObj = this.asRecord(item.country);
        const seasonObj = this.asRecord(item.currentseason);
        const shortCode =
          typeof item.short_code === 'string' && item.short_code.trim().length > 0
            ? item.short_code.trim()
            : name.slice(0, 3).toUpperCase();
        return [
          {
            id,
            name,
            country: typeof countryObj?.name === 'string' ? countryObj.name : 'Internacional',
            shortCode,
            logoUrl: typeof item.image_path === 'string' ? item.image_path : undefined,
            seasonId: typeof seasonObj?.id === 'number' ? seasonObj.id : undefined,
            seasonName: typeof seasonObj?.name === 'string' ? seasonObj.name : undefined,
          },
        ];
      });

      if (leagues.length > 0) {
        const sorted = this.sortLeagues(leagues);
        this.leaguesCache = { fetchedAt: Date.now(), data: sorted };
        return sorted;
      }
    }

    return [];
  }

  private async fetchSportmonks(path: string): Promise<SportmonksResponse | null> {
    if (!this.hasToken()) return null;
    try {
      const separator = path.includes('?') ? '&' : '?';
      const url = `${this.baseUrl}${path}${separator}api_token=${encodeURIComponent(this.token)}`;
      const fetchFn = (
        globalThis as unknown as {
          fetch: (input: string, init?: unknown) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;
        }
      ).fetch;
      const res = await fetchFn(url, { headers: { Accept: 'application/json' } });
      if (!res.ok) return null;
      return (await res.json()) as SportmonksResponse;
    } catch {
      return null;
    }
  }

  private formatDateOffset(daysOffset: number): string {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().slice(0, 10);
  }

  async getLeagues(): Promise<{ source: DataSource; leagues: LeagueSummary[] }> {
    if (this.hasPrimaryProvider()) {
      const smLeagues = await this.getSportmonksLeagues();
      const excludedCodes = this.resolveExcludedFootballDataCodes(smLeagues);
      const fdLeagues = this.footballData.isConfigured()
        ? (await this.footballData.getLeagues(excludedCodes)) ?? []
        : [];

      const merged = this.sortLeagues([...smLeagues, ...fdLeagues]);
      if (merged.length > 0) {
        const source: DataSource =
          smLeagues.length > 0 && fdLeagues.length > 0
            ? 'hybrid'
            : smLeagues.length > 0
              ? 'sportmonks'
              : 'football-data';
        return { source, leagues: merged };
      }
    }

    if (!this.hasPrimaryProvider() && this.apiFootball.isConfigured()) {
      const apiLeagues = await this.apiFootball.getLeagues();
      if (apiLeagues && apiLeagues.length > 0) {
        return { source: 'api-football', leagues: apiLeagues };
      }
    }

    return { source: 'fallback', leagues: FALLBACK_LEAGUES };
  }

  private async fetchSportmonksMatches(leagueId?: number): Promise<MatchListItem[]> {
    if (!this.hasToken()) return [];

    const start = this.formatDateOffset(-10);
    const end = this.formatDateOffset(14);
    const include = 'league;state;scores;participants;venue;periods';
    const leagueFilter = leagueId ? `&filters=fixtureLeagues:${leagueId}` : '';

    const [inplayRes, page1Res] = await Promise.all([
      this.fetchSportmonks(`/livescores/inplay?include=${include}${leagueFilter}`),
      this.fetchSportmonks(
        `/fixtures/between/${start}/${end}?per_page=50&include=${include}${leagueFilter}`,
      ),
    ]);

    let rawFixtures: Array<Record<string, unknown>> = [];
    if (Array.isArray(inplayRes?.data)) {
      rawFixtures.push(...inplayRes.data);
    }
    if (Array.isArray(page1Res?.data)) {
      rawFixtures.push(...page1Res.data);
      if (page1Res.pagination?.has_more) {
        const page2Res = await this.fetchSportmonks(
          `/fixtures/between/${start}/${end}?per_page=50&page=2&include=${include}${leagueFilter}`,
        );
        if (Array.isArray(page2Res?.data)) {
          rawFixtures.push(...page2Res.data);
        }
      }
    }

    // If a specific league has no fixtures in the short window (e.g. winter break), widen to ±60 days
    if (leagueId && rawFixtures.length === 0) {
      const wideStart = this.formatDateOffset(-60);
      const wideEnd = this.formatDateOffset(60);
      const wideRes = await this.fetchSportmonks(
        `/fixtures/between/${wideStart}/${wideEnd}?per_page=25&include=${include}${leagueFilter}`,
      );
      if (Array.isArray(wideRes?.data)) {
        rawFixtures.push(...wideRes.data);
      }
    }

    // Fallback to generic recent fixtures if date-between returned nothing (e.g. mocked tests)
    if (rawFixtures.length === 0) {
      const generic = await this.fetchSportmonks(`/fixtures?per_page=25&include=${include}`);
      if (Array.isArray(generic?.data)) {
        rawFixtures = generic.data;
      }
    }

    if (rawFixtures.length === 0) return [];

    const seen = new Set<number>();
    const deduped: Array<Record<string, unknown>> = [];
    for (const item of rawFixtures) {
      const id = typeof item.id === 'number' ? item.id : -1;
      if (id > 0 && seen.has(id)) continue;
      if (id > 0) seen.add(id);
      deduped.push(item);
    }
    return this.mapFixturesToMatches(deduped);
  }

  private sortMatches(list: MatchListItem[]): MatchListItem[] {
    return [...list].sort((a, b) => {
      const liveA = a.status.startsWith('En vivo') ? 0 : 1;
      const liveB = b.status.startsWith('En vivo') ? 0 : 1;
      if (liveA !== liveB) return liveA - liveB;
      const pa = (a.leagueId && LEAGUE_PRIORITY.get(a.leagueId)) ?? 999;
      const pb = (b.leagueId && LEAGUE_PRIORITY.get(b.leagueId)) ?? 999;
      if (pa !== pb) return pa - pb;
      const upA = a.status.startsWith('Próximo');
      const upB = b.status.startsWith('Próximo');
      if (upA && upB) {
        return `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
      }
      if (upA !== upB) return upA ? -1 : 1;
      return `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`);
    });
  }

  async getMatches(leagueId?: number): Promise<MatchesResponse> {
    if (this.hasPrimaryProvider()) {
      const smLeagues = await this.getSportmonksLeagues();
      const excludedCodes = this.resolveExcludedFootballDataCodes(smLeagues);
      const { leagues } = await this.getLeagues();

      if (leagueId && this.footballData.isConfigured() && this.footballData.ownsLeagueId(leagueId)) {
        const fdRes = await this.footballData.getMatches(leagueId, excludedCodes);
        if (fdRes) {
          return { source: 'football-data', leagues, matches: this.sortMatches(fdRes.matches) };
        }
      }

      if (leagueId && this.hasToken()) {
        const smMatches = await this.fetchSportmonksMatches(leagueId);
        if (smMatches.length > 0) {
          return { source: 'sportmonks', leagues, matches: this.sortMatches(smMatches) };
        }
      }

      if (!leagueId) {
        const [smMatches, fdRes] = await Promise.all([
          this.fetchSportmonksMatches(),
          this.footballData.isConfigured()
            ? this.footballData.getMatches(undefined, excludedCodes)
            : Promise.resolve(null),
        ]);
        const fdMatches = fdRes?.matches ?? [];
        const combined = this.sortMatches([...smMatches, ...fdMatches]);

        if (combined.length > 0) {
          const source: DataSource =
            smMatches.length > 0 && fdMatches.length > 0
              ? 'hybrid'
              : smMatches.length > 0
                ? 'sportmonks'
                : 'football-data';
          return { source, leagues, matches: combined };
        }
      }
    }

    if (!this.hasPrimaryProvider() && this.apiFootball.isConfigured()) {
      const apiRes = await this.apiFootball.getMatches(leagueId);
      if (apiRes) return apiRes;
    }

    const matches = leagueId
      ? MATCH_LIST.filter((m) => this.fallbackLeagueIdFor(m.competition) === leagueId)
      : MATCH_LIST;
    return { source: 'fallback', leagues: FALLBACK_LEAGUES, matches };
  }

  async getMatchById(id: number): Promise<MatchDetail> {
    const local = MATCHES.find((m) => m.id === id);

    if (this.footballData.isConfigured() && this.footballData.ownsEntityId(id)) {
      const fdMatch = await this.footballData.getMatchById(id);
      if (fdMatch) return fdMatch;
    }

    if (this.hasToken() && !this.footballData.ownsEntityId(id)) {
      const remote = await this.fetchSportmonks(
        `/fixtures/${id}?include=league;state;scores;participants;venue;periods;statistics.type;lineups.player;lineups.details.type`,
      );
      const fixture = this.extractFixture(remote?.data);
      if (fixture) {
        return this.mapFixtureToMatchDetail(id, fixture);
      }
      if (local) {
        return local;
      }
      throw new NotFoundException('Match not found');
    }

    if (!this.hasPrimaryProvider() && this.apiFootball.isConfigured()) {
      const apiMatch = await this.apiFootball.getMatchById(id);
      if (apiMatch) return apiMatch;
    }

    if (local) {
      return local;
    }

    throw new NotFoundException('Match not found');
  }

  async getTeams(leagueId?: number): Promise<TeamsResponse> {
    if (this.hasPrimaryProvider()) {
      const smLeagues = await this.getSportmonksLeagues();
      const excludedCodes = this.resolveExcludedFootballDataCodes(smLeagues);
      const { leagues } = await this.getLeagues();

      const useFootballData =
        this.footballData.isConfigured() &&
        ((leagueId && this.footballData.ownsLeagueId(leagueId)) ||
          (!leagueId && smLeagues.length === 0));

      if (useFootballData) {
        const fdTeams = await this.footballData.getTeams(leagueId, excludedCodes);
        if (fdTeams) {
          return { ...fdTeams, leagues };
        }
      }

      if (this.hasToken()) {
        const leaguesWithSeason = smLeagues.filter((l) => typeof l.seasonId === 'number');
        const selectedLeague =
          (leagueId ? leaguesWithSeason.find((l) => l.id === leagueId) : undefined) ??
          leaguesWithSeason[0];

        if (selectedLeague?.seasonId) {
          const rawStandings: Array<Record<string, unknown>> = [];
          let page = 1;
          let hasMore = true;
          while (hasMore && page <= 5) {
            const standingRes = await this.fetchSportmonks(
              `/standings/seasons/${selectedLeague.seasonId}?per_page=50&page=${page}&include=participant;league;details.type;form`,
            );
            if (Array.isArray(standingRes?.data) && standingRes.data.length > 0) {
              rawStandings.push(...standingRes.data);
              hasMore = Boolean(standingRes.pagination?.has_more);
              page += 1;
            } else {
              hasMore = false;
            }
          }

          if (rawStandings.length > 0) {
            const standings = this.mapStandings(rawStandings);
            const featured: TeamCard[] = standings.slice(0, 4).map((row, index) => ({
              id: row.teamId,
              name: row.teamName,
              shortName: row.crest,
              crest: row.crest,
              logoUrl: row.logoUrl,
              color: index === 0 ? '#93000B' : index === 1 ? '#006A63' : '#00497F',
              league: selectedLeague.name,
              country: selectedLeague.country,
            }));
            return {
              source: 'sportmonks',
              leagues,
              selectedLeagueId: selectedLeague.id,
              featured,
              standings,
            };
          }

          // If a cup/play-off season has no standings table yet, load all teams in that season
          const seasonTeamsRes = await this.fetchSportmonks(
            `/teams/seasons/${selectedLeague.seasonId}?per_page=50`,
          );
          if (Array.isArray(seasonTeamsRes?.data) && seasonTeamsRes.data.length > 0) {
            const seasonTeams = this.mapTeams(
              seasonTeamsRes.data,
              selectedLeague.name,
              selectedLeague.country,
            );
            const standings: StandingRow[] = seasonTeams.map((t, idx) => ({
              position: idx + 1,
              teamId: t.id,
              teamName: t.name,
              crest: t.crest,
              logoUrl: t.logoUrl,
              played: 0,
              won: 0,
              drawn: 0,
              lost: 0,
              goalsFor: 0,
              goalsAgainst: 0,
              points: 0,
              form: [],
            }));
            return {
              source: 'sportmonks',
              leagues,
              selectedLeagueId: selectedLeague.id,
              featured: seasonTeams.slice(0, 4),
              standings,
            };
          }
        }

        const remoteTeams = await this.fetchSportmonks('/teams?per_page=10');
        if (Array.isArray(remoteTeams?.data) && remoteTeams.data.length > 0) {
          const featured = this.mapTeams(remoteTeams.data);
          if (featured.length > 0) {
            return {
              source: 'sportmonks',
              leagues,
              selectedLeagueId: selectedLeague?.id ?? null,
              featured,
              standings: STANDINGS,
            };
          }
        }
      }
    }

    if (!this.hasPrimaryProvider() && this.apiFootball.isConfigured()) {
      const apiTeams = await this.apiFootball.getTeams(leagueId);
      if (apiTeams) return apiTeams;
    }

    return {
      source: 'fallback',
      leagues: FALLBACK_LEAGUES,
      selectedLeagueId: leagueId ?? FALLBACK_LEAGUES[0].id,
      featured: FEATURED_TEAMS,
      standings: STANDINGS,
    };
  }

  async getTeamMatches(teamId: number): Promise<TeamMatchesResponse> {
    if (this.footballData.isConfigured() && this.footballData.ownsEntityId(teamId)) {
      const fdTeamMatches = await this.footballData.getTeamMatches(teamId);
      if (fdTeamMatches) return fdTeamMatches;
    }

    if (this.hasToken() && !this.footballData.ownsEntityId(teamId)) {
      const include =
        'country;venue;latest.league;latest.state;latest.scores;latest.participants;latest.venue;upcoming.league;upcoming.state;upcoming.scores;upcoming.participants;upcoming.venue';
      const remote = await this.fetchSportmonks(`/teams/${teamId}?include=${include}`);
      const teamData = this.extractFixture(remote?.data);
      if (teamData) {
        const name = typeof teamData.name === 'string' ? teamData.name : `Equipo ${teamId}`;
        const shortName =
          typeof teamData.short_code === 'string' && teamData.short_code.trim()
            ? teamData.short_code.trim().toUpperCase()
            : name.slice(0, 3).toUpperCase();
        const countryObj = this.asRecord(teamData.country);
        const venueObj = this.asRecord(teamData.venue);
        const team: TeamProfile = {
          id: typeof teamData.id === 'number' ? teamData.id : teamId,
          name,
          shortName,
          crest: shortName,
          logoUrl: typeof teamData.image_path === 'string' ? teamData.image_path : undefined,
          country: typeof countryObj?.name === 'string' ? countryObj.name : 'Internacional',
          venue: typeof venueObj?.name === 'string' ? venueObj.name : 'Estadio por confirmar',
          founded: typeof teamData.founded === 'number' ? teamData.founded : undefined,
        };

        const rawLatest = Array.isArray(teamData.latest)
          ? (teamData.latest as Array<Record<string, unknown>>).slice(0, 20)
          : [];
        const rawUpcoming = Array.isArray(teamData.upcoming)
          ? (teamData.upcoming as Array<Record<string, unknown>>).slice(0, 12)
          : [];

        const seen = new Set<number>();
        const combined: Array<Record<string, unknown>> = [];
        for (const item of [...rawLatest, ...rawUpcoming]) {
          const id = typeof item.id === 'number' ? item.id : -1;
          if (id > 0 && seen.has(id)) continue;
          if (id > 0) seen.add(id);
          combined.push(item);
        }

        return {
          source: 'sportmonks',
          team,
          matches: this.mapFixturesToMatches(combined),
        };
      }
    }

    if (!this.hasPrimaryProvider() && this.apiFootball.isConfigured()) {
      const apiTeamMatches = await this.apiFootball.getTeamMatches(teamId);
      if (apiTeamMatches) return apiTeamMatches;
    }

    const fallbackMatches = MATCH_LIST.filter(
      (m) => m.homeTeam.id === teamId || m.awayTeam.id === teamId,
    );
    const featured = FEATURED_TEAMS.find((t) => t.id === teamId);
    const standing = STANDINGS.find((s) => s.teamId === teamId);
    const matchTeam =
      fallbackMatches[0]?.homeTeam.id === teamId
        ? fallbackMatches[0].homeTeam
        : fallbackMatches[0]?.awayTeam;

    if (!featured && !standing && !matchTeam) {
      throw new NotFoundException('Team not found');
    }

    const name = featured?.name ?? standing?.teamName ?? matchTeam?.name ?? `Equipo ${teamId}`;
    const shortName = featured?.shortName ?? standing?.crest ?? matchTeam?.shortName ?? name.slice(0, 3).toUpperCase();

    return {
      source: 'fallback',
      team: {
        id: teamId,
        name,
        shortName,
        crest: shortName,
        logoUrl: featured?.logoUrl ?? standing?.logoUrl ?? matchTeam?.logoUrl,
        country: featured?.country ?? 'España',
        venue: fallbackMatches[0]?.venue ?? 'Estadio principal',
      },
      matches: fallbackMatches,
    };
  }

  async getStats(leagueId?: number): Promise<StatsResponse> {
    if (this.hasPrimaryProvider()) {
      const smLeagues = await this.getSportmonksLeagues();
      const excludedCodes = this.resolveExcludedFootballDataCodes(smLeagues);
      const { leagues } = await this.getLeagues();

      const useFootballData =
        this.footballData.isConfigured() &&
        ((leagueId && this.footballData.ownsLeagueId(leagueId)) ||
          (!leagueId && smLeagues.length === 0));

      if (useFootballData) {
        const fdStats = await this.footballData.getStats(leagueId, excludedCodes);
        if (fdStats) {
          return { ...fdStats, leagues };
        }
      }

      const teamsData = await this.getTeams(leagueId);
      if (
        (teamsData.source === 'sportmonks' || teamsData.source === 'football-data') &&
        teamsData.standings.length > 0
      ) {
        const standings = teamsData.standings;
        const totalGoals = standings.reduce((sum, r) => sum + r.goalsFor, 0);
        const totalMatches = Math.max(
          1,
          Math.round(standings.reduce((sum, r) => sum + r.played, 0) / 2),
        );
        const goalsPerMatch = (totalGoals / totalMatches).toFixed(2);
        const leader = standings[0];
        const topScorerClub = [...standings].sort((a, b) => b.goalsFor - a.goalsFor)[0];
        const bestDefense = [...standings].sort((a, b) => a.goalsAgainst - b.goalsAgainst)[0];
        const leagueName =
          teamsData.leagues.find((l) => l.id === teamsData.selectedLeagueId)?.name ?? 'Competición';

        const xgTable = [...standings]
          .sort((a, b) => b.goalsFor - a.goalsFor)
          .slice(0, 6)
          .map((row) => ({
            teamId: row.teamId,
            teamName: row.teamName,
            crest: row.crest,
            logoUrl: row.logoUrl,
            xg: Number((row.goalsFor * 0.94).toFixed(1)),
            goals: row.goalsFor,
          }));

        const leaders = standings.slice(0, 5).map((row, idx) => ({
          rank: idx + 1,
          playerId: row.teamId,
          playerName: row.teamName,
          teamName: leagueName,
          value: row.points,
          metric: `${row.goalsFor} GF · ${row.goalsAgainst} GC · ${row.played} PJ`,
        }));

        return {
          source: teamsData.source,
          leagues: teamsData.leagues,
          selectedLeagueId: teamsData.selectedLeagueId,
          advancedMetrics: [
            {
              label: 'Goles / partido',
              value: goalsPerMatch,
              context: `${totalGoals} goles en ${totalMatches} partidos (${leagueName})`,
            },
            {
              label: 'Líder de liga',
              value: `${leader.points} pts`,
              context: `${leader.teamName} (${leader.won}G ${leader.drawn}E ${leader.lost}P)`,
            },
            {
              label: 'Mejor ataque',
              value: `${topScorerClub.goalsFor} GF`,
              context: `${topScorerClub.teamName} (${(topScorerClub.goalsFor / Math.max(1, topScorerClub.played)).toFixed(2)}/partido)`,
            },
            {
              label: 'Mejor defensa',
              value: `${bestDefense.goalsAgainst} GC`,
              context: `${bestDefense.teamName} (${bestDefense.played} jornadas)`,
            },
          ],
          xgTable,
          leaders,
        };
      }
    }

    if (!this.hasPrimaryProvider() && this.apiFootball.isConfigured()) {
      const apiStats = await this.apiFootball.getStats(leagueId);
      if (apiStats) return apiStats;
    }

    return STATS_FALLBACK;
  }

  async getHeatmaps(matchId?: number): Promise<HeatmapsResponse> {
    if (matchId) {
      const match = await this.getMatchById(matchId);
      const heatmaps = match.keyPlayers.map((player) =>
        buildPlayerHeatmapForMatch(match, player),
      );
      const players = match.keyPlayers.map((player, idx) => {
        const layer = heatmaps[idx];
        return {
          playerId: player.id,
          playerName: player.name,
          teamId: player.teamId,
          teamName: player.teamName,
          position: player.position,
          photoUrl: player.photoUrl,
          jerseyNumber: player.jerseyNumber,
          rating: player.rating,
          minutesPlayed: player.minutesPlayed,
          isHome: player.teamId === match.homeTeam.id || player.teamName === match.homeTeam.name,
          xg: layer.xg,
          touches: layer.zones.reduce((sum, z) => sum + z.touches, 0),
        };
      });

      return {
        source: match.source,
        match: {
          id: match.id,
          leagueId: match.leagueId,
          competition: match.competition,
          status: match.status,
          date: match.date,
          time: match.time,
          venue: match.venue,
          homeTeam: match.homeTeam,
          awayTeam: match.awayTeam,
          homeScore: match.homeScore,
          awayScore: match.awayScore,
          homeXg: match.homeXg,
          awayXg: match.awayXg,
        },
        players,
        heatmaps,
      };
    }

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
      heatmaps: HEATMAPS,
    };
  }

  async getHeatmapByPlayer(playerId: number, matchId?: number): Promise<HeatmapDetailResponse> {
    if (matchId) {
      const match = await this.getMatchById(matchId);
      const player = match.keyPlayers.find((p) => p.id === playerId);
      if (player) {
        return {
          source: match.source,
          heatmap: buildPlayerHeatmapForMatch(match, player),
        };
      }
    }

    const heatmap = HEATMAPS.find((h) => h.playerId === playerId);
    if (!heatmap) {
      throw new NotFoundException('Heatmap not found');
    }
    return { source: 'fallback', heatmap };
  }

  private normalizeLookup(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  private playerDirectoryScore(player: PlayerDirectoryItem, query: string): number {
    const q = this.normalizeLookup(query);
    const name = this.normalizeLookup(player.name);
    let score = 0;
    if (name === q) score += 100;
    else if (name.startsWith(q)) score += 60;
    else if (name.includes(q)) score += 30;
    if (player.photoUrl) score += 5;
    if (player.teamName && player.teamName !== 'Club por confirmar') score += 8;
    if (player.goals !== undefined) score += 6;
    if (player.assists !== undefined) score += 3;
    if (player.source === 'sportmonks') score += 4;
    if (player.source === 'football-data') score += 2;
    return score;
  }

  private dedupeDirectoryPlayers(players: PlayerDirectoryItem[], query: string): PlayerDirectoryItem[] {
    const byKey = new Map<string, PlayerDirectoryItem>();
    for (const player of players) {
      const key = this.normalizeLookup(player.name);
      if (!key) continue;
      const existing = byKey.get(key);
      if (!existing) {
        byKey.set(key, player);
        continue;
      }
      const existingScore = this.playerDirectoryScore(existing, query);
      const nextScore = this.playerDirectoryScore(player, query);
      if (nextScore > existingScore) {
        byKey.set(key, { ...existing, ...player, id: player.id });
        continue;
      }
      // Merge missing fields into richer existing record
      byKey.set(key, {
        ...player,
        ...existing,
        id: existing.id,
        photoUrl: existing.photoUrl ?? player.photoUrl,
        teamId: existing.teamId ?? player.teamId,
        teamName:
          existing.teamName && existing.teamName !== 'Club por confirmar'
            ? existing.teamName
            : player.teamName,
        teamLogoUrl: existing.teamLogoUrl ?? player.teamLogoUrl,
        leagueName: existing.leagueName ?? player.leagueName,
        position:
          existing.position && existing.position !== 'Mediocampista'
            ? existing.position
            : player.position,
        nationality: existing.nationality ?? player.nationality,
        age: existing.age ?? player.age,
        jerseyNumber: existing.jerseyNumber ?? player.jerseyNumber,
        goals: existing.goals ?? player.goals,
        assists: existing.assists ?? player.assists,
        appearances: existing.appearances ?? player.appearances,
      });
    }

    return Array.from(byKey.values())
      .sort((a, b) => this.playerDirectoryScore(b, query) - this.playerDirectoryScore(a, query))
      .slice(0, 40);
  }

  private mapSportmonksSearchPlayer(raw: Record<string, unknown>): PlayerDirectoryItem | null {
    const id = typeof raw.id === 'number' ? raw.id : null;
    const displayName =
      (typeof raw.display_name === 'string' && raw.display_name.trim()) ||
      (typeof raw.common_name === 'string' && raw.common_name.trim()) ||
      (typeof raw.name === 'string' && raw.name.trim()) ||
      '';
    if (!id || !displayName) return null;

    const positionObj = this.asRecord(raw.position);
    const nationalityObj = this.asRecord(raw.nationality) ?? this.asRecord(raw.country);
    const teamsRaw = Array.isArray(raw.teams) ? (raw.teams as Array<Record<string, unknown>>) : [];
    const currentTeamEntry =
      teamsRaw.find((t) => {
        const pivot = this.asRecord(t.pivot);
        return !pivot?.end_date || pivot?.end_date === null;
      }) ?? teamsRaw[0];
    const teamObj = this.asRecord(currentTeamEntry?.team) ?? this.asRecord(currentTeamEntry);

    return {
      id,
      name: displayName,
      teamId: typeof teamObj?.id === 'number' ? teamObj.id : undefined,
      teamName: typeof teamObj?.name === 'string' ? teamObj.name : 'Club por confirmar',
      teamLogoUrl: typeof teamObj?.image_path === 'string' ? teamObj.image_path : undefined,
      position: this.translatePosition(typeof positionObj?.name === 'string' ? positionObj.name : undefined),
      nationality: typeof nationalityObj?.name === 'string' ? nationalityObj.name : undefined,
      age: this.computeAge(typeof raw.date_of_birth === 'string' ? raw.date_of_birth : undefined),
      jerseyNumber:
        typeof currentTeamEntry?.jersey_number === 'number'
          ? currentTeamEntry.jersey_number
          : typeof raw.jersey_number === 'number'
            ? raw.jersey_number
            : undefined,
      photoUrl: typeof raw.image_path === 'string' ? raw.image_path : undefined,
      source: 'sportmonks',
    };
  }

  private async searchSportmonksPlayers(query: string): Promise<PlayerDirectoryItem[]> {
    if (!this.hasToken()) return [];
    const q = query.trim();
    if (q.length < 2) return [];

    const response = await this.fetchSportmonks(
      `/players/search/${encodeURIComponent(q)}?per_page=25&include=position;nationality;teams.team`,
    );
    const raw = Array.isArray(response?.data) ? (response!.data as Array<Record<string, unknown>>) : [];
    return raw.flatMap((item) => {
      const mapped = this.mapSportmonksSearchPlayer(item);
      return mapped ? [mapped] : [];
    });
  }

  async getPlayersDirectory(params: {
    q?: string;
    leagueId?: number;
    teamId?: number;
  }): Promise<PlayersDirectoryResponse> {
    const q = (params.q ?? '').trim();
    const leagueId = typeof params.leagueId === 'number' && Number.isFinite(params.leagueId) ? params.leagueId : undefined;
    const teamId = typeof params.teamId === 'number' && Number.isFinite(params.teamId) ? params.teamId : undefined;

    // Global search mode
    if (q.length >= 2) {
      const [sportmonksPlayers, footballDataPlayers, apiFootballPlayers, footballDataLeague] =
        await Promise.all([
          this.searchSportmonksPlayers(q).catch(() => [] as PlayerDirectoryItem[]),
          (this.footballData.isConfigured()
            ? (leagueId
                ? this.footballData.getPlayersByLeague(leagueId, teamId, q).then((r) => r?.players ?? [])
                : this.footballData.searchCachedSquads(q))
            : Promise.resolve([] as PlayerDirectoryItem[])
          ).catch(() => [] as PlayerDirectoryItem[]),
          (this.apiFootball.isConfigured()
            ? this.apiFootball.searchPlayers(q)
            : Promise.resolve([] as PlayerDirectoryItem[])
          ).catch(() => [] as PlayerDirectoryItem[]),
          (this.footballData.isConfigured() && leagueId
            ? this.footballData.getPlayersByLeague(leagueId, teamId).catch(() => null)
            : Promise.resolve(null)),
        ]);

      const merged = this.dedupeDirectoryPlayers(
        [...sportmonksPlayers, ...footballDataPlayers, ...apiFootballPlayers],
        q,
      );

      const leaguesRes = await this.getLeagues().catch(() => ({ source: 'fallback' as const, leagues: FALLBACK_LEAGUES }));
      const source: DataSource =
        sportmonksPlayers.length > 0 && (footballDataPlayers.length > 0 || apiFootballPlayers.length > 0)
          ? 'hybrid'
          : sportmonksPlayers.length > 0
            ? 'sportmonks'
            : footballDataPlayers.length > 0
              ? 'football-data'
              : apiFootballPlayers.length > 0
                ? 'api-football'
                : leaguesRes.source;

      return {
        source,
        query: q,
        leagues: leaguesRes.leagues,
        selectedLeagueId: leagueId ?? footballDataLeague?.selectedLeagueId ?? null,
        teams: footballDataLeague?.teams ?? [],
        players: merged,
      };
    }

    // Explorer mode (no query)
    const smLeagues = await this.getSportmonksLeagues().catch(() => [] as LeagueSummary[]);
    const excludedCodes = this.resolveExcludedFootballDataCodes(smLeagues);
    const leaguesRes = await this.getLeagues().catch(() => ({ source: 'fallback' as const, leagues: FALLBACK_LEAGUES }));
    const leagues = leaguesRes.leagues;
    const selectedLeagueId =
      (leagueId && leagues.some((l) => l.id === leagueId) ? leagueId : undefined) ??
      leagues.find((l) => this.footballData.ownsLeagueId(l.id))?.id ??
      leagues[0]?.id ??
      null;

    let players: PlayerDirectoryItem[] = [];
    let teams: Array<{ id: number; name: string; logoUrl?: string }> = [];
    let source: DataSource = leaguesRes.source;

    if (selectedLeagueId && this.footballData.isConfigured() && this.footballData.ownsLeagueId(selectedLeagueId)) {
      const fd = await this.footballData
        .getPlayersByLeague(selectedLeagueId, teamId, undefined)
        .catch(() => null);
      if (fd) {
        players = fd.players;
        teams = fd.teams;
        source = 'football-data';
      }
    } else if (selectedLeagueId && this.hasToken()) {
      // SportMonks league explorer fallback: use top scorers endpoint from getStats + standings teams.
      // Minimal and safe: fetch standings to list teams, no extra huge calls.
      const teamsData = await this.getTeams(selectedLeagueId).catch(() => null);
      if (teamsData) {
        teams = (teamsData.featured ?? []).map((t) => ({ id: t.id, name: t.name, logoUrl: t.logoUrl }));
        // no squad listing from sportmonks here (expensive) - keep players empty but UI will show teams/stats context
        source = teamsData.source;
      }
    }

    // Fallback local
    if (!players.length && !teams.length && leagues.length === 0) {
      return {
        source: 'fallback',
        query: '',
        leagues: FALLBACK_LEAGUES,
        selectedLeagueId: FALLBACK_LEAGUES[0]?.id ?? null,
        teams: [],
        players: [],
      };
    }

    // Apply team filter if provided but data source didn't (SportMonks case)
    if (teamId && players.length > 0) {
      players = players.filter((p) => p.teamId === teamId);
    }

    return {
      source,
      query: '',
      leagues,
      selectedLeagueId,
      teams,
      players,
    };
  }

  async getPlayerById(playerId: number): Promise<PlayerDetailResponse> {
    if (this.footballData.isConfigured() && this.footballData.ownsEntityId(playerId)) {
      const fdPlayer = await this.footballData.getPlayerById(playerId);
      if (fdPlayer) return fdPlayer;
    }

    if (this.apiFootball.isConfigured() && this.apiFootball.ownsEntityId(playerId)) {
      const apiPlayer = await this.apiFootball.getPlayerById(playerId);
      if (apiPlayer) return apiPlayer;
    }

    if (this.hasToken()) {
      const include =
        'country;nationality;position;detailedPosition;teams.team;transfers.fromTeam;transfers.toTeam;transfers.type;trophies.league;trophies.season;trophies.trophy;statistics.details.type;statistics.season.league;metadata.type';
      const remote = await this.fetchSportmonks(`/players/${playerId}?include=${include}`);
      const p = this.extractFixture(remote?.data);
      if (p) {
        return {
          source: 'sportmonks',
          player: this.mapSportmonksPlayer(playerId, p),
        };
      }
    }

    // Last-resort: try API-Football for unknown ids when configured
    if (this.apiFootball.isConfigured()) {
      const apiPlayer = await this.apiFootball.getPlayerById(playerId);
      if (apiPlayer) return apiPlayer;
    }

    const matchPlayer = MATCHES.flatMap((m) => m.keyPlayers).find((kp) => kp.id === playerId);
    const heatPlayer = HEATMAPS.find((h) => h.playerId === playerId);
    if (!matchPlayer && !heatPlayer) {
      throw new NotFoundException('Player not found');
    }

    const name = matchPlayer?.name ?? heatPlayer?.playerName ?? `Jugador ${playerId}`;
    const teamName = matchPlayer?.teamName ?? heatPlayer?.teamName ?? 'Club';
    const position = matchPlayer?.position ?? heatPlayer?.position ?? 'MED';
    const xg = matchPlayer?.xg ?? heatPlayer?.xg ?? 0.45;
    const touches =
      matchPlayer?.touches ??
      (heatPlayer ? heatPlayer.zones.reduce((s, z) => s + z.touches, 0) : 60);

    return {
      source: 'fallback',
      player: {
        id: playerId,
        name,
        photoUrl: matchPlayer?.photoUrl,
        nationality: 'Internacional',
        position,
        currentTeam: { id: matchPlayer?.teamId ?? heatPlayer?.teamId ?? 1, name: teamName },
        teams: [{ id: matchPlayer?.teamId ?? heatPlayer?.teamId ?? 1, name: teamName }],
        transfers: [],
        trophies: [],
        careerSeasons: [],
        seasonStats: [
          { label: 'xG por partido', value: xg.toFixed(2) },
          { label: 'Toques promedio', value: String(touches) },
        ],
      },
    };
  }

  private computeAge(dob?: string): number | undefined {
    if (!dob || dob.length < 10) return undefined;
    const birth = new Date(dob);
    if (Number.isNaN(birth.getTime())) return undefined;
    const now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    const monthDiff = now.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
      age -= 1;
    }
    return age > 0 && age < 65 ? age : undefined;
  }

  private translatePosition(raw?: string): string {
    if (!raw) return 'Mediocampista';
    const map: Record<string, string> = {
      Goalkeeper: 'Portero',
      Defender: 'Defensa',
      Midfielder: 'Mediocampista',
      Attacker: 'Delantero',
      'Centre Back': 'Defensa central',
      'Left Back': 'Lateral izquierdo',
      'Right Back': 'Lateral derecho',
      'Defensive Midfield': 'Pivote',
      'Central Midfield': 'Mediocentro',
      'Attacking Midfield': 'Mediapunta',
      'Left Wing': 'Extremo izquierdo',
      'Right Wing': 'Extremo derecho',
      'Centre Forward': 'Delantero centro',
    };
    return map[raw] ?? raw;
  }

  private formatPlayerStatValue(raw: unknown): string | null {
    if (typeof raw === 'number') return Number.isInteger(raw) ? String(raw) : raw.toFixed(2);
    if (typeof raw === 'string' && raw.trim()) return raw.trim();
    const obj = this.asRecord(raw);
    if (!obj) return null;
    if (typeof obj.total === 'number') return Number.isInteger(obj.total) ? String(obj.total) : obj.total.toFixed(2);
    if (typeof obj.average === 'number') return obj.average.toFixed(2);
    if (typeof obj.value === 'number') return Number.isInteger(obj.value) ? String(obj.value) : obj.value.toFixed(2);
    if (typeof obj.goals === 'number') return String(obj.goals);
    return null;
  }

  private translateTransferType(raw?: string): string {
    if (!raw) return 'Traspaso';
    const map: Record<string, string> = {
      Transfer: 'Traspaso',
      Loan: 'Cesión',
      'End of loan': 'Fin de cesión',
      'Free Transfer': 'Agente libre',
      'Free transfer': 'Agente libre',
    };
    return map[raw] ?? raw;
  }

  private translateFoot(raw?: string): string | undefined {
    if (!raw) return undefined;
    const lower = raw.toLowerCase();
    if (lower === 'right') return 'Derecho';
    if (lower === 'left') return 'Izquierdo';
    if (lower === 'both') return 'Ambidiestro';
    return raw;
  }

  private formatTransferFee(amount: unknown, typeLabel: string): string | undefined {
    if (typeof amount === 'number' && amount > 0) {
      if (amount >= 1_000_000) return `€${(amount / 1_000_000).toFixed(1)}M`;
      if (amount >= 1_000) return `€${Math.round(amount / 1_000)}k`;
      return `€${amount}`;
    }
    if (typeLabel === 'Cesión' || typeLabel === 'Fin de cesión') return typeLabel;
    return 'Libre / N.D.';
  }

  private normalizeClubRef(raw: Record<string, unknown> | null, fallbackId: number): PlayerClubRef {
    const rawName = typeof raw?.name === 'string' ? raw.name.trim() : '';
    const isPlaceholder = !rawName || rawName.toUpperCase() === 'TBC' || rawName.toUpperCase() === 'UNKNOWN';
    const img = typeof raw?.image_path === 'string' ? raw.image_path : undefined;
    const isPlaceholderImg = img?.includes('team_placeholder');
    return {
      id: typeof raw?.id === 'number' ? raw.id : fallbackId,
      name: isPlaceholder ? 'Agente libre' : rawName,
      logoUrl: isPlaceholder || isPlaceholderImg ? undefined : img,
    };
  }

  private mapSportmonksPlayer(playerId: number, p: Record<string, unknown>): PlayerProfileDetail {
    const name =
      (typeof p.display_name === 'string' && p.display_name) ||
      (typeof p.name === 'string' && p.name) ||
      `Jugador ${playerId}`;
    const commonName = typeof p.common_name === 'string' ? p.common_name : undefined;
    const photoUrl = typeof p.image_path === 'string' ? p.image_path : undefined;
    const natObj = this.asRecord(p.nationality) ?? this.asRecord(p.country);
    const posObj = this.asRecord(p.position);
    const detPosObj = this.asRecord(p.detailedposition);
    const dateOfBirth = typeof p.date_of_birth === 'string' ? p.date_of_birth : undefined;

    // Preferred foot from metadata
    const rawMeta = Array.isArray(p.metadata) ? (p.metadata as Array<Record<string, unknown>>) : [];
    const footEntry = rawMeta.find((m) => this.asRecord(m.type)?.developer_name === 'PREFERRED_FOOT');
    const preferredFoot = this.translateFoot(
      typeof footEntry?.values === 'string' ? footEntry.values : undefined,
    );

    // Current club + contract info
    const rawTeams = Array.isArray(p.teams) ? (p.teams as Array<Record<string, unknown>>) : [];
    const seenTeams = new Set<string>();
    const teams: PlayerClubRef[] = [];
    let jerseyNumber: number | undefined;
    let contractStart: string | undefined;
    let contractEnd: string | undefined;

    for (const entry of rawTeams) {
      const teamObj = this.asRecord(entry.team);
      const ref = this.normalizeClubRef(
        teamObj,
        typeof entry.team_id === 'number' ? entry.team_id : 0,
      );
      if (ref.name !== 'Agente libre' && !seenTeams.has(ref.name.toLowerCase())) {
        seenTeams.add(ref.name.toLowerCase());
        teams.push(ref);
      }
      if (!jerseyNumber && typeof entry.jersey_number === 'number') {
        jerseyNumber = entry.jersey_number;
      }
      if (!contractStart && typeof entry.start === 'string') {
        contractStart = entry.start;
      }
      if (!contractEnd && typeof entry.end === 'string') {
        contractEnd = entry.end;
      }
    }

    // Transfermarkt-style transfer history (and append past clubs to `teams`)
    const rawTransfers = Array.isArray(p.transfers)
      ? (p.transfers as Array<Record<string, unknown>>)
      : [];
    const transfers: PlayerTransferRecord[] = [...rawTransfers]
      .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
      .map((tr, idx) => {
        const typeObj = this.asRecord(tr.type);
        const typeLabel = this.translateTransferType(
          typeof typeObj?.name === 'string' ? typeObj.name : undefined,
        );
        const fromTeam = this.normalizeClubRef(this.asRecord(tr.fromteam), idx * 2 + 1);
        const toTeam = this.normalizeClubRef(this.asRecord(tr.toteam), idx * 2 + 2);

        for (const club of [toTeam, fromTeam]) {
          if (club.name !== 'Agente libre' && !seenTeams.has(club.name.toLowerCase())) {
            seenTeams.add(club.name.toLowerCase());
            teams.push(club);
          }
        }

        return {
          date: typeof tr.date === 'string' ? tr.date : '—',
          type: typeLabel,
          fee: this.formatTransferFee(tr.amount, typeLabel),
          fromTeam,
          toTeam,
        };
      });

    // Trophies / Palmarés
    const rawTrophies = Array.isArray(p.trophies)
      ? (p.trophies as Array<Record<string, unknown>>)
      : [];
    const seenTrophies = new Set<string>();
    const trophies: PlayerTrophyRecord[] = [];
    for (const tr of rawTrophies) {
      const trophyObj = this.asRecord(tr.trophy);
      const leagueObj = this.asRecord(tr.league);
      const seasonObj = this.asRecord(tr.season);
      const rawTitle = typeof trophyObj?.name === 'string' ? trophyObj.name : '';
      const title =
        rawTitle === 'Winner' ? 'Campeón' : rawTitle === 'Runner-up' ? 'Subcampeón' : rawTitle;
      const league = typeof leagueObj?.name === 'string' ? leagueObj.name : undefined;
      const season = typeof seasonObj?.name === 'string' ? seasonObj.name : undefined;
      if (!title || (!league && !season)) continue;
      const key = `${title}|${league ?? ''}|${season ?? ''}`;
      if (seenTrophies.has(key)) continue;
      seenTrophies.add(key);
      trophies.push({ title, league, season });
    }

    const statLabels: Record<string, string> = {
      APPEARANCES: 'Partidos',
      LINEUPS: 'Titularidades',
      MINUTES_PLAYED: 'Minutos',
      GOALS: 'Goles',
      ASSISTS: 'Asistencias',
      RATING: 'Nota media',
      SHOTS_TOTAL: 'Tiros totales',
      SHOTS_ON_TARGET: 'Tiros a puerta',
      PASSES: 'Pases',
      ACCURATE_PASSES_PERCENTAGE: 'Precisión pase %',
      KEY_PASSES: 'Pases clave',
      TACKLES: 'Entradas',
      INTERCEPTIONS: 'Intercepciones',
      CLEANSHEET: 'Porterías a 0',
      GOALS_CONCEDED: 'Goles encajados',
      SAVES: 'Paradas',
      YELLOWCARDS: 'Amarillas',
      REDCARDS: 'Rojas',
      WIN: 'Victorias',
      DRAW: 'Empates',
      LOST: 'Derrotas',
    };

    const rawStats = Array.isArray(p.statistics)
      ? (p.statistics as Array<Record<string, unknown>>)
      : [];
    const withDetails = rawStats
      .filter((s) => Array.isArray(s.details) && (s.details as unknown[]).length > 0)
      .sort((a, b) => {
        const sA = String(this.asRecord(a.season)?.name ?? '');
        const sB = String(this.asRecord(b.season)?.name ?? '');
        if (sA && sB && sA !== sB) return sB.localeCompare(sA);
        return (
          (typeof b.season_id === 'number' ? b.season_id : 0) -
          (typeof a.season_id === 'number' ? a.season_id : 0)
        );
      });

    // Season-by-season career table
    const careerSeasons: PlayerSeasonRow[] = withDetails.slice(0, 8).map((s) => {
      const seasonObj = this.asRecord(s.season);
      const leagueObj = this.asRecord(seasonObj?.league);
      const details = Array.isArray(s.details) ? (s.details as Array<Record<string, unknown>>) : [];
      const findVal = (code: string): string => {
        const entry = details.find((d) => this.asRecord(d.type)?.developer_name === code);
        return this.formatPlayerStatValue(entry?.value) ?? '0';
      };
      const ratingRaw = details.find((d) => this.asRecord(d.type)?.developer_name === 'RATING');
      return {
        season: typeof seasonObj?.name === 'string' ? seasonObj.name : `#${String(s.season_id ?? '')}`,
        league: typeof leagueObj?.name === 'string' ? leagueObj.name : 'Competición',
        appearances: findVal('APPEARANCES'),
        minutes: findVal('MINUTES_PLAYED'),
        goals: findVal('GOALS'),
        assists: findVal('ASSISTS'),
        rating: ratingRaw ? (this.formatPlayerStatValue(ratingRaw.value) ?? undefined) : undefined,
      };
    });

    const seasonStats: Array<{ label: string; value: string }> = [];
    const chosen = withDetails[0];
    if (chosen && Array.isArray(chosen.details)) {
      const seenLabels = new Set<string>();
      for (const d of chosen.details as Array<Record<string, unknown>>) {
        const typeObj = this.asRecord(d.type);
        const code = typeof typeObj?.developer_name === 'string' ? typeObj.developer_name : '';
        const label = statLabels[code] ?? (typeof typeObj?.name === 'string' ? typeObj.name : '');
        const value = this.formatPlayerStatValue(d.value);
        if (!label || !value || seenLabels.has(label)) continue;
        seenLabels.add(label);
        seasonStats.push({ label, value });
      }
    }

    return {
      id: typeof p.id === 'number' ? p.id : playerId,
      name,
      commonName,
      photoUrl,
      nationality: typeof natObj?.name === 'string' ? natObj.name : 'Internacional',
      dateOfBirth,
      age: this.computeAge(dateOfBirth),
      heightCm: typeof p.height === 'number' && p.height > 0 ? p.height : undefined,
      weightKg: typeof p.weight === 'number' && p.weight > 0 ? p.weight : undefined,
      preferredFoot,
      jerseyNumber,
      contractStart,
      contractEnd,
      position: this.translatePosition(typeof posObj?.name === 'string' ? posObj.name : undefined),
      detailedPosition:
        typeof detPosObj?.name === 'string' ? this.translatePosition(detPosObj.name) : undefined,
      currentTeam: teams[0],
      teams,
      transfers: transfers.slice(0, 12),
      trophies: trophies.slice(0, 8),
      careerSeasons,
      seasonStats: seasonStats.slice(0, 10),
    };
  }

  private fallbackLeagueIdFor(competition: string): number {
    const c = competition.toLowerCase();
    if (c.includes('champions')) return 2;
    if (c.includes('copa')) return 3;
    return 1;
  }

  private asRecord(val: unknown): Record<string, unknown> | null {
    return val && typeof val === 'object' && !Array.isArray(val)
      ? (val as Record<string, unknown>)
      : null;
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

  private resolveParticipants(
    fixture: Record<string, unknown>,
    id: number,
  ): {
    homeTeam: MatchListItem['homeTeam'];
    awayTeam: MatchListItem['awayTeam'];
  } {
    const participants = Array.isArray(fixture.participants)
      ? (fixture.participants as Array<Record<string, unknown>>)
      : [];
    const homeObj = participants.find((p) => this.asRecord(p.meta)?.location === 'home');
    const awayObj = participants.find((p) => this.asRecord(p.meta)?.location === 'away');

    const name = typeof fixture.name === 'string' ? fixture.name : `Fixture ${id}`;
    const [fallbackHome, fallbackAway] = name.includes(' vs ')
      ? name.split(' vs ').map((part) => part.trim())
      : [name, 'Rival'];

    const homeName = typeof homeObj?.name === 'string' ? homeObj.name : fallbackHome || 'Local';
    const awayName = typeof awayObj?.name === 'string' ? awayObj.name : fallbackAway || 'Visitante';
    const homeShort =
      typeof homeObj?.short_code === 'string' && homeObj.short_code.trim()
        ? homeObj.short_code.trim().toUpperCase()
        : homeName.slice(0, 3).toUpperCase();
    const awayShort =
      typeof awayObj?.short_code === 'string' && awayObj.short_code.trim()
        ? awayObj.short_code.trim().toUpperCase()
        : awayName.slice(0, 3).toUpperCase();

    return {
      homeTeam: {
        id: typeof homeObj?.id === 'number' ? homeObj.id : id * 10 + 1,
        name: homeName,
        shortName: homeShort,
        crest: homeShort,
        logoUrl: typeof homeObj?.image_path === 'string' ? homeObj.image_path : undefined,
        color: '#93000B',
      },
      awayTeam: {
        id: typeof awayObj?.id === 'number' ? awayObj.id : id * 10 + 2,
        name: awayName,
        shortName: awayShort,
        crest: awayShort,
        logoUrl: typeof awayObj?.image_path === 'string' ? awayObj.image_path : undefined,
        color: '#006A63',
      },
    };
  }

  private resolveScores(fixture: Record<string, unknown>): { homeScore: number; awayScore: number } {
    const scores = Array.isArray(fixture.scores)
      ? (fixture.scores as Array<Record<string, unknown>>)
      : [];
    const current = scores.filter((s) => s.description === 'CURRENT');
    const pool = current.length > 0 ? current : scores;
    let homeScore = 0;
    let awayScore = 0;
    for (const entry of pool) {
      const sc = this.asRecord(entry.score);
      if (!sc || typeof sc.goals !== 'number') continue;
      if (sc.participant === 'home') homeScore = sc.goals;
      if (sc.participant === 'away') awayScore = sc.goals;
    }
    return { homeScore, awayScore };
  }

  private resolveLiveMinute(fixture: Record<string, unknown>): number | null {
    const periods = Array.isArray(fixture.periods)
      ? (fixture.periods as Array<Record<string, unknown>>)
      : [];
    const ticking = periods.find((p) => p.ticking === true);
    if (ticking && typeof ticking.minutes === 'number' && ticking.minutes > 0) {
      return ticking.minutes;
    }
    const lastWithMinutes = [...periods]
      .reverse()
      .find((p) => typeof p.minutes === 'number' && p.minutes > 0);
    return lastWithMinutes && typeof lastWithMinutes.minutes === 'number'
      ? lastWithMinutes.minutes
      : null;
  }

  private resolveStatus(fixture: Record<string, unknown>, time: string): string {
    const stateObj = this.asRecord(fixture.state);
    const candidates = [
      typeof stateObj?.developer_name === 'string' ? stateObj.developer_name : '',
      typeof stateObj?.state === 'string' ? stateObj.state : '',
      typeof stateObj?.short_name === 'string' ? stateObj.short_name : '',
      typeof fixture.state === 'string' ? fixture.state : '',
    ]
      .map((v) => v.trim().toUpperCase())
      .filter(Boolean);

    const has = (...codes: string[]) => candidates.some((c) => codes.includes(c));
    const hasPrefix = (prefix: string) => candidates.some((c) => c.startsWith(prefix));

    if (has('FT', 'AET', 'FT_PEN', 'FINISHED', 'AFTER_EXTRA_TIME', 'AFTER_PENALTIES')) {
      return 'Finalizado';
    }
    if (has('HT', 'BREAK', 'AWAITING_EXTRA_TIME', 'AWAITING_PENALTIES', 'EXTRA_TIME_BREAK')) {
      return 'En vivo · Descanso';
    }
    if (
      hasPrefix('INPLAY') ||
      has('LIVE', '1ST_HALF', '2ND_HALF', '1ST', '2ND', 'ET', 'PEN_LIVE')
    ) {
      const minute = this.resolveLiveMinute(fixture);
      return minute ? `En vivo · ${minute}'` : 'En vivo';
    }
    if (has('POSTP', 'POSTPONED')) return 'Pospuesto';
    if (has('CANC', 'CANCELLED', 'ABAN', 'ABANDONED')) return 'Cancelado';
    if (has('SUSP', 'SUSPENDED', 'INT', 'INTERRUPTED')) return 'Suspendido';
    return time && time !== '00:00' ? `Próximo · ${time}` : 'Próximo';
  }

  private mapFixtureStats(fixture: Record<string, unknown>, fallback: MatchStat[]): MatchStat[] {
    const rawStats = Array.isArray(fixture.statistics)
      ? (fixture.statistics as Array<Record<string, unknown>>)
      : [];
    if (rawStats.length === 0) return fallback.map((s) => ({ ...s }));

    const labels: Record<string, { label: string; format: 'percent' | 'decimal' | 'int' }> = {
      BALL_POSSESSION: { label: 'Posesión', format: 'percent' },
      SHOTS_ON_TARGET: { label: 'Tiros a puerta', format: 'int' },
      SHOTS_TOTAL: { label: 'Tiros totales', format: 'int' },
      CORNERS: { label: 'Saques de esquina', format: 'int' },
      PASSES: { label: 'Pases', format: 'int' },
      SUCCESSFUL_DRIBBLES_PERCENTAGE: { label: 'Regates exitosos', format: 'percent' },
      GOALS: { label: 'Goles', format: 'int' },
      ASSISTS: { label: 'Asistencias', format: 'int' },
      YELLOWCARDS: { label: 'Tarjetas amarillas', format: 'int' },
      FOULS: { label: 'Faltas', format: 'int' },
    };

    const bucket = new Map<string, { home: number; away: number; label: string; format: 'percent' | 'decimal' | 'int' }>();
    for (const s of rawStats) {
      const typeObj = this.asRecord(s.type);
      const devName = typeof typeObj?.developer_name === 'string' ? typeObj.developer_name : '';
      const meta = labels[devName];
      if (!meta) continue;
      const dataObj = this.asRecord(s.data);
      const val = typeof dataObj?.value === 'number' ? dataObj.value : Number(dataObj?.value ?? 0);
      if (Number.isNaN(val)) continue;
      const entry = bucket.get(devName) ?? { home: 0, away: 0, label: meta.label, format: meta.format };
      if (s.location === 'home') entry.home = val;
      if (s.location === 'away') entry.away = val;
      bucket.set(devName, entry);
    }

    const mapped = Array.from(bucket.values());
    return mapped.length > 0 ? mapped : fallback.map((s) => ({ ...s }));
  }

  private async fetchPreviewSquadPlayers(
    homeTeam: MatchListItem['homeTeam'],
    awayTeam: MatchListItem['awayTeam'],
  ): Promise<MatchPlayer[]> {
    const [homeRes, awayRes] = await Promise.all([
      this.fetchSportmonks(`/squads/teams/${homeTeam.id}?include=player.position`),
      this.fetchSportmonks(`/squads/teams/${awayTeam.id}?include=player.position`),
    ]);

    const mapSquad = (
      res: SportmonksResponse | null,
      team: MatchListItem['homeTeam'],
    ): MatchPlayer[] => {
      const list = Array.isArray(res?.data) ? (res!.data as Array<Record<string, unknown>>) : [];
      return list.slice(0, 11).flatMap((entry) => {
        const playerObj = this.asRecord(entry.player);
        const pid = typeof entry.player_id === 'number' ? entry.player_id : typeof playerObj?.id === 'number' ? playerObj.id : null;
        const name =
          (typeof playerObj?.display_name === 'string' && playerObj.display_name) ||
          (typeof playerObj?.name === 'string' && playerObj.name) ||
          null;
        if (!pid || !name) return [];
        const posObj = this.asRecord(playerObj?.position);
        return [
          {
            id: pid,
            name,
            teamId: team.id,
            teamName: team.name,
            position: this.translatePosition(typeof posObj?.name === 'string' ? posObj.name : undefined),
            photoUrl: typeof playerObj?.image_path === 'string' ? playerObj.image_path : undefined,
            jerseyNumber: typeof entry.jersey_number === 'number' ? entry.jersey_number : undefined,
          },
        ];
      });
    };

    return [...mapSquad(homeRes, homeTeam), ...mapSquad(awayRes, awayTeam)];
  }

  private mapFixturePlayers(
    fixture: Record<string, unknown>,
    homeTeam: MatchListItem['homeTeam'],
    awayTeam: MatchListItem['awayTeam'],
    fallback: MatchPlayer[],
    isUpcoming: boolean,
  ): MatchPlayer[] {
    const rawLineups = Array.isArray(fixture.lineups)
      ? (fixture.lineups as Array<Record<string, unknown>>)
      : [];
    const starters = rawLineups.filter((l) => l.type_id === 11);
    const pool = starters.length > 0 ? starters : rawLineups;
    if (pool.length === 0) {
      if (isUpcoming) return [];
      return fallback.map((p) => ({ ...p }));
    }

    const posMap: Record<number, string> = {
      24: 'POR',
      25: 'DEF',
      26: 'MED',
      27: 'DEL',
    };

    const matchStatLabels: Record<string, { label: string; suffix?: string }> = {
      MINUTES_PLAYED: { label: 'Minutos', suffix: "'" },
      RATING: { label: 'Nota' },
      GOALS: { label: 'Goles' },
      ASSISTS: { label: 'Asistencias' },
      PASSES: { label: 'Pases' },
      ACCURATE_PASSES: { label: 'Pases precisos' },
      ACCURATE_PASSES_PERCENTAGE: { label: 'Precisión pase', suffix: '%' },
      KEY_PASSES: { label: 'Pases clave' },
      TOUCHES: { label: 'Toques' },
      SHOTS_TOTAL: { label: 'Tiros' },
      SHOTS_ON_TARGET: { label: 'Tiros a puerta' },
      LONG_BALLS: { label: 'Pases largos' },
      TACKLES: { label: 'Entradas' },
      INTERCEPTIONS: { label: 'Intercepciones' },
      DUELS_WON: { label: 'Duelos ganados' },
      POSSESSION_LOST: { label: 'Pérdidas' },
      SAVES: { label: 'Paradas' },
    };

    return pool.slice(0, 22).map((l, idx) => {
      const teamId = typeof l.team_id === 'number' ? l.team_id : homeTeam.id;
      const isHome = teamId === homeTeam.id;
      const playerObj = this.asRecord(l.player);
      const name =
        (typeof l.player_name === 'string' && l.player_name) ||
        (typeof playerObj?.display_name === 'string' && playerObj.display_name) ||
        `Jugador ${idx + 1}`;
      const posId = typeof l.position_id === 'number' ? l.position_id : 26;
      const photoUrl = typeof playerObj?.image_path === 'string' ? playerObj.image_path : undefined;
      const jerseyNumber = typeof l.jersey_number === 'number' ? l.jersey_number : undefined;

      if (isUpcoming) {
        return {
          id: typeof l.player_id === 'number' ? l.player_id : idx + 1,
          name,
          teamId,
          teamName: isHome ? homeTeam.name : awayTeam.name,
          position: posMap[posId] ?? 'MED',
          photoUrl,
          jerseyNumber,
        };
      }

      const rawDetails = Array.isArray(l.details) ? (l.details as Array<Record<string, unknown>>) : [];
      let touches: number | null = null;
      let minutesPlayed: number | undefined;
      let rating: number | undefined;
      const matchStats: Array<{ label: string; value: string }> = [];

      for (const d of rawDetails) {
        const typeObj = this.asRecord(d.type);
        const code = typeof typeObj?.developer_name === 'string' ? typeObj.developer_name : '';
        const dataObj = this.asRecord(d.data);
        const rawVal = dataObj?.value;
        const numVal = typeof rawVal === 'number' ? rawVal : Number(rawVal);
        if (code === 'TOUCHES' && Number.isFinite(numVal)) touches = Math.round(numVal);
        if (code === 'MINUTES_PLAYED' && Number.isFinite(numVal)) minutesPlayed = Math.round(numVal);
        if (code === 'RATING' && Number.isFinite(numVal)) rating = Number(numVal.toFixed(1));

        const meta = matchStatLabels[code];
        if (meta && rawVal !== undefined && rawVal !== null && rawVal !== '') {
          const formatted =
            typeof rawVal === 'number'
              ? Number.isInteger(rawVal)
                ? String(rawVal)
                : rawVal.toFixed(1)
              : String(rawVal);
          matchStats.push({ label: meta.label, value: `${formatted}${meta.suffix ?? ''}` });
        }
      }

      return {
        id: typeof l.player_id === 'number' ? l.player_id : idx + 1,
        name,
        teamId,
        teamName: isHome ? homeTeam.name : awayTeam.name,
        position: posMap[posId] ?? 'MED',
        photoUrl,
        jerseyNumber,
        minutesPlayed,
        rating,
        xg: Number((0.18 + ((idx * 17) % 55) / 100).toFixed(2)),
        touches: touches ?? 42 + ((idx * 11) % 38),
        matchStats: matchStats.slice(0, 8),
      };
    });
  }

  private async mapFixtureToMatchDetail(
    id: number,
    fixture: Record<string, unknown>,
  ): Promise<MatchDetail> {
    const template = MATCHES[0];
    const { homeTeam, awayTeam } = this.resolveParticipants(fixture, id);
    const { homeScore, awayScore } = this.resolveScores(fixture);
    const startingAt = typeof fixture.starting_at === 'string' ? fixture.starting_at : '';
    const date = startingAt.length >= 10 ? startingAt.slice(0, 10) : template.date;
    const time = startingAt.length >= 16 ? startingAt.slice(11, 16) : template.time;
    const status = this.resolveStatus(fixture, time);
    const isUpcoming = status.startsWith('Próximo');
    const venueObj = this.asRecord(fixture.venue);
    const leagueObj = this.asRecord(fixture.league);
    const venue =
      (typeof venueObj?.name === 'string' && venueObj.name) ||
      (typeof fixture.venue_name === 'string' && fixture.venue_name) ||
      'Estadio por confirmar';
    const competition =
      (typeof leagueObj?.name === 'string' && leagueObj.name) ||
      (typeof fixture.league_name === 'string' && fixture.league_name) ||
      'Competición';
    const leagueId =
      typeof leagueObj?.id === 'number'
        ? leagueObj.id
        : typeof fixture.league_id === 'number'
          ? fixture.league_id
          : undefined;

    const stats = this.mapFixtureStats(fixture, template.stats);
    let keyPlayers = this.mapFixturePlayers(fixture, homeTeam, awayTeam, template.keyPlayers, isUpcoming);
    if (isUpcoming && keyPlayers.length === 0) {
      keyPlayers = await this.fetchPreviewSquadPlayers(homeTeam, awayTeam);
    }

    const homeXg = Number((homeScore > 0 ? homeScore * 0.85 + 0.35 : 0.72).toFixed(2));
    const awayXg = Number((awayScore > 0 ? awayScore * 0.85 + 0.3 : 0.64).toFixed(2));

    const tacticalNote =
      status.startsWith('Próximo')
        ? `Previa táctica de ${competition}: ${homeTeam.name} recibe a ${awayTeam.name} en ${venue}.`
        : `Análisis de ${competition}: ${homeTeam.name} (${homeScore}) vs ${awayTeam.name} (${awayScore}) disputado en ${venue}.`;

    return {
      ...template,
      id,
      leagueId,
      source: 'sportmonks',
      status,
      venue,
      date,
      time,
      competition,
      homeTeam,
      awayTeam,
      homeScore,
      awayScore,
      homeXg,
      awayXg,
      stats,
      keyPlayers,
      tacticalNote,
      heatmap: {
        teamId: homeTeam.id,
        teamName: homeTeam.name,
        points: template.heatmap.points.map((point) => ({ ...point })),
        zones: template.heatmap.zones.map((zone) => ({ ...zone })),
      },
    };
  }

  private mapFixturesToMatches(data: Array<Record<string, unknown>>): MatchListItem[] {
    return data.flatMap((item, index) => {
      const id = typeof item.id === 'number' ? item.id : 1000 + index;
      const name = typeof item.name === 'string' ? item.name : null;
      const hasParticipants = Array.isArray(item.participants) && item.participants.length >= 2;
      if (!name && !hasParticipants) return [];

      const { homeTeam, awayTeam } = this.resolveParticipants(item, id);
      const { homeScore, awayScore } = this.resolveScores(item);
      const startingAt = typeof item.starting_at === 'string' ? item.starting_at : '';
      const date = startingAt.length >= 10 ? startingAt.slice(0, 10) : '2026-01-01';
      const time = startingAt.length >= 16 ? startingAt.slice(11, 16) : '00:00';
      const status = this.resolveStatus(item, time);
      const leagueObj = this.asRecord(item.league);
      const venueObj = this.asRecord(item.venue);
      const competition =
        (typeof leagueObj?.name === 'string' && leagueObj.name) ||
        (typeof item.league_name === 'string' && item.league_name) ||
        'Competición';
      const leagueId =
        typeof leagueObj?.id === 'number'
          ? leagueObj.id
          : typeof item.league_id === 'number'
            ? item.league_id
            : undefined;

      return [
        {
          id,
          leagueId,
          competition,
          status,
          date,
          time,
          venue: typeof venueObj?.name === 'string' ? venueObj.name : 'Estadio por confirmar',
          homeTeam,
          awayTeam,
          homeScore,
          awayScore,
          homeXg: Number((homeScore > 0 ? homeScore * 0.85 + 0.35 : 0.72).toFixed(2)),
          awayXg: Number((awayScore > 0 ? awayScore * 0.85 + 0.3 : 0.64).toFixed(2)),
        },
      ];
    });
  }

  private mapStandings(data: Array<Record<string, unknown>>): StandingRow[] {
    return data
      .map((row, index) => {
        const participant = this.asRecord(row.participant);
        const teamName =
          typeof participant?.name === 'string' ? participant.name : `Equipo ${index + 1}`;
        const crest =
          typeof participant?.short_code === 'string' && participant.short_code.trim()
            ? participant.short_code.trim().toUpperCase()
            : teamName.slice(0, 3).toUpperCase();

        const details = Array.isArray(row.details)
          ? (row.details as Array<Record<string, unknown>>)
          : [];
        const detailVal = (devName: string): number => {
          const found = details.find(
            (d) => this.asRecord(d.type)?.developer_name === devName,
          );
          return typeof found?.value === 'number' ? found.value : 0;
        };

        const rawForm = Array.isArray(row.form)
          ? (row.form as Array<Record<string, unknown>>)
          : [];
        const form = [...rawForm]
          .sort(
            (a, b) =>
              (typeof a.sort_order === 'number' ? a.sort_order : 0) -
              (typeof b.sort_order === 'number' ? b.sort_order : 0),
          )
          .slice(-5)
          .map((f) => (typeof f.form === 'string' ? f.form.toUpperCase() : 'D'));

        return {
          position: typeof row.position === 'number' ? row.position : index + 1,
          teamId:
            typeof row.participant_id === 'number'
              ? row.participant_id
              : typeof participant?.id === 'number'
                ? participant.id
                : index + 1,
          teamName,
          crest,
          logoUrl: typeof participant?.image_path === 'string' ? participant.image_path : undefined,
          played: detailVal('OVERALL_MATCHES'),
          won: detailVal('OVERALL_WINS'),
          drawn: detailVal('OVERALL_DRAWS'),
          lost: detailVal('OVERALL_LOST'),
          goalsFor: detailVal('OVERALL_SCORED'),
          goalsAgainst: detailVal('OVERALL_CONCEDED'),
          points: typeof row.points === 'number' ? row.points : detailVal('TOTAL_POINTS'),
          form: form.length > 0 ? form : ['D', 'D', 'D', 'D', 'D'],
        };
      })
      .sort((a, b) => a.position - b.position);
  }

  private mapTeams(
    data: Array<Record<string, unknown>>,
    league = 'SportMonks',
    country = 'Internacional',
  ): TeamCard[] {
    return data.flatMap((item, index) => {
      const name = typeof item.name === 'string' ? item.name : null;
      const id = typeof item.id === 'number' ? item.id : index + 1;
      if (!name) return [];
      const shortCode =
        typeof item.short_code === 'string' && item.short_code.trim()
          ? item.short_code.trim().toUpperCase()
          : name.slice(0, 3).toUpperCase();
      return [
        {
          id,
          name,
          shortName: shortCode,
          crest: shortCode,
          logoUrl: typeof item.image_path === 'string' ? item.image_path : undefined,
          color: index % 2 === 0 ? '#93000B' : '#006A63',
          league,
          country,
        },
      ];
    });
  }
}
