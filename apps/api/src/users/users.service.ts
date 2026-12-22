import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthService, SafeUser } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreateFavoriteDto } from './dto/create-favorite.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

export type FavoriteType = 'league' | 'team' | 'player';

export interface FavoriteItem {
  id: number;
  userId: number;
  type: FavoriteType;
  externalId: number;
  name: string;
  subtitle: string | null;
  imageUrl: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
}

export interface FavoritesGrouped {
  leagues: FavoriteItem[];
  teams: FavoriteItem[];
  players: FavoriteItem[];
}

const ALLOWED_FAVORITE_TYPES: FavoriteType[] = ['league', 'team', 'player'];
const MAX_AVATAR_DATA_URL_LENGTH = 280000;
const AVATAR_DATA_URL_REGEX =
  /^data:image\/(webp|jpeg|jpg|png);base64,[A-Za-z0-9+/=]+$/;
const AVATAR_HTTP_URL_REGEX = /^https?:\/\/.+/i;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authService: AuthService,
  ) {}

  private normalizeNullableString(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const trimmed = value.trim();
    return trimmed === '' ? null : trimmed;
  }

  private parseMetadata(metadata: string | null): Record<string, unknown> | null {
    if (!metadata) return null;
    try {
      const parsed = JSON.parse(metadata) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
      return null;
    } catch {
      return null;
    }
  }

  private serializeMetadata(
    metadata: Record<string, unknown> | undefined,
  ): string | null | undefined {
    if (metadata === undefined) return undefined;
    return JSON.stringify(metadata);
  }

  private toFavoriteItem(favorite: {
    id: number;
    userId: number;
    type: string;
    externalId: number;
    name: string;
    subtitle: string | null;
    imageUrl: string | null;
    metadata: string | null;
    createdAt: Date;
  }): FavoriteItem {
    return {
      id: favorite.id,
      userId: favorite.userId,
      type: favorite.type as FavoriteType,
      externalId: favorite.externalId,
      name: favorite.name,
      subtitle: favorite.subtitle,
      imageUrl: favorite.imageUrl,
      metadata: this.parseMetadata(favorite.metadata),
      createdAt: favorite.createdAt,
    };
  }

  private groupFavorites(items: FavoriteItem[]): FavoritesGrouped {
    return {
      leagues: items.filter((item) => item.type === 'league'),
      teams: items.filter((item) => item.type === 'team'),
      players: items.filter((item) => item.type === 'player'),
    };
  }

  private assertFavoriteType(type: string): FavoriteType {
    if (!ALLOWED_FAVORITE_TYPES.includes(type as FavoriteType)) {
      throw new BadRequestException('Tipo de favorito inválido.');
    }
    return type as FavoriteType;
  }

  private validateAvatarUrl(value: string | null | undefined): string | null | undefined {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const trimmed = value.trim();
    if (trimmed === '') return null;

    if (AVATAR_DATA_URL_REGEX.test(trimmed)) {
      if (trimmed.length > MAX_AVATAR_DATA_URL_LENGTH) {
        throw new BadRequestException(
          'La imagen de perfil es demasiado grande. Usa una imagen más pequeña.',
        );
      }
      return trimmed;
    }

    if (AVATAR_HTTP_URL_REGEX.test(trimmed)) {
      try {
        const url = new URL(trimmed);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
          throw new BadRequestException('La URL de la foto de perfil no es válida.');
        }
        return trimmed;
      } catch (error) {
        if (error instanceof BadRequestException) throw error;
        throw new BadRequestException('La URL de la foto de perfil no es válida.');
      }
    }

    throw new BadRequestException(
      'La foto de perfil debe ser una URL http(s) válida o una imagen base64 (webp/jpeg/jpg/png).',
    );
  }

  async getProfile(
    userId: number,
  ): Promise<{ user: SafeUser; favorites: FavoritesGrouped }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Usuario no autenticado.');
    }

    const favorites = await this.prisma.userFavorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    return {
      user: this.authService.toSafeUser(user),
      favorites: this.groupFavorites(favorites.map((f) => this.toFavoriteItem(f))),
    };
  }

  async getFavorites(
    userId: number,
    type?: string,
  ): Promise<FavoritesGrouped | FavoriteItem[]> {
    const where: Prisma.UserFavoriteWhereInput = { userId };
    if (type) {
      where.type = this.assertFavoriteType(type);
    }

    const favorites = await this.prisma.userFavorite.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
    const items = favorites.map((f) => this.toFavoriteItem(f));

    if (type) {
      return items;
    }
    return this.groupFavorites(items);
  }

  async updateProfile(
    userId: number,
    dto: UpdateProfileDto,
  ): Promise<{ user: SafeUser }> {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new UnauthorizedException('Usuario no autenticado.');
    }

    const data: Prisma.UserUpdateInput = {};

    if (dto.displayName !== undefined) {
      data.displayName = this.normalizeNullableString(dto.displayName);
    }

    if (dto.bio !== undefined) {
      data.bio = this.normalizeNullableString(dto.bio);
    }

    if (dto.avatarUrl !== undefined) {
      data.avatarUrl = this.validateAvatarUrl(dto.avatarUrl);
    }

    if (dto.defaultLeagueId !== undefined) {
      data.defaultLeagueId = dto.defaultLeagueId === null ? null : dto.defaultLeagueId;
    }

    if (dto.email !== undefined) {
      const normalizedEmail = this.normalizeNullableString(dto.email)?.toLowerCase() ?? null;
      if (normalizedEmail && normalizedEmail !== existing.email) {
        const conflict = await this.prisma.user.findFirst({
          where: {
            email: normalizedEmail,
            NOT: { id: userId },
          },
          select: { id: true },
        });
        if (conflict) {
          throw new ConflictException('Ese correo ya está en uso por otro usuario.');
        }
      }
      data.email = normalizedEmail;
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data,
    });

    return { user: this.authService.toSafeUser(updated) };
  }

  async changePassword(
    userId: number,
    dto: ChangePasswordDto,
  ): Promise<{ message: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Usuario no autenticado.');
    }

    const hasCurrentPassword = typeof dto.currentPassword === 'string' && dto.currentPassword.length > 0;
    const mustValidateCurrent = !user.googleId || hasCurrentPassword;

    if (mustValidateCurrent) {
      if (!hasCurrentPassword) {
        throw new BadRequestException('Debes indicar tu contraseña actual.');
      }
      const valid = await bcrypt.compare(dto.currentPassword as string, user.passwordHash);
      if (!valid) {
        throw new UnauthorizedException('La contraseña actual no es correcta.');
      }
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash },
    });

    return { message: 'Contraseña actualizada correctamente.' };
  }

  async addFavorite(userId: number, dto: CreateFavoriteDto): Promise<FavoriteItem> {
    const type = this.assertFavoriteType(dto.type);
    const metadata = this.serializeMetadata(dto.metadata);

    const favorite = await this.prisma.userFavorite.upsert({
      where: {
        userId_type_externalId: {
          userId,
          type,
          externalId: dto.externalId,
        },
      },
      create: {
        userId,
        type,
        externalId: dto.externalId,
        name: dto.name.trim(),
        subtitle: this.normalizeNullableString(dto.subtitle) ?? null,
        imageUrl: this.normalizeNullableString(dto.imageUrl) ?? null,
        metadata: metadata ?? null,
      },
      update: {
        name: dto.name.trim(),
        subtitle: this.normalizeNullableString(dto.subtitle) ?? null,
        imageUrl: this.normalizeNullableString(dto.imageUrl) ?? null,
        ...(metadata !== undefined ? { metadata } : {}),
      },
    });

    return this.toFavoriteItem(favorite);
  }

  async removeFavorite(
    userId: number,
    type: string,
    externalId: number,
  ): Promise<{ removed: boolean }> {
    const favoriteType = this.assertFavoriteType(type);
    await this.prisma.userFavorite.deleteMany({
      where: {
        userId,
        type: favoriteType,
        externalId,
      },
    });
    return { removed: true };
  }
}
