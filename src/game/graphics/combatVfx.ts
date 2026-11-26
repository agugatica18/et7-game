import type {
  AccessoryId,
  CapturePointState,
  ExplorationNodeState,
  FloatingCombatText,
  PlayerSurvivalStats,
  ServerEnemyState,
  ServerLootState,
  ServerProjectileState,
  ServerRubbleState,
  ServerTrapState,
} from '../survivalConfig';

export interface ActiveVisualBurst {
  id: string;
  kind:
    | 'hit'
    | 'explosion'
    | 'freeze'
    | 'chain_lightning'
    | 'shockwave'
    | 'teleport'
    | 'heal'
    | 'shield'
    | 'level_up'
    | 'boss_phase'
    | 'trap_trigger'
    | 'loot_pickup';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  radius: number;
  color: string;
  life: number;
  maxLife: number;
}

/**
 * Draws pixel-art unlockable headwear/accessories aligned to the 32x32 character sprite.
 */
export function drawCharacterAccessory(
  ctx: CanvasRenderingContext2D,
  drawX: number,
  drawY: number,
  accessory: AccessoryId,
  now: number
) {
  if (accessory === 'none') return;
  ctx.save();
  const cx = drawX + 16;
  const headY = drawY + 6;

  if (accessory === 'cap') {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(cx - 7, headY - 2, 14, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx - 6, headY - 3, 12, 2);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 8, headY + 1, 16, 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx - 2, headY - 1, 4, 2);
  } else if (accessory === 'visor') {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(cx - 7, headY + 3, 14, 4);
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(cx - 6, headY + 4, 12, 2);
    const glint = Math.floor((now / 120) % 9);
    ctx.fillStyle = '#ecfeff';
    ctx.fillRect(cx - 5 + glint, headY + 4, 2, 2);
  } else if (accessory === 'headphones') {
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, headY + 4, 7.5, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(cx - 9, headY + 3, 3, 5);
    ctx.fillRect(cx + 6, headY + 3, 3, 5);
    ctx.fillStyle = '#fda4af';
    ctx.fillRect(cx - 8, headY + 4, 1, 3);
    ctx.fillRect(cx + 7, headY + 4, 1, 3);
  } else if (accessory === 'halo') {
    const hover = Math.sin(now * 0.008) * 1.6;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, headY - 5 + hover, 7, 2.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, headY - 5 + hover, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (accessory === 'crown') {
    ctx.fillStyle = '#d97706';
    ctx.fillRect(cx - 6, headY - 2, 12, 4);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(cx - 6, headY - 5, 2, 4);
    ctx.fillRect(cx - 1, headY - 6, 3, 5);
    ctx.fillRect(cx + 4, headY - 5, 2, 4);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(cx, headY - 2, 2, 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cx - 4, headY - 2, 1, 2);
    ctx.fillRect(cx + 4, headY - 2, 1, 2);
  }
  ctx.restore();
}

/**
 * Draws player combat status rings (team ring, speed trail, magic shield bubble,
 * freeze ice cage, stun stars, red damage tint, and mini overhead HP/shield bar).
 */
