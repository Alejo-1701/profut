import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <main class="page">
      <section class="card">
        <h1>Create account</h1>
        <p class="muted">Register to access Profut.</p>

        <form [formGroup]="form" (ngSubmit)="submit()">
          <label>
            Username
            <input type="text" formControlName="username" autocomplete="username" />
          </label>
          <label>
            Password
            <input type="password" formControlName="password" autocomplete="new-password" />
          </label>
          <label>
            Confirm password
            <input type="password" formControlName="confirmPassword" autocomplete="new-password" />
          </label>

          <p class="error" *ngIf="errorMessage">{{ errorMessage }}</p>

          <button type="submit" [disabled]="form.invalid || loading">
            {{ loading ? 'Creating account...' : 'Create account' }}
          </button>
        </form>

        <p class="muted">
          Already have an account?
          <a routerLink="/login">Sign in</a>
        </p>
      </section>
    </main>
  `,
  styles: [
    `
      .page { min-height: 100vh; display: grid; place-items: center; background: #0f172a; padding: 24px; }
      .card { width: 100%; max-width: 420px; background: #111827; color: #e5e7eb; padding: 24px; border-radius: 12px; border: 1px solid #334155; }
      h1 { margin: 0 0 8px; font-size: 28px; }
      .muted { color: #94a3b8; margin: 0 0 16px; }
      form { display: grid; gap: 12px; }
      label { display: grid; gap: 6px; font-size: 14px; }
      input { padding: 10px 12px; border-radius: 8px; border: 1px solid #475569; background: #0b1220; color: #e5e7eb; }
      button { padding: 10px 12px; border: 0; border-radius: 8px; background: #2563eb; color: white; font-weight: 600; cursor: pointer; }
      button:disabled { opacity: 0.6; cursor: not-allowed; }
      .error { color: #fca5a5; margin: 0; }
      a { color: #93c5fd; }
    `,
  ],
})
export class RegisterPage {
  loading = false;
  errorMessage = '';

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  submit(): void {
    if (this.form.invalid || this.loading) return;
    const { username, password, confirmPassword } = this.form.getRawValue();
    if (password !== confirmPassword) {
      this.errorMessage = 'Passwords do not match.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.auth.register(username, password).subscribe({
      next: (res) => {
        this.auth.setSession(res);
        this.loading = false;
        void this.router.navigateByUrl('/dashboard');
      },
      error: (err: { error?: { message?: string | string[] } }) => {
        this.loading = false;
        const msg = err?.error?.message;
        this.errorMessage = Array.isArray(msg) ? msg.join(', ') : msg || 'Registration failed.';
      },
    });
  }
}
