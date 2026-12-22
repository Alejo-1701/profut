import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { UsersService } from './users.service';

jest.mock('bcryptjs', () => ({
  compare: jest.fn(),
  hash: jest.fn(),
}));

describe('UsersService', () => {
  const mockPrisma = {
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
    userFavorite: {
      findMany: jest.fn(),
      upsert: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const mockAuthService = {
    toSafeUser: jest.fn((user: any) => ({
      id: user.id,
      username: user.username,
      email: user.email ?? null,
      displayName: user.displayName ?? null,
      avatarUrl: user.avatarUrl ?? null,
      bio: user.bio ?? null,
      defaultLeagueId: user.defaultLeagueId ?? null,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    })),
  };

  let service: UsersService;

  const baseUser = {
    id: 1,
    username: 'demo',
    email: 'demo@profut.app',
    googleId: null,
    displayName: 'Demo',
    avatarUrl: null,
    bio: null,
    defaultLeagueId: null,
    passwordHash: 'hashed-password',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new UsersService(mockPrisma as any, mockAuthService as any);
  });

  describe('getProfile', () => {
    it('returns safe user and grouped favorites', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);
      mockPrisma.userFavorite.findMany.mockResolvedValue([
        {
          id: 10,
          userId: 1,
          type: 'league',
          externalId: 8,
          name: 'Premier League',
          subtitle: 'England',
          imageUrl: 'https://img/league.png',
          metadata: '{"shortCode":"PL"}',
          createdAt: new Date('2026-01-02T00:00:00.000Z'),
        },
        {
          id: 11,
          userId: 1,
          type: 'team',
          externalId: 33,
          name: 'Real Madrid',
          subtitle: 'LaLiga',
          imageUrl: 'https://img/team.png',
          metadata: '{"abbr":"RMA"}',
          createdAt: new Date('2026-01-03T00:00:00.000Z'),
        },
      ]);

      const result = await service.getProfile(1);

      expect(mockPrisma.user.findUnique).toHaveBeenCalledWith({ where: { id: 1 } });
      expect(result.user).toEqual({
        id: 1,
        username: 'demo',
        email: 'demo@profut.app',
        displayName: 'Demo',
        avatarUrl: null,
        bio: null,
        defaultLeagueId: null,
        createdAt: baseUser.createdAt,
        updatedAt: baseUser.updatedAt,
      });
      expect(result.favorites.leagues.length).toBe(1);
      expect(result.favorites.teams.length).toBe(1);
      expect(result.favorites.players.length).toBe(0);
      expect(result.favorites.leagues[0].metadata).toEqual({ shortCode: 'PL' });
    });
  });

  describe('updateProfile', () => {
    it('updates profile fields and normalizes empty strings to null', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);
      mockPrisma.user.update.mockResolvedValue({
        ...baseUser,
        displayName: 'Nuevo Nombre',
        bio: null,
        avatarUrl: null,
        email: null,
        defaultLeagueId: 8,
      });

      const result = await service.updateProfile(1, {
        displayName: '  Nuevo Nombre  ',
        bio: '   ',
        avatarUrl: '',
        email: '',
        defaultLeagueId: 8,
      });

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: {
          displayName: 'Nuevo Nombre',
          bio: null,
          avatarUrl: null,
          defaultLeagueId: 8,
          email: null,
        },
      });
      expect(result.user.displayName).toBe('Nuevo Nombre');
      expect(result.user.defaultLeagueId).toBe(8);
    });

    it('rejects invalid avatar url format', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);

      let error: unknown;
      try {
        await service.updateProfile(1, { avatarUrl: 'ftp://bad-image' });
      } catch (err) {
        error = err;
      }

      expect(error).toBeInstanceOf(BadRequestException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });

    it('rejects oversized base64 avatar data url', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);
      const oversized = `data:image/png;base64,${'a'.repeat(280001)}`;

      let error: unknown;
      try {
        await service.updateProfile(1, { avatarUrl: oversized });
      } catch (err) {
        error = err;
      }

      expect(error).toBeInstanceOf(BadRequestException);
    });

    it('accepts valid webp data url avatar', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);
      mockPrisma.user.update.mockResolvedValue({
        ...baseUser,
        avatarUrl: 'data:image/webp;base64,AAAA',
      });

      await service.updateProfile(1, { avatarUrl: 'data:image/webp;base64,AAAA' });

      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { avatarUrl: 'data:image/webp;base64,AAAA' },
      });
    });

    it('throws conflict when email belongs to another user', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);
      mockPrisma.user.findFirst.mockResolvedValue({ id: 2 });

      let error: unknown;
      try {
        await service.updateProfile(1, { email: 'taken@profut.app' });
      } catch (err) {
        error = err;
      }

      expect(error).toBeInstanceOf(ConflictException);
      expect(mockPrisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('changePassword', () => {
    it('changes password when current password is valid', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (bcrypt.hash as jest.Mock).mockResolvedValue('new-hash');
      mockPrisma.user.update.mockResolvedValue({ ...baseUser, passwordHash: 'new-hash' });

      const result = await service.changePassword(1, {
        currentPassword: 'old-pass',
        newPassword: 'new-pass',
      });

      expect(bcrypt.compare).toHaveBeenCalledWith('old-pass', 'hashed-password');
      expect(bcrypt.hash).toHaveBeenCalledWith('new-pass', 10);
      expect(mockPrisma.user.update).toHaveBeenCalledWith({
        where: { id: 1 },
        data: { passwordHash: 'new-hash' },
      });
      expect(result).toEqual({ message: 'Contraseña actualizada correctamente.' });
    });

    it('rejects wrong current password', async () => {
      mockPrisma.user.findUnique.mockResolvedValue(baseUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      let error: unknown;
      try {
        await service.changePassword(1, {
          currentPassword: 'bad-pass',
          newPassword: 'new-pass',
        });
      } catch (err) {
        error = err;
      }

      expect(error).toBeInstanceOf(UnauthorizedException);
    });

    it('allows google user without current password to set a password', async () => {
      mockPrisma.user.findUnique.mockResolvedValue({
        ...baseUser,
        googleId: 'google-123',
      });
      (bcrypt.hash as jest.Mock).mockResolvedValue('new-hash');
      mockPrisma.user.update.mockResolvedValue({ ...baseUser, passwordHash: 'new-hash' });

      const result = await service.changePassword(1, { newPassword: 'new-pass' });

      expect(bcrypt.compare).not.toHaveBeenCalled();
      expect(bcrypt.hash).toHaveBeenCalledWith('new-pass', 10);
      expect(result.message).toContain('actualizada');
    });
  });

  describe('favorites', () => {
    it('adds favorite with upsert (idempotent)', async () => {
      mockPrisma.userFavorite.upsert.mockResolvedValue({
        id: 50,
        userId: 1,
        type: 'team',
        externalId: 10,
        name: 'Arsenal',
        subtitle: 'Premier League',
        imageUrl: 'https://img/arsenal.png',
        metadata: '{"leagueId":8}',
        createdAt: new Date('2026-01-04T00:00:00.000Z'),
      });

      const result = await service.addFavorite(1, {
        type: 'team',
        externalId: 10,
        name: 'Arsenal',
        subtitle: 'Premier League',
        imageUrl: 'https://img/arsenal.png',
        metadata: { leagueId: 8 },
      });

      expect(mockPrisma.userFavorite.upsert).toHaveBeenCalled();
      const args = mockPrisma.userFavorite.upsert.mock.calls[0][0];
      expect(args.where.userId_type_externalId).toEqual({
        userId: 1,
        type: 'team',
        externalId: 10,
      });
      expect(result.type).toBe('team');
      expect(result.metadata).toEqual({ leagueId: 8 });
    });

    it('removes favorite idempotently', async () => {
      mockPrisma.userFavorite.deleteMany.mockResolvedValue({ count: 0 });

      const result = await service.removeFavorite(1, 'player', 999);

      expect(mockPrisma.userFavorite.deleteMany).toHaveBeenCalledWith({
        where: { userId: 1, type: 'player', externalId: 999 },
      });
      expect(result).toEqual({ removed: true });
    });
  });
});