export function drawPlayerSurvivalEffects(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  stats: PlayerSurvivalStats,
  now: number,
  isLocal: boolean
) {
  ctx.save();
  const bodyY = y - 4 - z;

  // Team ring in 3v3 mode
  if (stats.team === 'celeste' || stats.team === 'rojo') {
    ctx.strokeStyle =
      stats.team === 'celeste'
        ? 'rgba(56, 189, 248, 0.85)'
        : 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 12, 5.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Super Speed aura
  if (stats.speedTimer > 0) {
    const pulse = 0.45 + 0.35 * Math.sin(now * 0.02);
    ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(x, y + 7, 15, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Magic Shield bubble
  if (stats.shieldBuffTimer > 0 || stats.shield > 0) {
    const isBuffed = stats.shieldBuffTimer > 0;
    const alpha = isBuffed ? 0.45 + 0.2 * Math.sin(now * 0.012) : 0.22;
    ctx.strokeStyle = isBuffed
      ? `rgba(129, 140, 248, ${alpha + 0.35})`
      : `rgba(99, 102, 241, ${alpha + 0.2})`;
    ctx.lineWidth = isBuffed ? 2.2 : 1.2;
    ctx.fillStyle = `rgba(99, 102, 241, ${isBuffed ? 0.16 : 0.05})`;
    ctx.beginPath();
    ctx.arc(x, bodyY, isBuffed ? 18 : 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Hurt Flash ring
  if (stats.hurtFlash > 0) {
    ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.65, stats.hurtFlash * 2)})`;
    ctx.beginPath();
    ctx.arc(x, bodyY, 15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Frozen crystal block
  if (stats.freezeTimer > 0) {
    ctx.fillStyle = 'rgba(34, 211, 238, 0.38)';
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 1.8;
    ctx.fillRect(Math.round(x - 13), Math.round(bodyY - 14), 26, 28);
    ctx.strokeRect(Math.round(x - 13), Math.round(bodyY - 14), 26, 28);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(Math.round(x - 10), Math.round(bodyY - 11), 4, 10);
  }

  // Stunned orbiting stars
  if (stats.stunTimer > 0) {
    for (let i = 0; i < 3; i++) {
      const a = now * 0.01 + (i * Math.PI * 2) / 3;
      const sx = x + Math.cos(a) * 11;
      const sy = bodyY - 16 + Math.sin(a) * 4;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(Math.round(sx - 2), Math.round(sy - 2), 4, 4);
    }
  }

  // Dead / Respawning label
  if (stats.status === 'dead') {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(Math.round(x - 28), Math.round(bodyY - 10), 56, 14);
    ctx.font = 'bold 8px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fca5a5';
    ctx.fillText(
      `Reaparece ${Math.max(0.1, stats.respawnTimer).toFixed(1)}s`,
      Math.round(x),
      Math.round(bodyY - 3)
    );
    ctx.restore();
    return;
  }

  // Compact overhead HP & Shield bar above sprite (below nameplate)
  const barW = 28;
  const bx = Math.round(x - barW / 2);
  const by = Math.round(bodyY - 19);
  const hpRatio = Math.max(0, Math.min(1, stats.hp / Math.max(1, stats.maxHp)));
  const shRatio = Math.max(0, Math.min(1, stats.shield / Math.max(1, stats.maxShield)));

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(bx - 1, by - 1, barW + 2, 6);
  ctx.fillStyle = hpRatio > 0.45 ? '#22c55e' : hpRatio > 0.22 ? '#f59e0b' : '#ef4444';
  ctx.fillRect(bx, by, Math.round(barW * hpRatio), 3);

  if (shRatio > 0) {
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(bx, by + 3, Math.round(barW * shRatio), 2);
  } else if (isLocal) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(bx, by + 3, barW, 2);
  }

  ctx.restore();
}

/**
 * Draws partially damaged destructible walls/props with crisp pixel cracks + HP bar.
 */
export function drawDamagedRubbleCracks(
  ctx: CanvasRenderingContext2D,
  rubble: ServerRubbleState[],
  ts: number
) {
  ctx.save();
  for (const r of rubble) {
    if (r.destroyed) continue;
    const px = r.tx * ts;
    const py = r.ty * ts;
    const pw = r.w * ts;
    const ph = r.h * ts;
    const ratio = Math.max(0, r.hp / Math.max(1, r.maxHp));

    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(px + pw * 0.25, py + ph * 0.2);
    ctx.lineTo(px + pw * 0.52, py + ph * 0.48);
    ctx.lineTo(px + pw * 0.35, py + ph * 0.78);
    ctx.moveTo(px + pw * 0.52, py + ph * 0.48);
    ctx.lineTo(px + pw * 0.8, py + ph * 0.66);
    ctx.stroke();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(px + 3, py + 2, pw - 6, 4);
    ctx.fillStyle = ratio > 0.45 ? '#fbbf24' : '#ef4444';
    ctx.fillRect(px + 4, py + 3, Math.round((pw - 8) * ratio), 2);
  }
  ctx.restore();
}

/**
 * Draws 3v3 Team Capture Zones with capture progress arc.
 */
export function drawCapturePoints(
  ctx: CanvasRenderingContext2D,
  points: CapturePointState[],
  ts: number,
  now: number
) {
  if (points.length === 0) return;
  ctx.save();
  for (const cp of points) {
    const cx = cp.tx * ts + ts / 2;
    const cy = cp.ty * ts + ts / 2;
    const pulse = 1 + Math.sin(now * 0.004) * 0.04;
    const baseColor =
      cp.owner === 'celeste'
        ? '#38bdf8'
        : cp.owner === 'rojo'
        ? '#f43f5e'
        : '#f59e0b';

    ctx.fillStyle =
      cp.owner === 'celeste'
        ? 'rgba(56, 189, 248, 0.14)'
        : cp.owner === 'rojo'
        ? 'rgba(244, 63, 94, 0.14)'
        : 'rgba(245, 158, 11, 0.1)';
    ctx.beginPath();
    ctx.arc(cx, cy, cp.radius * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, cp.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Capture progress ring
    const pct = Math.abs(cp.progress) / 100;
    if (pct > 0.02) {
      ctx.strokeStyle = cp.progress >= 0 ? '#38bdf8' : '#f43f5e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(
        cx,
        cy,
        cp.radius - 5,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * pct
      );
      ctx.stroke();
    }

    // Label
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fillRect(Math.round(cx - 42), Math.round(cy - cp.radius - 16), 84, 14);
    ctx.font = 'bold 8px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = baseColor;
    ctx.fillText(cp.name, Math.round(cx), Math.round(cy - cp.radius - 9));
  }
  ctx.restore();
}

/**
 * Draws interactive exploration nodes (lockers, chests, computers, library secrets, kitchen, workshop).
 */
export function drawExplorationNodes(
  ctx: CanvasRenderingContext2D,
  nodes: ExplorationNodeState[],
  ts: number,
  now: number
) {
  ctx.save();
  for (const node of nodes) {
    const cx = node.tx * ts + ts / 2;
    const cy = node.ty * ts + ts / 2;
    if (!node.ready) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    const pulse = 9 + Math.sin(now * 0.007 + node.tx) * 2.5;
    const color =
      node.kind === 'chest'
        ? '#fbbf24'
        : node.kind === 'computer'
        ? '#38bdf8'
        : node.kind === 'kitchen_med'
        ? '#10b981'
        : node.kind === 'bookshelf_secret'
        ? '#c084fc'
        : node.kind === 'workshop_parts'
        ? '#fb923c'
        : '#facc15';

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
    ctx.stroke();

    // Small glowing diamond beacon
    const bob = Math.sin(now * 0.008 + node.ty) * 2.5;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 15 + bob);
    ctx.lineTo(cx + 5, cy - 10 + bob);
    ctx.lineTo(cx, cy - 5 + bob);
    ctx.lineTo(cx - 5, cy - 10 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws server-authoritative single-claim loot drops & legendary chests.
 */
export function drawServerLoot(
  ctx: CanvasRenderingContext2D,
  lootList: ServerLootState[],
  now: number
) {
  ctx.save();
  for (const item of lootList) {
    const bob = Math.sin(now * 0.007 + item.x * 0.05) * 3;
    const rx = Math.round(item.x);
    const ry = Math.round(item.y + bob);

    // Ground shadow
    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.beginPath();
    ctx.ellipse(item.x, item.y + 8, item.isChest ? 11 : 7, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Glow aura
    const grad = ctx.createRadialGradient(rx, ry, 1, rx, ry, item.isChest ? 22 : 14);
    grad.addColorStop(0, `${item.color}88`);
    grad.addColorStop(1, `${item.color}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(rx, ry, item.isChest ? 22 : 14, 0, Math.PI * 2);
    ctx.fill();

    if (item.isChest || item.kind === 'legendary') {
      // Golden Legendary Chest
      ctx.fillStyle = '#78350f';
      ctx.fillRect(rx - 10, ry - 7, 20, 14);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(rx - 10, ry - 7, 20, 3);
      ctx.fillRect(rx - 10, ry + 4, 20, 3);
      ctx.fillRect(rx - 2, ry - 4, 4, 8);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(rx - 1, ry - 2, 2, 3);
    } else if (item.kind === 'coin') {
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(rx, ry, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(rx - 1, ry - 2, 2, 4);
    } else if (item.kind === 'medkit' || item.kind === 'food') {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(rx - 6, ry - 5, 12, 10);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(rx - 1.5, ry - 4, 3, 8);
      ctx.fillRect(rx - 4, ry - 1.5, 8, 3);
    } else if (item.kind === 'energy') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(rx - 5, ry - 6, 10, 12);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(rx - 4, ry - 4, 8, 9);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(rx - 2, ry - 7, 4, 2);
    } else if (item.kind === 'shield') {
      ctx.fillStyle = '#6366f1';
      ctx.beginPath();
      ctx.moveTo(rx, ry - 7);
      ctx.lineTo(rx + 6, ry - 3);
      ctx.lineTo(rx + 4, ry + 5);
      ctx.lineTo(rx, ry + 8);
      ctx.lineTo(rx - 4, ry + 5);
      ctx.lineTo(rx - 6, ry - 3);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#c7d2fe';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (item.kind === 'key') {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(rx - 3, ry, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(rx, ry - 1.5, 8, 3);
      ctx.fillRect(rx + 5, ry + 1, 2, 3);
    } else {
      // XP orb / Temp Power / Component / Scroll
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.arc(rx, ry, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
    }
  }
  ctx.restore();
}

/**
 * Draws armed electric traps placed on the floor.
 */
export function drawElectricTraps(
  ctx: CanvasRenderingContext2D,
  traps: ServerTrapState[],
  now: number
) {
  ctx.save();
  for (const tr of traps) {
    const pulse = 0.5 + 0.5 * Math.sin(now * 0.015);
    ctx.strokeStyle = `rgba(250, 204, 21, ${0.4 + pulse * 0.45})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(tr.x, tr.y, tr.radius * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(Math.round(tr.x - 6), Math.round(tr.y - 6), 12, 12);
    ctx.fillStyle = pulse > 0.5 ? '#facc15' : '#38bdf8';
    ctx.fillRect(Math.round(tr.x - 3), Math.round(tr.y - 3), 6, 6);
  }
  ctx.restore();
}

/**
 * Draws HD-2D pixel-art AI Enemies (Ghost, Slime, Defective Robot, Dark Shadow)
 * and the massive 3-Phase Final Boss: DIRECTOR CYBER-X.
 */
export function drawServerEnemy(
  ctx: CanvasRenderingContext2D,
  e: ServerEnemyState,
  now: number
) {
  ctx.save();
  const isBoss = e.kind === 'boss';
  const rx = Math.round(e.x);
  const ry = Math.round(e.y);
  const bob = Math.sin(now * (isBoss ? 0.005 : 0.009) + e.x * 0.05) * (isBoss ? 3.5 : 2.5);

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 14, 24, 0.45)';
  ctx.beginPath();
  ctx.ellipse(rx, ry + (isBoss ? 18 : 10), isBoss ? 22 : 10, isBoss ? 8 : 4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (e.kind === 'ghost') {
    const gy = Math.round(ry - 6 + bob);
    ctx.fillStyle = 'rgba(129, 140, 248, 0.85)';
    ctx.beginPath();
    ctx.arc(rx, gy - 4, 10, Math.PI, 0);
    ctx.lineTo(rx + 10, gy + 10);
    ctx.lineTo(rx + 5, gy + 6);
    ctx.lineTo(rx, gy + 11);
    ctx.lineTo(rx - 5, gy + 6);
    ctx.lineTo(rx - 10, gy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#e0e7ff';
    ctx.fillRect(rx - 5, gy - 6, 3, 4);
    ctx.fillRect(rx + 2, gy - 6, 3, 4);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(rx - 4, gy - 5, 2, 2);
    ctx.fillRect(rx + 3, gy - 5, 2, 2);
  } else if (e.kind === 'slime') {
    const squish = Math.sin(now * 0.011 + e.y) * 2;
    const sw = 12 + squish;
    const sh = 10 - squish * 0.5;
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(rx, ry + 2, sw, sh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.ellipse(rx, ry, sw - 2, sh - 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#dcfce7';
    ctx.fillRect(rx - 5, ry - 4, 3, 2);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx - 4, ry, 2, 3);
    ctx.fillRect(rx + 2, ry, 2, 3);
  } else if (e.kind === 'robot') {
    const gy = Math.round(ry - 8 + bob * 0.4);
    // Antenna
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(rx - 1, gy - 10, 2, 6);
    ctx.fillStyle = Math.sin(now * 0.02) > 0 ? '#ef4444' : '#fbbf24';
    ctx.fillRect(rx - 2, gy - 12, 4, 3);
    // Chassis
    ctx.fillStyle = '#334155';
    ctx.fillRect(rx - 10, gy - 4, 20, 18);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(rx - 9, gy - 3, 18, 15);
    // Glowing red visor
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx - 7, gy, 14, 5);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(rx - 6, gy + 1, 12, 3);
    // Wheels/legs
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(rx - 8, gy + 14, 5, 4);
    ctx.fillRect(rx + 3, gy + 14, 5, 4);
  } else if (e.kind === 'shadow') {
    const gy = Math.round(ry - 8 + bob);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.beginPath();
    ctx.moveTo(rx, gy - 12);
    ctx.lineTo(rx + 12, gy + 12);
    ctx.lineTo(rx - 12, gy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9333ea';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // Crimson eyes
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(rx - 5, gy - 1, 3, 2);
    ctx.fillRect(rx + 2, gy - 1, 3, 2);
  } else {
    // FINAL BOSS: DIRECTOR CYBER-X (3-Phase Aura + Armored Exo-Suit + Orbiting Drones)
    const gy = Math.round(ry - 14 + bob);
    const phaseColor =
      e.phase === 3 ? '#f43f5e' : e.phase === 2 ? '#a855f7' : '#38bdf8';

    // Phase aura
    const aura = ctx.createRadialGradient(rx, gy + 6, 4, rx, gy + 6, 36);
    aura.addColorStop(0, `${phaseColor}66`);
    aura.addColorStop(1, `${phaseColor}00`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(rx, gy + 6, 36, 0, Math.PI * 2);
    ctx.fill();

    // Orbiting shoulder drones
    const droneCount = e.phase + 1;
    for (let i = 0; i < droneCount; i++) {
      const a = now * 0.004 * e.phase + (i * Math.PI * 2) / droneCount;
      const dx = rx + Math.cos(a) * 26;
      const dy = gy + 4 + Math.sin(a) * 14;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(Math.round(dx - 4), Math.round(dy - 4), 8, 8);
      ctx.fillStyle = phaseColor;
      ctx.fillRect(Math.round(dx - 2), Math.round(dy - 2), 4, 4);
    }

    // Exo-suit torso & pauldrons
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rx - 18, gy - 8, 36, 32);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(rx - 16, gy - 6, 32, 28);
    ctx.fillStyle = phaseColor;
    ctx.fillRect(rx - 18, gy - 8, 8, 10);
    ctx.fillRect(rx + 10, gy - 8, 8, 10);

    // Core reactor
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(rx, gy + 8, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = phaseColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Cyber helmet + crown
    ctx.fillStyle = '#334155';
    ctx.fillRect(rx - 11, gy - 20, 22, 14);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(rx - 9, gy - 24, 3, 4);
    ctx.fillRect(rx - 2, gy - 26, 4, 6);
    ctx.fillRect(rx + 6, gy - 24, 3, 4);
    // Glowing cyber visor
    ctx.fillStyle = phaseColor;
    ctx.fillRect(rx - 8, gy - 14, 16, 4);
  }

  // Hit flash overlay
  if (e.hitFlash > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.8, e.hitFlash * 3.5)})`;
    ctx.beginPath();
    ctx.arc(rx, ry - (isBoss ? 8 : 4), isBoss ? 22 : 12, 0, Math.PI * 2);
    ctx.fill();
  }

  // Freeze block on enemy
  if (e.freezeTimer > 0) {
    const s = isBoss ? 24 : 13;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.36)';
    ctx.strokeStyle = '#a5f3fc';
    ctx.lineWidth = 1.5;
    ctx.fillRect(rx - s, ry - s - 4, s * 2, s * 2);
    ctx.strokeRect(rx - s, ry - s - 4, s * 2, s * 2);
  }

  // Stun stars
  if (e.stunTimer > 0) {
    for (let i = 0; i < 3; i++) {
      const a = now * 0.012 + (i * Math.PI * 2) / 3;
      ctx.fillStyle = '#fde047';
      ctx.fillRect(
        Math.round(rx + Math.cos(a) * 10 - 1.5),
        Math.round(ry - (isBoss ? 36 : 20) + Math.sin(a) * 3),
        3,
        3
      );
    }
  }

  // Overhead HP bar
  const barW = isBoss ? 56 : 26;
  const barH = isBoss ? 5 : 3;
  const bx = Math.round(rx - barW / 2);
  const by = Math.round(ry - (isBoss ? 44 : 22));
  const hpRatio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
  ctx.fillStyle = isBoss
    ? e.phase === 3
      ? '#f43f5e'
      : e.phase === 2
      ? '#a855f7'
      : '#38bdf8'
    : '#ef4444';
  ctx.fillRect(bx, by, Math.round(barW * hpRatio), barH);

  // Enemy name label
  ctx.font = isBoss
    ? 'bold 9px "Plus Jakarta Sans", sans-serif'
    : 'bold 7.5px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';
  ctx.fillStyle = isBoss ? '#fde047' : '#f1f5f9';
  ctx.fillText(
    isBoss ? `${e.name} (Fase ${e.phase})` : e.name,
    rx,
    by - 2
  );

  ctx.restore();
}

/**
 * Draws authoritative server projectiles for all combat powers and enemies.
 */
export function drawServerProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: ServerProjectileState[],
  now: number
) {
  ctx.save();
  for (const proj of projectiles) {
    const grad = ctx.createRadialGradient(
      proj.x,
      proj.y,
      1,
      proj.x,
      proj.y,
      proj.radius * 2.1
    );
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.45, proj.color);
    grad.addColorStop(1, `${proj.color}00`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(proj.x, proj.y, proj.radius * 2.1, 0, Math.PI * 2);
    ctx.fill();

    if (proj.kind === 'electricity' || proj.kind === 'robot_zap') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(proj.x - 6, proj.y - 4);
      ctx.lineTo(proj.x, proj.y + (Math.sin(now * 0.05) > 0 ? 4 : -4));
      ctx.lineTo(proj.x + 6, proj.y + 3);
      ctx.stroke();
    } else if (proj.kind === 'freeze') {
      ctx.fillStyle = '#ecfeff';
      ctx.beginPath();
      ctx.moveTo(proj.x, proj.y - proj.radius);
      ctx.lineTo(proj.x + proj.radius, proj.y);
      ctx.lineTo(proj.x, proj.y + proj.radius);
      ctx.lineTo(proj.x - proj.radius, proj.y);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(proj.x, proj.y, Math.max(3, proj.radius * 0.55), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Draws active transient VFX bursts spawned from authoritative server events.
 */
export function drawVisualBursts(
  ctx: CanvasRenderingContext2D,
  bursts: ActiveVisualBurst[]
) {
  ctx.save();
  for (const b of bursts) {
    const progress = 1 - Math.max(0, b.life / b.maxLife);
    const alpha = Math.max(0, b.life / b.maxLife);

    if (b.kind === 'chain_lightning' && b.x2 !== undefined && b.y2 !== undefined) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2 * alpha;
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      const midX = (b.x + b.x2) / 2 + (Math.random() - 0.5) * 16;
      const midY = (b.y + b.y2) / 2 + (Math.random() - 0.5) * 16;
      ctx.lineTo(midX, midY);
      ctx.lineTo(b.x2, b.y2);
      ctx.stroke();

      ctx.strokeStyle = b.color;
      ctx.lineWidth = 6 * alpha;
      ctx.globalAlpha = alpha * 0.55;
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (
      b.kind === 'shockwave' ||
      b.kind === 'explosion' ||
      b.kind === 'boss_phase' ||
      b.kind === 'trap_trigger'
    ) {
      const r = 10 + (b.radius - 10) * Math.pow(progress, 0.72);
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 5 * alpha + 1.5;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2 * alpha;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 0.76, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (b.kind === 'teleport') {
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, 16 * (1 - progress * 0.4), 26 * alpha, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (b.kind === 'heal' || b.kind === 'shield' || b.kind === 'level_up') {
      const r = 12 + b.radius * progress;
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = b.color;
      ctx.globalAlpha = alpha * 0.75;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 8 + progress * 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
}

/**
 * Draws rising floating damage, healing, coin, and level-up numbers.
 */
export function drawFloatingCombatTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingCombatText[]
) {
  ctx.save();
  ctx.font = 'bold 10px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const t of texts) {
    const alpha = Math.max(0, Math.min(1, t.life / t.maxLife));
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#0f172a';
    ctx.fillText(t.text, Math.round(t.x + 1), Math.round(t.y + 1));
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, Math.round(t.x), Math.round(t.y));
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

/**
 * Dramatic "Apagón Escolar" blackout overlay with player flashlight circle.
 */
export function drawBlackoutOverlay(
  ctx: CanvasRenderingContext2D,
  camLeft: number,
  camTop: number,
  viewW: number,
  viewH: number,
  playerX: number,
  playerY: number
) {
  ctx.save();
  const grad = ctx.createRadialGradient(
    playerX,
    playerY,
    24,
    playerX,
    playerY,
    185
  );
  grad.addColorStop(0, 'rgba(4, 7, 16, 0.05)');
  grad.addColorStop(0.55, 'rgba(4, 7, 16, 0.52)');
  grad.addColorStop(1, 'rgba(4, 7, 16, 0.84)');
  ctx.fillStyle = grad;
  ctx.fillRect(camLeft - 20, camTop - 20, viewW + 40, viewH + 40);
  ctx.restore();
}
