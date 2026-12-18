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
    <main class="min-h-screen bg-surface text-on-surface font-body flex items-center justify-center p-gutter-md sm:p-gutter-lg">
      <div class="w-full max-w-sm sm:max-w-md flex flex-col gap-gutter-md sm:gap-gutter-lg">
        <div class="flex flex-col items-center gap-gutter-xs sm:gap-gutter-sm text-center">
          <div class="inline-flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-lg bg-primary text-on-primary shadow-sm">
            <span class="material-symbols-outlined text-[22px]" aria-hidden="true">sports_soccer</span>
          </div>
          <span class="font-headline text-headline-md text-on-surface">CampoData</span>
          <p class="font-body text-body-sm text-on-surface-variant">
            <span class="sm:hidden">Estadísticas y mapas de calor de fútbol</span>
            <span class="hidden sm:inline">Análisis táctico, estadísticas y mapas de calor en tiempo real</span>
          </p>
        </div>

        <section aria-label="Formulario de inicio de sesión" class="bg-surface-container-lowest rounded-lg p-gutter-lg sm:p-gutter-xl shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md sm:gap-gutter-lg">
          <header class="flex flex-col gap-gutter-xs">
            <h1 class="font-headline text-headline-md text-on-surface">Iniciar sesión</h1>
            <p class="font-body text-body-sm sm:text-body-md text-on-surface-variant">
              <span class="sm:hidden">Ingresa con tu cuenta para seguir tus clubes favoritos.</span>
              <span class="hidden sm:inline">Accede a tus ligas, clubes guardados e informes de partido.</span>
            </p>
          </header>

          <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-gutter-md">
            <div class="flex flex-col gap-gutter-xs">
              <label for="login-username" class="font-label text-label-sm text-on-surface">
                Usuario o correo electronico
              </label>
              <input
                id="login-username"
                type="text"
                formControlName="username"
                placeholder="analista@campodata.es"
                autocomplete="username"
                class="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
            </div>

            <div class="flex flex-col gap-gutter-xs">
              <div class="flex items-center justify-between gap-gutter-xs sm:gap-gutter-sm">
                <label for="login-password" class="font-label text-label-sm text-on-surface">
                  Contraseña
                </label>
                <button type="button" (click)="showRecoveryNotice()" class="font-label text-label-sm text-primary hover:underline">
                  <span class="sm:hidden">¿La olvidaste?</span>
                  <span class="hidden sm:inline">¿Olvidaste tu contraseña?</span>
                </button>
              </div>
              <div class="relative flex items-center">
                <input
                  id="login-password"
                  [type]="showPassword ? 'text' : 'password'"
                  formControlName="password"
                  placeholder="••••••••"
                  autocomplete="current-password"
                  class="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm pr-10 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                >
                <button
                  type="button"
                  (click)="togglePassword()"
                  [attr.aria-label]="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  class="absolute right-2.5 text-on-surface-variant hover:text-on-surface p-1 rounded"
                >
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>
            </div>

            <p *ngIf="infoMessage" class="rounded-md bg-surface-container-low px-gutter-md py-gutter-sm text-body-sm text-on-surface-variant border border-outline-variant/40">
              {{ infoMessage }}
            </p>
            <p *ngIf="errorMessage" class="rounded-md bg-red-50 px-gutter-md py-gutter-sm text-body-sm text-primary border border-red-100">
              {{ errorMessage }}
            </p>

            <button
              type="submit"
              [disabled]="form.invalid || loading"
              class="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg transition-colors duration-150 hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{{ loading ? 'Iniciando sesión...' : 'Iniciar sesión' }}</span>
            </button>
          </form>

          <div class="flex items-center gap-gutter-sm">
            <div class="h-px flex-1 bg-outline-variant/40"></div>
            <span class="font-body text-body-sm text-on-surface-variant">o continúa con</span>
            <div class="h-px flex-1 bg-outline-variant/40"></div>
          </div>

          <button
            type="button"
            (click)="showGoogleNotice()"
            class="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-surface-container-low hover:bg-surface-container-high text-on-surface border border-outline-variant/60 px-gutter-lg py-gutter-sm font-label text-label-lg transition-colors duration-150"
          >
            <span class="material-symbols-outlined text-[20px] text-secondary" aria-hidden="true">account_circle</span>
            <span>Continuar con Google</span>
          </button>
        </section>

        <p class="font-body text-body-sm text-on-surface-variant text-center">
          ¿No tienes cuenta?
          <a routerLink="/register" class="font-label text-label-sm text-primary hover:underline">Crear cuenta</a>
        </p>
      </div>
    </main>
  `,
})
export class LoginPage {
  loading = false;
  errorMessage = '';
  infoMessage = '';
  showPassword = false;

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  showRecoveryNotice(): void {
    this.infoMessage = 'Recuperacion de contraseña proximamente disponible';
    this.errorMessage = '';
  }

  showGoogleNotice(): void {
    this.infoMessage = 'Inicio de sesion con Google proximamente disponible';
    this.errorMessage = '';
  }

  submit(): void {
    if (this.form.invalid || this.loading) return;
    this.loading = true;
    this.errorMessage = '';
    this.infoMessage = '';
    const { username, password } = this.form.getRawValue();

    this.auth.login(username, password).subscribe({
      next: (res) => {
        this.auth.setSession(res);
        this.loading = false;
        void this.router.navigateByUrl('/partidos');
      },
      error: (err: { error?: { message?: string | string[] }; status?: number }) => {
        this.loading = false;
        const msg = err?.error?.message;
        if (err?.status === 401) {
          this.errorMessage = 'Credenciales inválidas. Revisa tu usuario y contraseña.';
          return;
        }
        this.errorMessage = Array.isArray(msg)
          ? msg.join(', ')
          : msg || 'No se pudo iniciar sesión. Intenta de nuevo.';
      },
    });
  }
}
