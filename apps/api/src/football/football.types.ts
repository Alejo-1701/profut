export type DataSource = 'sportmonks' | 'fallback';

export interface TeamRef {
  id: number;
  name: string;
  shortName: string;
  crest: string;
  color: string;
}

export interface MatchPlayer {
  id: number;
  name: string;
  teamId: number;
  teamName: string;
  position: string;
  xg: number;
  touches: number;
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

export interface StandingRow {
  position: number;
  teamId: number;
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
  color: string;
  league: string;
  country: string;
}

export interface TeamsResponse {
  source: DataSource;
  featured: TeamCard[];
  standings: StandingRow[];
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
  xg: number;
  touches: number;
}

export interface HeatmapsResponse {
  source: DataSource;
  players: HeatmapSummary[];
}

export interface HeatmapDetailResponse {
  source: DataSource;
  heatmap: HeatmapLayer;
}
