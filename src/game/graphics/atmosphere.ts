import type { LightingMood, MapBlueprint } from '../types';

export interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  kind: 'dust' | 'petal' | 'leaf';
  color: string;
}

export function createAmbientMotes(blueprint: MapBlueprint): AmbientMote[] {
  const ts = blueprint.tileSize;
  const worldW = blueprint.cols * ts;
  const worldH = blueprint.rows * ts;
  const motes: AmbientMote[] = [];

  // 1. Sunlit interior & courtyard floating dust motes
  for (let i = 0; i < 48; i++) {
    motes.push({
      x: (8 + Math.random() * 44) * ts,
      y: (6 + Math.random() * 38) * ts,
      vx: 3 + Math.random() * 5,
      vy: -2 + Math.random() * 4,
      size: Math.random() > 0.65 ? 2 : 1.5,
      phase: Math.random() * Math.PI * 2,
      kind: 'dust',
      color: '#fef3c7',
    });
  }

  // 2. Drifting pink cherry blossom petals (near left & right sakura trees + courtyard)
  for (let i = 0; i < 24; i++) {
    motes.push({
      x: Math.random() * worldW,
      y: Math.random() * worldH,
      vx: 10 + Math.random() * 14,
      vy: 6 + Math.random() * 10,
      size: 2.5,
      phase: Math.random() * Math.PI * 2,
      kind: 'petal',
      color: i % 2 === 0 ? '#fbcfe8' : '#f9a8d4',
    });
  }

  // 3. Gentle drifting outdoor leaves
  for (let i = 0; i < 16; i++) {
    motes.push({
      x: Math.random() * worldW,
      y: Math.random() * worldH,
      vx: 8 + Math.random() * 12,
      vy: 5 + Math.random() * 8,
      size: 2,
      phase: Math.random() * Math.PI * 2,
      kind: 'leaf',
      color: i % 2 === 0 ? '#86efac' : '#4ade80',
    });
  }

  return motes;
}

export function updateAmbientMotes(
  motes: AmbientMote[],
  dt: number,
  worldW: number,
  worldH: number
) {
  for (const m of motes) {
    m.phase += dt * (m.kind === 'dust' ? 1.8 : 2.6);
    m.x += (m.vx + Math.sin(m.phase) * 4) * dt;
    m.y += (m.vy + Math.cos(m.phase * 0.8) * 3) * dt;

    if (m.x > worldW + 20) m.x = -20;
    if (m.x < -20) m.x = worldW + 20;
    if (m.y > worldH + 20) m.y = -20;
    if (m.y < -20) m.y = worldH + 20;
  }
}

/**
 * Draws living micro-animations on props:
 * - Animated scrolling code lines & cursor on PC monitors
 * - Blinking server/PC tower activity LEDs
 * - Animated green oscilloscope waveform in the technical workshop
 * - Subtle shimmering water glints on corridor fountains & sinks
 */
