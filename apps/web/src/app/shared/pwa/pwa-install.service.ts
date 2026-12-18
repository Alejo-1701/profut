import { Injectable, signal } from '@angular/core';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

@Injectable({ providedIn: 'root' })
export class PwaInstallService {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;

  readonly canInstall = signal(false);
  readonly showIosHint = signal(false);
  readonly isInstalled = signal(false);

  constructor() {
    this.isInstalled.set(this.detectInstalled());
    this.showIosHint.set(this.detectIos() && !this.isInstalled());

    if (typeof window !== 'undefined') {
      window.addEventListener('beforeinstallprompt', (event: Event) => {
        event.preventDefault();
        this.deferredPrompt = event as BeforeInstallPromptEvent;
        if (!this.isInstalled()) {
          this.canInstall.set(true);
        }
      });

      window.addEventListener('appinstalled', () => {
        this.deferredPrompt = null;
        this.canInstall.set(false);
        this.showIosHint.set(false);
        this.isInstalled.set(true);
      });
    }
  }

  async install(): Promise<void> {
    if (!this.deferredPrompt) return;
    const prompt = this.deferredPrompt;
    this.deferredPrompt = null;
    this.canInstall.set(false);
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome !== 'accepted') {
      // prompt was dismissed; allow future beforeinstallprompt to re-enable
      this.canInstall.set(false);
    }
  }

  dismissIosHint(): void {
    this.showIosHint.set(false);
  }

  private detectInstalled(): boolean {
    if (typeof window === 'undefined') return false;
    const standaloneMode = window.matchMedia?.('(display-mode: standalone)').matches;
    const iosStandalone = (navigator as unknown as { standalone?: boolean }).standalone === true;
    return Boolean(standaloneMode || iosStandalone);
  }

  private detectIos(): boolean {
    if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
    const ua = navigator.userAgent || '';
    const isIosDevice = /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
    return isIosDevice && isSafari;
  }
}
