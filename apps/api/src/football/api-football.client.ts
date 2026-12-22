import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MATCHES } from './football-fallback.data';
import {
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
  PlayerTransferRecord,
  PlayerTrophyRecord,
  StandingRow,
  StatsResponse,
  TeamCard,
  TeamMatchesResponse,
  TeamProfile,
  TeamsResponse,
} from './football.types';
import { FOOTBALL_DATA_ID_OFFSET } from './football-data.client';

type ApiFootballEnvelope = {
  response?: unknown;
  errors?: Record<string, string> | unknown[];
};

type CacheEntry<T> = {
  expiresAt: number;
  value: T;
};

// Priority league IDs in API-Football v3 (surfaced first while keeping all leagues available)
const PRIORITY_LEAGUE_IDS = [
  2,   // UEFA Champions League
  3,   // UEFA Europa League
  13,  // Copa Libertadores
  11,  // Copa Sudamericana
  140, // La Liga
  39,  // Premier League
  135, // Serie A
  78,  // Bundesliga
  61,  // Ligue 1
  239, // Primera A (Colombia / Liga BetPlay)
  71,  // Serie A (Brazil / Brasileirão)
  128, // Liga Profesional Argentina
  262, // Liga MX
  253, // MLS
  88,  // Eredivisie
  94,  // Primeira Liga
  143, // Copa del Rey
  1,   // World Cup
  4,   // Euro Championship
  9,   // Copa America
];

const LEAGUE_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const FIXTURES_CACHE_TTL_MS = 5 * 60 * 1000;    // 5 minutes
const STANDINGS_CACHE_TTL_MS = 15 * 60 * 1000;  // 15 minutes
const ENTITY_CACHE_TTL_MS = 30 * 60 * 1000;     // 30 minutes
const SEARCH_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours (free plan quota)

export const API_FOOTBALL_ID_OFFSET = 800_000_000;


