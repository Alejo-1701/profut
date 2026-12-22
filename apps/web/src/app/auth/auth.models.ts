export interface User {
  id: number;
  username: string;
  email?: string | null;
  displayName?: string | null;
  avatarUrl?: string | null;
  bio?: string | null;
  defaultLeagueId?: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface AuthResponse {
  accessToken: string;
  user: User;
}

export interface AuthConfigResponse {
  googleEnabled: boolean;
  googleClientId: string | null;
}

export interface ForgotPasswordResponse {
  message: string;
  emailSent: boolean;
  devCode?: string;
}

export interface ResetPasswordResponse {
  message: string;
}
