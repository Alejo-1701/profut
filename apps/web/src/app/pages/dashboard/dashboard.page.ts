import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { User } from '../../auth/auth.models';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [CommonModule],
  template: `
    <main class="page">
      <header class="topbar">
        <div>
          <p class="eyebrow">Profut</p>
          <h1>Dashboard</h1>
        </div>
        <button type="button" class="secondary" (click)="logout()">Log out</button>
      </header>

      <section class="card">
        <h2>Authenticated user</h2>
        <p class="muted" *ngIf="loading">Loading profile...</p>
        <p class="error" *ngIf="errorMessage">{{ errorMessage }}</p>

        <div *ngIf="user" class="profile">
          <p><strong>Username:</strong> {{ user.username }}</p>
          <p><strong>ID:</strong> {{ user.id }}</p>
        </div>

        <p class="muted note">
          Sports dashboard integration will be added in Phase 3.
        </p>
      </section>
    </main>
  `,
  styles: [
    `
      .page { min-height: 100vh; background: #0f172a; color: #e5e7eb; padding: 24px; }
      .topbar { max-width: 900px; margin: 0 auto 24px; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
      .eyebrow { margin: 0; color: #93c5fd; font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; }
      h1 { margin: 4px 0 0; font-size: 32px; }
      .card { max-width: 900px; margin: 0 auto; background: #111827; border: 1px solid #334155; border-radius: 12px; padding: 24px; }
      h2 { margin: 0 0 12px; font-size: 20px; }
      .muted { color: #94a3b8; }
      .error { color: #fca5a5; }
      .profile p { margin: 8px 0; }
      .note { margin-top: 20px; }
      button { padding: 10px 14px; border-radius: 8px; border: 1px solid #475569; background: transparent; color: #e5e7eb; cursor: pointer; }
      button:hover { background: #1f2937; }
    `,
  ],
})
export class DashboardPage implements OnInit {
  user: User | null = null;
  loading = true;
  errorMessage = '';

  constructor(
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  ngOnInit(): void {
    this.auth.me().subscribe({
      next: (user) => {
        this.user = user;
        this.auth.setCurrentUser(user);
        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.errorMessage = 'Session expired. Please sign in again.';
        this.auth.logout();
        void this.router.navigateByUrl('/login');
      },
    });
  }

  logout(): void {
    this.auth.logout();
    void this.router.navigateByUrl('/login');
  }
}