@Injectable()
export class ApiFootballClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private maxAllowedSeason: number | null = null;

  constructor(private readonly config: ConfigService) {
    this.apiKey = this.config.get<string>('API_FOOTBALL_KEY', '').trim();
    this.baseUrl = this.config
      .get<string>('API_FOOTBALL_BASE_URL', 'https://v3.football.api-sports.io')
      .replace(/\/$/, '');
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  ownsEntityId(id: number): boolean {
    return id >= API_FOOTBALL_ID_OFFSET && id < FOOTBALL_DATA_ID_OFFSET;
  }

  encodeId(rawId: number): number {
    if (this.ownsEntityId(rawId)) return rawId;
    if (rawId >= FOOTBALL_DATA_ID_OFFSET) return rawId;
    return API_FOOTBALL_ID_OFFSET + rawId;
  }

  decodeId(id: number): number {
    return this.ownsEntityId(id) ? id - API_FOOTBALL_ID_OFFSET : id;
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

  private async requestRaw(
    path: string,
    ttlMs = FIXTURES_CACHE_TTL_MS,
  ): Promise<{ response: unknown[] | null; planMaxSeason?: number }> {
    if (!this.isConfigured()) return { response: null };
    const cached = this.getCached<unknown[]>(path);
    if (cached) return { response: cached };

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
          'x-apisports-key': this.apiKey,
          Accept: 'application/json',
        },
      });
      if (!res.ok) return { response: null };
      const body = (await res.json()) as ApiFootballEnvelope;
      const errorsRec = this.asRecord(body?.errors);
      const planErr = typeof errorsRec?.plan === 'string' ? errorsRec.plan : '';
      if (planErr) {
        const rangeMatch = planErr.match(/to\s+(\d{4})/i);
        const cap = rangeMatch ? Number(rangeMatch[1]) : 2024;
        if (Number.isFinite(cap)) {
          this.maxAllowedSeason = cap;
        }
        return { response: null, planMaxSeason: this.maxAllowedSeason ?? 2024 };
      }
      if (!Array.isArray(body?.response)) return { response: null };
      if (body.response.length > 0) {
        this.setCached(path, body.response, ttlMs);
      }
      return { response: body.response };
    } catch {
      return { response: null };
    }
  }

  private async request(path: string, ttlMs = FIXTURES_CACHE_TTL_MS): Promise<unknown[] | null> {
    const { response } = await this.requestRaw(path, ttlMs);
    return response;
  }

  private async requestSeasoned(
    buildPath: (season: number) => string,
    preferredSeason: number,
    ttlMs = STANDINGS_CACHE_TTL_MS,
  ): Promise<{ data: unknown[] | null; seasonUsed: number }> {
    const firstSeason =
      this.maxAllowedSeason !== null
        ? Math.min(preferredSeason, this.maxAllowedSeason)
        : preferredSeason;

    const first = await this.requestRaw(buildPath(firstSeason), ttlMs);
    if (first.response && first.response.length > 0) {
      return { data: first.response, seasonUsed: firstSeason };
    }

    if (first.planMaxSeason && first.planMaxSeason < firstSeason) {
      const retry = await this.requestRaw(buildPath(first.planMaxSeason), ttlMs);
      return { data: retry.response, seasonUsed: first.planMaxSeason };
    }

    return { data: first.response, seasonUsed: firstSeason };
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

  private currentSeasonYear(): number {
    const now = new Date();
    const year = now.getFullYear();
    return now.getMonth() >= 6 ? year : year - 1;
  }

  async getLeagues(): Promise<LeagueSummary[] | null> {
    const cached = this.getCached<LeagueSummary[]>('mapped:leagues');
    if (cached) return cached;

    const raw = await this.request('/leagues?current=true', LEAGUE_CACHE_TTL_MS);
    if (!raw || raw.length === 0) return null;

    const priorityIndex = new Map(PRIORITY_LEAGUE_IDS.map((id, idx) => [id, idx]));

    const leagues: LeagueSummary[] = raw.flatMap((entry) => {
      const rec = this.asRecord(entry);
      const leagueObj = this.asRecord(rec?.league);
      const countryObj = this.asRecord(rec?.country);
      const seasons = Array.isArray(rec?.seasons)
        ? (rec!.seasons as Array<Record<string, unknown>>)
        : [];
      const currentSeason =
        seasons.find((s) => s.current === true) ?? seasons[seasons.length - 1];

      const id = typeof leagueObj?.id === 'number' ? leagueObj.id : null;
      const name = typeof leagueObj?.name === 'string' ? leagueObj.name : null;
      if (!id || !name) return [];

      const country =
        typeof countryObj?.name === 'string' ? countryObj.name : 'Internacional';
      const seasonYear =
        typeof currentSeason?.year === 'number'
          ? currentSeason.year
          : this.currentSeasonYear();

      return [
        {
          id,
          name,
          country,
          shortCode: name.slice(0, 3).toUpperCase(),
          logoUrl: typeof leagueObj?.logo === 'string' ? leagueObj.logo : undefined,
          seasonId: seasonYear,
          seasonName: `${seasonYear}/${String((seasonYear + 1) % 100).padStart(2, '0')}`,
        },
      ];
    });

    leagues.sort((a, b) => {
      const pa = priorityIndex.has(a.id) ? priorityIndex.get(a.id)! : 9999;
      const pb = priorityIndex.has(b.id) ? priorityIndex.get(b.id)! : 9999;
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name);
    });

    return leagues.length > 0
      ? this.setCached('mapped:leagues', leagues, LEAGUE_CACHE_TTL_MS)
      : null;
  }

  private resolveSeasonForLeague(leagues: LeagueSummary[], leagueId?: number): number {
    const found = leagueId ? leagues.find((l) => l.id === leagueId) : undefined;
    return found?.seasonId ?? this.currentSeasonYear();
  }

  async getMatches(leagueId?: number): Promise<MatchesResponse | null> {
    const leagues = (await this.getLeagues()) ?? [];
    if (leagues.length === 0) return null;

    let rawFixtures: unknown[] = [];

    if (leagueId) {
      const preferred = this.resolveSeasonForLeague(leagues, leagueId);
      const { data: res } = await this.requestSeasoned(
        (season) => `/fixtures?league=${leagueId}&season=${season}`,
        preferred,
        FIXTURES_CACHE_TTL_MS,
      );
      if (res && res.length > 0) {
        // Keep recent + upcoming fixtures around today (or latest matches for archived seasons)
        const now = Date.now();
        const sorted = [...res].sort((a, b) => {
          const tA = Number(this.asRecord(this.asRecord(a)?.fixture)?.timestamp ?? 0) * 1000;
          const tB = Number(this.asRecord(this.asRecord(b)?.fixture)?.timestamp ?? 0) * 1000;
          return Math.abs(tA - now) - Math.abs(tB - now);
        });
        rawFixtures = sorted.slice(0, 32);
      }
    } else {
      const today = this.formatDateOffset(0);
      const todayRes = await this.request(`/fixtures?date=${today}`, FIXTURES_CACHE_TTL_MS);
      rawFixtures = [...(todayRes ?? [])];
      if (rawFixtures.length < 12) {
        const yesterday = this.formatDateOffset(-1);
        const yestRes = await this.request(`/fixtures?date=${yesterday}`, FIXTURES_CACHE_TTL_MS);
        rawFixtures.push(...(yestRes ?? []));
      }
    }

    const mapped = this.mapFixtures(rawFixtures);
    return {
      source: 'api-football',
      leagues,
      matches: mapped,
    };
  }

  async getMatchById(id: number): Promise<MatchDetail | null> {
    const raw = await this.request(`/fixtures?id=${id}`, FIXTURES_CACHE_TTL_MS);
    if (!raw || raw.length === 0) return null;

    const item = this.asRecord(raw[0]);
    if (!item) return null;

    const base = this.mapSingleFixture(item);
    if (!base) return null;

    const template = MATCHES[0];
    const isUpcoming = base.status.startsWith('Próximo');

    const stats = this.mapMatchStats(item, base.homeTeam.id, template.stats);
    let keyPlayers = this.mapMatchPlayers(item, base.homeTeam, base.awayTeam, isUpcoming);
    if (isUpcoming && keyPlayers.length === 0) {
      keyPlayers = await this.fetchSquadPreview(base.homeTeam, base.awayTeam);
    }

    const tacticalNote = isUpcoming
      ? `Previa táctica de ${base.competition}: ${base.homeTeam.name} recibe a ${base.awayTeam.name} en ${base.venue}.`
      : `Análisis de ${base.competition}: ${base.homeTeam.name} (${base.homeScore}) vs ${base.awayTeam.name} (${base.awayScore}) en ${base.venue}.`;

    return {
      ...base,
      source: 'api-football',
      stats,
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

  async getTeams(leagueId?: number): Promise<TeamsResponse | null> {
    const leagues = await this.getLeagues();
    if (!leagues || leagues.length === 0) return null;

    const selected =
      (leagueId ? leagues.find((l) => l.id === leagueId) : undefined) ??
      leagues.find((l) => l.id === 140) ??
      leagues.find((l) => l.id === 39) ??
      leagues[0];

    const preferredSeason = selected.seasonId ?? this.currentSeasonYear();
    const { data: raw, seasonUsed } = await this.requestSeasoned(
      (season) => `/standings?league=${selected.id}&season=${season}`,
      preferredSeason,
      STANDINGS_CACHE_TTL_MS,
    );

    const standings = this.mapStandings(raw ?? []);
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
        source: 'api-football',
        leagues: leagues.map((l) =>
          l.id === selected.id
            ? { ...l, seasonName: `${seasonUsed}/${String((seasonUsed + 1) % 100).padStart(2, '0')}` }
            : l,
        ),
        selectedLeagueId: selected.id,
        featured,
        standings,
      };
    }

    // Fallback to all teams registered in that league/season (e.g., knockout cups)
    const { data: rawTeams } = await this.requestSeasoned(
      (season) => `/teams?league=${selected.id}&season=${season}`,
      seasonUsed,
      STANDINGS_CACHE_TTL_MS,
    );
    if (rawTeams && rawTeams.length > 0) {
      const cards: TeamCard[] = rawTeams.flatMap((entry, idx) => {
        const teamObj = this.asRecord(this.asRecord(entry)?.team);
        const tid = typeof teamObj?.id === 'number' ? teamObj.id : null;
        const name = typeof teamObj?.name === 'string' ? teamObj.name : null;
        if (!tid || !name) return [];
        const code =
          typeof teamObj?.code === 'string' && teamObj.code.trim()
            ? teamObj.code.trim().toUpperCase()
            : name.slice(0, 3).toUpperCase();
        return [
          {
            id: tid,
            name,
            shortName: code,
            crest: code,
            logoUrl: typeof teamObj?.logo === 'string' ? teamObj.logo : undefined,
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
        source: 'api-football',
        leagues,
        selectedLeagueId: selected.id,
        featured: cards.slice(0, 4),
        standings: fallbackRows,
      };
    }

    return null;
  }

  async getTeamMatches(teamId: number): Promise<TeamMatchesResponse | null> {
    const preferred = this.currentSeasonYear();
    const [teamRaw, fixturesResult] = await Promise.all([
      this.request(`/teams?id=${teamId}`, ENTITY_CACHE_TTL_MS),
      this.requestSeasoned(
        (season) => `/fixtures?team=${teamId}&season=${season}`,
        preferred,
        FIXTURES_CACHE_TTL_MS,
      ),
    ]);
    const fixturesRaw = fixturesResult.data;

    const teamRec = this.asRecord(teamRaw?.[0]);
    const teamObj = this.asRecord(teamRec?.team);
    const venueObj = this.asRecord(teamRec?.venue);
    if (!teamObj) return null;

    const name = typeof teamObj.name === 'string' ? teamObj.name : `Equipo ${teamId}`;
    const shortName =
      typeof teamObj.code === 'string' && teamObj.code.trim()
        ? teamObj.code.trim().toUpperCase()
        : name.slice(0, 3).toUpperCase();

    const team: TeamProfile = {
      id: typeof teamObj.id === 'number' ? teamObj.id : teamId,
      name,
      shortName,
      crest: shortName,
      logoUrl: typeof teamObj.logo === 'string' ? teamObj.logo : undefined,
      country: typeof teamObj.country === 'string' ? teamObj.country : 'Internacional',
      venue: typeof venueObj?.name === 'string' ? venueObj.name : 'Estadio por confirmar',
      founded: typeof teamObj.founded === 'number' ? teamObj.founded : undefined,
    };

    const matches = this.mapFixtures(fixturesRaw ?? []);
    return {
      source: 'api-football',
      team,
      matches,
    };
  }

  async getStats(leagueId?: number): Promise<StatsResponse | null> {
    const teamsData = await this.getTeams(leagueId);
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

    const leaders = standings.slice(0, 5).map((row, idx) => ({
      rank: idx + 1,
      playerId: row.teamId,
      playerName: row.teamName,
      teamName: leagueName,
      value: row.points,
      metric: `${row.goalsFor} GF · ${row.goalsAgainst} GC · ${row.played} PJ`,
    }));

    return {
      source: 'api-football',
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

  async searchPlayers(query: string): Promise<PlayerDirectoryItem[]> {
    const q = query.trim();
    if (!this.isConfigured() || q.length < 2) return [];

    const cacheKey = `mapped:players:search:${q.toLowerCase()}`;
    const cached = this.getCached<PlayerDirectoryItem[]>(cacheKey);
    if (cached) return cached;

    const raw = await this.request(
      `/players/profiles?search=${encodeURIComponent(q)}`,
      SEARCH_CACHE_TTL_MS,
    );
    if (!raw || raw.length === 0) return [];

    const players: PlayerDirectoryItem[] = raw.flatMap((entry) => {
      const rec = this.asRecord(entry);
      const p = this.asRecord(rec?.player) ?? rec;
      if (!p) return [];
      const rawId = typeof p.id === 'number' ? p.id : null;
      if (!rawId) return [];

      const firstname = typeof p.firstname === 'string' ? p.firstname.trim() : '';
      const lastname = typeof p.lastname === 'string' ? p.lastname.trim() : '';
      const fallbackName = typeof p.name === 'string' ? p.name.trim() : '';
      const name = (firstname || lastname ? `${firstname} ${lastname}`.trim() : fallbackName) || fallbackName;
      if (!name) return [];

      const positionRaw = typeof p.position === 'string' ? p.position : undefined;
      const birthObj = this.asRecord(p.birth);
      const birthDate =
        typeof p.birth === 'string'
          ? p.birth
          : typeof birthObj?.date === 'string'
            ? birthObj.date
            : undefined;

      return [
        {
          id: this.encodeId(rawId),
          name,
          teamName: 'Club por confirmar',
          position: this.translatePosition(positionRaw),
          nationality: typeof p.nationality === 'string' ? p.nationality : undefined,
          age: typeof p.age === 'number' ? p.age : this.computeAge(birthDate),
          photoUrl: typeof p.photo === 'string' ? p.photo : undefined,
          source: 'api-football' as const,
        },
      ];
    });

    const deduped = new Map<number, PlayerDirectoryItem>();
    for (const p of players) {
      if (!deduped.has(p.id)) deduped.set(p.id, p);
    }
    const result = Array.from(deduped.values()).slice(0, 40);
    return this.setCached(cacheKey, result, SEARCH_CACHE_TTL_MS);
  }

  async getPlayerById(encodedOrRawId: number): Promise<PlayerDetailResponse | null> {
    const rawPlayerId = this.decodeId(encodedOrRawId);
    const preferred = this.currentSeasonYear();
    const [playerResult, transfersRaw, trophiesRaw] = await Promise.all([
      this.requestSeasoned(
        (season) => `/players?id=${rawPlayerId}&season=${season}`,
        preferred,
        ENTITY_CACHE_TTL_MS,
      ),
      this.request(`/transfers?player=${rawPlayerId}`, ENTITY_CACHE_TTL_MS),
      this.request(`/trophies?player=${rawPlayerId}`, ENTITY_CACHE_TTL_MS),
    ]);
    const playerRaw = playerResult.data;
    const season = playerResult.seasonUsed;

    let rec = this.asRecord(playerRaw?.[0]);
    let pObj = this.asRecord(rec?.player);

    // Free-plan / season-limited fallback: profiles endpoint always returns basic player info.
    if (!pObj) {
      const profileRaw = await this.request(
        `/players/profiles?player=${rawPlayerId}`,
        ENTITY_CACHE_TTL_MS,
      );
      const profileRec = this.asRecord(profileRaw?.[0]);
      pObj = this.asRecord(profileRec?.player) ?? profileRec;
      if (!pObj) return null;
      rec = profileRec ?? { player: pObj };
    }

    const birthObj = this.asRecord(pObj.birth);
    const statsArr = Array.isArray(rec?.statistics)
      ? (rec!.statistics as Array<Record<string, unknown>>)
      : [];

    const parseNumber = (raw: unknown): number | undefined => {
      if (typeof raw === 'number') return raw;
      if (typeof raw === 'string') {
        const match = raw.match(/\d+/);
        return match ? Number(match[0]) : undefined;
      }
      return undefined;
    };

    const seenClubs = new Set<string>();
    const teams: PlayerClubRef[] = [];
    const addClub = (club: PlayerClubRef) => {
      if (!club.name || club.name === 'Agente libre') return;
      const key = club.name.toLowerCase();
      if (seenClubs.has(key)) return;
      seenClubs.add(key);
      teams.push(club);
    };

    const careerSeasons: PlayerSeasonRow[] = [];
    const seasonStats: Array<{ label: string; value: string }> = [];
    let primaryPos = 'Mediocampista';
    let jerseyNumber: number | undefined;

    for (const st of statsArr) {
      const teamObj = this.asRecord(st.team);
      const leagueObj = this.asRecord(st.league);
      const gamesObj = this.asRecord(st.games);
      const goalsObj = this.asRecord(st.goals);

      if (typeof teamObj?.name === 'string') {
        addClub({
          id: typeof teamObj.id === 'number' ? teamObj.id : 0,
          name: teamObj.name,
          logoUrl: typeof teamObj.logo === 'string' ? teamObj.logo : undefined,
        });
      }
      if (typeof gamesObj?.position === 'string') {
        primaryPos = this.translatePosition(gamesObj.position);
      }
      if (!jerseyNumber && typeof gamesObj?.number === 'number') {
        jerseyNumber = gamesObj.number;
      }

      const seasonVal = leagueObj?.season;
      const seasonLabel =
        typeof seasonVal === 'number'
          ? `${seasonVal}/${String((seasonVal + 1) % 100).padStart(2, '0')}`
          : String(season);
      careerSeasons.push({
        season: seasonLabel,
        league: typeof leagueObj?.name === 'string' ? leagueObj.name : 'Competición',
        appearances: String(gamesObj?.appearences ?? 0),
        minutes: String(gamesObj?.minutes ?? 0),
        goals: String(goalsObj?.total ?? 0),
        assists: String(goalsObj?.assists ?? 0),
        rating: typeof gamesObj?.rating === 'string' ? Number(gamesObj.rating).toFixed(2) : undefined,
      });
    }

    const firstSt = statsArr[0];
    if (firstSt) {
      const g = this.asRecord(firstSt.games);
      const goals = this.asRecord(firstSt.goals);
      const shots = this.asRecord(firstSt.shots);
      const passes = this.asRecord(firstSt.passes);
      if (g?.appearences != null) seasonStats.push({ label: 'Partidos', value: String(g.appearences) });
      if (g?.minutes != null) seasonStats.push({ label: 'Minutos', value: String(g.minutes) });
      if (goals?.total != null) seasonStats.push({ label: 'Goles', value: String(goals.total) });
      if (goals?.assists != null) seasonStats.push({ label: 'Asistencias', value: String(goals.assists) });
      if (shots?.total != null) seasonStats.push({ label: 'Tiros', value: String(shots.total) });
      if (passes?.key != null) seasonStats.push({ label: 'Pases clave', value: String(passes.key) });
    }

    // Transfers
    const transferEnvelope = this.asRecord(transfersRaw?.[0]);
    const rawTransfers = Array.isArray(transferEnvelope?.transfers)
      ? (transferEnvelope!.transfers as Array<Record<string, unknown>>)
      : [];
    const transfers: PlayerTransferRecord[] = rawTransfers.slice(0, 12).map((tr, idx) => {
      const teamsPair = this.asRecord(tr.teams);
      const outObj = this.asRecord(teamsPair?.out);
      const inObj = this.asRecord(teamsPair?.in);
      const fromTeam: PlayerClubRef = {
        id: typeof outObj?.id === 'number' ? outObj.id : idx * 2 + 1,
        name: typeof outObj?.name === 'string' ? outObj.name : 'Agente libre',
        logoUrl: typeof outObj?.logo === 'string' ? outObj.logo : undefined,
      };
      const toTeam: PlayerClubRef = {
        id: typeof inObj?.id === 'number' ? inObj.id : idx * 2 + 2,
        name: typeof inObj?.name === 'string' ? inObj.name : 'Agente libre',
        logoUrl: typeof inObj?.logo === 'string' ? inObj.logo : undefined,
      };
      addClub(toTeam);
      addClub(fromTeam);

      const rawType = typeof tr.type === 'string' ? tr.type : 'Traspaso';
      return {
        date: typeof tr.date === 'string' ? tr.date : '—',
        type: rawType === 'Loan' ? 'Cesión' : rawType === 'Free' ? 'Agente libre' : 'Traspaso',
        fee: rawType.includes('€') || rawType.includes('$') ? rawType : rawType === 'Loan' ? 'Cesión' : 'Libre / N.D.',
        fromTeam,
        toTeam,
      };
    });

    // Trophies
    const trophies: PlayerTrophyRecord[] = (trophiesRaw ?? [])
      .slice(0, 8)
      .flatMap((entry) => {
        const tr = this.asRecord(entry);
        const place = typeof tr?.place === 'string' ? tr.place : '';
        if (!place) return [];
        const title =
          place === 'Winner' ? 'Campeón' : place === '2nd Place' ? 'Subcampeón' : place;
        return [
          {
            title,
            league: typeof tr?.league === 'string' ? tr.league : undefined,
            season: typeof tr?.season === 'string' ? tr.season : undefined,
          },
        ];
      });

    const firstname = typeof pObj.firstname === 'string' ? pObj.firstname.trim() : '';
    const lastname = typeof pObj.lastname === 'string' ? pObj.lastname.trim() : '';
    const fullName = `${firstname} ${lastname}`.trim();
    const resolvedName =
      (typeof pObj.name === 'string' && pObj.name.trim()) || fullName || `Jugador ${rawPlayerId}`;

    const profile: PlayerProfileDetail = {
      id: this.encodeId(typeof pObj.id === 'number' ? pObj.id : rawPlayerId),
      name: resolvedName,
      photoUrl: typeof pObj.photo === 'string' ? pObj.photo : undefined,
      nationality: typeof pObj.nationality === 'string' ? pObj.nationality : 'Internacional',
      dateOfBirth: typeof birthObj?.date === 'string' ? birthObj.date : undefined,
      age: typeof pObj.age === 'number' ? pObj.age : undefined,
      heightCm: parseNumber(pObj.height),
      weightKg: parseNumber(pObj.weight),
      jerseyNumber,
      position: primaryPos,
      currentTeam: teams[0],
      teams,
      transfers,
      trophies,
      careerSeasons,
      seasonStats,
    };

    return { source: 'api-football', player: profile };
  }

  private translatePosition(raw?: string): string {
    if (!raw) return 'Mediocampista';
    const map: Record<string, string> = {
      Goalkeeper: 'Portero',
      Defender: 'Defensa',
      Midfielder: 'Mediocampista',
      Attacker: 'Delantero',
      G: 'POR',
      D: 'DEF',
      M: 'MED',
      F: 'DEL',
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

  private mapStatus(statusObj: Record<string, unknown> | null, time: string): string {
    const short = typeof statusObj?.short === 'string' ? statusObj.short.toUpperCase() : 'NS';
    const elapsed = typeof statusObj?.elapsed === 'number' ? statusObj.elapsed : null;
    if (['FT', 'AET', 'PEN'].includes(short)) return 'Finalizado';
    if (['1H', '2H', 'ET', 'BT', 'P', 'LIVE', 'HT'].includes(short)) {
      if (short === 'HT') return 'En vivo · Descanso';
      return elapsed ? `En vivo · ${elapsed}'` : 'En vivo';
    }
    return time && time !== '00:00' ? `Próximo · ${time}` : 'Próximo';
  }

  private mapSingleFixture(item: Record<string, unknown>): MatchListItem | null {
    const fixtureObj = this.asRecord(item.fixture);
    const leagueObj = this.asRecord(item.league);
    const teamsObj = this.asRecord(item.teams);
    const goalsObj = this.asRecord(item.goals);
    const homeObj = this.asRecord(teamsObj?.home);
    const awayObj = this.asRecord(teamsObj?.away);
    const id = typeof fixtureObj?.id === 'number' ? fixtureObj.id : null;
    if (!id || !homeObj || !awayObj) return null;

    const isoDate = typeof fixtureObj?.date === 'string' ? fixtureObj.date : '';
    const date = isoDate.length >= 10 ? isoDate.slice(0, 10) : '2026-01-01';
    const time = isoDate.length >= 16 ? isoDate.slice(11, 16) : '00:00';
    const status = this.mapStatus(this.asRecord(fixtureObj?.status), time);
    const venueObj = this.asRecord(fixtureObj?.venue);

    const homeName = typeof homeObj.name === 'string' ? homeObj.name : 'Local';
    const awayName = typeof awayObj.name === 'string' ? awayObj.name : 'Visitante';
    const homeScore = typeof goalsObj?.home === 'number' ? goalsObj.home : 0;
    const awayScore = typeof goalsObj?.away === 'number' ? goalsObj.away : 0;

    return {
      id,
      leagueId: typeof leagueObj?.id === 'number' ? leagueObj.id : undefined,
      competition: typeof leagueObj?.name === 'string' ? leagueObj.name : 'Competición',
      status,
      date,
      time,
      venue: typeof venueObj?.name === 'string' ? venueObj.name : 'Estadio por confirmar',
      homeTeam: {
        id: typeof homeObj.id === 'number' ? homeObj.id : id * 10 + 1,
        name: homeName,
        shortName: homeName.slice(0, 3).toUpperCase(),
        crest: homeName.slice(0, 3).toUpperCase(),
        logoUrl: typeof homeObj.logo === 'string' ? homeObj.logo : undefined,
        color: '#93000B',
      },
      awayTeam: {
        id: typeof awayObj.id === 'number' ? awayObj.id : id * 10 + 2,
        name: awayName,
        shortName: awayName.slice(0, 3).toUpperCase(),
        crest: awayName.slice(0, 3).toUpperCase(),
        logoUrl: typeof awayObj.logo === 'string' ? awayObj.logo : undefined,
        color: '#006A63',
      },
      homeScore,
      awayScore,
      homeXg: Number((homeScore > 0 ? homeScore * 0.85 + 0.35 : 0.72).toFixed(2)),
      awayXg: Number((awayScore > 0 ? awayScore * 0.85 + 0.3 : 0.64).toFixed(2)),
    };
  }

  private mapFixtures(raw: unknown[]): MatchListItem[] {
    const priorityIndex = new Map(PRIORITY_LEAGUE_IDS.map((id, idx) => [id, idx]));
    const seen = new Set<number>();
    const list: MatchListItem[] = [];
    for (const entry of raw) {
      const rec = this.asRecord(entry);
      if (!rec) continue;
      const mapped = this.mapSingleFixture(rec);
      if (!mapped || seen.has(mapped.id)) continue;
      seen.add(mapped.id);
      list.push(mapped);
    }

    return list.sort((a, b) => {
      const pa = a.leagueId && priorityIndex.has(a.leagueId) ? priorityIndex.get(a.leagueId)! : 9999;
      const pb = b.leagueId && priorityIndex.has(b.leagueId) ? priorityIndex.get(b.leagueId)! : 9999;
      if (pa !== pb) return pa - pb;
      return (b.date + b.time).localeCompare(a.date + a.time);
    });
  }

  private mapStandings(raw: unknown[]): StandingRow[] {
    const first = this.asRecord(raw[0]);
    const leagueObj = this.asRecord(first?.league);
    const groups = Array.isArray(leagueObj?.standings) ? (leagueObj!.standings as unknown[]) : [];
    const rows = Array.isArray(groups[0])
      ? (groups[0] as Array<Record<string, unknown>>)
      : [];

    return rows
      .map((r, idx) => {
        const teamObj = this.asRecord(r.team);
        const allObj = this.asRecord(r.all);
        const goalsObj = this.asRecord(allObj?.goals);
        const name = typeof teamObj?.name === 'string' ? teamObj.name : `Equipo ${idx + 1}`;
        const crest = name.slice(0, 3).toUpperCase();
        const formStr = typeof r.form === 'string' ? r.form : '';

        return {
          position: typeof r.rank === 'number' ? r.rank : idx + 1,
          teamId: typeof teamObj?.id === 'number' ? teamObj.id : idx + 1,
          teamName: name,
          crest,
          logoUrl: typeof teamObj?.logo === 'string' ? teamObj.logo : undefined,
          played: typeof allObj?.played === 'number' ? allObj.played : 0,
          won: typeof allObj?.win === 'number' ? allObj.win : 0,
          drawn: typeof allObj?.draw === 'number' ? allObj.draw : 0,
          lost: typeof allObj?.lose === 'number' ? allObj.lose : 0,
          goalsFor: typeof goalsObj?.for === 'number' ? goalsObj.for : 0,
          goalsAgainst: typeof goalsObj?.against === 'number' ? goalsObj.against : 0,
          points: typeof r.points === 'number' ? r.points : 0,
          form: formStr ? formStr.split('').slice(-5) : [],
        };
      })
      .sort((a, b) => a.position - b.position);
  }

  private mapMatchStats(
    item: Record<string, unknown>,
    homeTeamId: number,
    fallback: MatchStat[],
  ): MatchStat[] {
    const rawStats = Array.isArray(item.statistics)
      ? (item.statistics as Array<Record<string, unknown>>)
      : [];
    if (rawStats.length < 2) return fallback.map((s) => ({ ...s }));

    const labels: Record<string, { label: string; format: 'percent' | 'decimal' | 'int' }> = {
      'Ball Possession': { label: 'Posesión', format: 'percent' },
      'expected_goals': { label: 'Goles esperados (xG)', format: 'decimal' },
      'Shots on Goal': { label: 'Tiros a puerta', format: 'int' },
      'Total Shots': { label: 'Tiros totales', format: 'int' },
      'Corner Kicks': { label: 'Saques de esquina', format: 'int' },
      'Total passes': { label: 'Pases totales', format: 'int' },
      'Passes %': { label: 'Precisión de pase', format: 'percent' },
      Fouls: { label: 'Faltas', format: 'int' },
      'Yellow Cards': { label: 'Tarjetas amarillas', format: 'int' },
    };

    const bucket = new Map<string, MatchStat>();
    for (const teamBlock of rawStats) {
      const tid = this.asRecord(teamBlock.team)?.id;
      const isHome = tid === homeTeamId;
      const list = Array.isArray(teamBlock.statistics)
        ? (teamBlock.statistics as Array<Record<string, unknown>>)
        : [];
      for (const s of list) {
        const type = typeof s.type === 'string' ? s.type : '';
        const meta = labels[type];
        if (!meta) continue;
        const val =
          typeof s.value === 'number'
            ? s.value
            : typeof s.value === 'string'
              ? Number(s.value.replace('%', ''))
              : 0;
        if (Number.isNaN(val)) continue;
        const entry = bucket.get(type) ?? {
          label: meta.label,
          home: 0,
          away: 0,
          format: meta.format,
        };
        if (isHome) entry.home = val;
        else entry.away = val;
        bucket.set(type, entry);
      }
    }

    const mapped = Array.from(bucket.values());
    return mapped.length > 0 ? mapped : fallback.map((s) => ({ ...s }));
  }

  private mapMatchPlayers(
    item: Record<string, unknown>,
    homeTeam: MatchListItem['homeTeam'],
    awayTeam: MatchListItem['awayTeam'],
    isUpcoming: boolean,
  ): MatchPlayer[] {
    const playersBlocks = Array.isArray(item.players)
      ? (item.players as Array<Record<string, unknown>>)
      : [];

    if (!isUpcoming && playersBlocks.length > 0) {
      const out: MatchPlayer[] = [];
      for (const block of playersBlocks) {
        const teamObj = this.asRecord(block.team);
        const tid = typeof teamObj?.id === 'number' ? teamObj.id : homeTeam.id;
        const tName =
          typeof teamObj?.name === 'string'
            ? teamObj.name
            : tid === homeTeam.id
              ? homeTeam.name
              : awayTeam.name;
        const plist = Array.isArray(block.players)
          ? (block.players as Array<Record<string, unknown>>)
          : [];
        for (const pEntry of plist.slice(0, 6)) {
          const pObj = this.asRecord(pEntry.player);
          const stats = Array.isArray(pEntry.statistics)
            ? this.asRecord(pEntry.statistics[0])
            : null;
          const games = this.asRecord(stats?.games);
          const passes = this.asRecord(stats?.passes);
          const shots = this.asRecord(stats?.shots);
          const goals = this.asRecord(stats?.goals);
          const pid = typeof pObj?.id === 'number' ? pObj.id : 0;
          const name = typeof pObj?.name === 'string' ? pObj.name : '';
          if (!pid || !name) continue;

          const ratingNum =
            typeof games?.rating === 'string' ? Number(games.rating) : undefined;
          const minutes = typeof games?.minutes === 'number' ? games.minutes : undefined;
          const matchStats: Array<{ label: string; value: string }> = [];
          if (minutes != null) matchStats.push({ label: 'Minutos', value: `${minutes}'` });
          if (passes?.total != null) matchStats.push({ label: 'Pases', value: String(passes.total) });
          if (passes?.accuracy != null) matchStats.push({ label: 'Precisión', value: `${passes.accuracy}%` });
          if (passes?.key != null) matchStats.push({ label: 'Pases clave', value: String(passes.key) });
          if (shots?.total != null) matchStats.push({ label: 'Tiros', value: String(shots.total) });
          if (goals?.total != null) matchStats.push({ label: 'Goles', value: String(goals.total) });

          out.push({
            id: pid,
            name,
            teamId: tid,
            teamName: tName,
            position: this.translatePosition(typeof games?.position === 'string' ? games.position : undefined),
            photoUrl: typeof pObj?.photo === 'string' ? pObj.photo : undefined,
            jerseyNumber: typeof games?.number === 'number' ? games.number : undefined,
            minutesPlayed: minutes,
            rating: ratingNum && Number.isFinite(ratingNum) ? Number(ratingNum.toFixed(1)) : undefined,
            touches: typeof passes?.total === 'number' ? passes.total : 45,
            xg: Number(((typeof shots?.on === 'number' ? shots.on : 0) * 0.25 + 0.12).toFixed(2)),
            matchStats,
          });
        }
      }
      if (out.length > 0) return out;
    }

    // Lineups fallback (without fake stats on upcoming)
    const lineups = Array.isArray(item.lineups)
      ? (item.lineups as Array<Record<string, unknown>>)
      : [];
    const out: MatchPlayer[] = [];
    for (const block of lineups) {
      const teamObj = this.asRecord(block.team);
      const tid = typeof teamObj?.id === 'number' ? teamObj.id : homeTeam.id;
      const tName = typeof teamObj?.name === 'string' ? teamObj.name : homeTeam.name;
      const startXI = Array.isArray(block.startXI)
        ? (block.startXI as Array<Record<string, unknown>>)
        : [];
      for (const s of startXI.slice(0, 6)) {
        const pObj = this.asRecord(s.player);
        const pid = typeof pObj?.id === 'number' ? pObj.id : 0;
        const name = typeof pObj?.name === 'string' ? pObj.name : '';
        if (!pid || !name) continue;
        out.push({
          id: pid,
          name,
          teamId: tid,
          teamName: tName,
          position: this.translatePosition(typeof pObj?.pos === 'string' ? pObj.pos : undefined),
          jerseyNumber: typeof pObj?.number === 'number' ? pObj.number : undefined,
        });
      }
    }
    return out;
  }

  private async fetchSquadPreview(
    homeTeam: MatchListItem['homeTeam'],
    awayTeam: MatchListItem['awayTeam'],
  ): Promise<MatchPlayer[]> {
    const [homeRes, awayRes] = await Promise.all([
      this.request(`/players/squads?team=${homeTeam.id}`, ENTITY_CACHE_TTL_MS),
      this.request(`/players/squads?team=${awayTeam.id}`, ENTITY_CACHE_TTL_MS),
    ]);

    const mapSquad = (raw: unknown[] | null, team: MatchListItem['homeTeam']): MatchPlayer[] => {
      const first = this.asRecord(raw?.[0]);
      const list = Array.isArray(first?.players)
        ? (first!.players as Array<Record<string, unknown>>)
        : [];
      return list.slice(0, 6).flatMap((p) => {
        const pid = typeof p.id === 'number' ? p.id : null;
        const name = typeof p.name === 'string' ? p.name : null;
        if (!pid || !name) return [];
        return [
          {
            id: pid,
            name,
            teamId: team.id,
            teamName: team.name,
            position: this.translatePosition(typeof p.position === 'string' ? p.position : undefined),
            photoUrl: typeof p.photo === 'string' ? p.photo : undefined,
            jerseyNumber: typeof p.number === 'number' ? p.number : undefined,
          },
        ];
      });
    };

    return [...mapSquad(homeRes, homeTeam), ...mapSquad(awayRes, awayTeam)];
  }
}
