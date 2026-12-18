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
                Usuario o correo electronico
              </label>
              <input
                id="register-username"
                type="text"
                formControlName="username"
                placeholder="analista@campodata.es"
                autocomplete="username"
                class="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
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
                  placeholder="••••••••"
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
                  placeholder="••••••••"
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

            <p *ngIf="errorMessage" class="rounded-md bg-red-50 px-gutter-md py-gutter-sm text-body-sm text-primary border border-red-100">
              {{ errorMessage }}
            </p>

            <button
              type="submit"
              [disabled]="form.invalid || loading"
              class="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg transition-colors duration-150 hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 active:scale-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{{ loading ? 'Creando cuenta...' : 'Crear cuenta' }}</span>
            </button>
          </form>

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
    password: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly auth: AuthService,
    private readonly router: Router,
  ) {}

  togglePassword(): void {
    this.showPassword = !this.showPassword;
  }

  toggleConfirmPassword(): void {
    this.showConfirmPassword = !this.showConfirmPassword;
  }

  submit(): void {
    if (this.form.invalid || this.loading) return;
    const { username, password, confirmPassword } = this.form.getRawValue();
    if (password !== confirmPassword) {
      this.errorMessage = 'Las contraseñas no coinciden.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.auth.register(username, password).subscribe({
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
          : msg || 'No se pudo crear la cuenta. Intenta de nuevo.';
      },
    });
  }
}
