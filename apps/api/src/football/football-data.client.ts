import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MATCHES } from './football-fallback.data';
import {
  LeagueSummary,
  MatchDetail,
  MatchesResponse,
  MatchListItem,
  MatchPlayer,
  PlayerDetailResponse,
  PlayerProfileDetail,
  StandingRow,
  StatsResponse,
  TeamCard,
  TeamMatchesResponse,
  TeamProfile,
  TeamsResponse,
} from './football.types';

export const FOOTBALL_DATA_ID_OFFSET = 900_000_000;

type CacheEntry<T> = {
  expiresAt: number;
  value: T;
};

type CompetitionMeta = {
  id: number;
  code: string;
  name: string;
  country: string;
  shortCode: string;
  priority: number;
};

const TIER_ONE_COMPETITIONS: CompetitionMeta[] = [
  { id: 2001, code: 'CL', name: 'UEFA Champions League', country: 'Europa', shortCode: 'UCL', priority: 1 },
  { id: 2021, code: 'PL', name: 'Premier League', country: 'Inglaterra', shortCode: 'PL', priority: 2 },
  { id: 2014, code: 'PD', name: 'La Liga', country: 'España', shortCode: 'LAL', priority: 3 },
  { id: 2019, code: 'SA', name: 'Serie A', country: 'Italia', shortCode: 'SER', priority: 4 },
  { id: 2002, code: 'BL1', name: 'Bundesliga', country: 'Alemania', shortCode: 'BUN', priority: 5 },
  { id: 2015, code: 'FL1', name: 'Ligue 1', country: 'Francia', shortCode: 'LI1', priority: 6 },
  { id: 2013, code: 'BSA', name: 'Brasileirão Série A', country: 'Brasil', shortCode: 'BSA', priority: 7 },
  { id: 2003, code: 'DED', name: 'Eredivisie', country: 'Países Bajos', shortCode: 'ERE', priority: 8 },
  { id: 2017, code: 'PPL', name: 'Primeira Liga', country: 'Portugal', shortCode: 'PPL', priority: 9 },
  { id: 2016, code: 'ELC', name: 'Championship', country: 'Inglaterra', shortCode: 'ELC', priority: 10 },
  { id: 2000, code: 'WC', name: 'FIFA World Cup', country: 'Mundial', shortCode: 'WC', priority: 11 },
];

const COMPETITION_BY_ID = new Map<number, CompetitionMeta>(
  TIER_ONE_COMPETITIONS.map((c) => [c.id, c]),
);

const LEAGUES_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const LIVE_MATCHES_CACHE_TTL_MS = 45 * 1000;
const MATCHES_CACHE_TTL_MS = 2 * 60 * 1000;
const STANDINGS_CACHE_TTL_MS = 15 * 60 * 1000;
const ENTITY_CACHE_TTL_MS = 20 * 60 * 1000;

