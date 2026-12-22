import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { GoogleLoginDto } from './dto/google-login.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';

export type SafeUser = {
  id: number;
  username: string;
  email: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  bio: string | null;
  defaultLeagueId: number | null;
  createdAt: Date;
  updatedAt: Date;
};

type GoogleTokenInfo = {
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: string | boolean;
  name?: string;
  picture?: string;
  exp?: string | number;
};

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    @Optional() private readonly config?: ConfigService,
  ) {}

  toSafeUser(user: User): SafeUser {
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      displayName: user.displayName,
      avatarUrl: user.avatarUrl,
      bio: user.bio,
      defaultLeagueId: user.defaultLeagueId,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private signToken(user: User): string {
    return this.jwtService.sign({ sub: user.id, username: user.username });
  }

  private hashResetCode(userId: number, code: string): string {
    return createHash('sha256').update(`${userId}:${code}`).digest('hex');
  }

  private getGoogleClientId(): string {
    return (
      this.config?.get<string>('GOOGLE_CLIENT_ID', '') ??
      process.env.GOOGLE_CLIENT_ID ??
      ''
    ).trim();
  }

  private getResendApiKey(): string {
    return (
      this.config?.get<string>('RESEND_API_KEY', '') ??
      process.env.RESEND_API_KEY ??
      ''
    ).trim();
  }

  private getMailFrom(): string {
    return (
      this.config?.get<string>('MAIL_FROM', '') ??
      process.env.MAIL_FROM ??
      'CampoData <onboarding@resend.dev>'
    ).trim();
  }

  private isProduction(): boolean {
    const env = this.config?.get<string>('NODE_ENV', '') ?? process.env.NODE_ENV ?? '';
    return env.toLowerCase() === 'production';
  }

  private async findByIdentifier(identifier: string): Promise<User | null> {
    const trimmed = identifier.trim();
    if (!trimmed) return null;

    const byUsername = await this.prisma.user.findUnique({
      where: { username: trimmed },
    });
    if (byUsername) return byUsername;

    const lower = trimmed.toLowerCase();
    if (typeof this.prisma.user.findFirst === 'function') {
      return this.prisma.user.findFirst({
        where: {
          OR: [{ email: lower }, { username: lower }],
        },
      });
    }
    return null;
  }

  getAuthConfig(): { googleEnabled: boolean; googleClientId: string | null } {
    const googleClientId = this.getGoogleClientId();
    return {
      googleEnabled: googleClientId.length > 0,
      googleClientId: googleClientId || null,
    };
  }

  async register(
    dto: RegisterDto,
  ): Promise<{ accessToken: string; user: SafeUser }> {
    const username = dto.username.trim();
    const rawEmail = dto.email?.trim().toLowerCase();
    const inferredEmail = !rawEmail && username.includes('@') ? username.toLowerCase() : rawEmail;
    const passwordHash = await bcrypt.hash(dto.password, 10);

    try {
      const data: Prisma.UserCreateInput = inferredEmail
        ? { username, email: inferredEmail, passwordHash }
        : { username, passwordHash };

      const user = await this.prisma.user.create({ data });
      return { accessToken: this.signToken(user), user: this.toSafeUser(user) };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Ese usuario o correo ya está registrado');
      }
      throw error;
    }
  }

  async login(
    dto: LoginDto,
  ): Promise<{ accessToken: string; user: SafeUser }> {
    const user = await this.findByIdentifier(dto.username);
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return { accessToken: this.signToken(user), user: this.toSafeUser(user) };
  }

  async loginWithGoogle(
    dto: GoogleLoginDto,
  ): Promise<{ accessToken: string; user: SafeUser }> {
    const clientId = this.getGoogleClientId();
    if (!clientId) {
      throw new ServiceUnavailableException(
        'Inicio de sesión con Google no está configurado en el servidor (falta GOOGLE_CLIENT_ID).',
      );
    }

    const tokenInfo = await this.verifyGoogleIdToken(dto.credential, clientId);
    const googleId = tokenInfo.sub!;
    const email = tokenInfo.email!.trim().toLowerCase();
    const displayName = tokenInfo.name?.trim() || email.split('@')[0];
    const avatarUrl = tokenInfo.picture?.trim() || undefined;

    let user = await this.prisma.user.findFirst({
      where: {
        OR: [{ googleId }, { email }, { username: email }],
      },
    });

    if (user) {
      if (!user.googleId || !user.email || (!user.displayName && displayName)) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: {
            googleId: user.googleId ?? googleId,
            email: user.email ?? email,
            displayName: user.displayName ?? displayName,
            avatarUrl: user.avatarUrl ?? avatarUrl,
          },
        });
      }
      return { accessToken: this.signToken(user), user: this.toSafeUser(user) };
    }

    const randomSecret = randomBytes(32).toString('hex');
    const passwordHash = await bcrypt.hash(randomSecret, 10);
    const uniqueUsername = await this.generateUniqueUsername(email);

    user = await this.prisma.user.create({
      data: {
        username: uniqueUsername,
        email,
        googleId,
        displayName,
        avatarUrl,
        passwordHash,
      },
    });

    return { accessToken: this.signToken(user), user: this.toSafeUser(user) };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{
    message: string;
    emailSent: boolean;
    devCode?: string;
  }> {
    const identifier = dto.identifier.trim();
    const genericMessage =
      'Si existe una cuenta asociada, generamos un código de recuperación válido por 15 minutos.';

    const user = await this.findByIdentifier(identifier);
    if (!user) {
      return { message: genericMessage, emailSent: false };
    }

    const now = new Date();
    await this.prisma.passwordResetToken.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: now },
    });

    const code = String(randomInt(100000, 1000000));
    const tokenHash = this.hashResetCode(user.id, code);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const recipient = user.email ?? (user.username.includes('@') ? user.username : null);
    const emailSent = recipient ? await this.sendRecoveryEmail(recipient, code) : false;

    if (!emailSent) {
      this.logger.log(`Código de recuperación para "${user.username}": ${code} (expira en 15 min)`);
    }

    return {
      message: emailSent
        ? 'Te enviamos un código de 6 dígitos a tu correo electrónico (válido por 15 minutos).'
        : genericMessage,
      emailSent,
      ...(!emailSent && !this.isProduction() ? { devCode: code } : {}),
    };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const user = await this.findByIdentifier(dto.identifier);
    if (!user) {
      throw new BadRequestException('Código de recuperación inválido o expirado.');
    }

    const code = dto.code.trim();
    const tokenHash = this.hashResetCode(user.id, code);
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.userId !== user.id || record.usedAt || record.expiresAt <= new Date()) {
      throw new BadRequestException('Código de recuperación inválido o expirado.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });
    await this.prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    });

    return {
      message: 'Contraseña actualizada correctamente. Ya puedes iniciar sesión.',
    };
  }

  async getMe(userId: number): Promise<SafeUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedException('Invalid credentials');
    }
    return this.toSafeUser(user);
  }

  private async verifyGoogleIdToken(
    credential: string,
    expectedClientId: string,
  ): Promise<GoogleTokenInfo> {
    try {
      const fetchFn = (
        globalThis as unknown as {
          fetch: (
            input: string,
            init?: unknown,
          ) => Promise<{ ok: boolean; json: () => Promise<unknown> }>;
        }
      ).fetch;
      const res = await fetchFn(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
        { headers: { Accept: 'application/json' } },
      );
      if (!res.ok) {
        throw new UnauthorizedException('Token de Google inválido.');
      }
      const info = (await res.json()) as GoogleTokenInfo;
      const verified = info.email_verified === true || info.email_verified === 'true';
      const expSec = Number(info.exp ?? 0);
      const isExpired = !Number.isFinite(expSec) || expSec * 1000 <= Date.now();

      if (!info.sub || !info.email || !verified || info.aud !== expectedClientId || isExpired) {
        throw new UnauthorizedException('No se pudo verificar la cuenta de Google.');
      }
      return info;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      throw new UnauthorizedException('No se pudo validar el inicio de sesión con Google.');
    }
  }

  private async generateUniqueUsername(email: string): Promise<string> {
    const base = email.toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { username: base } });
    if (!existing) return base;

    const prefix = email.split('@')[0].replace(/[^a-zA-Z0-9._-]/g, '') || 'user';
    for (let i = 0; i < 5; i += 1) {
      const candidate = `${prefix}_${randomInt(1000, 9999)}`;
      const taken = await this.prisma.user.findUnique({ where: { username: candidate } });
      if (!taken) return candidate;
    }
    return `${prefix}_${Date.now()}`;
  }

  private async sendRecoveryEmail(to: string, code: string): Promise<boolean> {
    const apiKey = this.getResendApiKey();
    if (!apiKey) return false;

    try {
      const fetchFn = (
        globalThis as unknown as {
          fetch: (
            input: string,
            init?: unknown,
          ) => Promise<{ ok: boolean }>;
        }
      ).fetch;
      const res = await fetchFn('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.getMailFrom(),
          to: [to],
          subject: 'Código de recuperación de contraseña — CampoData',
          html: `<div style="font-family:Inter,sans-serif;max-width:480px;margin:0 auto;padding:24px;">
            <h2 style="color:#93000B;margin-bottom:8px;">Recuperación de contraseña</h2>
            <p>Usa este código de 6 dígitos en CampoData para restablecer tu contraseña:</p>
            <div style="font-size:32px;font-weight:700;letter-spacing:6px;padding:16px;background:#f5f3f0;border-radius:12px;text-align:center;margin:16px 0;">${code}</div>
            <p style="color:#5b403d;font-size:13px;">El código expira en 15 minutos. Si no solicitaste este cambio, ignora este mensaje.</p>
          </div>`,
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}
