import type { FloorType, MapBlueprint, WindowSpec } from '../types';

export function hash2d(x: number, y: number): number {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function fillRectPx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

export function drawFloorTile(
  ctx: CanvasRenderingContext2D,
  type: FloorType,
  tx: number,
  ty: number,
  ts: number,
  walls?: boolean[][]
) {
  const x = tx * ts;
  const y = ty * ts;
  const h = hash2d(tx, ty);
  const h2 = hash2d(tx * 3 + 7, ty * 5 + 11);

  switch (type) {
    case 'grass': {
      // Rich HD-2D meadow grass with natural tonal patches
      const base =
        h > 0.72 ? '#599b36' : h < 0.25 ? '#4f8f30' : '#549533';
      fillRectPx(ctx, x, y, ts, ts, base);

      // Soft dappled light & clover patches
      if (h2 > 0.58) {
        fillRectPx(ctx, x + 2, y + 4, 10, 8, 'rgba(126, 198, 76, 0.28)');
      } else if (h2 < 0.24) {
        fillRectPx(ctx, x + 12, y + 14, 12, 10, 'rgba(42, 82, 24, 0.22)');
      }

      // Layered pixel grass tufts (3-tone blades)
      for (let i = 0; i < 8; i++) {
        const r1 = hash2d(tx * 13 + i * 3, ty * 7 + i);
        const r2 = hash2d(tx * 19 + i, ty * 11 + i * 5);
        const gx = x + Math.floor(r1 * (ts - 5)) + 1;
        const gy = y + Math.floor(r2 * (ts - 5)) + 2;
        fillRectPx(ctx, gx, gy + 1, 3, 2, '#3d7424');
        fillRectPx(ctx, gx, gy, 2, 2, i % 2 === 0 ? '#6bb540' : '#4a852c');
        if (i % 3 === 0) {
          fillRectPx(ctx, gx + 1, gy - 2, 2, 2, '#85cc52');
        }
      }

      // Delicate pixel wildflowers
      if (h > 0.89) {
        const fx = x + 6 + Math.floor(hash2d(tx, ty + 3) * 18);
        const fy = y + 6 + Math.floor(hash2d(tx + 5, ty) * 18);
        fillRectPx(ctx, fx, fy + 2, 2, 2, '#3d7424');
        fillRectPx(
          ctx,
          fx,
          fy,
          2,
          2,
          h > 0.96 ? '#fde68a' : h > 0.93 ? '#fbcfe8' : '#f8fafc'
        );
      }
      break;
    }

    case 'garden_grass': {
      fillRectPx(ctx, x, y, ts, ts, '#4d922f');
      for (let i = 0; i < 7; i++) {
        const gx = x + Math.floor(hash2d(tx + i * 3, ty * 2) * (ts - 4)) + 2;
        const gy = y + Math.floor(hash2d(tx * 2, ty + i * 5) * (ts - 4)) + 2;
        fillRectPx(ctx, gx, gy + 1, 2, 2, '#387020');
        fillRectPx(ctx, gx, gy, 2, 2, i % 2 === 0 ? '#6ab842' : '#438229');
        if (i === 1 && h > 0.5) {
          fillRectPx(ctx, gx, gy - 1, 2, 1, '#92d65e');
        }
      }
      break;
    }

    case 'brick_patio': {
      // Warm sunlit terracotta brickwork with depth mortar & micro-wear
      fillRectPx(ctx, x, y, ts, ts, '#824328');
      for (let row = 0; row < 4; row++) {
        const by = y + row * 8;
        const offset = (row % 2) * 8;
        for (let col = -8; col < ts; col += 16) {
          const bx = x + col + offset;
          const sx = Math.max(x, bx);
          const ex = Math.min(x + ts, bx + 15);
          const bw = ex - sx;
          if (bw > 1) {
            const tint = hash2d(tx * 5 + col, ty * 7 + row);
            const c =
              tint > 0.72
                ? '#c87750'
                : tint > 0.45
                ? '#b96944'
                : tint < 0.22
                ? '#a35634'
                : '#b2623e';
            fillRectPx(ctx, sx, by, bw, 7, c);
            // Warm top bevel highlight
            fillRectPx(ctx, sx, by, bw, 1, '#da8e66');
            // Bottom edge shade
            fillRectPx(ctx, sx, by + 6, bw, 1, '#944e2f');
            // Subtle brick texture speck
            if (tint > 0.8 && bw > 5) {
              fillRectPx(ctx, sx + 2, by + 3, 2, 2, '#9e5332');
            }
          }
          if (bx >= x && bx < x + ts) {
            fillRectPx(ctx, bx, by, 1, 8, '#753b22');
          }
        }
        fillRectPx(ctx, x, by + 7, ts, 1, '#753b22');
      }
      break;
    }

    case 'wood_floor': {
      // Warm honey-oak classroom planks with wood grain, nail dots & subtle polish
      fillRectPx(ctx, x, y, ts, ts, '#bd9058');
      for (let row = 0; row < 4; row++) {
        const py = y + row * 8;
        const t = hash2d(tx * 3 + row, ty * 5 + row);
        const shade =
          t > 0.68
            ? '#ebd0a2'
            : t > 0.35
            ? '#e2c28e'
            : '#d6b27c';
        const highlight = t > 0.5 ? '#f4dfb8' : '#ebd0a2';
        fillRectPx(ctx, x, py, ts, 7, shade);
        fillRectPx(ctx, x, py, ts, 1, highlight);
        // Subtle grain line inside plank
        const grainY = py + 3 + (row % 2);
        fillRectPx(ctx, x + 2, grainY, ts - 6, 1, 'rgba(148, 102, 52, 0.18)');
        fillRectPx(ctx, x, py + 7, ts, 1, '#b68950');

        const jointX = x + ((row * 11 + tx * 7 + ty * 3) % 22) + 4;
        fillRectPx(ctx, jointX, py, 1, 7, '#a87b44');
        // Tiny pixel wood nails near joint
        fillRectPx(ctx, jointX - 2, py + 2, 1, 1, '#8c6234');
        fillRectPx(ctx, jointX + 2, py + 5, 1, 1, '#8c6234');
      }
      break;
    }

    case 'corridor_tile': {
      // Classic technical-school terrazzo ceramic tiles with patterned border inlays
      fillRectPx(ctx, x, y, ts, ts, '#b39d83');
      const nearWallN = walls && ty > 0 && walls[ty - 1][tx];
      const nearWallS = walls && ty + 1 < walls.length && walls[ty + 1][tx];
      const nearWallW = walls && tx > 0 && walls[ty][tx - 1];
      const nearWallE = walls && tx + 1 < walls[0].length && walls[ty][tx + 1];

      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const checker = (gx + gy + tx + ty) % 2 === 0;
          const tShade = checker ? '#dfd0bb' : '#d2bfa6';
          const ox = x + gx * 16;
          const oy = y + gy * 16;
          fillRectPx(ctx, ox, oy, 15, 15, tShade);
          // Ceramic specular top-left bevel
          fillRectPx(ctx, ox, oy, 15, 1, '#ece0cf');
          fillRectPx(ctx, ox, oy, 1, 15, '#e7d9c6');
          // Subtle terrazzo mineral flecks
          const fleck = hash2d(tx * 2 + gx, ty * 2 + gy);
          if (fleck > 0.4) {
            fillRectPx(ctx, ox + 4, oy + 5, 2, 1, '#bfa98d');
            fillRectPx(ctx, ox + 10, oy + 11, 1, 2, '#f4ecdf');
          }
        }
      }

      // Subtle architectural terracotta-ochre corridor trim stripe near walls
      if (nearWallN) fillRectPx(ctx, x, y + 2, ts, 3, '#b8946e');
      if (nearWallS) fillRectPx(ctx, x, y + ts - 5, ts, 3, '#b8946e');
      if (nearWallW) fillRectPx(ctx, x + 2, y, 3, ts, '#b8946e');
      if (nearWallE) fillRectPx(ctx, x + ts - 5, y, 3, ts, '#b8946e');

      // Grout lines
      fillRectPx(ctx, x, y + 15, ts, 1, '#a99379');
      fillRectPx(ctx, x, y + 31, ts, 1, '#a99379');
      fillRectPx(ctx, x + 15, y, 1, ts, '#a99379');
      fillRectPx(ctx, x + 31, y, 1, ts, '#a99379');
      break;
    }

    case 'courtyard_stone':
    case 'courtyard_diamond': {
      fillRectPx(ctx, x, y, ts, ts, '#676472');
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const v = hash2d(tx * 2 + gx, ty * 2 + gy);
          const col =
            v > 0.72
              ? '#9c99a6'
              : v > 0.42
              ? '#8d8a98'
              : v < 0.2
              ? '#7c7986'
              : '#858290';
          const ox = x + gx * 16 + 1;
          const oy = y + gy * 16 + 1;
          fillRectPx(ctx, ox, oy, 14, 14, col);
          fillRectPx(ctx, ox, oy, 14, 1, '#b1aebc');
          fillRectPx(ctx, ox, oy + 13, 14, 1, '#716e7c');
          if (v > 0.86) {
            // Subtle organic moss fleck in stone corner
            fillRectPx(ctx, ox + 11, oy + 11, 2, 2, '#5a8248');
          }
        }
      }

      if (type === 'courtyard_diamond') {
        // Ornate carved sandstone diamond mosaic
        ctx.fillStyle = '#5a5765';
        ctx.beginPath();
        ctx.moveTo(x + ts / 2, y + 1);
        ctx.lineTo(x + ts - 1, y + ts / 2);
        ctx.lineTo(x + ts / 2, y + ts - 1);
        ctx.lineTo(x + 1, y + ts / 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#d4c2ae';
        ctx.beginPath();
        ctx.moveTo(x + ts / 2, y + 3);
        ctx.lineTo(x + ts - 3, y + ts / 2);
        ctx.lineTo(x + ts / 2, y + ts - 3);
        ctx.lineTo(x + 3, y + ts / 2);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#a38972';
        ctx.beginPath();
        ctx.moveTo(x + ts / 2, y + 9);
        ctx.lineTo(x + ts - 9, y + ts / 2);
        ctx.lineTo(x + ts / 2, y + ts - 9);
        ctx.lineTo(x + 9, y + ts / 2);
        ctx.closePath();
        ctx.fill();

        fillRectPx(ctx, x + ts / 2 - 2, y + ts / 2 - 2, 4, 4, '#ede0d1');
      }
      break;
    }

    case 'sum_floor': {
      // Polished slate-indigo auditorium parquet tiles
      fillRectPx(ctx, x, y, ts, ts, '#666275');
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const even = (gx + gy + tx + ty) % 2 === 0;
          const col = even ? '#858094' : '#767185';
          const ox = x + gx * 16 + 1;
          const oy = y + gy * 16 + 1;
          fillRectPx(ctx, ox, oy, 14, 14, col);
          fillRectPx(ctx, ox, oy, 14, 1, even ? '#9b96ab' : '#898499');
        }
      }
      break;
    }

    case 'stage_wood': {
      // Warm varnished auditorium stage boards
      fillRectPx(ctx, x, y, ts, ts, '#9c5d26');
      for (let row = 0; row < 4; row++) {
        const py = y + row * 8;
        const c = row % 2 === 0 ? '#d6954f' : '#c7833d';
        fillRectPx(ctx, x, py, ts, 7, c);
        fillRectPx(ctx, x, py, ts, 1, '#e8ad68');
        fillRectPx(ctx, x, py + 7, ts, 1, '#8c511d');
        const joint = x + ((row * 9 + tx * 13) % 24) + 3;
        fillRectPx(ctx, joint, py, 1, 7, '#8c511d');
      }
      break;
    }

    case 'bath_pink': {
      fillRectPx(ctx, x, y, ts, ts, '#d99cb0');
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const ox = x + gx * 16 + 1;
          const oy = y + gy * 16 + 1;
          const even = (gx + gy) % 2 === 0;
          fillRectPx(ctx, ox, oy, 14, 14, even ? '#f8d2df' : '#edc0d0');
          fillRectPx(ctx, ox, oy, 14, 1, '#fde8ef');
          // Ceramic sheen glint
          if (even) fillRectPx(ctx, ox + 2, oy + 2, 4, 2, 'rgba(255,255,255,0.45)');
        }
      }
      break;
    }

    case 'bath_blue': {
      fillRectPx(ctx, x, y, ts, ts, '#8ab2d1');
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const ox = x + gx * 16 + 1;
          const oy = y + gy * 16 + 1;
          const even = (gx + gy) % 2 === 0;
          fillRectPx(ctx, ox, oy, 14, 14, even ? '#c7e2f5' : '#b0d3ec');
          fillRectPx(ctx, ox, oy, 14, 1, '#e1f2fc');
          if (even) fillRectPx(ctx, ox + 2, oy + 2, 4, 2, 'rgba(255,255,255,0.45)');
        }
      }
      break;
    }

    case 'kitchen_tile': {
      // Crisp retro checkered kitchen tile with sheen
      fillRectPx(ctx, x, y, ts, ts, '#9fb0c2');
      for (let gy = 0; gy < 2; gy++) {
        for (let gx = 0; gx < 2; gx++) {
          const ox = x + gx * 16;
          const oy = y + gy * 16;
          const light = (gx + gy) % 2 === 0;
          fillRectPx(ctx, ox, oy, 15, 15, light ? '#eef3f7' : '#cbd5e1');
          fillRectPx(ctx, ox, oy, 15, 1, light ? '#ffffff' : '#dce4ed');
        }
      }
      break;
    }

    case 'court_asphalt': {
      // Weathered dark slate sports asphalt with subtle micro-aggregate
      fillRectPx(ctx, x, y, ts, ts, '#535863');
      for (let i = 0; i < 8; i++) {
        const ax = x + Math.floor(hash2d(tx * 11 + i, ty * 5 + i) * (ts - 2));
        const ay = y + Math.floor(hash2d(tx * 3 + i, ty * 13 + i) * (ts - 2));
        fillRectPx(ctx, ax, ay, 2, 2, i % 2 === 0 ? '#606673' : '#474c56');
      }
      break;
    }

    case 'door_threshold': {
      fillRectPx(ctx, x, y, ts, ts, '#a87c4a');
      fillRectPx(ctx, x + 2, y + 2, ts - 4, ts - 4, '#d9b583');
      fillRectPx(ctx, x + 2, y + 13, ts - 4, 6, '#b88b55');
      // Brass threshold strip
      fillRectPx(ctx, x + 3, y + 15, ts - 6, 2, '#e2be76');
      break;
    }

    case 'sidewalk': {
      fillRectPx(ctx, x, y, ts, ts, '#c5c1b9');
      fillRectPx(ctx, x, y, ts, 2, '#dddad2');
      fillRectPx(ctx, x, y + ts - 3, ts, 3, '#97938c');
      fillRectPx(ctx, x + 15, y, 1, ts, '#aba69e');
      fillRectPx(ctx, x + 31, y, 1, ts, '#aba69e');
      if (h > 0.7) {
        fillRectPx(ctx, x + 6, y + 10, 3, 2, '#b5b0a8');
      }
      break;
    }

    case 'road': {
      fillRectPx(ctx, x, y, ts, ts, '#4d4d57');
      fillRectPx(ctx, x, y, ts, 3, '#383840');
      for (let i = 0; i < 5; i++) {
        const rx = x + Math.floor(hash2d(tx * 7 + i, ty) * (ts - 2));
        const ry = y + 4 + Math.floor(hash2d(tx, ty * 9 + i) * (ts - 6));
        fillRectPx(ctx, rx, ry, 2, 2, '#5a5a66');
      }
      if (tx % 3 === 0) {
        fillRectPx(ctx, x + 4, y + 15, 22, 3, '#dbd6c5');
        fillRectPx(ctx, x + 4, y + 15, 22, 1, '#f1ede0');
      }
      break;
    }

    default:
      fillRectPx(ctx, x, y, ts, ts, '#549533');
  }
}

