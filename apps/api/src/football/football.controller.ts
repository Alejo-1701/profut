import { Controller, Get, Param, ParseIntPipe, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FootballService } from './football.service';

@Controller('football')
@UseGuards(JwtAuthGuard)
export class FootballController {
  constructor(private readonly footballService: FootballService) {}

  @Get('leagues')
  getLeagues() {
    return this.footballService.getLeagues();
  }

  @Get('matches')
  getMatches(@Query('leagueId') leagueId?: string) {
    const parsed = leagueId ? Number(leagueId) : undefined;
    return this.footballService.getMatches(Number.isFinite(parsed) ? parsed : undefined);
  }

  @Get('matches/:id')
  getMatchById(@Param('id', ParseIntPipe) id: number) {
    return this.footballService.getMatchById(id);
  }

  @Get('teams')
  getTeams(@Query('leagueId') leagueId?: string) {
    const parsed = leagueId ? Number(leagueId) : undefined;
    return this.footballService.getTeams(Number.isFinite(parsed) ? parsed : undefined);
  }

  @Get('teams/:teamId/matches')
  getTeamMatches(@Param('teamId', ParseIntPipe) teamId: number) {
    return this.footballService.getTeamMatches(teamId);
  }

  @Get('stats')
  getStats(@Query('leagueId') leagueId?: string) {
    const parsed = leagueId ? Number(leagueId) : undefined;
    return this.footballService.getStats(Number.isFinite(parsed) ? parsed : undefined);
  }

  @Get('heatmaps')
  getHeatmaps(@Query('matchId') matchId?: string) {
    const parsed = matchId ? Number(matchId) : undefined;
    return this.footballService.getHeatmaps(Number.isFinite(parsed) ? parsed : undefined);
  }

  @Get('heatmaps/:playerId')
  getHeatmapByPlayer(
    @Param('playerId', ParseIntPipe) playerId: number,
    @Query('matchId') matchId?: string,
  ) {
    const parsed = matchId ? Number(matchId) : undefined;
    return this.footballService.getHeatmapByPlayer(
      playerId,
      Number.isFinite(parsed) ? parsed : undefined,
    );
  }

  @Get('players/:playerId')
  getPlayerById(@Param('playerId', ParseIntPipe) playerId: number) {
    return this.footballService.getPlayerById(playerId);
  }
}
