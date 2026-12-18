import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ApiFootballClient } from './api-football.client';
import { FootballController } from './football.controller';
import { FootballDataClient } from './football-data.client';
import { FootballService } from './football.service';

@Module({
  imports: [AuthModule],
  controllers: [FootballController],
  providers: [ApiFootballClient, FootballDataClient, FootballService],
})
export class FootballModule {}
