import { CommonModule } from '@angular/common';
import { Component, Input, OnChanges } from '@angular/core';

@Component({
  selector: 'app-team-crest',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span
      class="inline-flex items-center justify-center rounded-full shrink-0 overflow-hidden select-none"
      [ngClass]="containerClasses()"
      [attr.aria-hidden]="decorative ? 'true' : null"
    >
      <img
        *ngIf="logoUrl && !imgFailed"
        [src]="logoUrl"
        [alt]="name || abbr"
        loading="lazy"
        decoding="async"
        (error)="imgFailed = true"
        class="h-full w-full object-contain p-0.5"
      />
      <span *ngIf="!logoUrl || imgFailed" class="font-label uppercase leading-none" [ngClass]="textClasses()">
        {{ (abbr || name.slice(0, 3)).slice(0, 3) }}
      </span>
    </span>
  `,
})
export class TeamCrestComponent implements OnChanges {
  @Input() logoUrl?: string;
  @Input() abbr = '';
  @Input() name = '';
  @Input() size: 'xs' | 'sm' | 'md' | 'lg' = 'sm';
  @Input() tone: 'neutral' | 'primary' | 'secondary' | 'tertiary' = 'neutral';
  @Input() decorative = true;

  imgFailed = false;

  ngOnChanges(): void {
    this.imgFailed = false;
  }

  containerClasses(): string {
    const sizeClass =
      this.size === 'xs'
        ? 'w-5 h-5'
        : this.size === 'sm'
          ? 'w-7 h-7'
          : this.size === 'md'
            ? 'w-10 h-10'
            : 'w-12 h-12 shadow-sm';

    if (this.logoUrl && !this.imgFailed) {
      return `${sizeClass} bg-surface-container-low border border-outline-variant/40`;
    }

    const toneClass =
      this.tone === 'primary'
        ? 'bg-primary text-on-primary'
        : this.tone === 'secondary'
          ? 'bg-secondary text-on-secondary'
          : this.tone === 'tertiary'
            ? 'bg-tertiary text-on-tertiary'
            : 'bg-surface-container-high text-on-surface';

    return `${sizeClass} ${toneClass}`;
  }

  textClasses(): string {
    if (this.size === 'xs') return 'text-[9px] font-semibold';
    if (this.size === 'sm') return 'text-[10px] font-semibold';
    if (this.size === 'md') return 'text-label-sm';
    return 'text-title-md';
  }
}
