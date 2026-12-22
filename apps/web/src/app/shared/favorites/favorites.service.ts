import { HttpClient } from '@angular/common/http';
import { Injectable, computed, signal } from '@angular/core';
import { Observable, tap, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../auth/auth.service';
import { User } from '../../auth/auth.models';
import {
  ChangePasswordPayload,
  FavoriteItem,
  FavoritePayload,
  FavoriteType,
  FavoritesGrouped,
  UpdateProfilePayload,
  UserProfileResponse,
} from './favorites.models';

@Injectable({ providedIn: 'root' })
export class FavoritesService {
  private readonly apiUrl = environment.apiUrl;

  private readonly leaguesSignal = signal<FavoriteItem[]>([]);
  private readonly teamsSignal = signal<FavoriteItem[]>([]);
  private readonly playersSignal = signal<FavoriteItem[]>([]);
  private readonly loadingSignal = signal(false);
  private readonly loadedSignal = signal(false);

  readonly leagues = this.leaguesSignal.asReadonly();
  readonly teams = this.teamsSignal.asReadonly();
  readonly players = this.playersSignal.asReadonly();
  readonly loading = this.loadingSignal.asReadonly();
  readonly loaded = this.loadedSignal.asReadonly();

  readonly counts = computed(() => ({
    leagues: this.leaguesSignal().length,
    teams: this.teamsSignal().length,
    players: this.playersSignal().length,
  }));

  constructor(
    private readonly http: HttpClient,
    private readonly auth: AuthService,
  ) {}

  load(): void {
    if (!this.auth.getToken()) {
      this.clear();
      return;
    }
    this.loadingSignal.set(true);
    this.http
      .get<FavoritesGrouped>(`${this.apiUrl}/users/favorites`)
      .subscribe({
        next: (favorites) => {
          this.setGrouped(favorites);
          this.loadingSignal.set(false);
          this.loadedSignal.set(true);
        },
        error: () => {
          this.loadingSignal.set(false);
        },
      });
  }

  clear(): void {
    this.leaguesSignal.set([]);
    this.teamsSignal.set([]);
    this.playersSignal.set([]);
    this.loadingSignal.set(false);
    this.loadedSignal.set(false);
  }

  isFavorite(type: FavoriteType, externalId: number): boolean {
    return this.listByType(type)().some((item) => item.externalId === externalId);
  }

  toggleFavorite(payload: FavoritePayload): void {
    const exists = this.isFavorite(payload.type, payload.externalId);
    const previous = this.snapshot();
    const optimisticItem = this.optimisticItem(payload);

    if (exists) {
      this.removeLocal(payload.type, payload.externalId);
      this.http
        .delete<{ removed: boolean }>(
          `${this.apiUrl}/users/favorites/${payload.type}/${payload.externalId}`,
        )
        .pipe(
          catchError((error) => {
            this.restore(previous);
            return throwError(() => error);
          }),
        )
        .subscribe({ error: () => undefined });
      return;
    }

    this.addLocal(optimisticItem);
    this.http
      .post<FavoriteItem>(`${this.apiUrl}/users/favorites`, payload)
      .pipe(
        tap((saved) => this.replaceLocal(payload.type, payload.externalId, saved)),
        catchError((error) => {
          this.restore(previous);
          return throwError(() => error);
        }),
      )
      .subscribe({ error: () => undefined });
  }

  getProfile(): Observable<UserProfileResponse> {
    return this.http.get<UserProfileResponse>(`${this.apiUrl}/users/profile`).pipe(
      tap((response) => {
        this.auth.setCurrentUser(response.user);
        this.setGrouped(response.favorites);
        this.loadedSignal.set(true);
      }),
    );
  }

  updateProfile(dto: UpdateProfilePayload): Observable<{ user: User }> {
    return this.http.patch<{ user: User }>(`${this.apiUrl}/users/profile`, dto).pipe(
      tap((response) => this.auth.setCurrentUser(response.user)),
    );
  }

  changePassword(dto: ChangePasswordPayload): Observable<{ message: string }> {
    return this.http.patch<{ message: string }>(`${this.apiUrl}/users/password`, dto);
  }

  private listByType(type: FavoriteType) {
    if (type === 'league') return this.leaguesSignal;
    if (type === 'team') return this.teamsSignal;
    return this.playersSignal;
  }

  private setGrouped(favorites: FavoritesGrouped): void {
    this.leaguesSignal.set(favorites.leagues ?? []);
    this.teamsSignal.set(favorites.teams ?? []);
    this.playersSignal.set(favorites.players ?? []);
  }

  private snapshot(): FavoritesGrouped {
    return {
      leagues: [...this.leaguesSignal()],
      teams: [...this.teamsSignal()],
      players: [...this.playersSignal()],
    };
  }

  private restore(snapshot: FavoritesGrouped): void {
    this.setGrouped(snapshot);
  }

  private optimisticItem(payload: FavoritePayload): FavoriteItem {
    return {
      id: -Date.now(),
      userId: this.auth.currentUser()?.id ?? 0,
      type: payload.type,
      externalId: payload.externalId,
      name: payload.name,
      subtitle: payload.subtitle ?? null,
      imageUrl: payload.imageUrl ?? null,
      metadata: payload.metadata ?? null,
      createdAt: new Date().toISOString(),
    };
  }

  private addLocal(item: FavoriteItem): void {
    const signal = this.listByType(item.type);
    const exists = signal().some((fav) => fav.externalId === item.externalId);
    if (!exists) {
      signal.set([item, ...signal()]);
    }
  }

  private removeLocal(type: FavoriteType, externalId: number): void {
    const signal = this.listByType(type);
    signal.set(signal().filter((item) => item.externalId !== externalId));
  }

  private replaceLocal(type: FavoriteType, externalId: number, saved: FavoriteItem): void {
    const signal = this.listByType(type);
    signal.set(
      signal().map((item) => (item.externalId === externalId ? saved : item)),
    );
  }
}
