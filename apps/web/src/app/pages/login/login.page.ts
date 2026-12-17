import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';

@Component({
  selector: 'app-login-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  template: `
    <main class="min-h-screen bg-surface px-4 py-10 text-on-surface">
      <div class="mx-auto grid max-w-6xl gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <section class="space-y-6">
          <p class="font-mono text-sm uppercase tracking-[0.2em] text-primary">CampoData</p>
          <h1 class="font-headline text-5xl font-bold leading-tight tracking-tight">
            Lectura táctica <span class="text-primary">sin ruido.</span>
          </h1>
          <p class="max-w-xl text-base text-on-surface-variant">
            Accede al análisis de partidos, métricas avanzadas y mapas de calor con una mirada editorial y precisa.
          </p>
          <div class="grid max-w-md grid-cols-3 gap-3 text-sm">
            <div class="rounded-2xl bg-surface-container-low p-4">
              <p class="font-mono text-lg font-medium tabular-nums text-primary">xG</p>
              <p class="text-on-surface-variant">Métricas</p>
            </div>
            <div class="rounded-2xl bg-surface-container-low p-4">
              <p class="font-mono text-lg font-medium tabular-nums text-secondary">PPDA</p>
              <p class="text-on-surface-variant">Presión</p>
            </div>
            <div class="rounded-2xl bg-surface-container-low p-4">
              <p class="font-mono text-lg font-medium tabular-nums text-pitch-turf">90'</p>
              <p class="text-on-surface-variant">Contexto</p>
            </div>
          </div>
        </section>

        <section class="rounded-2xl bg-surface-container-lowest p-8 shadow-sm ring-1 ring-outline-variant/30">
          <p class="mb-2 text-sm font-medium text-secondary">Bienvenido</p>
          <h2 class="font-headline text-3xl font-bold tracking-tight">Iniciar sesión</h2>
          <p class="mt-2 text-sm text-on-surface-variant">Usa tu cuenta para entrar al tablero.</p>

          <form [formGroup]="form" (ngSubmit)="submit()" class="mt-8 space-y-5">
            <label class="block">
              <span class="mb-2 block text-sm font-medium">Usuario</span>
              <input type="text" formControlName="username" autocomplete="username"
                class="w-full rounded-xl border border-outline-variant/60 bg-surface px-4 py-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                placeholder="tu_usuario" />
            </label>
            <label class="block">
              <span class="mb-2 block text-sm font-medium">Contraseña</span>
              <input type="password" formControlName="password" autocomplete="current-password"
                class="w-full rounded-xl border border-outline-variant/60 bg-surface px-4 py-3 outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10"
                placeholder="••••••••" />
            </label>

            <p *ngIf="errorMessage" class="rounded-xl bg-red-50 px-4 py-3 text-sm text-primary">{{ errorMessage }}</p>

            <button type="submit" [disabled]="form.invalid || loading"
              class="w-full rounded-xl bg-primary px-4 py-3 font-semibold text-white transition hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60">
              {{ loading ? 'Entrando...' : 'Entrar' }}
            </button>
          </form>

          <p class="mt-6 text-sm text-on-surface-variant">
            ¿No tienes cuenta?
            <a routerLink="/register" class="font-medium text-primary hover:underline">Crear cuenta</a>
          </p>
        </section>
      </div>
    </main>
  `,
})
export class LoginPage {
  loading = false;
  errorMessage = '';

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  submit(): void {
    if (this.form.invalid || this.loading) return;
    this.loading = true;
    this.errorMessage = '';
    const { username, password } = this.form.getRawValue();

    this.auth.login(username, password).subscribe({
      next: (res) => {
        this.auth.setSession(res);
        this.loading = false;
        void this.router.navigateByUrl('/partidos');
      },
      error: (err: { error?: { message?: string | string[] } }) => {
        this.loading = false;
        const msg = err?.error?.message;
        this.errorMessage = Array.isArray(msg)
          ? msg.join(', ')
          : msg || 'No se pudo iniciar sesión. Revisa tus credenciales.';
      },
    });
  }
}
