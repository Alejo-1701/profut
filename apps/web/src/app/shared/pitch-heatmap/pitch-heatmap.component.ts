import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { HeatPoint } from '../../football/football.models';

let nextPitchId = 0;

@Component({
  selector: 'app-pitch-heatmap',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="relative w-full rounded-md overflow-hidden bg-pitch-turf border border-outline-variant/40">
      <svg viewBox="0 0 680 440" class="w-full h-auto block" role="img" [attr.aria-label]="ariaLabel">
        <defs>
          <radialGradient [attr.id]="gradHighId" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#DC2626" stop-opacity="0.88" />
            <stop offset="45%" stop-color="#F59E0B" stop-opacity="0.55" />
            <stop offset="100%" stop-color="#F59E0B" stop-opacity="0" />
          </radialGradient>
          <radialGradient [attr.id]="gradMidId" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.72" />
            <stop offset="55%" stop-color="#0F766E" stop-opacity="0.35" />
            <stop offset="100%" stop-color="#0F766E" stop-opacity="0" />
          </radialGradient>
          <radialGradient [attr.id]="gradTealId" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#2DD4BF" stop-opacity="0.82" />
            <stop offset="50%" stop-color="#0F766E" stop-opacity="0.52" />
            <stop offset="100%" stop-color="#0F766E" stop-opacity="0" />
          </radialGradient>
        </defs>

        <!-- Turf Mowing Stripes -->
        <rect x="0" y="0" width="68" height="440" fill="#1E5638" />
        <rect x="68" y="0" width="68" height="440" fill="#236341" />
        <rect x="136" y="0" width="68" height="440" fill="#1E5638" />
        <rect x="204" y="0" width="68" height="440" fill="#236341" />
        <rect x="272" y="0" width="68" height="440" fill="#1E5638" />
        <rect x="340" y="0" width="68" height="440" fill="#236341" />
        <rect x="408" y="0" width="68" height="440" fill="#1E5638" />
        <rect x="476" y="0" width="68" height="440" fill="#236341" />
        <rect x="544" y="0" width="68" height="440" fill="#1E5638" />
        <rect x="612" y="0" width="68" height="440" fill="#236341" />

        <!-- Pitch Markings -->
        <g stroke="#E6F2EB" stroke-width="2" fill="none" stroke-opacity="0.85">
          <rect x="24" y="24" width="632" height="392" />
          <line x1="340" y1="24" x2="340" y2="416" />
          <circle cx="340" cy="220" r="56" />
          <circle cx="340" cy="220" r="3" fill="#E6F2EB" />
          <!-- Left Penalty Area -->
          <rect x="24" y="96" width="102" height="248" />
          <rect x="24" y="158" width="36" height="124" />
          <circle cx="92" cy="220" r="2.5" fill="#E6F2EB" />
          <path d="M 126 174 A 56 56 0 0 1 126 266" />
          <!-- Right Penalty Area -->
          <rect x="554" y="96" width="102" height="248" />
          <rect x="620" y="158" width="36" height="124" />
          <circle cx="588" cy="220" r="2.5" fill="#E6F2EB" />
          <path d="M 554 174 A 56 56 0 0 0 554 266" />
          <!-- Goals -->
          <rect x="14" y="186" width="10" height="68" />
          <rect x="656" y="186" width="10" height="68" />
        </g>

        <!-- Primary Heat Layer -->
        <g>
          <ellipse
            *ngFor="let p of points"
            [attr.cx]="scaleX(p.x)"
            [attr.cy]="scaleY(p.y)"
            [attr.rx]="radiusX(p.intensity)"
            [attr.ry]="radiusY(p.intensity)"
            [attr.fill]="gradientFor(p.intensity, palette)"
          />
        </g>

        <!-- Secondary Heat Layer (Away team when comparing both) -->
        <g *ngIf="secondaryPoints.length">
          <ellipse
            *ngFor="let p of secondaryPoints"
            [attr.cx]="scaleX(p.x)"
            [attr.cy]="scaleY(p.y)"
            [attr.rx]="radiusX(p.intensity)"
            [attr.ry]="radiusY(p.intensity)"
            [attr.fill]="gradientFor(p.intensity, 'teal')"
          />
        </g>

        <!-- Optional Shot Markers Layer -->
        <g *ngIf="showShots">
          <circle
            *ngFor="let p of shotMarkers()"
            [attr.cx]="scaleX(p.x)"
            [attr.cy]="scaleY(p.y)"
            [attr.r]="5 + p.intensity * 4"
            [attr.fill]="p.team === 'away' ? '#2DD4BF' : (p.intensity >= 0.8 ? '#DC2626' : '#F59E0B')"
            stroke="#FFFFFF"
            stroke-width="2"
          />
        </g>
      </svg>
    </div>
  `,
})
export class PitchHeatmapComponent {
  @Input() points: HeatPoint[] = [];
  @Input() secondaryPoints: HeatPoint[] = [];
  @Input() palette: 'warm' | 'teal' = 'warm';
  @Input() showShots = false;
  @Input() ariaLabel = 'Mapa de calor táctico sobre el campo de fútbol';

  private readonly uid = ++nextPitchId;
  readonly gradHighId = `heatHigh-${this.uid}`;
  readonly gradMidId = `heatMid-${this.uid}`;
  readonly gradTealId = `heatTeal-${this.uid}`;

  scaleX(x: number): number {
    return 24 + (Math.max(0, Math.min(100, x)) / 100) * 632;
  }

  scaleY(y: number): number {
    return 24 + (Math.max(0, Math.min(100, y)) / 100) * 392;
  }

  radiusX(intensity: number): number {
    return 52 + intensity * 68;
  }

  radiusY(intensity: number): number {
    return 40 + intensity * 42;
  }

  gradientFor(intensity: number, mode: 'warm' | 'teal'): string {
    if (mode === 'teal') {
      return intensity >= 0.85 ? `url(#${this.gradHighId})` : `url(#${this.gradTealId})`;
    }
    return intensity >= 0.78 ? `url(#${this.gradHighId})` : `url(#${this.gradMidId})`;
  }

  shotMarkers(): Array<HeatPoint & { team: 'home' | 'away' }> {
    const primaryShots = this.points.slice(0, 4).map((p) => ({
      ...p,
      team: this.palette === 'teal' ? ('away' as const) : ('home' as const),
    }));
    const awayShots = this.secondaryPoints.slice(0, 3).map((p) => ({
      ...p,
      team: 'away' as const,
    }));
    return [...primaryShots, ...awayShots];
  }
}
