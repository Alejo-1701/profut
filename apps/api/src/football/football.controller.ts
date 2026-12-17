import { Controller, Get, Param, ParseIntPipe, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { FootballService } from './football.service';

@Controller('football')
@UseGuards(JwtAuthGuard)
export class FootballController {
  constructor(private readonly footballService: FootballService) {}

  @Get('matches')
  getMatches() {
    return this.footballService.getMatches();
  }

  @Get('matches/:id')
  getMatchById(@Param('id', ParseIntPipe) id: number) {
    return this.footballService.getMatchById(id);
  }

  @Get('teams')
  getTeams() {
    return this.footballService.getTeams();
  }

  @Get('stats')
  getStats() {
    return this.footballService.getStats();
  }

  @Get('heatmaps')
  getHeatmaps() {
    return this.footballService.getHeatmaps();
  }

  @Get('heatmaps/:playerId')
  getHeatmapByPlayer(@Param('playerId', ParseIntPipe) playerId: number) {
    return this.footballService.getHeatmapByPlayer(playerId);
  }
}
