import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../auth/auth.service';
import { ThemeService } from '../../shared/theme/theme.service';

@Component({
  selector: 'app-forgot-password-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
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
            Recuperación segura de acceso
          </p>
        </div>

        <section
          aria-label="Recuperación de contraseña"
          class="bg-surface-container-lowest rounded-lg p-gutter-lg sm:p-gutter-xl shadow-sm border border-outline-variant/40 flex flex-col gap-gutter-md sm:gap-gutter-lg"
        >
          <!-- STEP 1: Request Code -->
          <ng-container *ngIf="step === 'request'">
            <header class="flex flex-col gap-gutter-xs">
              <h1 class="font-headline text-headline-md text-on-surface">¿Olvidaste tu contraseña?</h1>
              <p class="font-body text-body-sm sm:text-body-md text-on-surface-variant">
                Ingresa tu usuario o correo electrónico para generar un código de verificación de 6 dígitos.
              </p>
            </header>

            <form [formGroup]="requestForm" (ngSubmit)="requestCode()" class="flex flex-col gap-gutter-md">
              <div class="flex flex-col gap-gutter-xs">
                <label for="recovery-identifier" class="font-label text-label-sm text-on-surface">
                  Usuario o correo electrónico
                </label>
                <input
                  id="recovery-identifier"
                  type="text"
                  formControlName="identifier"
                  placeholder="alejo2007 o analista@campodata.es"
                  autocomplete="username"
                  class="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                >
              </div>

              <p *ngIf="errorMessage" class="rounded-md bg-error-container px-gutter-md py-gutter-sm text-body-sm text-on-error-container border border-error/30">
                {{ errorMessage }}
              </p>

              <button
                type="submit"
                [disabled]="requestForm.invalid || loading"
                class="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg transition-colors duration-150 hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>{{ loading ? 'Generando código...' : 'Enviar código de recuperación' }}</span>
              </button>
            </form>
          </ng-container>

          <!-- STEP 2: Verify Code & Set New Password -->
          <ng-container *ngIf="step === 'reset'">
            <header class="flex flex-col gap-gutter-xs">
              <h1 class="font-headline text-headline-md text-on-surface">Restablecer contraseña</h1>
              <p class="font-body text-body-sm text-on-surface-variant">
                {{ infoMessage }}
              </p>
            </header>

            <!-- Local Dev Helper Banner (only shown when no mail service is configured in dev) -->
            <div
              *ngIf="devCode"
              class="rounded-md bg-secondary-container/70 text-on-secondary-container border border-secondary/30 px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm"
            >
              <div class="flex flex-col">
                <span class="font-label text-[11px] uppercase tracking-wider">Código de prueba (entorno local)</span>
                <span class="font-stat text-title-md tracking-[0.25em] tabular-nums">{{ devCode }}</span>
              </div>
              <button
                type="button"
                (click)="applyDevCode()"
                class="rounded-full bg-secondary text-on-secondary px-3 py-1 font-label text-label-sm shrink-0 hover:opacity-90"
              >
                Usar código
              </button>
            </div>

            <form [formGroup]="resetForm" (ngSubmit)="submitReset()" class="flex flex-col gap-gutter-md">
              <div class="flex flex-col gap-gutter-xs">
                <label for="reset-code" class="font-label text-label-sm text-on-surface">
                  Código de 6 dígitos
                </label>
                <input
                  id="reset-code"
                  type="text"
                  inputmode="numeric"
                  maxlength="6"
                  formControlName="code"
                  placeholder="000000"
                  autocomplete="one-time-code"
                  class="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-stat text-title-md tracking-[0.35em] text-center text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none tabular-nums"
                >
              </div>

              <div class="flex flex-col gap-gutter-xs">
                <label for="reset-password" class="font-label text-label-sm text-on-surface">
                  Nueva contraseña
                </label>
                <div class="relative flex items-center">
                  <input
                    id="reset-password"
                    [type]="showPassword ? 'text' : 'password'"
                    formControlName="newPassword"
                    placeholder="Mínimo 6 caracteres"
                    autocomplete="new-password"
                    class="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm pr-10 font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                  >
                  <button
                    type="button"
                    (click)="showPassword = !showPassword"
                    [attr.aria-label]="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'"
                    class="absolute right-2.5 text-on-surface-variant hover:text-on-surface p-1 rounded"
                  >
                    <span class="material-symbols-outlined text-[20px]" aria-hidden="true">{{ showPassword ? 'visibility_off' : 'visibility' }}</span>
                  </button>
                </div>
              </div>

              <div class="flex flex-col gap-gutter-xs">
                <label for="reset-confirm" class="font-label text-label-sm text-on-surface">
                  Confirmar nueva contraseña
                </label>
                <input
                  id="reset-confirm"
                  [type]="showPassword ? 'text' : 'password'"
                  formControlName="confirmPassword"
                  placeholder="Repite tu nueva contraseña"
                  autocomplete="new-password"
                  class="w-full rounded-md bg-surface-container-low border border-outline-variant px-gutter-md py-gutter-sm font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                >
              </div>

              <p *ngIf="errorMessage" class="rounded-md bg-error-container px-gutter-md py-gutter-sm text-body-sm text-on-error-container border border-error/30">
                {{ errorMessage }}
              </p>

              <button
                type="submit"
                [disabled]="resetForm.invalid || loading"
                class="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg transition-colors duration-150 hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span>{{ loading ? 'Actualizando...' : 'Guardar nueva contraseña' }}</span>
              </button>

              <button
                type="button"
                (click)="step = 'request'; errorMessage = ''"
                class="font-label text-label-sm text-on-surface-variant hover:text-on-surface text-center"
              >
                Solicitar un nuevo código
              </button>
            </form>
          </ng-container>

          <!-- STEP 3: Done -->
          <ng-container *ngIf="step === 'done'">
            <div class="flex flex-col items-center text-center gap-gutter-md py-gutter-sm">
              <span class="inline-flex items-center justify-center w-12 h-12 rounded-full bg-secondary-container text-on-secondary-container">
                <span class="material-symbols-outlined text-[26px]" aria-hidden="true">check_circle</span>
              </span>
              <div class="flex flex-col gap-gutter-xs">
                <h1 class="font-headline text-headline-md text-on-surface">Contraseña actualizada</h1>
                <p class="font-body text-body-sm text-on-surface-variant">
                  {{ infoMessage }}
                </p>
              </div>
              <button
                type="button"
                (click)="goToLogin()"
                class="w-full inline-flex items-center justify-center rounded-full bg-primary text-on-primary px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-primary-container transition-colors duration-150"
              >
                Ir a iniciar sesión
              </button>
            </div>
          </ng-container>
        </section>

        <p class="font-body text-body-sm text-on-surface-variant text-center">
          <a routerLink="/login" class="font-label text-label-sm text-primary hover:underline">
            ← Volver a iniciar sesión
          </a>
        </p>
      </div>
    </main>
  `,
})
export class ForgotPasswordPage {
  step: 'request' | 'reset' | 'done' = 'request';
  loading = false;
  errorMessage = '';
  infoMessage = '';
  devCode = '';
  identifier = '';
  showPassword = false;

  readonly requestForm = this.fb.nonNullable.group({
    identifier: ['', [Validators.required, Validators.minLength(3)]],
  });

  readonly resetForm = this.fb.nonNullable.group({
    code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]],
    newPassword: ['', [Validators.required, Validators.minLength(6)]],
    confirmPassword: ['', [Validators.required]],
  });

  constructor(
    private readonly fb: FormBuilder,
    private readonly auth: AuthService,
    private readonly router: Router,
    readonly theme: ThemeService,
  ) {}

  requestCode(): void {
    if (this.requestForm.invalid || this.loading) return;
    this.loading = true;
    this.errorMessage = '';
    this.devCode = '';
    this.identifier = this.requestForm.getRawValue().identifier.trim();

    this.auth.forgotPassword(this.identifier).subscribe({
      next: (res) => {
        this.loading = false;
        this.infoMessage = res.message;
        this.devCode = res.devCode ?? '';
        this.step = 'reset';
      },
      error: (err: { error?: { message?: string | string[] }; status?: number }) => {
        this.loading = false;
        if (err?.status === 0) {
          this.errorMessage =
            'No se pudo conectar con el servidor. Si está despertando en producción, espera unos segundos e intenta de nuevo.';
          return;
        }
        const msg = err?.error?.message;
        this.errorMessage = Array.isArray(msg)
          ? msg.join(', ')
          : msg || 'No se pudo iniciar la recuperación. Intenta de nuevo.';
      },
    });
  }

  applyDevCode(): void {
    if (this.devCode) {
      this.resetForm.patchValue({ code: this.devCode });
    }
  }

  submitReset(): void {
    if (this.resetForm.invalid || this.loading) return;
    const { code, newPassword, confirmPassword } = this.resetForm.getRawValue();
    if (newPassword !== confirmPassword) {
      this.errorMessage = 'Las contraseñas no coinciden.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.auth.resetPassword(this.identifier, code, newPassword).subscribe({
      next: (res) => {
        this.loading = false;
        this.infoMessage = res.message;
        this.step = 'done';
      },
      error: (err: { error?: { message?: string | string[] }; status?: number }) => {
        this.loading = false;
        if (err?.status === 0) {
          this.errorMessage =
            'No se pudo conectar con el servidor. Si está despertando en producción, espera unos segundos e intenta de nuevo.';
          return;
        }
        const msg = err?.error?.message;
        this.errorMessage = Array.isArray(msg)
          ? msg.join(', ')
          : msg || 'Código inválido o expirado.';
      },
    });
  }

  goToLogin(): void {
    void this.router.navigateByUrl('/login');
  }
}