@Injectable()
export class FootballDataClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly cache = new Map<string, CacheEntry<unknown>>();

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('FOOTBALL_DATA_API_KEY', '').trim();
    this.baseUrl = this.config
      .get<string>('FOOTBALL_DATA_BASE_URL', 'https://api.football-data.org/v4')
      .replace(/\/$/, '');
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  ownsLeagueId(leagueId?: number): boolean {
    return typeof leagueId === 'number' && COMPETITION_BY_ID.has(leagueId);
  }

  ownsEntityId(id: number): boolean {
    return id >= FOOTBALL_DATA_ID_OFFSET;
  }

  encodeId(rawId: number): number {
    return rawId >= FOOTBALL_DATA_ID_OFFSET ? rawId : FOOTBALL_DATA_ID_OFFSET + rawId;
  }

  decodeId(id: number): number {
    return id >= FOOTBALL_DATA_ID_OFFSET ? id - FOOTBALL_DATA_ID_OFFSET : id;
  }

  private getCached<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.cache.delete(key);
      return null;
    }
    return entry.value as T;
  }

  private setCached<T>(key: string, value: T, ttlMs: number): T {
    this.cache.set(key, { expiresAt: Date.now() + ttlMs, value });
    return value;
  }

  private asRecord(val: unknown): Record<string, unknown> | null {
    return val && typeof val === 'object' && !Array.isArray(val)
      ? (val as Record<string, unknown>)
      : null;
  }

  private formatDateOffset(daysOffset: number): string {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    return d.toISOString().slice(0, 10);
  }

  private async request(
    path: string,
    ttlMs = MATCHES_CACHE_TTL_MS,
  ): Promise<Record<string, unknown> | null> {
    if (!this.isConfigured()) return null;
    const cached = this.getCached<Record<string, unknown>>(path);
    if (cached) return cached;

    try {
      const fetchFn = (
        globalThis as unknown as {
          fetch: (
            input: string,
            init?: unknown,
          ) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;
        }
      ).fetch;
      const res = await fetchFn(`${this.baseUrl}${path}`, {
        headers: {
          'X-Auth-Token': this.apiKey,
          Accept: 'application/json',
        },
      });
      if (!res.ok) return null;
      const body = this.asRecord(await res.json());
      if (!body) return null;
      this.setCached(path, body, ttlMs);
      return body;
    } catch {
      return null;
    }
  }

  private formatSeasonName(startDate?: string, endDate?: string): string | undefined {
    if (!startDate || startDate.length < 4) return undefined;
    const startYear = startDate.slice(0, 4);
    const endYear = endDate && endDate.length >= 4 ? endDate.slice(0, 4) : startYear;
    if (startYear === endYear) return startYear;
    return `${startYear}/${endYear.slice(-2)}`;
  }

  async getLeagues(excludeCodes: string[] = []): Promise<LeagueSummary[] | null> {
    if (!this.isConfigured()) return null;

    const excludeSet = new Set(excludeCodes.map((c) => c.toUpperCase()));
    const cacheKey = `mapped:leagues:${[...excludeSet].sort().join(',')}`;
    const cached = this.getCached<LeagueSummary[]>(cacheKey);
    if (cached) return cached;

    const raw = await this.request('/competitions', LEAGUES_CACHE_TTL_MS);
    const comps = Array.isArray(raw?.competitions)
      ? (raw!.competitions as Array<Record<string, unknown>>)
      : [];

    const byId = new Map<number, Record<string, unknown>>();
    for (const c of comps) {
      if (typeof c.id === 'number') {
        byId.set(c.id, c);
      }
    }

    const leagues: LeagueSummary[] = TIER_ONE_COMPETITIONS.filter(
      (meta) => !excludeSet.has(meta.code),
    ).map((meta) => {
      const remote = byId.get(meta.id);
      const seasonObj = this.asRecord(remote?.currentSeason);
      const areaObj = this.asRecord(remote?.area);
      const startDate = typeof seasonObj?.startDate === 'string' ? seasonObj.startDate : undefined;
      const endDate = typeof seasonObj?.endDate === 'string' ? seasonObj.endDate : undefined;

      return {
        id: meta.id,
        name: meta.name,
        country: typeof areaObj?.name === 'string' ? this.translateCountry(areaObj.name) : meta.country,
        shortCode: meta.shortCode,
        logoUrl: typeof remote?.emblem === 'string' ? remote.emblem : undefined,
        seasonId: typeof seasonObj?.id === 'number' ? seasonObj.id : undefined,
        seasonName: this.formatSeasonName(startDate, endDate),
      };
    });

    if (leagues.length === 0) return null;
    const ttl = comps.length > 0 ? LEAGUES_CACHE_TTL_MS : 60 * 1000;
    return this.setCached(cacheKey, leagues, ttl);
  }

  async getMatches(leagueId?: number, excludeCodes: string[] = []): Promise<MatchesResponse | null> {
    if (!this.isConfigured()) return null;

    const leagues = (await this.getLeagues(excludeCodes)) ?? [];
    if (leagues.length === 0) return null;

    let rawMatches: Array<Record<string, unknown>> = [];

    if (leagueId) {
      const meta = COMPETITION_BY_ID.get(leagueId);
      if (!meta) return null;

      const body = await this.request(
        `/competitions/${meta.code}/matches`,
        LIVE_MATCHES_CACHE_TTL_MS,
      );
      const allMatches = Array.isArray(body?.matches)
        ? (body!.matches as Array<Record<string, unknown>>)
        : [];
      const now = Date.now();
      rawMatches = [...allMatches]
        .sort((a, b) => {
          const tA = Date.parse(String(a.utcDate ?? '')) || 0;
          const tB = Date.parse(String(b.utcDate ?? '')) || 0;
          return Math.abs(tA - now) - Math.abs(tB - now);
        })
        .slice(0, 32);
    } else {
      const dateFrom = this.formatDateOffset(-3);
      const dateTo = this.formatDateOffset(6);
      const body = await this.request(
        `/matches?dateFrom=${dateFrom}&dateTo=${dateTo}`,
        LIVE_MATCHES_CACHE_TTL_MS,
      );
      const allMatches = Array.isArray(body?.matches)
        ? (body!.matches as Array<Record<string, unknown>>)
        : [];
      const excludeSet = new Set(excludeCodes.map((c) => c.toUpperCase()));
      rawMatches = allMatches.filter((m) => {
        const comp = this.asRecord(m.competition);
        const code = typeof comp?.code === 'string' ? comp.code.toUpperCase() : '';
        return !excludeSet.has(code);
      });
    }

    const matches = rawMatches.flatMap((m) => {
      const mapped = this.mapMatchItem(m);
      return mapped ? [mapped] : [];
    });

    return {
      source: 'football-data',
      leagues,
      matches,
    };
  }

  async getMatchById(encodedOrRawId: number): Promise<MatchDetail | null> {
    if (!this.isConfigured()) return null;

    const rawId = this.decodeId(encodedOrRawId);
    const body = await this.request(`/matches/${rawId}`, LIVE_MATCHES_CACHE_TTL_MS);
    if (!body) return null;

    const item = this.asRecord(body.match) ?? body;
    const base = this.mapMatchItem(item);
    if (!base) return null;

    const template = MATCHES[0];
    const isUpcoming = base.status.startsWith('Próximo');

    const [homeTeamRaw, awayTeamRaw] = await Promise.all([
      this.request(`/teams/${this.decodeId(base.homeTeam.id)}`, ENTITY_CACHE_TTL_MS),
      this.request(`/teams/${this.decodeId(base.awayTeam.id)}`, ENTITY_CACHE_TTL_MS),
    ]);

    const keyPlayers = [
      ...this.mapSquadPreview(homeTeamRaw, base.homeTeam),
      ...this.mapSquadPreview(awayTeamRaw, base.awayTeam),
    ];

    const tacticalNote = isUpcoming
      ? `Previa táctica de ${base.competition}: ${base.homeTeam.name} recibe a ${base.awayTeam.name} en ${base.venue}.`
      : `Análisis de ${base.competition}: ${base.homeTeam.name} (${base.homeScore}) vs ${base.awayTeam.name} (${base.awayScore}) en ${base.venue}.`;

    return {
      ...base,
      source: 'football-data',
      stats: template.stats.map((s) => ({ ...s })),
      keyPlayers,
      tacticalNote,
      heatmap: {
        teamId: base.homeTeam.id,
        teamName: base.homeTeam.name,
        points: template.heatmap.points.map((p) => ({ ...p })),
        zones: template.heatmap.zones.map((z) => ({ ...z })),
      },
    };
  }

  async getTeams(leagueId?: number, excludeCodes: string[] = []): Promise<TeamsResponse | null> {
    if (!this.isConfigured()) return null;

    const leagues = await this.getLeagues(excludeCodes);
    if (!leagues || leagues.length === 0) return null;

    const selected =
      (leagueId ? leagues.find((l) => l.id === leagueId) : undefined) ??
      leagues.find((l) => l.id === 2014) ??
      leagues[0];
    const meta = COMPETITION_BY_ID.get(selected.id);
    if (!meta) return null;

    const body = await this.request(
      `/competitions/${meta.code}/standings`,
      STANDINGS_CACHE_TTL_MS,
    );
    const standings = this.mapStandings(body);

    if (standings.length > 0) {
      const featured: TeamCard[] = standings.slice(0, 4).map((row, idx) => ({
        id: row.teamId,
        name: row.teamName,
        shortName: row.crest,
        crest: row.crest,
        logoUrl: row.logoUrl,
        color: idx === 0 ? '#93000B' : idx === 1 ? '#006A63' : '#00497F',
        league: selected.name,
        country: selected.country,
      }));
      return {
        source: 'football-data',
        leagues,
        selectedLeagueId: selected.id,
        featured,
        standings,
      };
    }

    const teamsBody = await this.request(
      `/competitions/${meta.code}/teams`,
      STANDINGS_CACHE_TTL_MS,
    );
    const rawTeams = Array.isArray(teamsBody?.teams)
      ? (teamsBody!.teams as Array<Record<string, unknown>>)
      : [];
    if (rawTeams.length === 0) return null;

    const cards: TeamCard[] = rawTeams.flatMap((t, idx) => {
      const tid = typeof t.id === 'number' ? this.encodeId(t.id) : null;
      const name = typeof t.name === 'string' ? t.name : null;
      if (!tid || !name) return [];
      const shortCode = this.resolveShortCode(t, name);
      return [
        {
          id: tid,
          name,
          shortName: shortCode,
          crest: shortCode,
          logoUrl: typeof t.crest === 'string' ? t.crest : undefined,
          color: idx % 2 === 0 ? '#93000B' : '#006A63',
          league: selected.name,
          country: selected.country,
        },
      ];
    });

    const fallbackRows: StandingRow[] = cards.map((c, idx) => ({
      position: idx + 1,
      teamId: c.id,
      teamName: c.name,
      crest: c.crest,
      logoUrl: c.logoUrl,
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
      source: 'football-data',
      leagues,
      selectedLeagueId: selected.id,
      featured: cards.slice(0, 4),
      standings: fallbackRows,
    };
  }

  async getTeamMatches(encodedOrRawTeamId: number): Promise<TeamMatchesResponse | null> {
    if (!this.isConfigured()) return null;

    const rawTeamId = this.decodeId(encodedOrRawTeamId);
    const [teamBody, matchesBody] = await Promise.all([
      this.request(`/teams/${rawTeamId}`, ENTITY_CACHE_TTL_MS),
      this.request(`/teams/${rawTeamId}/matches?limit=30`, MATCHES_CACHE_TTL_MS),
    ]);
    if (!teamBody) return null;

    const name = typeof teamBody.name === 'string' ? teamBody.name : `Equipo ${rawTeamId}`;
    const shortName = this.resolveShortCode(teamBody, name);
    const areaObj = this.asRecord(teamBody.area);

    const team: TeamProfile = {
      id: this.encodeId(typeof teamBody.id === 'number' ? teamBody.id : rawTeamId),
      name,
      shortName,
      crest: shortName,
      logoUrl: typeof teamBody.crest === 'string' ? teamBody.crest : undefined,
      country: typeof areaObj?.name === 'string' ? this.translateCountry(areaObj.name) : 'Internacional',
      venue: typeof teamBody.venue === 'string' && teamBody.venue ? teamBody.venue : 'Estadio por confirmar',
      founded: typeof teamBody.founded === 'number' ? teamBody.founded : undefined,
    };

    const rawMatches = Array.isArray(matchesBody?.matches)
      ? (matchesBody!.matches as Array<Record<string, unknown>>)
      : [];
    const matches = rawMatches.flatMap((m) => {
      const mapped = this.mapMatchItem(m);
      return mapped ? [mapped] : [];
    });

    return {
      source: 'football-data',
      team,
      matches,
    };
  }

  async getStats(leagueId?: number, excludeCodes: string[] = []): Promise<StatsResponse | null> {
    const teamsData = await this.getTeams(leagueId, excludeCodes);
    if (!teamsData || teamsData.standings.length === 0) return null;

    const standings = teamsData.standings;
    const totalGoals = standings.reduce((sum, r) => sum + r.goalsFor, 0);
    const totalMatches = Math.max(
      1,
      Math.round(standings.reduce((sum, r) => sum + r.played, 0) / 2),
    );
    const goalsPerMatch = (totalGoals / totalMatches).toFixed(2);
    const leader = standings[0];
    const topAttack = [...standings].sort((a, b) => b.goalsFor - a.goalsFor)[0];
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

    // Try real top scorers from football-data.org
    let leaders = standings.slice(0, 5).map((row, idx) => ({
      rank: idx + 1,
      playerId: row.teamId,
      playerName: row.teamName,
      teamName: leagueName,
      value: row.points,
      metric: `${row.goalsFor} GF · ${row.goalsAgainst} GC · ${row.played} PJ`,
    }));

    const meta = teamsData.selectedLeagueId
      ? COMPETITION_BY_ID.get(teamsData.selectedLeagueId)
      : undefined;
    if (meta) {
      const scorersBody = await this.request(
        `/competitions/${meta.code}/scorers?limit=5`,
        STANDINGS_CACHE_TTL_MS,
      );
      const rawScorers = Array.isArray(scorersBody?.scorers)
        ? (scorersBody!.scorers as Array<Record<string, unknown>>)
        : [];
      if (rawScorers.length > 0) {
        leaders = rawScorers.slice(0, 5).map((entry, idx) => {
          const playerObj = this.asRecord(entry.player);
          const teamObj = this.asRecord(entry.team);
          const goals = typeof entry.goals === 'number' ? entry.goals : 0;
          const assists = typeof entry.assists === 'number' ? entry.assists : 0;
          const played = typeof entry.playedMatches === 'number' ? entry.playedMatches : 0;
          return {
            rank: idx + 1,
            playerId:
              typeof playerObj?.id === 'number' ? this.encodeId(playerObj.id) : idx + 1,
            playerName:
              typeof playerObj?.name === 'string' ? playerObj.name : `Jugador ${idx + 1}`,
            teamName: typeof teamObj?.name === 'string' ? teamObj.name : leagueName,
            value: goals,
            metric: `${goals} goles · ${assists} asist. · ${played} PJ`,
          };
        });
      }
    }

    return {
      source: 'football-data',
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
          value: `${topAttack.goalsFor} GF`,
          context: `${topAttack.teamName} (${(topAttack.goalsFor / Math.max(1, topAttack.played)).toFixed(2)}/partido)`,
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

  async getPlayerById(encodedOrRawPlayerId: number): Promise<PlayerDetailResponse | null> {
    if (!this.isConfigured()) return null;

    const rawPlayerId = this.decodeId(encodedOrRawPlayerId);
    const body = await this.request(`/persons/${rawPlayerId}`, ENTITY_CACHE_TTL_MS);
    if (!body) return null;

    const currentTeamObj = this.asRecord(body.currentTeam);
    const contractObj = this.asRecord(currentTeamObj?.contract);
    const currentTeam =
      currentTeamObj && typeof currentTeamObj.name === 'string'
        ? {
            id: this.encodeId(typeof currentTeamObj.id === 'number' ? currentTeamObj.id : 0),
            name: currentTeamObj.name,
            logoUrl: typeof currentTeamObj.crest === 'string' ? currentTeamObj.crest : undefined,
          }
        : undefined;

    const dob = typeof body.dateOfBirth === 'string' ? body.dateOfBirth : undefined;

    const profile: PlayerProfileDetail = {
      id: this.encodeId(typeof body.id === 'number' ? body.id : rawPlayerId),
      name: typeof body.name === 'string' ? body.name : `Jugador ${rawPlayerId}`,
      nationality: typeof body.nationality === 'string' ? body.nationality : 'Internacional',
      dateOfBirth: dob,
      age: this.computeAge(dob),
      jerseyNumber: typeof body.shirtNumber === 'number' ? body.shirtNumber : undefined,
      contractStart: typeof contractObj?.start === 'string' ? contractObj.start : undefined,
      contractEnd: typeof contractObj?.until === 'string' ? contractObj.until : undefined,
      position: this.translatePosition(
        typeof body.position === 'string'
          ? body.position
          : typeof body.section === 'string'
            ? body.section
            : undefined,
      ),
      currentTeam,
      teams: currentTeam ? [currentTeam] : [],
      transfers: [],
      trophies: [],
      careerSeasons: [],
      seasonStats: [],
    };

    return {
      source: 'football-data',
      player: profile,
    };
  }

  private mapMatchItem(item: Record<string, unknown>): MatchListItem | null {
    const rawId = typeof item.id === 'number' ? item.id : null;
    const homeObj = this.asRecord(item.homeTeam);
    const awayObj = this.asRecord(item.awayTeam);
    if (!rawId || !homeObj || !awayObj) return null;

    const homeName =
      (typeof homeObj.shortName === 'string' && homeObj.shortName) ||
      (typeof homeObj.name === 'string' && homeObj.name) ||
      'Local';
    const awayName =
      (typeof awayObj.shortName === 'string' && awayObj.shortName) ||
      (typeof awayObj.name === 'string' && awayObj.name) ||
      'Visitante';

    const homeShort = this.resolveShortCode(homeObj, homeName);
    const awayShort = this.resolveShortCode(awayObj, awayName);

    const compObj = this.asRecord(item.competition);
    const compId = typeof compObj?.id === 'number' ? compObj.id : undefined;
    const meta = compId ? COMPETITION_BY_ID.get(compId) : undefined;
    const competition =
      meta?.name ?? (typeof compObj?.name === 'string' ? compObj.name : 'Competición');

    const utcDate = typeof item.utcDate === 'string' ? item.utcDate : '';
    const date = utcDate.length >= 10 ? utcDate.slice(0, 10) : '2026-12-18';
    const time = utcDate.length >= 16 ? utcDate.slice(11, 16) : '00:00';
    const status = this.mapStatus(typeof item.status === 'string' ? item.status : 'SCHEDULED', time);

    const scoreObj = this.asRecord(item.score);
    const fullTime = this.asRecord(scoreObj?.fullTime);
    const homeScore = typeof fullTime?.home === 'number' ? fullTime.home : 0;
    const awayScore = typeof fullTime?.away === 'number' ? fullTime.away : 0;

    return {
      id: this.encodeId(rawId),
      leagueId: compId,
      competition,
      status,
      date,
      time,
      venue: typeof item.venue === 'string' && item.venue ? item.venue : 'Estadio por confirmar',
      homeTeam: {
        id: this.encodeId(typeof homeObj.id === 'number' ? homeObj.id : rawId * 10 + 1),
        name: homeName,
        shortName: homeShort,
        crest: homeShort,
        logoUrl: typeof homeObj.crest === 'string' ? homeObj.crest : undefined,
        color: '#93000B',
      },
      awayTeam: {
        id: this.encodeId(typeof awayObj.id === 'number' ? awayObj.id : rawId * 10 + 2),
        name: awayName,
        shortName: awayShort,
        crest: awayShort,
        logoUrl: typeof awayObj.crest === 'string' ? awayObj.crest : undefined,
        color: '#006A63',
      },
      homeScore,
      awayScore,
      homeXg: Number((homeScore > 0 ? homeScore * 0.85 + 0.35 : 0.72).toFixed(2)),
      awayXg: Number((awayScore > 0 ? awayScore * 0.85 + 0.3 : 0.64).toFixed(2)),
    };
  }

  private mapStandings(body: Record<string, unknown> | null): StandingRow[] {
    const standingsArr = Array.isArray(body?.standings)
      ? (body!.standings as Array<Record<string, unknown>>)
      : [];
    const totalTables = standingsArr.filter((s) => s.type === 'TOTAL');
    const chosen = totalTables.length > 0 ? totalTables : standingsArr.slice(0, 1);
    const rows: StandingRow[] = [];

    for (const block of chosen) {
      const table = Array.isArray(block.table)
        ? (block.table as Array<Record<string, unknown>>)
        : [];
      for (let i = 0; i < table.length; i += 1) {
        const r = table[i];
        const teamObj = this.asRecord(r.team);
        const rawTeamId = typeof teamObj?.id === 'number' ? teamObj.id : i + 1;
        const teamName =
          (typeof teamObj?.shortName === 'string' && teamObj.shortName) ||
          (typeof teamObj?.name === 'string' && teamObj.name) ||
          `Equipo ${i + 1}`;
        const crest = this.resolveShortCode(teamObj, teamName);
        const formRaw = typeof r.form === 'string' ? r.form : '';
        const form = formRaw
          .split(',')
          .map((c) => c.trim().toUpperCase())
          .filter((c) => c === 'W' || c === 'D' || c === 'L')
          .slice(-5);

        rows.push({
          position: typeof r.position === 'number' ? r.position : rows.length + 1,
          teamId: this.encodeId(rawTeamId),
          teamName,
          crest,
          logoUrl: typeof teamObj?.crest === 'string' ? teamObj.crest : undefined,
          played: typeof r.playedGames === 'number' ? r.playedGames : 0,
          won: typeof r.won === 'number' ? r.won : 0,
          drawn: typeof r.draw === 'number' ? r.draw : 0,
          lost: typeof r.lost === 'number' ? r.lost : 0,
          goalsFor: typeof r.goalsFor === 'number' ? r.goalsFor : 0,
          goalsAgainst: typeof r.goalsAgainst === 'number' ? r.goalsAgainst : 0,
          points: typeof r.points === 'number' ? r.points : 0,
          form,
        });
      }
    }

    return rows;
  }

  private mapSquadPreview(
    teamBody: Record<string, unknown> | null,
    team: MatchListItem['homeTeam'],
  ): MatchPlayer[] {
    const squad = Array.isArray(teamBody?.squad)
      ? (teamBody!.squad as Array<Record<string, unknown>>)
      : [];
    return squad.slice(0, 11).flatMap((p) => {
      const pid = typeof p.id === 'number' ? this.encodeId(p.id) : null;
      const name = typeof p.name === 'string' ? p.name : null;
      if (!pid || !name) return [];
      return [
        {
          id: pid,
          name,
          teamId: team.id,
          teamName: team.name,
          position: this.translatePosition(typeof p.position === 'string' ? p.position : undefined),
          jerseyNumber: typeof p.shirtNumber === 'number' ? p.shirtNumber : undefined,
        },
      ];
    });
  }

  private resolveShortCode(obj: Record<string, unknown> | null, fallbackName: string): string {
    if (typeof obj?.tla === 'string' && obj.tla.trim()) {
      return obj.tla.trim().toUpperCase();
    }
    return fallbackName.slice(0, 3).toUpperCase();
  }

  private mapStatus(rawStatus: string, time: string): string {
    const upper = rawStatus.toUpperCase();
    if (upper === 'FINISHED' || upper === 'AWARDED') return 'Finalizado';
    if (upper === 'IN_PLAY' || upper === 'LIVE') return 'En vivo';
    if (upper === 'PAUSED') return 'En vivo · Descanso';
    if (upper === 'POSTPONED') return 'Pospuesto';
    if (upper === 'CANCELLED') return 'Cancelado';
    if (upper === 'SUSPENDED') return 'Suspendido';
    return time && time !== '00:00' ? `Próximo · ${time}` : 'Próximo';
  }

  private translateCountry(raw: string): string {
    const map: Record<string, string> = {
      England: 'Inglaterra',
      Spain: 'España',
      Italy: 'Italia',
      Germany: 'Alemania',
      France: 'Francia',
      Netherlands: 'Países Bajos',
      Portugal: 'Portugal',
      Brazil: 'Brasil',
      Europe: 'Europa',
      World: 'Mundial',
    };
    return map[raw] ?? raw;
  }

  private translatePosition(raw?: string): string {
    if (!raw) return 'Mediocampista';
    const map: Record<string, string> = {
      Goalkeeper: 'Portero',
      Defence: 'Defensa',
      Defender: 'Defensa',
      'Centre-Back': 'Defensa central',
      'Left-Back': 'Lateral izquierdo',
      'Right-Back': 'Lateral derecho',
      Midfield: 'Mediocampista',
      Midfielder: 'Mediocampista',
      'Defensive Midfield': 'Pivote',
      'Central Midfield': 'Mediocentro',
      'Attacking Midfield': 'Mediapunta',
      Offence: 'Delantero',
      Attacker: 'Delantero',
      'Left Winger': 'Extremo izquierdo',
      'Right Winger': 'Extremo derecho',
      'Centre-Forward': 'Delantero centro',
    };
    return map[raw] ?? raw;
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
}