/**
 * Baked soft ambient occlusion along wall edges and room corners so interiors feel grounded & three-dimensional.
 */
export function drawFloorAmbientOcclusion(
  ctx: CanvasRenderingContext2D,
  walls: boolean[][],
  tx: number,
  ty: number,
  ts: number
) {
  if (walls[ty][tx]) return;
  const rows = walls.length;
  const cols = walls[0].length;
  const x = tx * ts;
  const y = ty * ts;

  const wN = ty > 0 && walls[ty - 1][tx];
  const wW = tx > 0 && walls[ty][tx - 1];
  const wE = tx + 1 < cols && walls[ty][tx + 1];
  const wNW = ty > 0 && tx > 0 && walls[ty - 1][tx - 1];

  // Strongest soft contact shadow right below a south-facing wall
  if (wN) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 13);
    grad.addColorStop(0, 'rgba(14, 18, 28, 0.36)');
    grad.addColorStop(0.55, 'rgba(14, 18, 28, 0.14)');
    grad.addColorStop(1, 'rgba(14, 18, 28, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, ts, 13);
  }
  // Subtle east-casting ambient shadow along west walls
  if (wW) {
    const grad = ctx.createLinearGradient(x, 0, x + 9, 0);
    grad.addColorStop(0, 'rgba(14, 18, 28, 0.24)');
    grad.addColorStop(1, 'rgba(14, 18, 28, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, 9, ts);
  }
  // Faint bounce shadow along east walls
  if (wE) {
    const grad = ctx.createLinearGradient(x + ts, 0, x + ts - 6, 0);
    grad.addColorStop(0, 'rgba(14, 18, 28, 0.16)');
    grad.addColorStop(1, 'rgba(14, 18, 28, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x + ts - 6, y, 6, ts);
  }
  // Corner AO tuck
  if (wNW && !wN && !wW) {
    ctx.fillStyle = 'rgba(14, 18, 28, 0.18)';
    ctx.fillRect(x, y, 6, 6);
  }
}

export function drawWallTile(
  ctx: CanvasRenderingContext2D,
  walls: boolean[][],
  tx: number,
  ty: number,
  ts: number
) {
  const x = tx * ts;
  const y = ty * ts;
  const rows = walls.length;
  const cols = walls[0].length;
  const hasSouthWall = ty + 1 < rows && walls[ty + 1][tx];
  const hasNorthWall = ty > 0 && walls[ty - 1][tx];
  const hasWestWall = tx > 0 && walls[ty][tx - 1];
  const hasEastWall = tx + 1 < cols && walls[ty][tx + 1];

  // Layered charcoal-slate architectural roof cap
  fillRectPx(ctx, x, y, ts, ts, '#1f232c');
  // Top structural bevel highlight
  fillRectPx(ctx, x + 1, y + 1, ts - 2, ts - 10, '#363d4c');
  fillRectPx(ctx, x + 3, y + 3, ts - 6, ts - 14, '#272c38');

  // Subtle rim highlight along exposed north/west edges
  if (!hasNorthWall) {
    fillRectPx(ctx, x + 1, y + 1, ts - 2, 2, '#4c5568');
  }
  if (!hasWestWall) {
    fillRectPx(ctx, x + 1, y + 1, 2, ts - 10, '#444c5e');
  }
  if (!hasEastWall) {
    fillRectPx(ctx, x + ts - 2, y + 1, 1, ts - 10, '#161920');
  }

  // Visible warm cream plaster + wainscoting facade when facing south
  if (!hasSouthWall) {
    // Upper plaster molding
    fillRectPx(ctx, x, y + ts - 12, ts, 11, '#ded3c0');
    fillRectPx(ctx, x, y + ts - 12, ts, 2, '#f5eee0');
    // Subtle plaster panel shading
    fillRectPx(ctx, x, y + ts - 6, ts, 3, '#c8baa4');
    // Wooden baseboard
    fillRectPx(ctx, x, y + ts - 3, ts, 2, '#8b6f50');
    // Crisp dark bottom ink line
    fillRectPx(ctx, x, y + ts - 1, ts, 1, '#1a1e26');
  } else {
    fillRectPx(ctx, x + 1, y + ts - 11, ts - 2, 11, '#363d4c');
    fillRectPx(ctx, x + 3, y + ts - 11, ts - 6, 11, '#272c38');
  }
}

export function drawWindowOnWall(
  ctx: CanvasRenderingContext2D,
  win: WindowSpec,
  ts: number
) {
  const x = win.tx * ts;
  const y = win.ty * ts;
  const w = (win.w ?? 2) * ts;

  // Recessed dark timber/aluminum window casing on the south wall face
  fillRectPx(ctx, x + 5, y + ts - 12, w - 10, 10, '#2a3342');
  // Sky-lit reflective glass panes
  fillRectPx(ctx, x + 7, y + ts - 11, w - 14, 7, '#7dd3fc');
  fillRectPx(ctx, x + 7, y + ts - 11, w - 14, 3, '#bae6fd');
  // Diagonal sunlit glass glints
  fillRectPx(ctx, x + 10, y + ts - 10, 5, 2, '#f0f9ff');
  fillRectPx(ctx, x + w - 20, y + ts - 9, 6, 2, '#e0f2fe');
  // Center vertical mullion bar
  fillRectPx(ctx, x + Math.floor(w / 2) - 1, y + ts - 12, 2, 10, '#334155');
  // Warm sunlit stone window sill
  fillRectPx(ctx, x + 4, y + ts - 3, w - 8, 2, '#f1e7d6');
  fillRectPx(ctx, x + 4, y + ts - 1, w - 8, 1, '#64748b');
}

export function drawDoorFrame(
  ctx: CanvasRenderingContext2D,
  tx: number,
  ty: number,
  orientation: 'h' | 'v',
  ts: number
) {
  const x = tx * ts;
  const y = ty * ts;
  if (orientation === 'h') {
    fillRectPx(ctx, x, y, 4, ts, '#4d2d18');
    fillRectPx(ctx, x + 1, y + 1, 2, ts - 2, '#7c4c2a');
    fillRectPx(ctx, x + ts - 4, y, 4, ts, '#4d2d18');
    fillRectPx(ctx, x + ts - 3, y + 1, 2, ts - 2, '#7c4c2a');
    // Top lintel & brass handle hinge detail
    fillRectPx(ctx, x + 4, y + 1, ts - 8, 4, '#8d5834');
    fillRectPx(ctx, x + 4, y + 1, ts - 8, 1, '#b57b4e');
  } else {
    fillRectPx(ctx, x, y, ts, 4, '#4d2d18');
    fillRectPx(ctx, x + 1, y + 1, ts - 2, 2, '#7c4c2a');
    fillRectPx(ctx, x, y + ts - 4, ts, 4, '#4d2d18');
    fillRectPx(ctx, x + 1, y + ts - 3, ts - 2, 2, '#7c4c2a');
    fillRectPx(ctx, x + 1, y + 4, 4, ts - 8, '#8d5834');
    fillRectPx(ctx, x + 1, y + 4, 1, ts - 8, '#b57b4e');
  }
}

export function drawSportsCourtOverlay(
  ctx: CanvasRenderingContext2D,
  bp: MapBlueprint
) {
  const ts = bp.tileSize;
  const rx = bp.courtRect.x * ts;
  const ry = bp.courtRect.y * ts;
  const rw = bp.courtRect.w * ts;
  const rh = bp.courtRect.h * ts;

  // Subtle painted blue-slate court key accents
  const midX = rx + rw / 2;
  const midY = ry + rh / 2;
  const pad = 14;
  const keyW = 92;
  const keyH = 54;

  ctx.fillStyle = 'rgba(56, 118, 168, 0.20)';
  ctx.fillRect(midX - keyW / 2, ry + pad, keyW, keyH);
  ctx.fillRect(midX - keyW / 2, ry + rh - pad - keyH, keyW, keyH);
  ctx.beginPath();
  ctx.arc(midX, midY, 34, 0, Math.PI * 2);
  ctx.fill();

  // Dark recessed border curb with light top inner rim
  ctx.strokeStyle = '#2d323d';
  ctx.lineWidth = 4;
  ctx.strokeRect(rx + 2, ry + 2, rw - 4, rh - 4);

  // Crisp weathered white court lines
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.88)';
  ctx.lineWidth = 2;
  ctx.strokeRect(rx + pad, ry + pad, rw - pad * 2, rh - pad * 2);

  ctx.beginPath();
  ctx.moveTo(rx + pad, midY);
  ctx.lineTo(rx + rw - pad, midY);
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(midX, midY, 34, 0, Math.PI * 2);
  ctx.stroke();
  fillRectPx(ctx, midX - 3, midY - 3, 6, 6, '#f1f5f9');

  ctx.strokeRect(midX - keyW / 2, ry + pad, keyW, keyH);
  ctx.beginPath();
  ctx.arc(midX, ry + pad + keyH, 26, 0, Math.PI);
  ctx.stroke();

  ctx.strokeRect(midX - keyW / 2, ry + rh - pad - keyH, keyW, keyH);
  ctx.beginPath();
  ctx.arc(midX, ry + rh - pad - keyH, 26, Math.PI, Math.PI * 2);
  ctx.stroke();

  const drawGoal = (gy: number, isTop: boolean) => {
    const gw = 76;
    const gh = 16;
    const gx = midX - gw / 2;

    // Subtle net ground shadow
    ctx.fillStyle = 'rgba(12, 16, 24, 0.25)';
    ctx.fillRect(gx + 2, gy + 3, gw, gh);

    fillRectPx(ctx, gx, gy, gw, gh, 'rgba(235, 240, 248, 0.22)');
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.68)';
    ctx.lineWidth = 1;
    for (let nx = gx + 6; nx < gx + gw; nx += 6) {
      ctx.beginPath();
      ctx.moveTo(nx, gy);
      ctx.lineTo(nx, gy + gh);
      ctx.stroke();
    }
    for (let ny = gy + 4; ny < gy + gh; ny += 4) {
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + gw, ny);
      ctx.stroke();
    }
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, gy, gw, gh);

    // Basketball backboard & orange rim
    const hoopY = isTop ? gy + gh + 18 : gy - 24;
    fillRectPx(ctx, midX - 15, hoopY, 30, 5, '#e2e8f0');
    fillRectPx(ctx, midX - 13, hoopY + 1, 26, 3, '#94a3b8');
    fillRectPx(ctx, midX - 5, hoopY + 1, 10, 3, '#ef4444');
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(midX, isTop ? hoopY + 9 : hoopY - 5, 6, 0, Math.PI * 2);
    ctx.stroke();
  };

  drawGoal(ry + 4, true);
  drawGoal(ry + rh - 20, false);
}

