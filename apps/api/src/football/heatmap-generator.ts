import { HeatmapLayer, HeatPoint, HeatZone, MatchDetail, MatchPlayer } from './football.types';

type RoleProfile = {
  zones: Array<{ x: number; y: number; spreadX: number; spreadY: number; weight: number }>;
  defWeight: number;
  midWeight: number;
  attWeight: number;
  roleDesc: string;
};

function seededRandom(seed: number): () => number {
  let s = Math.abs(Math.floor(seed)) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function resolveRoleProfile(positionRaw?: string): RoleProfile {
  const pos = (positionRaw || '').toLowerCase();

  if (pos.includes('portero') || pos === 'por' || pos.includes('goalkeeper') || pos === 'g') {
    return {
      zones: [
        { x: 10, y: 50, spreadX: 6, spreadY: 14, weight: 0.96 },
        { x: 17, y: 42, spreadX: 7, spreadY: 16, weight: 0.78 },
        { x: 18, y: 58, spreadX: 7, spreadY: 16, weight: 0.74 },
        { x: 25, y: 50, spreadX: 8, spreadY: 18, weight: 0.52 },
      ],
      defWeight: 0.9,
      midWeight: 0.1,
      attWeight: 0.0,
      roleDesc: 'Dominio del área propia, salidas en bloque bajo e inicio de juego desde atrás.',
    };
  }

  if (pos.includes('lateral izquierdo') || pos.includes('left-back') || pos.includes('left back')) {
    return {
      zones: [
        { x: 30, y: 15, spreadX: 12, spreadY: 8, weight: 0.88 },
        { x: 52, y: 13, spreadX: 14, spreadY: 8, weight: 0.92 },
        { x: 74, y: 15, spreadX: 10, spreadY: 9, weight: 0.76 },
        { x: 42, y: 26, spreadX: 11, spreadY: 9, weight: 0.62 },
      ],
      defWeight: 0.44,
      midWeight: 0.36,
      attWeight: 0.2,
      roleDesc: 'Recorrido constante por carril izquierdo con cobertura defensiva y proyecciones exteriores.',
    };
  }

  if (pos.includes('lateral derecho') || pos.includes('right-back') || pos.includes('right back')) {
    return {
      zones: [
        { x: 30, y: 85, spreadX: 12, spreadY: 8, weight: 0.88 },
        { x: 52, y: 87, spreadX: 14, spreadY: 8, weight: 0.92 },
        { x: 74, y: 85, spreadX: 10, spreadY: 9, weight: 0.76 },
        { x: 42, y: 74, spreadX: 11, spreadY: 9, weight: 0.62 },
      ],
      defWeight: 0.44,
      midWeight: 0.36,
      attWeight: 0.2,
      roleDesc: 'Amplitud sostenida en banda derecha combinando cierre defensivo y centros al área.',
    };
  }

  if (pos.includes('defensa') || pos === 'def' || pos.includes('back') || pos === 'd') {
    return {
      zones: [
        { x: 24, y: 38, spreadX: 10, spreadY: 14, weight: 0.92 },
        { x: 28, y: 62, spreadX: 10, spreadY: 14, weight: 0.88 },
        { x: 40, y: 50, spreadX: 12, spreadY: 16, weight: 0.74 },
        { x: 18, y: 50, spreadX: 8, spreadY: 14, weight: 0.7 },
      ],
      defWeight: 0.66,
      midWeight: 0.28,
      attWeight: 0.06,
      roleDesc: 'Solidez en primer tercio, duelos aéreos y salida limpia desde línea defensiva.',
    };
  }

  if (pos.includes('extremo izquierdo') || pos.includes('left wing')) {
    return {
      zones: [
        { x: 72, y: 17, spreadX: 12, spreadY: 10, weight: 0.96 },
        { x: 84, y: 26, spreadX: 9, spreadY: 11, weight: 0.9 },
        { x: 58, y: 18, spreadX: 12, spreadY: 10, weight: 0.76 },
        { x: 78, y: 38, spreadX: 9, spreadY: 10, weight: 0.72 },
      ],
      defWeight: 0.1,
      midWeight: 0.32,
      attWeight: 0.58,
      roleDesc: 'Desborde por banda izquierda con diagonales hacia el área rival en último tercio.',
    };
  }

  if (pos.includes('extremo derecho') || pos.includes('right wing')) {
    return {
      zones: [
        { x: 72, y: 83, spreadX: 12, spreadY: 10, weight: 0.96 },
        { x: 84, y: 74, spreadX: 9, spreadY: 11, weight: 0.9 },
        { x: 58, y: 82, spreadX: 12, spreadY: 10, weight: 0.76 },
        { x: 78, y: 62, spreadX: 9, spreadY: 10, weight: 0.72 },
      ],
      defWeight: 0.1,
      midWeight: 0.32,
      attWeight: 0.58,
      roleDesc: 'Desequilibrio por banda derecha, amplitud ofensiva y recepciones entre líneas.',
    };
  }

  if (
    pos.includes('delantero') ||
    pos === 'del' ||
    pos.includes('forward') ||
    pos.includes('attacker') ||
    pos.includes('offence') ||
    pos === 'f'
  ) {
    return {
      zones: [
        { x: 82, y: 50, spreadX: 10, spreadY: 15, weight: 0.97 },
        { x: 74, y: 36, spreadX: 11, spreadY: 12, weight: 0.86 },
        { x: 74, y: 64, spreadX: 11, spreadY: 12, weight: 0.84 },
        { x: 62, y: 50, spreadX: 10, spreadY: 16, weight: 0.66 },
      ],
      defWeight: 0.08,
      midWeight: 0.28,
      attWeight: 0.64,
      roleDesc: 'Alta presencia en área rival, fijación de centrales y apoyos de descarga en último tercio.',
    };
  }

  if (pos.includes('pivote') || pos.includes('defensive midfield')) {
    return {
      zones: [
        { x: 42, y: 50, spreadX: 12, spreadY: 16, weight: 0.94 },
        { x: 34, y: 40, spreadX: 10, spreadY: 14, weight: 0.82 },
        { x: 48, y: 62, spreadX: 11, spreadY: 14, weight: 0.78 },
        { x: 58, y: 48, spreadX: 10, spreadY: 14, weight: 0.66 },
      ],
      defWeight: 0.36,
      midWeight: 0.52,
      attWeight: 0.12,
      roleDesc: 'Equilibrio en zona de pivote, recuperaciones tras pérdida y distribución vertical.',
    };
  }

  if (pos.includes('mediapunta') || pos.includes('attacking midfield')) {
    return {
      zones: [
        { x: 68, y: 50, spreadX: 11, spreadY: 14, weight: 0.95 },
        { x: 62, y: 34, spreadX: 10, spreadY: 12, weight: 0.84 },
        { x: 64, y: 66, spreadX: 10, spreadY: 12, weight: 0.82 },
        { x: 78, y: 50, spreadX: 9, spreadY: 12, weight: 0.76 },
      ],
      defWeight: 0.12,
      midWeight: 0.44,
      attWeight: 0.44,
      roleDesc: 'Recepción entre líneas, último pase al espacio y llegada de segunda línea.',
    };
  }

  // Default: Central Midfielder / Mediocampista
  return {
    zones: [
      { x: 50, y: 48, spreadX: 14, spreadY: 16, weight: 0.94 },
      { x: 42, y: 34, spreadX: 12, spreadY: 14, weight: 0.82 },
      { x: 58, y: 64, spreadX: 12, spreadY: 14, weight: 0.84 },
      { x: 66, y: 44, spreadX: 11, spreadY: 14, weight: 0.72 },
    ],
    defWeight: 0.22,
    midWeight: 0.52,
    attWeight: 0.26,
    roleDesc: 'Control del carril central, circulación progresiva y cobertura box-to-box.',
  };
}

export function buildPlayerHeatmapForMatch(
  match: MatchDetail,
  player: MatchPlayer,
): HeatmapLayer {
  const role = resolveRoleProfile(player.position);
  const rand = seededRandom(match.id * 37 + player.id * 17 + (player.jerseyNumber ?? 7));

  const points: HeatPoint[] = [];
  for (const anchor of role.zones) {
    // Primary hotspot near the tactical anchor
    const x1 = clamp(anchor.x + (rand() - 0.5) * anchor.spreadX, 6, 94);
    const y1 = clamp(anchor.y + (rand() - 0.5) * anchor.spreadY, 7, 93);
    const i1 = Number(clamp(anchor.weight * (0.9 + rand() * 0.14), 0.35, 0.98).toFixed(2));
    points.push({ x: Math.round(x1), y: Math.round(y1), intensity: i1 });

    // Secondary organic cluster point around the same zone
    const x2 = clamp(anchor.x + (rand() - 0.5) * anchor.spreadX * 1.5, 6, 94);
    const y2 = clamp(anchor.y + (rand() - 0.5) * anchor.spreadY * 1.5, 7, 93);
    const i2 = Number(clamp(anchor.weight * (0.58 + rand() * 0.26), 0.28, 0.88).toFixed(2));
    points.push({ x: Math.round(x2), y: Math.round(y2), intensity: i2 });
  }

  // Compute touches from real player match data when available, otherwise realistic estimate
  const baseTouches =
    typeof player.touches === 'number' && player.touches > 0
      ? player.touches
      : Math.round(38 + rand() * 42);

  // Subtle per-player variance on third percentages while always summing to 100%
  const rawDef = Math.max(2, role.defWeight * 100 + (rand() - 0.5) * 10);
  const rawMid = Math.max(4, role.midWeight * 100 + (rand() - 0.5) * 10);
  const rawAtt = Math.max(0, role.attWeight * 100 + (rand() - 0.5) * 10);
  const sum = rawDef + rawMid + rawAtt;

  const defPct = Math.round((rawDef / sum) * 100);
  const midPct = Math.round((rawMid / sum) * 100);
  const attPct = Math.max(0, 100 - defPct - midPct);

  const defTouches = Math.round((baseTouches * defPct) / 100);
  const midTouches = Math.round((baseTouches * midPct) / 100);
  const attTouches = Math.max(0, baseTouches - defTouches - midTouches);

  const zones: HeatZone[] = [
    { zone: 'Defensivo', touches: defTouches, percent: defPct },
    { zone: 'Medio', touches: midTouches, percent: midPct },
    { zone: 'Ofensivo', touches: attTouches, percent: attPct },
  ];

  const isUpcoming = match.status.startsWith('Próximo');
  const matchContext = isUpcoming
    ? `Proyección territorial previa para ${match.homeTeam.shortName} vs ${match.awayTeam.shortName} (${match.competition}).`
    : `${match.homeTeam.name} ${match.homeScore}-${match.awayScore} ${match.awayTeam.name} (${match.competition}).`;

  const xg =
    typeof player.xg === 'number'
      ? player.xg
      : Number((attPct > 40 ? 0.28 + rand() * 0.45 : 0.04 + rand() * 0.18).toFixed(2));

  return {
    playerId: player.id,
    playerName: player.name,
    teamId: player.teamId,
    teamName: player.teamName,
    position: player.position,
    xg,
    summary: `${role.roleDesc} ${matchContext}`,
    points,
    zones,
  };
}
