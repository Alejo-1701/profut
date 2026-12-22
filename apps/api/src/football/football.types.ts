export type DataSource = 'sportmonks' | 'football-data' | 'hybrid' | 'api-football' | 'fallback';

export interface LeagueSummary {
  id: number;
  name: string;
  country: string;
  shortCode: string;
  logoUrl?: string;
  seasonId?: number;
  seasonName?: string;
}

export interface TeamRef {
  id: number;
  name: string;
  shortName: string;
  crest: string;
  logoUrl?: string;
  color: string;
}

export interface MatchPlayer {
  id: number;
  name: string;
  teamId: number;
  teamName: string;
  position: string;
  photoUrl?: string;
  jerseyNumber?: number;
  minutesPlayed?: number;
  rating?: number;
  xg?: number;
  touches?: number;
  matchStats?: Array<{ label: string; value: string }>;
}

export interface PlayerClubRef {
  id: number;
  name: string;
  logoUrl?: string;
}

export interface PlayerTransferRecord {
  date: string;
  type: string;
  fee?: string;
  fromTeam: PlayerClubRef;
  toTeam: PlayerClubRef;
}

export interface PlayerTrophyRecord {
  title: string;
  league?: string;
  season?: string;
}

export interface PlayerSeasonRow {
  season: string;
  league: string;
  appearances: string;
  minutes: string;
  goals: string;
  assists: string;
  rating?: string;
}

export interface PlayerProfileDetail {
  id: number;
  name: string;
  commonName?: string;
  photoUrl?: string;
  nationality: string;
  dateOfBirth?: string;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  preferredFoot?: string;
  jerseyNumber?: number;
  contractStart?: string;
  contractEnd?: string;
  position: string;
  detailedPosition?: string;
  currentTeam?: PlayerClubRef;
  teams: PlayerClubRef[];
  transfers: PlayerTransferRecord[];
  trophies: PlayerTrophyRecord[];
  careerSeasons: PlayerSeasonRow[];
  seasonStats: Array<{ label: string; value: string }>;
}

export interface PlayerDetailResponse {
  source: DataSource;
  player: PlayerProfileDetail;
}

export interface MatchStat {
  label: string;
  home: number;
  away: number;
  format?: 'percent' | 'decimal' | 'int';
}

export interface HeatZone {
  zone: 'Defensivo' | 'Medio' | 'Ofensivo';
  touches: number;
  percent: number;
}

export interface HeatPoint {
  x: number;
  y: number;
  intensity: number;
}

export interface HeatmapLayer {
  playerId: number;
  playerName: string;
  teamId: number;
  teamName: string;
  position: string;
  xg: number;
  summary: string;
  points: HeatPoint[];
  zones: HeatZone[];
}

export interface MatchDetail {
  id: number;
  source: DataSource;
  status: string;
  venue: string;
  date: string;
  time: string;
  competition: string;
  leagueId?: number;
  homeTeam: TeamRef;
  awayTeam: TeamRef;
  homeScore: number;
  awayScore: number;
  homeXg: number;
  awayXg: number;
  stats: MatchStat[];
  keyPlayers: MatchPlayer[];
  tacticalNote: string;
  heatmap: {
    teamId: number;
    teamName: string;
    points: HeatPoint[];
    zones: HeatZone[];
  };
}

export interface MatchListItem {
  id: number;
  leagueId?: number;
  competition: string;
  status: string;
  date: string;
  time: string;
  venue: string;
  homeTeam: TeamRef;
  awayTeam: TeamRef;
  homeScore: number;
  awayScore: number;
  homeXg: number;
  awayXg: number;
}

export interface MatchesResponse {
  source: DataSource;
  leagues: LeagueSummary[];
  matches: MatchListItem[];
}

export interface StandingRow {
  position: number;
  teamId: number;
  teamName: string;
  crest: string;
  logoUrl?: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
  form: string[];
}

export interface TeamCard {
  id: number;
  name: string;
  shortName: string;
  crest: string;
  logoUrl?: string;
  color: string;
  league: string;
  country: string;
}

export interface TeamsResponse {
  source: DataSource;
  leagues: LeagueSummary[];
  selectedLeagueId: number | null;
  featured: TeamCard[];
  standings: StandingRow[];
}

export interface TeamProfile {
  id: number;
  name: string;
  shortName: string;
  crest: string;
  logoUrl?: string;
  country: string;
  venue: string;
  founded?: number;
}

export interface TeamMatchesResponse {
  source: DataSource;
  team: TeamProfile;
  matches: MatchListItem[];
}

export interface AdvancedMetric {
  label: string;
  value: string;
  context: string;
}

export interface XgTeam {
  teamId: number;
  teamName: string;
  crest: string;
  logoUrl?: string;
  xg: number;
  goals: number;
}

export interface Leader {
  rank: number;
  playerId: number;
  playerName: string;
  teamName: string;
  value: number;
  metric: string;
}

export interface StatsResponse {
  source: DataSource;
  leagues: LeagueSummary[];
  selectedLeagueId: number | null;
  advancedMetrics: AdvancedMetric[];
  xgTable: XgTeam[];
  leaders: Leader[];
}

export interface HeatmapSummary {
  playerId: number;
  playerName: string;
  teamId: number;
  teamName: string;
  position: string;
  photoUrl?: string;
  jerseyNumber?: number;
  rating?: number;
  minutesPlayed?: number;
  isHome?: boolean;
  xg: number;
  touches: number;
}

export interface HeatmapsResponse {
  source: DataSource;
  match?: MatchListItem;
  players: HeatmapSummary[];
  heatmaps?: HeatmapLayer[];
}

export interface HeatmapDetailResponse {
  source: DataSource;
  heatmap: HeatmapLayer;
}

export interface PlayerDirectoryItem {
  id: number;
  name: string;
  teamId?: number;
  teamName: string;
  teamLogoUrl?: string;
  leagueName?: string;
  position: string;
  nationality?: string;
  age?: number;
  jerseyNumber?: number;
  photoUrl?: string;
  goals?: number;
  assists?: number;
  appearances?: number;
  source: DataSource;
}

export interface PlayersDirectoryResponse {
  source: DataSource;
  query: string;
  leagues: LeagueSummary[];
  selectedLeagueId: number | null;
  teams: Array<{ id: number; name: string; logoUrl?: string }>;
  players: PlayerDirectoryItem[];
}
