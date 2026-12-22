import { User } from '../../auth/auth.models';

export type FavoriteType = 'league' | 'team' | 'player';

export interface FavoriteItem {
  id: number;
  userId: number;
  type: FavoriteType;
  externalId: number;
  name: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface FavoritesGrouped {
  leagues: FavoriteItem[];
  teams: FavoriteItem[];
  players: FavoriteItem[];
}

export interface UserProfileResponse {
  user: User;
  favorites: FavoritesGrouped;
}

export interface UpdateProfilePayload {
  displayName?: string | null;
  email?: string | null;
  bio?: string | null;
  avatarUrl?: string | null;
  defaultLeagueId?: number | null;
}

export interface ChangePasswordPayload {
  currentPassword?: string;
  newPassword: string;
}

export interface FavoritePayload {
  type: FavoriteType;
  externalId: number;
  name: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  metadata?: Record<string, unknown>;
}