export function drawSumStageOverlay(
  ctx: CanvasRenderingContext2D,
  bp: MapBlueprint
) {
  const ts = bp.tileSize;
  const sx = bp.stageRect.x * ts;
  const sy = bp.stageRect.y * ts;
  const sw = bp.stageRect.w * ts;
  const sh = bp.stageRect.h * ts;

  // Stage front wooden fascia, brass footlights & deep drop shadow
  fillRectPx(ctx, sx, sy + sh - 7, sw, 7, '#7c4318');
  fillRectPx(ctx, sx, sy + sh - 7, sw, 2, '#c78542');
  fillRectPx(ctx, sx, sy + sh - 2, sw, 2, '#3e1f0a');
  ctx.fillStyle = 'rgba(12, 16, 26, 0.34)';
  ctx.fillRect(sx, sy + sh, sw, 9);

  // Warm brass footlights along stage edge
  for (let fx = sx + 28; fx < sx + sw - 24; fx += 44) {
    if (Math.abs(fx - (sx + sw / 2)) < 42) continue;
    fillRectPx(ctx, fx - 4, sy + sh - 6, 8, 4, '#292524');
    fillRectPx(ctx, fx - 2, sy + sh - 5, 4, 2, '#fde047');
  }

  // Center wooden steps up to stage
  const stairX = sx + sw / 2 - 38;
  fillRectPx(ctx, stairX, sy + sh - 4, 76, 11, '#b8763a');
  fillRectPx(ctx, stairX, sy + sh - 4, 76, 2, '#df9e5c');
  fillRectPx(ctx, stairX, sy + sh + 1, 76, 2, '#7d481d');
  fillRectPx(ctx, stairX, sy + sh + 5, 76, 2, '#5c3312');

  // Rich pleated crimson velvet curtains
  const curtainH = 28;
  fillRectPx(ctx, sx, sy, sw, curtainH, '#881320');
  for (let cx = sx; cx < sx + sw; cx += 12) {
    fillRectPx(ctx, cx, sy, 4, curtainH, '#be123c');
    fillRectPx(ctx, cx + 4, sy, 3, curtainH, '#9f1239');
    fillRectPx(ctx, cx + 9, sy, 3, curtainH, '#5b0c17');
  }
  // Gold embroidered valance trim
  fillRectPx(ctx, sx, sy + curtainH - 4, sw, 2, '#fbbf24');
  fillRectPx(ctx, sx, sy + curtainH - 2, sw, 2, '#b45309');

  // Side draped curtains with fold shadows
  fillRectPx(ctx, sx, sy, 30, sh - 16, '#881320');
  fillRectPx(ctx, sx + 5, sy, 7, sh - 18, '#be123c');
  fillRectPx(ctx, sx + 18, sy, 5, sh - 18, '#660e19');

  fillRectPx(ctx, sx + sw - 30, sy, 30, sh - 16, '#881320');
  fillRectPx(ctx, sx + sw - 16, sy, 7, sh - 18, '#be123c');
  fillRectPx(ctx, sx + sw - 26, sy, 5, sh - 18, '#660e19');

  // 3 Overhead Stage Spotlight Fixtures
  const spots = [sx + sw * 0.25, sx + sw * 0.5, sx + sw * 0.75];
  for (const lx of spots) {
    fillRectPx(ctx, lx - 7, sy + 7, 14, 11, '#0f172a');
    fillRectPx(ctx, lx - 5, sy + 9, 10, 7, '#334155');
    fillRectPx(ctx, lx - 4, sy + 15, 8, 4, '#fef08a');
  }
}

export function drawCourtyardGardenBorder(
  ctx: CanvasRenderingContext2D,
  bp: MapBlueprint
) {
  const ts = bp.tileSize;
  const gx = bp.courtyardGardenRect.x * ts;
  const gy = bp.courtyardGardenRect.y * ts;
  const gw = bp.courtyardGardenRect.w * ts;
  const gh = bp.courtyardGardenRect.h * ts;

  // Deep grounded curb drop shadow
  ctx.fillStyle = 'rgba(15, 20, 28, 0.30)';
  ctx.fillRect(gx - 5, gy + gh + 3, gw + 10, 8);
  ctx.fillRect(gx + gw + 3, gy - 2, 5, gh + 8);

  // Carved stone retaining wall border
  ctx.strokeStyle = '#534f5c';
  ctx.lineWidth = 10;
  ctx.strokeRect(gx, gy, gw, gh);

  ctx.strokeStyle = '#cfc6ba';
  ctx.lineWidth = 6;
  ctx.strokeRect(gx, gy, gw, gh);

  ctx.strokeStyle = '#ede6dc';
  ctx.lineWidth = 2;
  ctx.strokeRect(gx - 1, gy - 1, gw + 2, gh + 2);
}
