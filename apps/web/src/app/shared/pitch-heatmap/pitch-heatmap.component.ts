import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { HeatPoint } from '../../football/football.models';

@Component({
  selector: 'app-pitch-heatmap',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="rounded-2xl bg-pitch-turf p-3 sm:p-4">
      <svg viewBox="0 0 100 100" class="h-auto w-full" role="img" aria-label="Mapa de calor en campo táctico">
        <rect x="1" y="1" width="98" height="98" fill="none" stroke="#E6F2EB" stroke-opacity="0.7" stroke-width="0.6" />
        <line x1="50" y1="1" x2="50" y2="99" stroke="#E6F2EB" stroke-opacity="0.7" stroke-width="0.6" />
        <circle cx="50" cy="50" r="11" fill="none" stroke="#E6F2EB" stroke-opacity="0.7" stroke-width="0.6" />
        <circle cx="50" cy="50" r="1" fill="#E6F2EB" fill-opacity="0.8" />
        <rect x="1" y="30" width="14" height="40" fill="none" stroke="#E6F2EB" stroke-opacity="0.6" stroke-width="0.6" />
        <rect x="85" y="30" width="14" height="40" fill="none" stroke="#E6F2EB" stroke-opacity="0.6" stroke-width="0.6" />
        <rect x="1" y="40" width="6" height="20" fill="none" stroke="#E6F2EB" stroke-opacity="0.5" stroke-width="0.5" />
        <rect x="93" y="40" width="6" height="20" fill="none" stroke="#E6F2EB" stroke-opacity="0.5" stroke-width="0.5" />

        <ng-container *ngFor="let p of points">
          <ellipse
            [attr.cx]="p.x"
            [attr.cy]="p.y"
            [attr.rx]="6 + p.intensity * 8"
            [attr.ry]="5 + p.intensity * 7"
            [attr.fill]="colorFor(p.intensity)"
            [attr.fill-opacity]="0.22 + p.intensity * 0.28"
          />
        </ng-container>
      </svg>
    </div>
  `,
})
export class PitchHeatmapComponent {
  @Input() points: HeatPoint[] = [];

  colorFor(intensity: number): string {
    if (intensity >= 0.8) return '#DC2626';
    if (intensity >= 0.6) return '#F59E0B';
    return '#0F766E';
  }
}
