import { HttpClient } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import { Observable } from 'rxjs';
import {
  AuthConfigResponse,
  AuthResponse,
  ForgotPasswordResponse,
  ResetPasswordResponse,
  User,
} from './auth.models';
import { environment } from '../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly apiUrl = environment.apiUrl;
  private readonly tokenKey = 'profut_access_token';
  private readonly currentUserSignal = signal<User | null>(null);

  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isAuthenticated = computed(() => !!this.getToken());

  constructor(private readonly http: HttpClient) {}

  getToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  getConfig(): Observable<AuthConfigResponse> {
    return this.http.get<AuthConfigResponse>(`${this.apiUrl}/auth/config`);
  }

  register(username: string, password: string, email?: string): Observable<AuthResponse> {
    const payload: { username: string; password: string; email?: string } = {
      username: username.trim(),
      password,
    };
    if (email && email.trim()) {
      payload.email = email.trim();
    }
    return this.http.post<AuthResponse>(`${this.apiUrl}/auth/register`, payload);
  }

  login(username: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/auth/login`, {
      username: username.trim(),
      password,
    });
  }

  loginWithGoogle(credential: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/auth/google`, {
      credential,
    });
  }

  forgotPassword(identifier: string): Observable<ForgotPasswordResponse> {
    return this.http.post<ForgotPasswordResponse>(`${this.apiUrl}/auth/forgot-password`, {
      identifier: identifier.trim(),
    });
  }

  resetPassword(
    identifier: string,
    code: string,
    newPassword: string,
  ): Observable<ResetPasswordResponse> {
    return this.http.post<ResetPasswordResponse>(`${this.apiUrl}/auth/reset-password`, {
      identifier: identifier.trim(),
      code: code.trim(),
      newPassword,
    });
  }

  me(): Observable<User> {
    return this.http.get<User>(`${this.apiUrl}/auth/me`);
  }

  setSession(response: AuthResponse): void {
    localStorage.setItem(this.tokenKey, response.accessToken);
    this.currentUserSignal.set(response.user);
  }

  setCurrentUser(user: User | null): void {
    this.currentUserSignal.set(user);
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    this.currentUserSignal.set(null);
  }
}
