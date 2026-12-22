import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';

@Component({
  selector: 'app-player-avatar',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span
      class="inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden select-none border border-outline-variant/40"
      [ngClass]="containerClasses()"
    >
      <img
        *ngIf="photoUrl && !imgFailed"
        [src]="photoUrl"
        [alt]="name"
        loading="lazy"
        decoding="async"
        (error)="imgFailed = true"
        class="h-full w-full object-cover object-top"
      />
      <span *ngIf="!photoUrl || imgFailed" class="font-label uppercase leading-none" [ngClass]="textClasses()">
        {{ initials() }}
      </span>
    </span>
  `,
})
export class PlayerAvatarComponent implements OnChanges {
  @Input() photoUrl?: string;
  @Input() name = '';
  @Input() size: 'sm' | 'md' | 'lg' = 'sm';
  @Input() tone: 'primary' | 'secondary' | 'neutral' = 'neutral';

  imgFailed = false;

  ngOnChanges(): void {
    this.imgFailed = false;
  }

  initials(): string {
    const parts = (this.name || 'J').trim().split(/\s+/);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    }
    return parts[0].slice(0, 2).toUpperCase();
  }

  containerClasses(): string {
    const sizeClass =
      this.size === 'sm'
        ? 'w-9 h-9'
        : this.size === 'md'
          ? 'w-11 h-11'
          : 'w-16 h-16 shadow-sm';

    if (this.photoUrl && !this.imgFailed) {
      return `${sizeClass} bg-surface-container-low`;
    }

    const toneClass =
      this.tone === 'primary'
        ? 'bg-surface-variant text-primary'
        : this.tone === 'secondary'
          ? 'bg-secondary-container text-on-secondary-container'
          : 'bg-surface-container-high text-on-surface';

    return `${sizeClass} ${toneClass}`;
  }

  textClasses(): string {
    if (this.size === 'sm') return 'text-label-sm';
    if (this.size === 'md') return 'text-label-lg';
    return 'text-title-md';
  }
}
