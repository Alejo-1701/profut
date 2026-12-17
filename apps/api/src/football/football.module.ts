import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { FootballController } from './football.controller';
import { FootballService } from './football.service';

@Module({
  imports: [AuthModule],
  controllers: [FootballController],
  providers: [FootballService],
})
export class FootballModule {}
