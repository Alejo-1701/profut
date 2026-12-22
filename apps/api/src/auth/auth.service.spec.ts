import {
  BadRequestException,
  ConflictException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('bcryptjs', () => ({
  hash: jest.fn(),
  compare: jest.fn(),
}));

describe('AuthService', () => {
  let service: AuthService;
  let prisma: {
    user: {
      create: jest.Mock;
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      update: jest.Mock;
    };
    passwordResetToken: {
      updateMany: jest.Mock;
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
    };
  };
  let jwtService: { sign: jest.Mock };
  let configService: ConfigService;

  const user = {
    id: 1,
    username: 'demo',
    email: 'demo@campodata.es',
    googleId: null,
    displayName: null,
    avatarUrl: null,
    passwordHash: 'hashed-password',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(() => {
    jest.restoreAllMocks();
    prisma = {
      user: {
        create: jest.fn(),
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      passwordResetToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
      },
    };
    jwtService = { sign: jest.fn().mockReturnValue('signed-token') };
    configService = {
      get: jest.fn((key: string, def = '') => {
        const values: Record<string, string> = {
          GOOGLE_CLIENT_ID: 'test-google-client-id.apps.googleusercontent.com',
          NODE_ENV: 'development',
        };
        return values[key] ?? def;
      }),
    } as unknown as ConfigService;

    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
      configService,
    );
    (bcrypt.hash as jest.Mock).mockResolvedValue('hashed-password');
    (bcrypt.compare as jest.Mock).mockResolvedValue(true);
  });

  it('registers a user and returns token without passwordHash', async () => {
    prisma.user.create.mockResolvedValue(user);

    const result = await service.register({
      username: 'demo',
      password: 'secret123',
    });

    expect(bcrypt.hash).toHaveBeenCalledWith('secret123', 10);
    expect(prisma.user.create).toHaveBeenCalledWith({
      data: { username: 'demo', passwordHash: 'hashed-password' },
    });
    expect(result.accessToken).toBe('signed-token');
    expect(result.user.username).toBe('demo');
    expect((result.user as Record<string, unknown>).passwordHash).toBeUndefined();
  });

  it('throws 409 when username already exists', async () => {
    prisma.user.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
        code: 'P2002',
        clientVersion: '5.22.0',
      }),
    );

    await service
      .register({ username: 'demo', password: 'secret123' })
      .then(() => {
        throw new Error('expected ConflictException');
      })
      .catch((error: unknown) => {
        expect(error).toBeInstanceOf(ConflictException);
      });
  });

  it('logs in a valid user and returns token without passwordHash', async () => {
    prisma.user.findUnique.mockResolvedValue(user);

    const result = await service.login({
      username: 'demo',
      password: 'secret123',
    });

    expect(prisma.user.findUnique).toHaveBeenCalledWith({
      where: { username: 'demo' },
    });
    expect(bcrypt.compare).toHaveBeenCalledWith('secret123', 'hashed-password');
    expect(result.accessToken).toBe('signed-token');
    expect((result.user as Record<string, unknown>).passwordHash).toBeUndefined();
  });

  it('throws 401 when login credentials are invalid', async () => {
    prisma.user.findUnique.mockResolvedValue(user);
    (bcrypt.compare as jest.Mock).mockResolvedValue(false);

    await service
      .login({ username: 'demo', password: 'wrong' })
      .then(() => {
        throw new Error('expected UnauthorizedException');
      })
      .catch((error: unknown) => {
        expect(error).toBeInstanceOf(UnauthorizedException);
      });
  });

  it('verifies Google ID token and creates/signs in a user', async () => {
    const fetchMock = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        aud: 'test-google-client-id.apps.googleusercontent.com',
        sub: 'google-sub-123',
        email: 'alejo@gmail.com',
        email_verified: 'true',
        name: 'Alejo',
        picture: 'https://lh3.googleusercontent.com/avatar.png',
        exp: Math.floor(Date.now() / 1000) + 3600,
      }),
    });
    (globalThis as unknown as { fetch: unknown }).fetch = fetchMock;

    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      ...user,
      id: 7,
      username: 'alejo@gmail.com',
      email: 'alejo@gmail.com',
      googleId: 'google-sub-123',
      displayName: 'Alejo',
    });

    const result = await service.loginWithGoogle({
      credential: 'valid-google-jwt-credential-string',
    });

    expect(result.accessToken).toBe('signed-token');
    expect(result.user.email).toBe('alejo@gmail.com');
    expect((result.user as Record<string, unknown>)['googleId']).toBeUndefined();
    expect((result.user as Record<string, unknown>)['passwordHash']).toBeUndefined();
  });

  it('generates a 6-digit recovery code and resets password when valid', async () => {
    prisma.user.findUnique.mockResolvedValue(user);
    let storedHash = '';
    prisma.passwordResetToken.create.mockImplementation(async ({ data }) => {
      storedHash = data.tokenHash;
      return { id: 10, ...data, usedAt: null };
    });

    const forgotRes = await service.forgotPassword({ identifier: 'demo' });
    expect(forgotRes.devCode).toMatch(/^\d{6}$/);
    expect(storedHash.length).toBe(64);

    prisma.passwordResetToken.findUnique.mockResolvedValue({
      id: 10,
      userId: user.id,
      tokenHash: storedHash,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
    });
    prisma.user.update.mockResolvedValue(user);
    prisma.passwordResetToken.update.mockResolvedValue({});

    const resetRes = await service.resetPassword({
      identifier: 'demo',
      code: forgotRes.devCode!,
      newPassword: 'newPassword123',
    });

    expect(resetRes.message).toContain('actualizada');
    expect(prisma.user.update).toHaveBeenCalledWith({
      where: { id: user.id },
      data: { passwordHash: 'hashed-password' },
    });
    expect(prisma.passwordResetToken.update).toHaveBeenCalled();
  });

  it('rejects expired or unknown recovery code', async () => {
    prisma.user.findUnique.mockResolvedValue(user);
    prisma.passwordResetToken.findUnique.mockResolvedValue(null);

    await service
      .resetPassword({
        identifier: 'demo',
        code: '123456',
        newPassword: 'newPassword123',
      })
      .then(() => {
        throw new Error('expected BadRequestException');
      })
      .catch((error: unknown) => {
        expect(error).toBeInstanceOf(BadRequestException);
      });
  });
});
