import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthResponse } from '../../auth/auth.models';
import { AuthService } from '../../auth/auth.service';
import { GoogleAuthButtonComponent } from '../../shared/google-auth-button/google-auth-button.component';
import { ThemeService } from '../../shared/theme/theme.service';

@Component({
  selector: 'app-register-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, GoogleAuthButtonComponent],
  template: `
    <main class="relative min-h-screen bg-surface text-on-surface font-body flex items-center justify-center p-gutter-md sm:p-gutter-lg">
      <button
        type="button"
        (click)="theme.toggle()"
        [attr.aria-label]="theme.isDark() ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'"
        class="absolute top-4 right-4 inline-flex items-center justify-center w-9 h-9 rounded-full bg-surface-container-low text-on-surface-variant border border-outline-variant/40 hover:bg-surface-container-high hover:text-on-surface transition-colors duration-state-change"
      >
        <span class="material-symbols-outlined text-[18px]" aria-hidden="true">{{ theme.isDark() ? 'light_mode' : 'dark_mode' }}</span>
      </button>
      <div class="w-full max-w-sm sm:max-w-md flex flex-col gap-gutter-md sm:gap-gutter-lg">
        <div class="flex flex-col items-center gap-gutter-xs text-center">
          <picture>
            <source srcset="assets/logo-profut.webp" type="image/webp">
            <img src="assets/logo-profut.png" alt="ProFut · Estadísticas, Análisis, Fútbol" width="256" height="222" fetchpriority="high" decoding="async" class="h-24 sm:h-28 w-auto object-contain drop-shadow-md" />
          </picture>
          <p class="font-body text-body-sm text-on-surface-variant">
            <span class="sm:hidden">Estadísticas, equipos y jugadores de fútbol</span>
            <span class="hidden sm:inline">Análisis de partidos, clubes y consulta de jugadores en tiempo real</span>
          </p>
        </div>

        <section aria-label="Formulario de registro" class="bg-surface-container-lowest rounded-lg p-gutter-lg sm:p-gutter-xl shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md sm:gap-gutter-lg">
          <header class="flex flex-col gap-gutter-xs">
            <h1 class="font-headline text-headline-md text-on-surface">Crear cuenta</h1>
            <p class="font-body text-body-sm sm:text-body-md text-on-surface-variant">
              Regístrate para guardar tus clubes y acceder a informes de partido.
            </p>
          </header>

          <form [formGroup]="form" (ngSubmit)="submit()" class="flex flex-col gap-gutter-md">
            <div class="flex flex-col gap-gutter-xs">
              <label for="register-username" class="font-label text-label-sm text-on-surface">
                Usuario o correo electrónico
              </label>
              <input
                id="register-username"
                type="text"
                formControlName="username"
                placeholder="ej. alejo o analista@campodata.es"
                autocomplete="username"
                class="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
              <span
                *ngIf="form.controls.username.touched && form.controls.username.invalid"
                class="font-body text-[11px] text-error"
              >
                Ingresa al menos 3 caracteres.
              </span>
            </div>

            <div class="flex flex-col gap-gutter-xs">
              <label for="register-email" class="font-label text-label-sm text-on-surface">
                Correo para recuperación <span class="text-on-surface-variant font-normal">(opcional)</span>
              </label>
              <input
                id="register-email"
                type="email"
                formControlName="email"
                placeholder="tu@correo.com"
                autocomplete="email"
                class="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
              <span
                *ngIf="form.controls.email.touched && form.controls.email.invalid"
                class="font-body text-[11px] text-error"
              >
                Ingresa un correo válido o déjalo vacío.
              </span>
            </div>

            <div class="flex flex-col gap-gutter-xs">
              <label for="register-password" class="font-label text-label-sm text-on-surface">
                Contraseña
              </label>
              <div class="relative flex items-center">
                <input
                  id="register-password"
                  [type]="showPassword ? 'text' : 'password'"
                  formControlName="password"
                  placeholder="Mínimo 6 caracteres"
                  autocomplete="new-password"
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
              <span
                *ngIf="form.controls.password.touched && form.controls.password.invalid"
                class="font-body text-[11px] text-error"
              >
                La contraseña debe tener al menos 6 caracteres.
              </span>
            </div>

            <div class="flex flex-col gap-gutter-xs">
              <label for="register-confirm" class="font-label text-label-sm text-on-surface">
                Confirmar contraseña
              </label>
              <div class="relative flex items-center">
                <input
                  id="register-confirm"
                  [type]="showConfirmPassword ? 'text' : 'password'"
                  formControlName="confirmPassword"
                  placeholder="Repite tu contraseña"
                  autocomplete="new-password"
                  class="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm pr-10 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                >
                <button
                  type="button"
                  (click)="toggleConfirmPassword()"
                  [attr.aria-label]="showConfirmPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                  class="absolute right-2.5 text-on-surface-variant hover:text-on-surface p-1 rounded"
                >
                  <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ showConfirmPassword ? 'visibility_off' : 'visibility' }}</span>
                </button>
              </div>
            </div>

            <p *ngIf="errorMessage" class="rounded-md bg-error-container px-gutter-md py-gutter-sm text-body-sm text-on-error-container border border-error/30">
              {{ errorMessage }}
            </p>

            <button
              type="submit"
              [disabled]="loading"
              class="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg transition-colors duration-150 hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{{ loading ? 'Creando cuenta...' : 'Crear cuenta' }}</span>
            </button>
          </form>

          <div class="flex items-center gap-gutter-sm">
            <div class="h-px flex-1 bg-outline-variant/40"></div>
            <span class="font-body text-body-sm text-on-surface-variant">o regístrate con</span>
            <div class="h-px flex-1 bg-outline-variant/40"></div>
          </div>

          <app-google-auth-button
            mode="signup"
            label="Registrarse con Google"
            (authenticated)="onGoogleAuthenticated($event)"
            (authError)="errorMessage = $event"
          ></app-google-auth-button>

          <p class="font-body text-body-sm text-on-surface-variant text-center">
            ¿Ya tienes cuenta?
            <a routerLink="/login" class="font-label text-label-sm text-primary hover:underline">Iniciar sesión</a>
          </p>
        </section>
      </div>
    </main>
  `,
})
export class RegisterPage {
  loading = false;
  errorMessage = '';
  showPassword = false;
  showConfirmPassword = false;

