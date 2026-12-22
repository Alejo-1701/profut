import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateFavoriteDto } from './dto/create-favorite.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

type AuthRequest = Request & { user: { sub: number; username: string } };

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('profile')
  getProfile(@Req() req: AuthRequest) {
    return this.usersService.getProfile(req.user.sub);
  }

  @Patch('profile')
  updateProfile(@Req() req: AuthRequest, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(req.user.sub, dto);
  }

  @Patch('password')
  changePassword(@Req() req: AuthRequest, @Body() dto: ChangePasswordDto) {
    return this.usersService.changePassword(req.user.sub, dto);
  }

  @Get('favorites')
  getFavorites(@Req() req: AuthRequest, @Query('type') type?: string) {
    return this.usersService.getFavorites(req.user.sub, type);
  }

  @Post('favorites')
  addFavorite(@Req() req: AuthRequest, @Body() dto: CreateFavoriteDto) {
    return this.usersService.addFavorite(req.user.sub, dto);
  }

  @Delete('favorites/:type/:externalId')
  removeFavorite(
    @Req() req: AuthRequest,
    @Param('type') type: string,
    @Param('externalId', ParseIntPipe) externalId: number,
  ) {
    return this.usersService.removeFavorite(req.user.sub, type, externalId);
  }
}
