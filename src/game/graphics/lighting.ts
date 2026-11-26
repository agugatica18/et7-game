import type {
  CollectibleItem,
  EnergyProjectile,
  LightingMood,
  MapBlueprint,
  RubblePatch,
  ShockwaveEffect,
} from '../types';

export interface DynamicLightInputs {
  blueprint: MapBlueprint;
  mood: LightingMood;
  timeMs: number;
  viewLeft: number;
  viewTop: number;
  viewRight: number;
  viewBottom: number;
  projectiles: EnergyProjectile[];
  shockwaves: ShockwaveEffect[];
  items: CollectibleItem[];
  rubblePatches: Iterable<RubblePatch>;
  brokenTiles: Set<string>;
}

/**
 * Renders the HD-2D world-space dynamic lighting pass:
 * - Warm diagonal window light rays streaming onto classroom/corridor floors
 * - Subtle room-specific ambient color grading (Golden Hour / Sunny Day / Twilight)
 * - Soft emissive glows on computer screens, brass library lamps, SUM stage spotlights,
 *   exterior lamp posts, collectibles, and active plasma/supernova powers.
 */
export function drawWorldLightingPass(
  ctx: CanvasRenderingContext2D,
  input: DynamicLightInputs
) {
  const {
    blueprint,
    mood,
    timeMs,
    viewLeft,
    viewTop,
    viewRight,
    viewBottom,
    projectiles,
    shockwaves,
    items,
    rubblePatches,
    brokenTiles,
  } = input;
  const ts = blueprint.tileSize;
  const worldW = blueprint.cols * ts;
  const worldH = blueprint.rows * ts;

  const inView = (x: number, y: number, pad = 120) =>
    x + pad >= viewLeft &&
    x - pad <= viewRight &&
    y + pad >= viewTop &&
    y - pad <= viewBottom;

  ctx.save();

  // 1. Subtle Atmospheric Color Grade (keeps pixel art rich & warm — never neon-dark!)
  if (mood === 'golden') {
    // Eastward / Octopath warm golden-afternoon key light + faint cool shadow harmony
    ctx.fillStyle = 'rgba(255, 196, 112, 0.08)';
    ctx.fillRect(viewLeft, viewTop, viewRight - viewLeft, viewBottom - viewTop);
    // Slightly cooler natural indoor shade inside the building footprint (x: 8..51, y: 6..43)
    ctx.fillStyle = 'rgba(24, 34, 64, 0.11)';
    ctx.fillRect(8 * ts, 6 * ts, 44 * ts, 38 * ts);
    // Keep open-air Central Courtyard sunlit!
    ctx.fillStyle = 'rgba(255, 220, 145, 0.09)';
    ctx.fillRect(24 * ts, 22 * ts, 19 * ts, 14 * ts);
  } else if (mood === 'day') {
    // Crisp sunlit midday with subtle cool depth indoors
    ctx.fillStyle = 'rgba(255, 248, 220, 0.04)';
    ctx.fillRect(viewLeft, viewTop, viewRight - viewLeft, viewBottom - viewTop);
    ctx.fillStyle = 'rgba(20, 32, 54, 0.07)';
    ctx.fillRect(8 * ts, 6 * ts, 44 * ts, 38 * ts);
  } else {
    // Atmospheric Evening / Twilight (deep indigo dusk where lamps, monitors & powers shine warmly!)
    ctx.fillStyle = 'rgba(12, 18, 42, 0.44)';
    ctx.fillRect(viewLeft, viewTop, viewRight - viewLeft, viewBottom - viewTop);
  }

  // 2. Diagonal Window Sunbeams / Moonlight Rays streaming across interior floors
  const rayAlpha =
    mood === 'golden' ? 0.19 : mood === 'day' ? 0.13 : 0.08;
  const rayColorTop =
    mood === 'evening'
      ? `rgba(148, 197, 255, ${rayAlpha})`
      : mood === 'golden'
      ? `rgba(255, 228, 158, ${rayAlpha})`
      : `rgba(255, 250, 224, ${rayAlpha})`;
  const rayColorBot =
    mood === 'evening'
      ? 'rgba(148, 197, 255, 0)'
      : 'rgba(255, 224, 140, 0)';

  ctx.globalCompositeOperation = 'screen';
  const skewX = mood === 'golden' ? 28 : 18;

  for (const win of blueprint.windows) {
    const wx = win.tx * ts + 6;
    const wy = (win.ty + 1) * ts - 2;
    const ww = (win.w ?? 2) * ts - 12;
    const len = win.rayLength ?? 72;
    if (!inView(wx + ww / 2, wy + len / 2, len + 40)) continue;

    const grad = ctx.createLinearGradient(wx, wy, wx + skewX, wy + len);
    grad.addColorStop(0, rayColorTop);
    grad.addColorStop(0.65, rayColorTop.replace(String(rayAlpha), String(rayAlpha * 0.4)));
    grad.addColorStop(1, rayColorBot);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.lineTo(wx + ww, wy);
    ctx.lineTo(wx + ww + skewX, wy + len);
    ctx.lineTo(wx + skewX, wy + len);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Soft Fluorescent Ceiling Light Pools along main corridors (with gentle natural pulse)
  const corridorLights: [number, number][] = [
    [22.5, 22],
    [22.5, 28],
    [22.5, 34],
    [28, 20.5],
    [36, 20.5],
    [28, 36.5],
    [36, 36.5],
    [43.5, 19],
    [43.5, 26],
    [43.5, 33],
    [43.5, 40],
  ];
  const flIntensity = mood === 'evening' ? 0.24 : mood === 'golden' ? 0.09 : 0.06;
  for (let i = 0; i < corridorLights.length; i++) {
    const [tx, ty] = corridorLights[i];
    const lx = tx * ts;
    const ly = ty * ts;
    if (!inView(lx, ly, 90)) continue;
    // Ultra-subtle realistic fluorescent shimmer on 1 of the fixtures
    const flicker =
      i === 4
        ? 0.88 + 0.12 * Math.sin(timeMs * 0.023 + Math.sin(timeMs * 0.07))
        : 0.97 + 0.03 * Math.sin(timeMs * 0.003 + i);
    const r = mood === 'evening' ? 86 : 64;
    const g = ctx.createRadialGradient(lx, ly, 4, lx, ly, r);
    g.addColorStop(0, `rgba(255, 246, 224, ${flIntensity * flicker})`);
    g.addColorStop(1, 'rgba(255, 246, 224, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. SUM Theatrical Stage Spotlights (warm gentle sway)
  const sx = blueprint.stageRect.x * ts;
  const sy = blueprint.stageRect.y * ts;
  const sw = blueprint.stageRect.w * ts;
  if (inView(sx + sw / 2, sy + 60, 260)) {
    const spots = [0.25, 0.5, 0.75];
    const spotAlpha = mood === 'evening' ? 0.42 : 0.24;
    spots.forEach((ratio, idx) => {
      const sway = Math.sin(timeMs * 0.0014 + idx * 2.1) * 7;
      const lx = sx + sw * ratio + sway;
      const ly = sy + 56;
      const grad = ctx.createRadialGradient(lx, ly, 6, lx, ly, 66);
      grad.addColorStop(0, `rgba(255, 236, 158, ${spotAlpha})`);
      grad.addColorStop(0.55, `rgba(251, 191, 36, ${spotAlpha * 0.35})`);
      grad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(lx, ly, 66, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // 5. Emissive Props: Lamp Posts, PC Monitors, Workshop Oscilloscopes, Brass Library Lamps
  const lampBoost = mood === 'evening' ? 1.0 : mood === 'golden' ? 0.45 : 0.2;
  for (const prop of blueprint.props) {
    if (brokenTiles.has(`${prop.tx},${prop.ty}`)) continue;

    if (prop.kind === 'lamp_post') {
      const lx = prop.tx * ts + 16;
      const ly = prop.ty * ts - 6;
      if (!inView(lx, ly, 120)) continue;
      const radius = mood === 'evening' ? 115 : 68;
      const g = ctx.createRadialGradient(lx, ly, 3, lx, ly, radius);
      g.addColorStop(0, `rgba(255, 238, 178, ${0.55 * lampBoost})`);
      g.addColorStop(0.4, `rgba(251, 191, 36, ${0.24 * lampBoost})`);
      g.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, radius, 0, Math.PI * 2);
      ctx.fill();
    } else if (
      prop.kind === 'pc_desk' ||
      prop.kind === 'office_desk_pc' ||
      prop.kind === 'library_pc'
    ) {
      const lx = prop.tx * ts + 16;
      const ly = prop.ty * ts + 9;
      if (!inView(lx, ly, 50)) continue;
      const pulse = 0.88 + 0.12 * Math.sin(timeMs * 0.004 + prop.tx * 2);
      const a = (mood === 'evening' ? 0.34 : 0.16) * pulse;
      const rgb = prop.kind === 'library_pc' ? '52, 211, 153' : '56, 189, 248';
      const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 30);
      g.addColorStop(0, `rgba(${rgb}, ${a})`);
      g.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, 30, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'workshop_machine') {
      const lx = prop.tx * ts + 12;
      const ly = prop.ty * ts + 14;
      if (!inView(lx, ly, 50)) continue;
      const a = mood === 'evening' ? 0.32 : 0.16;
      const g = ctx.createRadialGradient(lx, ly, 2, lx, ly, 28);
      g.addColorStop(0, `rgba(74, 222, 128, ${a})`);
      g.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, 28, 0, Math.PI * 2);
      ctx.fill();
    } else if (prop.kind === 'library_table') {
      const lx = prop.tx * ts + ((prop.w ?? 2) * ts) / 2;
      const ly = prop.ty * ts + 15;
      if (!inView(lx, ly, 80)) continue;
      const a = mood === 'evening' ? 0.45 : 0.22;
      const g = ctx.createRadialGradient(lx, ly, 3, lx, ly, 52);
      g.addColorStop(0, `rgba(253, 224, 71, ${a})`);
      g.addColorStop(0.5, `rgba(74, 222, 128, ${a * 0.35})`);
      g.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(lx, ly, 52, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 6. Emissive Bloom for Uncollected RAM & Pendrives
  for (const item of items) {
    if (item.collected) continue;
    const ix = item.tx * ts + ts / 2;
    const iy = item.ty * ts + ts / 2;
    if (!inView(ix, iy, 48)) continue;
    const pulse = 0.78 + 0.22 * Math.sin(timeMs * 0.005 + item.tx);
    const rgb = item.kind === 'ram' ? '16, 185, 129' : '56, 189, 248';
    const g = ctx.createRadialGradient(ix, iy, 2, ix, iy, 32);
    g.addColorStop(0, `rgba(${rgb}, ${0.32 * pulse})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ix, iy, 32, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Dynamic Real-Time Point Lights for Active Powers & Regenerating Tiles
  for (const proj of projectiles) {
    const g = ctx.createRadialGradient(proj.x, proj.y, 4, proj.x, proj.y, 76);
    g.addColorStop(0, 'rgba(186, 230, 253, 0.72)');
    g.addColorStop(0.45, 'rgba(56, 189, 248, 0.34)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, 76, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const wave of shockwaves) {
    const alpha = Math.max(0, wave.life / wave.maxLife);
    const r = wave.radius * 1.35;
    const g = ctx.createRadialGradient(wave.x, wave.y, 8, wave.x, wave.y, r);
    g.addColorStop(0, `rgba(254, 240, 138, ${alpha * 0.55})`);
    g.addColorStop(0.5, `rgba(244, 63, 94, ${alpha * 0.32})`);
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(wave.x, wave.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const patch of rubblePatches) {
    if (patch.respawnTimer > 3.0) continue;
    const cx = (patch.tx + patch.w / 2) * ts;
    const cy = (patch.ty + patch.h / 2) * ts;
    if (!inView(cx, cy, 48)) continue;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
    g.addColorStop(0, 'rgba(56, 189, 248, 0.32)');
    g.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.fill();
  }

  // Keep bounds reference used cleanly
  if (worldW < 0 || worldH < 0) {
    ctx.restore();
    return;
  }

  ctx.restore();
}

/**
 * Subtle screen-space HD-2D optical vignette for cinematic framing without obscuring UI.
 */
export function drawScreenVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mood: LightingMood
) {
  const cx = width / 2;
  const cy = height / 2;
  const maxR = Math.hypot(cx, cy);
  const strength = mood === 'evening' ? 0.36 : mood === 'golden' ? 0.24 : 0.18;

  const grad = ctx.createRadialGradient(cx, cy, maxR * 0.52, cx, cy, maxR);
  grad.addColorStop(0, 'rgba(10, 14, 24, 0)');
  grad.addColorStop(1, `rgba(10, 14, 24, ${strength})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
}