export function drawLivingPropMicroAnimations(
  ctx: CanvasRenderingContext2D,
  blueprint: MapBlueprint,
  brokenTiles: Set<string>,
  timeMs: number,
  viewLeft: number,
  viewTop: number,
  viewRight: number,
  viewBottom: number
) {
  const ts = blueprint.tileSize;
  const tick = Math.floor(timeMs / 260);

  for (const prop of blueprint.props) {
    if (brokenTiles.has(`${prop.tx},${prop.ty}`)) continue;
    const x = prop.tx * ts;
    const y = prop.ty * ts;
    if (x + 64 < viewLeft || x - 32 > viewRight || y + 64 < viewTop || y - 32 > viewBottom) {
      continue;
    }

    if (prop.kind === 'pc_desk') {
      // Scrolling mini code bars on monitor screen
      const scroll = (tick + prop.tx * 3) % 4;
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(x + 9, y + 5, 14, 7);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(x + 10, y + 6 + (scroll % 2), 8, 1);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(x + 10, y + 8 + ((scroll + 1) % 2), 11, 1);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(x + 10, y + 10, 6 + (scroll % 4), 1);
      // Blinking power LED
      if ((tick + prop.tx) % 3 !== 0) {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(x + 23, y + 12, 1, 1);
      }
    } else if (prop.kind === 'pc_tower') {
      // Blinking hard-drive amber & network cyan LEDs
      const blinkA = (tick + prop.tx) % 2 === 0;
      const blinkB = (tick + prop.ty) % 3 === 0;
      ctx.fillStyle = blinkA ? '#4ade80' : '#166534';
      ctx.fillRect(x + 12, y + 21, 2, 2);
      ctx.fillStyle = blinkB ? '#38bdf8' : '#0369a1';
      ctx.fillRect(x + 16, y + 21, 2, 2);
    } else if (prop.kind === 'workshop_machine') {
      // Animated live green oscilloscope sine wave
      ctx.fillStyle = '#052e16';
      ctx.fillRect(x + 8, y + 11, 9, 6);
      ctx.fillStyle = '#4ade80';
      for (let i = 0; i < 8; i++) {
        const wy = Math.round(
          Math.sin(timeMs * 0.012 + i * 0.9) * 2
        );
        ctx.fillRect(x + 8 + i, y + 14 + wy, 1, 1);
      }
    } else if (prop.kind === 'water_fountain' || prop.kind === 'sink_mirror') {
      // Subtle animated water shimmer glint
      const glint = Math.sin(timeMs * 0.006 + prop.tx * 2);
      if (glint > 0.25) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
        const gx = prop.kind === 'water_fountain' ? x + 13 : x + 14;
        const gy = prop.kind === 'water_fountain' ? y + 13 : y + 16;
        ctx.fillRect(gx + Math.round(glint * 2), gy, 2, 1);
      }
    }
  }
}

/**
 * Draws gentle drifting outdoor cloud shadows & floating dust/petal/leaf particles.
 */
export function drawAtmosphericParticles(
  ctx: CanvasRenderingContext2D,
  motes: AmbientMote[],
  blueprint: MapBlueprint,
  mood: LightingMood,
  timeMs: number,
  viewLeft: number,
  viewTop: number,
  viewRight: number,
  viewBottom: number
) {
  const ts = blueprint.tileSize;
  const worldW = blueprint.cols * ts;

  // 1. Slow soft drifting cloud shadows across exterior grounds (only in day / golden mood)
  if (mood !== 'evening') {
    ctx.save();
    ctx.fillStyle =
      mood === 'golden'
        ? 'rgba(28, 36, 62, 0.07)'
        : 'rgba(22, 34, 54, 0.06)';
    for (let i = 0; i < 4; i++) {
      const cx =
        ((timeMs * 0.014 + i * 620) % (worldW + 460)) - 230;
      const cy = i % 2 === 0 ? 180 + i * 60 : 1380 - i * 45;
      if (cx + 260 < viewLeft || cx - 260 > viewRight) continue;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 190, 72, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Floating dust motes, petals & leaves
  ctx.save();
  for (const m of motes) {
    if (
      m.x < viewLeft - 12 ||
      m.x > viewRight + 12 ||
      m.y < viewTop - 12 ||
      m.y > viewBottom + 12
    ) {
      continue;
    }

    if (m.kind === 'dust') {
      const alpha =
        (mood === 'evening' ? 0.16 : mood === 'golden' ? 0.42 : 0.28) *
        (0.55 + 0.45 * Math.sin(m.phase));
      ctx.fillStyle = m.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size);
    } else {
      // Petals & leaves drift outside & inside the open-air central courtyard
      const tx = m.x / ts;
      const ty = m.y / ts;
      const inCourtyard = tx >= 24 && tx <= 42 && ty >= 22 && ty <= 35;
      const inBuilding = tx >= 8 && tx <= 51 && ty >= 6 && ty <= 43;
      if (inBuilding && !inCourtyard) continue;

      ctx.globalAlpha = mood === 'evening' ? 0.45 : 0.82;
      ctx.fillStyle = m.color;
      ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size - 0.5);
    }
  }
  ctx.restore();
}