  readonly form = this.fb.nonNullable.group({
    username: ['', [Validators.required, Validators.minLength(3)]],
    email: ['', [Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly auth: AuthService,
    private readonly router: Router,
    readonly theme: ThemeService,
  ) {}

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  onGoogleAuthenticated(res: AuthResponse): void {
    this.auth.setSession(res);
    void this.router.navigateByUrl('/partidos');
  }

  submit(): void {
    if (this.loading) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.errorMessage = 'Revisa los campos marcados (usuario mín. 3 caracteres, contraseña mín. 6).';
      return;
    }

    const { username, email, password, confirmPassword } = this.form.getRawValue();
    if (password !== confirmPassword) {
      this.errorMessage = 'Las contraseñas no coinciden.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.auth.register(username, password, email || undefined).subscribe({
      next: (res) => {
        this.auth.setSession(res);
        this.loading = false;
        void this.router.navigateByUrl('/partidos');
      },
      error: (err: { error?: { message?: string | string[] }; status?: number }) => {
        this.loading = false;
        if (err?.status === 0) {
          this.errorMessage =
            'No se pudo conectar con el servidor. Si está despertando en producción, espera unos segundos e intenta de nuevo.';
          return;
        }
        if (err?.status === 409) {
          this.errorMessage =
            'Ese usuario o correo ya existe. Inicia sesión o usa "¿Olvidaste tu contraseña?".';
          return;
        }
        const msg = err?.error?.message;
        this.errorMessage = Array.isArray(msg)
          ? msg.join(', ')
          : msg || 'No se pudo crear la cuenta. Intenta de nuevo.';
      },
    });
  }
}
