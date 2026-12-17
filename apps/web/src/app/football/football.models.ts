export type DataSource = 'sportmonks' | 'fallback';

export interface TeamRef {
  id: number;
  name: string;
  shortName: string;
  crest: string;
  color: string;
}

export interface MatchListItem {
  id: number;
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

export interface MatchDetail extends MatchListItem {
  source: DataSource;
  stats: MatchStat[];
  keyPlayers: Array<{
    id: number;
    name: string;
    teamName: string;
    position: string;
    xg: number;
    touches: number;
  }>;
  tacticalNote: string;
  heatmap: { teamName: string; points: HeatPoint[]; zones: HeatZone[] };
}

export interface StandingRow {
  position: number;
  teamName: string;
  crest: string;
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
  league: string;
  country: string;
}

export interface TeamsResponse {
  source: DataSource;
  featured: TeamCard[];
  standings: StandingRow[];
}

export interface StatsResponse {
  source: DataSource;
  advancedMetrics: Array<{ label: string; value: string; context: string }>;
  xgTable: Array<{ teamName: string; crest: string; xg: number; goals: number }>;
  leaders: Array<{ rank: number; playerName: string; teamName: string; value: number; metric: string }>;
}

export interface HeatmapSummary {
  playerId: number;
  playerName: string;
  teamName: string;
  position: string;
  xg: number;
  touches: number;
}

export interface HeatmapDetailResponse {
  source: DataSource;
  heatmap: {
    playerName: string;
    teamName: string;
    position: string;
    summary: string;
    points: HeatPoint[];
    zones: HeatZone[];
  };
}
