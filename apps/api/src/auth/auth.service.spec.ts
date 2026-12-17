import { ConflictException, UnauthorizedException } from '@nestjs/common';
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
    };
  };
  let jwtService: { sign: jest.Mock };

  const user = {
    id: 1,
    username: 'demo',
    passwordHash: 'hashed-password',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeEach(() => {
    prisma = {
      user: {
        create: jest.fn(),
        findUnique: jest.fn(),
      },
    };
    jwtService = { sign: jest.fn().mockReturnValue('signed-token') };
    service = new AuthService(
      prisma as unknown as PrismaService,
      jwtService as unknown as JwtService,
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
    expect(result).toEqual({
      accessToken: 'signed-token',
      user: {
        id: 1,
        username: 'demo',
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
      },
    });
    expect(
      (result.user as Record<string, unknown>).passwordHash,
    ).toBeUndefined();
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
    expect(
      (result.user as Record<string, unknown>).passwordHash,
    ).toBeUndefined();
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
});
