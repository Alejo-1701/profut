import { CommonModule } from '@angular/common';
import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { AuthResponse } from '../../auth/auth.models';
import { AuthService } from '../../auth/auth.service';
import { ThemeService } from '../theme/theme.service';

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: { credential?: string }) => void;
    auto_select?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      width?: number;
      locale?: string;
    },
  ) => void;
  prompt: () => void;
}

type GoogleWindow = Window & {
  google?: {
    accounts?: {
      id?: GoogleAccountsId;
    };
  };
};

type IdleCallbackWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

let gsiScriptPromise: Promise<void> | null = null;

function loadGoogleGsiScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.reject(new Error('No window'));
  if ((window as GoogleWindow).google?.accounts?.id) {
    return Promise.resolve();
  }
  if (gsiScriptPromise) return gsiScriptPromise;

  gsiScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(), { once: true });
      existing.addEventListener('error', () => reject(new Error('Failed to load Google script')), {
        once: true,
      });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gsiScriptPromise = null;
      reject(new Error('Failed to load Google Identity Services'));
    };
    document.head.appendChild(script);
  });

  return gsiScriptPromise;
}

@Component({
  selector: 'app-google-auth-button',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="flex flex-col gap-gutter-xs">
      <!-- Official Google Identity Button Container (when GOOGLE_CLIENT_ID is configured) -->
      <div
        #googleBtnHost
        [class.hidden]="!sdkReady"
        class="w-full flex justify-center min-h-[42px]"
      ></div>

      <!-- Styled Fallback Button (while loading or when GOOGLE_CLIENT_ID is not yet set) -->
      <button
        *ngIf="!sdkReady"
        type="button"
        (click)="onFallbackClick()"
        [disabled]="loading"
        class="w-full min-h-[42px] inline-flex items-center justify-center gap-gutter-sm rounded-full bg-surface-container-low hover:bg-surface-container-high text-on-surface border border-outline-variant/60 px-gutter-lg py-gutter-sm font-label text-label-lg transition-colors duration-150 disabled:opacity-60"
      >
        <svg class="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
          />
          <path
            fill="#FBBC05"
            d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
          />
        </svg>
        <span>{{ loading ? 'Conectando con Google...' : label }}</span>
      </button>

      <p
        *ngIf="noticeMessage"
        class="rounded-md bg-surface-container-low px-gutter-md py-gutter-sm text-body-sm text-on-surface-variant border border-outline-variant/40"
      >
        {{ noticeMessage }}
      </p>
    </div>
  `,
})
export class GoogleAuthButtonComponent implements AfterViewInit, OnDestroy {
  @Input() label = 'Continuar con Google';
  @Input() mode: 'signin' | 'signup' = 'signin';
  @Output() authenticated = new EventEmitter<AuthResponse>();
  @Output() authError = new EventEmitter<string>();

  @ViewChild('googleBtnHost') googleBtnHost?: ElementRef<HTMLDivElement>;

  sdkReady = false;
  loading = false;
  googleEnabled = false;
  noticeMessage = '';

  private idleHandle: number | null = null;
  private idleHandleKind: 'idle' | 'timeout' | null = null;
  private initPromise: Promise<void> | null = null;
  private initCompleted = false;
  private destroyed = false;

  constructor(
    private readonly auth: AuthService,
    private readonly theme: ThemeService,
    private readonly ngZone: NgZone,
  ) {}

  ngAfterViewInit(): void {
    this.scheduleInit();
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.cancelScheduledInit();
  }

  private scheduleInit(): void {
    if (this.initPromise || this.initCompleted) return;
    if (typeof window === 'undefined') {
      void this.startInit();
      return;
    }

    const win = window as IdleCallbackWindow;
    if (typeof win.requestIdleCallback === 'function') {
      this.idleHandleKind = 'idle';
      this.idleHandle = win.requestIdleCallback(() => {
        this.idleHandle = null;
        this.idleHandleKind = null;
        void this.startInit();
      }, { timeout: 2500 });
      return;
    }

    this.idleHandleKind = 'timeout';
    this.idleHandle = window.setTimeout(() => {
      this.idleHandle = null;
      this.idleHandleKind = null;
      void this.startInit();
    }, 1500);
  }

  private cancelScheduledInit(): void {
    if (this.idleHandle === null) return;
    if (this.idleHandleKind === 'idle') {
      (window as IdleCallbackWindow).cancelIdleCallback?.(this.idleHandle);
    } else {
      window.clearTimeout(this.idleHandle);
    }
    this.idleHandle = null;
    this.idleHandleKind = null;
  }

  private startInit(): Promise<void> {
    if (this.initPromise) return this.initPromise;
    this.cancelScheduledInit();

    this.initPromise = new Promise<void>((resolve) => {
      this.auth.getConfig().subscribe({
        next: (cfg) => {
          if (this.destroyed) {
            this.initCompleted = true;
            resolve();
            return;
          }
          this.googleEnabled = cfg.googleEnabled;
          if (cfg.googleEnabled && cfg.googleClientId) {
            void this.initGoogleButton(cfg.googleClientId).finally(() => {
              this.initCompleted = true;
              resolve();
            });
            return;
          }
          this.initCompleted = true;
          resolve();
        },
        error: () => {
          this.googleEnabled = false;
          this.initCompleted = true;
          resolve();
        },
      });
    });

    return this.initPromise;
  }

  private async initGoogleButton(clientId: string): Promise<void> {
    try {
      await loadGoogleGsiScript();
      if (this.destroyed) return;
      const gsi = (window as GoogleWindow).google?.accounts?.id;
      const host = this.googleBtnHost?.nativeElement;
      if (!gsi || !host) return;

      gsi.initialize({
        client_id: clientId,
        callback: (resp) => {
          this.ngZone.run(() => {
            if (!resp.credential) {
              this.authError.emit('Google no devolvió una credencial válida.');
              return;
            }
            this.exchangeCredential(resp.credential);
          });
        },
      });

      host.innerHTML = '';
      const width = Math.min(360, Math.max(240, host.parentElement?.clientWidth || 320));
      gsi.renderButton(host, {
        theme: this.theme.isDark() ? 'filled_black' : 'outline',
        size: 'large',
        text: this.mode === 'signup' ? 'signup_with' : 'continue_with',
        shape: 'pill',
        width,
        locale: 'es',
      });
      this.sdkReady = true;
    } catch {
      this.sdkReady = false;
    }
  }

  private exchangeCredential(credential: string): void {
    this.loading = true;
    this.noticeMessage = '';
    this.auth.loginWithGoogle(credential).subscribe({
      next: (res) => {
        this.loading = false;
        this.authenticated.emit(res);
      },
      error: (err: { error?: { message?: string | string[] }; status?: number }) => {
        this.loading = false;
        if (err?.status === 0) {
          this.authError.emit(
            'No se pudo conectar con el servidor. Si está despertando en producción, espera unos segundos e intenta de nuevo.',
          );
          return;
        }
        const msg = err?.error?.message;
        this.authError.emit(
          Array.isArray(msg)
            ? msg.join(', ')
            : msg || 'No se pudo iniciar sesión con Google.',
        );
      },
    });
  }

  async onFallbackClick(): Promise<void> {
    if (this.sdkReady) {
      const gsi = (window as GoogleWindow).google?.accounts?.id;
      if (gsi) {
        gsi.prompt();
        return;
      }
    }

    if (!this.initCompleted) {
      this.loading = true;
      this.noticeMessage = '';
      try {
        await this.startInit();
      } finally {
        this.loading = false;
      }

      const gsi = (window as GoogleWindow).google?.accounts?.id;
      if (this.sdkReady && gsi) {
        gsi.prompt();
        return;
      }
    }

    if (this.googleEnabled) {
      const gsi = (window as GoogleWindow).google?.accounts?.id;
      if (gsi) {
        gsi.prompt();
        return;
      }
      this.noticeMessage =
        'No se pudo cargar el script de Google Identity. Revisa tu conexión o bloqueador de anuncios.';
      return;
    }

    this.noticeMessage =
      'Para activar Google OAuth, agrega GOOGLE_CLIENT_ID en apps/api/.env (origen autorizado: http://localhost:4200) y reinicia el backend.';
  }
}
