import type { MapProp } from '../types';
import { fillRectPx, hash2d } from './tilesets';

const GREEN_TREE_PALETTE = {
  shadow: '#163014',
  dark: '#23521d',
  mid: '#387d2c',
  light: '#5ea83b',
  highlight: '#95db58',
  rim: '#c4f084',
};

const PINK_TREE_PALETTE = {
  shadow: '#541e35',
  dark: '#91385d',
  mid: '#cf648e',
  light: '#f29bc0',
  highlight: '#ffd0e4',
  rim: '#fff0f7',
};

/**
 * Draws only the dappled ground shadow and detailed pixel trunk + roots for a tree
 * (goes onto the base mapCanvas, below characters).
 */
export function drawTreeBase(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number
) {
  // Soft multi-ring dappled shadow on the grass
  ctx.fillStyle = 'rgba(14, 28, 14, 0.28)';
  ctx.beginPath();
  ctx.ellipse(
    cx + 4,
    cy + radius * 0.72,
    radius * 0.98,
    radius * 0.46,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.fillStyle = 'rgba(14, 28, 14, 0.16)';
  ctx.beginPath();
  ctx.ellipse(
    cx + 5,
    cy + radius * 0.74,
    radius * 1.12,
    radius * 0.54,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Sturdy gnarled pixel-art trunk & roots
  fillRectPx(ctx, cx - 8, cy + 2, 16, radius * 0.74, '#2f1c11');
  fillRectPx(ctx, cx - 6, cy + 2, 12, radius * 0.7, '#643d25');
  fillRectPx(ctx, cx - 4, cy + 3, 5, radius * 0.62, '#855534');
  fillRectPx(ctx, cx - 3, cy + 4, 2, radius * 0.52, '#a36c45');
  // Bark texture knots
  fillRectPx(ctx, cx + 1, cy + 10, 3, 4, '#472a18');
  fillRectPx(ctx, cx - 2, cy + 16, 2, 3, '#472a18');
  // Flared roots
  fillRectPx(ctx, cx - 12, cy + radius * 0.62, 7, 5, '#472a18');
  fillRectPx(ctx, cx - 10, cy + radius * 0.63, 4, 3, '#784c2e');
  fillRectPx(ctx, cx + 5, cy + radius * 0.62, 7, 5, '#472a18');
  fillRectPx(ctx, cx + 6, cy + radius * 0.63, 4, 3, '#784c2e');
}

/**
 * Draws the lush multi-layered HD-2D tree canopy (goes onto foregroundCanvas so characters walk naturally underneath!).
 */
export function drawTreeCanopy(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  kind: 'tree_green' | 'tree_pink' | 'tree_courtyard'
) {
  const palette = kind === 'tree_pink' ? PINK_TREE_PALETTE : GREEN_TREE_PALETTE;

  const blobs = [
    { dx: 0, dy: -8, r: radius * 0.8 },
    { dx: -radius * 0.48, dy: -2, r: radius * 0.58 },
    { dx: radius * 0.48, dy: -2, r: radius * 0.58 },
    { dx: -radius * 0.3, dy: -radius * 0.48, r: radius * 0.56 },
    { dx: radius * 0.3, dy: -radius * 0.48, r: radius * 0.56 },
    { dx: 0, dy: 5, r: radius * 0.6 },
  ];

  // Crisp outer ink outline
  ctx.fillStyle = palette.shadow;
  for (const b of blobs) {
    ctx.beginPath();
    ctx.arc(cx + b.dx, cy + b.dy, b.r + 3, 0, Math.PI * 2);
    ctx.fill();
  }
  // Shaded foliage underside
  ctx.fillStyle = palette.dark;
  for (const b of blobs) {
    ctx.beginPath();
    ctx.arc(cx + b.dx, cy + b.dy, b.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Mid foliage volume
  ctx.fillStyle = palette.mid;
  for (const b of blobs) {
    ctx.beginPath();
    ctx.arc(cx + b.dx - 1, cy + b.dy - 3, b.r * 0.84, 0, Math.PI * 2);
    ctx.fill();
  }
  // Sunlit top-left leaf clusters
  ctx.fillStyle = palette.light;
  for (const b of blobs.slice(0, 5)) {
    ctx.beginPath();
    ctx.arc(cx + b.dx - 3, cy + b.dy - 6, b.r * 0.56, 0, Math.PI * 2);
    ctx.fill();
  }
  // Detailed pixel leaf clusters & warm sunlit rim speckles
  fillRectPx(ctx, cx - 10, cy - radius * 0.66, 8, 4, palette.highlight);
  fillRectPx(ctx, cx + 4, cy - radius * 0.52, 7, 4, palette.highlight);
  fillRectPx(ctx, cx - 18, cy - 12, 6, 4, palette.highlight);
  fillRectPx(ctx, cx - 3, cy - 14, 7, 4, palette.highlight);
  fillRectPx(ctx, cx - 8, cy - radius * 0.68, 4, 2, palette.rim);
  fillRectPx(ctx, cx + 5, cy - radius * 0.54, 4, 2, palette.rim);
}

/**
 * Draws a single map prop onto the main map canvas (base layer).
 * Trees draw their trunks/shadows here while canopies go to the foreground depth canvas.
 */
export function drawPropBase(
  ctx: CanvasRenderingContext2D,
  prop: MapProp,
  ts: number,
  includeTreeCanopy = false
) {
  const x = prop.tx * ts;
  const y = prop.ty * ts;
  const w = (prop.w ?? 1) * ts;
  const h = (prop.h ?? 1) * ts;
  const seed = hash2d(prop.tx * 7, prop.ty * 13);

  switch (prop.kind) {
    case 'tree_green':
      drawTreeBase(ctx, x + ts / 2, y + ts / 2, 30);
      if (includeTreeCanopy) {
        drawTreeCanopy(ctx, x + ts / 2, y + ts / 2, 30, 'tree_green');
      }
      break;

    case 'tree_pink':
      drawTreeBase(ctx, x + ts / 2, y + ts / 2, 29);
      if (includeTreeCanopy) {
        drawTreeCanopy(ctx, x + ts / 2, y + ts / 2, 29, 'tree_pink');
      }
      break;

    case 'tree_courtyard':
      drawTreeBase(ctx, x + ts / 2, y + ts / 2 + 4, 36);
      if (includeTreeCanopy) {
        drawTreeCanopy(ctx, x + ts / 2, y + ts / 2 + 4, 36, 'tree_courtyard');
      }
      break;

    case 'bush_flower': {
      ctx.fillStyle = 'rgba(14, 26, 14, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 23, 13, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1b4216';
      ctx.beginPath();
      ctx.arc(x + 16, y + 17, 11.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#387d2c';
      ctx.beginPath();
      ctx.arc(x + 15, y + 15, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#5ea83b';
      ctx.beginPath();
      ctx.arc(x + 13, y + 12, 5.5, 0, Math.PI * 2);
      ctx.fill();
      const fc =
        prop.variant === 0
          ? ['#f43f5e', '#fbbf24', '#fda4af']
          : ['#fb7185', '#fef08a', '#f472b6'];
      fillRectPx(ctx, x + 10, y + 12, 3, 3, fc[0]);
      fillRectPx(ctx, x + 18, y + 13, 3, 3, fc[1]);
      fillRectPx(ctx, x + 14, y + 18, 3, 3, fc[2]);
      fillRectPx(ctx, x + 11, y + 12, 1, 1, '#ffffff');
      break;
    }

    case 'rock': {
      ctx.fillStyle = 'rgba(14, 18, 24, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 23, 12, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      fillRectPx(ctx, x + 6, y + 12, 20, 12, '#3c414d');
      fillRectPx(ctx, x + 8, y + 10, 16, 11, '#717887');
      fillRectPx(ctx, x + 9, y + 10, 10, 5, '#9ea6b5');
      fillRectPx(ctx, x + 10, y + 11, 5, 2, '#cbd5e1');
      // Small mossy edge
      fillRectPx(ctx, x + 7, y + 20, 5, 2, '#4d7c36');
      break;
    }

    case 'potted_plant': {
      ctx.fillStyle = 'rgba(14, 18, 26, 0.28)';
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 27, 10, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Terracotta pot with rim highlight
      fillRectPx(ctx, x + 9, y + 17, 14, 10, '#5c2814');
      fillRectPx(ctx, x + 10, y + 18, 12, 8, '#b5562f');
      fillRectPx(ctx, x + 11, y + 18, 4, 7, '#d16d41');
      fillRectPx(ctx, x + 8, y + 15, 16, 4, '#d97648');
      fillRectPx(ctx, x + 8, y + 15, 16, 1, '#ed9468');
      // Lush leafy indoor plant
      ctx.fillStyle = '#1b4717';
      ctx.beginPath();
      ctx.arc(x + 16, y + 11, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3f8a30';
      ctx.beginPath();
      ctx.arc(x + 15, y + 9, 7.5, 0, Math.PI * 2);
      ctx.fill();
      fillRectPx(ctx, x + 11, y + 5, 5, 3, '#7bc948');
      fillRectPx(ctx, x + 17, y + 8, 4, 3, '#63b33a');
      break;
    }

    case 'planter_round': {
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.fillStyle = 'rgba(14, 18, 24, 0.30)';
      ctx.beginPath();
      ctx.arc(cx + 3, cy + 5, 29, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4c382c';
      ctx.beginPath();
      ctx.arc(cx, cy, 27, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#cbb094';
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e6d3bd';
      ctx.beginPath();
      ctx.arc(cx - 1, cy - 1, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#21541c';
      ctx.beginPath();
      ctx.arc(cx, cy, 18.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#479434';
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 2, 14.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6ec248';
      ctx.beginPath();
      ctx.arc(cx - 4, cy - 4, 8, 0, Math.PI * 2);
      ctx.fill();
      const fc =
        prop.variant === 0
          ? '#f472b6'
          : prop.variant === 1
          ? '#facc15'
          : '#fb923c';
      fillRectPx(ctx, cx - 10, cy - 6, 4, 4, fc);
      fillRectPx(ctx, cx + 4, cy - 9, 4, 4, '#fef08a');
      fillRectPx(ctx, cx - 2, cy + 5, 4, 4, fc);
      fillRectPx(ctx, cx + 7, cy + 2, 4, 4, '#f8fafc');
      break;
    }

    case 'lamp_post': {
      ctx.fillStyle = 'rgba(12, 16, 24, 0.32)';
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 27, 8, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cast iron base & fluted post
      fillRectPx(ctx, x + 11, y + 21, 10, 7, '#1d222c');
      fillRectPx(ctx, x + 12, y + 22, 8, 5, '#333c4d');
      fillRectPx(ctx, x + 14, y - 5, 4, 28, '#2b3240');
      fillRectPx(ctx, x + 15, y - 5, 1, 26, '#64748b');
      // Ornate lantern head
      fillRectPx(ctx, x + 10, y - 14, 12, 10, '#18202c');
      fillRectPx(ctx, x + 12, y - 16, 8, 2, '#334155');
      fillRectPx(ctx, x + 12, y - 12, 8, 7, '#fde68a');
      fillRectPx(ctx, x + 14, y - 10, 4, 4, '#fffbeb');
      break;
    }

    case 'bench_h': {
      ctx.fillStyle = 'rgba(14, 18, 26, 0.28)';
      ctx.fillRect(x + 4, y + 24, w - 8, 5);
      // Wrought iron armrests & legs
      fillRectPx(ctx, x + 6, y + 9, 4, 17, '#1e2430');
      fillRectPx(ctx, x + w - 10, y + 9, 4, 17, '#1e2430');
      // Warm slatted oak bench
      fillRectPx(ctx, x + 3, y + 8, w - 6, 15, '#4a2914');
      fillRectPx(ctx, x + 5, y + 9, w - 10, 4, '#c47c40');
      fillRectPx(ctx, x + 5, y + 9, w - 10, 1, '#e09d5e');
      fillRectPx(ctx, x + 5, y + 14, w - 10, 4, '#d18a4c');
      fillRectPx(ctx, x + 5, y + 19, w - 10, 3, '#9c5d2c');
      break;
    }

    case 'bench_v': {
      ctx.fillStyle = 'rgba(14, 18, 26, 0.28)';
      ctx.fillRect(x + 9, y + 5, 16, ts - 5);
      fillRectPx(ctx, x + 8, y + 3, 16, ts - 6, '#4a2914');
      fillRectPx(ctx, x + 10, y + 5, 4, ts - 10, '#d69051');
      fillRectPx(ctx, x + 15, y + 5, 4, ts - 10, '#bd763c');
      fillRectPx(ctx, x + 20, y + 5, 2, ts - 10, '#8c5124');
      break;
    }

    case 'flagpole': {
      const px = x - 16;
      const py = y - 4;
      ctx.fillStyle = 'rgba(14, 18, 26, 0.30)';
      ctx.fillRect(px + 2, py + 44, 60, 8);
      // Lush perimeter shrubs with flowers
      fillRectPx(ctx, px, py + 34, 64, 14, '#1e4a19');
      fillRectPx(ctx, px + 3, py + 36, 58, 10, '#3e8730');
      fillRectPx(ctx, px + 8, py + 38, 4, 3, '#fbbf24');
      fillRectPx(ctx, px + 50, py + 39, 4, 3, '#f43f5e');
      // Stepped carved stone pedestal
      fillRectPx(ctx, px + 8, py + 12, 48, 28, '#525763');
      fillRectPx(ctx, px + 10, py + 14, 44, 24, '#9da4b2');
      fillRectPx(ctx, px + 10, py + 14, 44, 2, '#d1d7e2');
      fillRectPx(ctx, px + 16, py + 18, 32, 16, '#cfd5e0');
      fillRectPx(ctx, px + 22, py + 22, 20, 8, '#7a808d');
      // Metallic flagpole with golden finial
      fillRectPx(ctx, x + 14, y - 54, 4, 78, '#334155');
      fillRectPx(ctx, x + 15, y - 54, 2, 76, '#e2e8f0');
      fillRectPx(ctx, x + 13, y - 58, 6, 5, '#eab308');
      fillRectPx(ctx, x + 14, y - 58, 2, 2, '#fef08a');
      break;
    }

    case 'chalkboard': {
      fillRectPx(ctx, x + 4, y + 17, w - 8, 15, '#4c2c16');
      fillRectPx(ctx, x + 6, y + 19, w - 12, 11, '#234f34');
      fillRectPx(ctx, x + 8, y + 20, w - 16, 8, '#2d6342');
      // Subtle geometric chalk diagram (abstract, non-text)
      fillRectPx(ctx, x + 14, y + 22, 14, 1, 'rgba(248,250,252,0.55)');
      fillRectPx(ctx, x + 14, y + 25, 9, 1, 'rgba(248,250,252,0.4)');
      fillRectPx(ctx, x + w - 28, y + 22, 8, 5, 'rgba(186,230,253,0.35)');
      // Wooden chalk ledge + chalk & eraser
      fillRectPx(ctx, x + 10, y + 29, w - 20, 3, '#9e683a');
      fillRectPx(ctx, x + 20, y + 28, 6, 2, '#f8fafc');
      fillRectPx(ctx, x + w - 26, y + 27, 7, 3, '#b45309');
      break;
    }

    case 'bulletin_board': {
      fillRectPx(ctx, x + 5, y + 1, w - 10, 15, '#59341a');
      fillRectPx(ctx, x + 7, y + 3, w - 14, 11, '#c99965');
      // Abstract pinned notices & colored pushpins
      fillRectPx(ctx, x + 10, y + 5, 8, 7, '#f8fafc');
      fillRectPx(ctx, x + 13, y + 5, 2, 2, '#ef4444');
      fillRectPx(ctx, x + 21, y + 5, 9, 6, '#fde68a');
      fillRectPx(ctx, x + 25, y + 5, 2, 2, '#2563eb');
      fillRectPx(ctx, x + 33, y + 5, 8, 7, '#bae6fd');
      fillRectPx(ctx, x + 44, y + 5, 7, 6, '#fecdd3');
      break;
    }

    case 'projector': {
      // Ceiling-mounted white classroom projector (non-solid, subtle shadow below)
      ctx.fillStyle = 'rgba(14, 18, 26, 0.14)';
      ctx.fillRect(x + 9, y + 12, 14, 10);
      fillRectPx(ctx, x + 10, y + 8, 12, 9, '#334155');
      fillRectPx(ctx, x + 11, y + 9, 10, 7, '#e2e8f0');
      fillRectPx(ctx, x + 13, y + 7, 6, 3, '#0f172a'); // lens pointing north
      fillRectPx(ctx, x + 19, y + 10, 2, 2, '#38bdf8'); // cyan standby LED
      break;
    }

    case 'locker_bank': {
      // 3-tile metallic school lockers along corridor wall
      ctx.fillStyle = 'rgba(14, 18, 28, 0.30)';
      ctx.fillRect(x + 2, y + 25, w - 4, 6);
      fillRectPx(ctx, x + 2, y + 2, w - 4, 24, '#1e293b');
      fillRectPx(ctx, x + 4, y + 4, w - 8, 20, '#47607a');
      // Top bevel highlight
      fillRectPx(ctx, x + 4, y + 4, w - 8, 3, '#728da8');
      const count = Math.max(3, Math.floor((w - 8) / 14));
      const doorW = Math.floor((w - 8) / count);
      for (let i = 0; i < count; i++) {
        const lx = x + 4 + i * doorW;
        fillRectPx(ctx, lx, y + 7, doorW - 1, 17, i % 2 === 0 ? '#55718f' : '#4d6885');
        fillRectPx(ctx, lx + 1, y + 7, doorW - 3, 1, '#849fb8');
        // Louver vents
        fillRectPx(ctx, lx + 3, y + 10, doorW - 7, 1, '#29384a');
        fillRectPx(ctx, lx + 3, y + 12, doorW - 7, 1, '#29384a');
        // Recessed silver handle
        fillRectPx(ctx, lx + doorW - 4, y + 16, 2, 4, '#cbd5e1');
      }
      break;
    }

    case 'fire_extinguisher': {
      // Wall-mounted red safety fire extinguisher
      ctx.fillStyle = 'rgba(14, 18, 26, 0.25)';
      ctx.fillRect(x + 9, y + 22, 12, 4);
      fillRectPx(ctx, x + 10, y + 7, 10, 16, '#7f1d1d');
      fillRectPx(ctx, x + 11, y + 8, 8, 14, '#dc2626');
      fillRectPx(ctx, x + 12, y + 9, 3, 11, '#f87171');
      // Brass valve & hose
      fillRectPx(ctx, x + 13, y + 5, 4, 3, '#fbbf24');
      fillRectPx(ctx, x + 17, y + 6, 3, 9, '#1e293b');
      // White safety label strip
      fillRectPx(ctx, x + 11, y + 14, 8, 3, '#f8fafc');
      break;
    }

    case 'wall_clock': {
      // Crisp round school wall clock mounted on upper wall
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(x + 16, y + 23, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(x + 16, y + 23, 5, 0, Math.PI * 2);
      ctx.fill();
      fillRectPx(ctx, x + 15, y + 20, 2, 4, '#0f172a');
      fillRectPx(ctx, x + 16, y + 23, 3, 1, '#dc2626');
      break;
    }

    case 'student_desk': {
      ctx.fillStyle = 'rgba(20, 15, 10, 0.26)';
      ctx.fillRect(x + 4, y + 22, 24, 7);
      // Chair behind desk
      fillRectPx(ctx, x + 10, y + 19, 12, 10, '#17202e');
      fillRectPx(ctx, x + 11, y + 20, 10, 7, '#3f5169');
      fillRectPx(ctx, x + 11, y + 20, 10, 2, '#5a708c');
      // Wooden desk top with warm beveled edge
      fillRectPx(ctx, x + 3, y + 6, 26, 15, '#522e15');
      fillRectPx(ctx, x + 5, y + 8, 22, 11, '#d18e4d');
      fillRectPx(ctx, x + 5, y + 8, 22, 3, '#e8ad6e');
      // Supplies: open notebook + pen + occasional colorful backpack on side
      fillRectPx(ctx, x + 8, y + 11, 7, 5, '#f8fafc');
      fillRectPx(ctx, x + 9, y + 12, 5, 1, '#94a3b8');
      fillRectPx(ctx, x + 17, y + 12, 5, 2, seed > 0.5 ? '#2563eb' : '#ef4444');
      if (seed > 0.52) {
        const bagCol =
          seed > 0.8 ? '#dc2626' : seed > 0.65 ? '#2563eb' : '#059669';
        fillRectPx(ctx, x + 23, y + 18, 5, 7, '#1e293b');
        fillRectPx(ctx, x + 24, y + 19, 3, 5, bagCol);
      }
      break;
    }

    case 'teacher_desk': {
      ctx.fillStyle = 'rgba(20, 15, 10, 0.28)';
      ctx.fillRect(x + 2, y + 22, 28, 7);
      fillRectPx(ctx, x + 10, y + 19, 12, 9, '#171f2e');
      fillRectPx(ctx, x + 11, y + 20, 10, 6, '#334155');
      // Mahogany teacher's desk
      fillRectPx(ctx, x + 2, y + 5, 28, 16, '#452412');
      fillRectPx(ctx, x + 4, y + 7, 24, 12, '#a86032');
      fillRectPx(ctx, x + 4, y + 7, 24, 3, '#c77c48');
      // Lesson ledger + red mug/apple + brass lamp/globe
      fillRectPx(ctx, x + 7, y + 10, 9, 6, '#fef3c7');
      fillRectPx(ctx, x + 8, y + 11, 7, 1, '#92400e');
      fillRectPx(ctx, x + 19, y + 10, 4, 4, '#dc2626');
      fillRectPx(ctx, x + 24, y + 9, 3, 4, '#38bdf8');
      break;
    }

    case 'pc_desk': {
      ctx.fillStyle = 'rgba(18, 16, 12, 0.26)';
      ctx.fillRect(x + 3, y + 22, 26, 7);
      // Swivel lab chair
      fillRectPx(ctx, x + 10, y + 20, 12, 9, '#141923');
      fillRectPx(ctx, x + 11, y + 21, 10, 6, '#334155');
      // Technical workstation desk
      fillRectPx(ctx, x + 2, y + 5, 28, 16, '#4a2e1a');
      fillRectPx(ctx, x + 4, y + 7, 24, 12, '#c28751');
      fillRectPx(ctx, x + 4, y + 7, 24, 2, '#d9a06a');
      // Rear power cable
      fillRectPx(ctx, x + 15, y + 2, 2, 3, '#1e293b');
      // Widescreen HD monitor
      fillRectPx(ctx, x + 7, y + 3, 18, 11, '#0f172a');
      fillRectPx(ctx, x + 9, y + 5, 14, 7, '#0ea5e9');
      fillRectPx(ctx, x + 10, y + 6, 6, 2, '#bae6fd');
      // Tiny green power LED
      fillRectPx(ctx, x + 23, y + 12, 1, 1, '#22c55e');
      // Mechanical keyboard + mouse pad + mouse
      fillRectPx(ctx, x + 8, y + 15, 11, 3, '#1e293b');
      fillRectPx(ctx, x + 9, y + 16, 9, 1, '#cbd5e1');
      fillRectPx(ctx, x + 21, y + 14, 5, 5, '#1e293b');
      fillRectPx(ctx, x + 22, y + 15, 3, 3, '#e2e8f0');
      break;
    }

    case 'library_pc': {
      ctx.fillStyle = 'rgba(18, 16, 12, 0.26)';
      ctx.fillRect(x + 3, y + 22, 26, 7);
      fillRectPx(ctx, x + 3, y + 5, 26, 17, '#4a2b14');
      fillRectPx(ctx, x + 5, y + 7, 22, 13, '#b8763e');
      fillRectPx(ctx, x + 8, y + 4, 16, 10, '#1e293b');
      fillRectPx(ctx, x + 10, y + 6, 12, 6, '#34d399');
      fillRectPx(ctx, x + 9, y + 15, 10, 3, '#e2e8f0');
      break;
    }

    case 'pc_tower': {
      ctx.fillStyle = 'rgba(14, 18, 26, 0.28)';
      ctx.fillRect(x + 8, y + 25, 16, 5);
      fillRectPx(ctx, x + 8, y + 5, 16, 23, '#141923');
      fillRectPx(ctx, x + 10, y + 7, 12, 19, '#3d4a5c');
      fillRectPx(ctx, x + 10, y + 7, 12, 2, '#64748b');
      fillRectPx(ctx, x + 12, y + 10, 8, 3, '#0f172a');
      fillRectPx(ctx, x + 12, y + 15, 8, 2, '#1e293b');
      fillRectPx(ctx, x + 12, y + 21, 2, 2, '#22c55e');
      fillRectPx(ctx, x + 16, y + 21, 2, 2, '#38bdf8');
      break;
    }

    case 'workshop_machine': {
      // Technical school CNC / Oscilloscope / Bench Machine
      ctx.fillStyle = 'rgba(14, 18, 26, 0.30)';
      ctx.fillRect(x + 3, y + 24, 26, 6);
      fillRectPx(ctx, x + 3, y + 4, 26, 22, '#27303f');
      fillRectPx(ctx, x + 5, y + 6, 22, 18, '#4b596e');
      fillRectPx(ctx, x + 5, y + 6, 22, 3, '#7b8ba3');
      // Safety hazard stripe along front
      fillRectPx(ctx, x + 5, y + 21, 22, 3, '#eab308');
      fillRectPx(ctx, x + 9, y + 21, 4, 3, '#1e293b');
      fillRectPx(ctx, x + 17, y + 21, 4, 3, '#1e293b');
      // Green CRT oscilloscope screen & rotary knobs
      fillRectPx(ctx, x + 7, y + 10, 11, 8, '#0f172a');
      fillRectPx(ctx, x + 8, y + 11, 9, 6, '#14532d');
      fillRectPx(ctx, x + 9, y + 14, 7, 1, '#4ade80');
      fillRectPx(ctx, x + 20, y + 11, 4, 4, '#ef4444');
      fillRectPx(ctx, x + 20, y + 16, 4, 3, '#cbd5e1');
      break;
    }

    case 'printer_table': {
      ctx.fillStyle = 'rgba(18, 16, 12, 0.25)';
      ctx.fillRect(x + 4, y + 24, 24, 5);
      fillRectPx(ctx, x + 4, y + 6, 24, 20, '#523018');
      fillRectPx(ctx, x + 6, y + 8, 20, 16, '#be8b5c');
      fillRectPx(ctx, x + 8, y + 9, 16, 12, '#1e293b');
      fillRectPx(ctx, x + 10, y + 11, 12, 8, '#cbd5e1');
      fillRectPx(ctx, x + 12, y + 7, 8, 4, '#ffffff');
      fillRectPx(ctx, x + 19, y + 14, 2, 2, '#22c55e');
      break;
    }

    case 'repair_bench': {
      ctx.fillStyle = 'rgba(14, 18, 26, 0.28)';
      ctx.fillRect(x + 3, y + 24, 26, 5);
      fillRectPx(ctx, x + 3, y + 5, 26, 22, '#2d3748');
      fillRectPx(ctx, x + 5, y + 7, 22, 18, '#64748b');
      fillRectPx(ctx, x + 5, y + 7, 22, 2, '#94a3b8');
      // ESD mat, motherboard, multimeter & soldering tools
      fillRectPx(ctx, x + 7, y + 10, 12, 10, '#14532d');
      fillRectPx(ctx, x + 9, y + 12, 8, 6, '#22c55e');
      fillRectPx(ctx, x + 11, y + 13, 4, 4, '#1e293b');
      fillRectPx(ctx, x + 21, y + 10, 5, 7, '#eab308');
      fillRectPx(ctx, x + 22, y + 11, 3, 3, '#e2e8f0');
      fillRectPx(ctx, x + 8, y + 21, 9, 2, '#ef4444');
      fillRectPx(ctx, x + 17, y + 21, 6, 2, '#e2e8f0');
      break;
    }

    case 'auditorium_seat': {
      ctx.fillStyle = 'rgba(12, 16, 26, 0.28)';
      ctx.fillRect(x + 7, y + 23, 18, 5);
      fillRectPx(ctx, x + 6, y + 7, 20, 17, '#151c2b');
      fillRectPx(ctx, x + 8, y + 9, 16, 12, '#304766');
      fillRectPx(ctx, x + 8, y + 9, 16, 4, '#4c6c94');
      fillRectPx(ctx, x + 6, y + 11, 3, 11, '#4a2b14');
      fillRectPx(ctx, x + 23, y + 11, 3, 11, '#4a2b14');
      break;
    }

    case 'speaker': {
      ctx.fillStyle = 'rgba(12, 16, 26, 0.30)';
      ctx.fillRect(x + 7, y + 25, 18, 5);
      fillRectPx(ctx, x + 7, y + 4, 18, 24, '#0f172a');
      fillRectPx(ctx, x + 9, y + 6, 14, 20, '#27303f');
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(x + 16, y + 12, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + 16, y + 21, 5.5, 0, Math.PI * 2);
      ctx.fill();
      fillRectPx(ctx, x + 15, y + 11, 2, 2, '#94a3b8');
      fillRectPx(ctx, x + 15, y + 20, 2, 2, '#94a3b8');
      fillRectPx(ctx, x + 20, y + 7, 2, 2, '#38bdf8');
      break;
    }

    case 'bookshelf': {
      ctx.fillStyle = 'rgba(18, 14, 10, 0.28)';
      ctx.fillRect(x + 2, y + h - 3, w - 4, 5);
      fillRectPx(ctx, x + 2, y + 2, w - 4, h - 4, '#3e210f');
      fillRectPx(ctx, x + 4, y + 4, w - 8, h - 8, '#7a4724');
      fillRectPx(ctx, x + 4, y + 4, w - 8, 2, '#a36539');
      const bookColors = [
        '#dc2626',
        '#2563eb',
        '#16a34a',
        '#d97706',
        '#7c3aed',
        '#e2e8f0',
        '#0891b2',
      ];
      for (let row = 0; row < 2; row++) {
        const by = y + 6 + row * 10;
        fillRectPx(ctx, x + 5, by + 7, w - 10, 2, '#4f2c14');
        for (let bx = x + 6; bx < x + w - 8; bx += 5) {
          const ci = (bx + row * 3 + prop.tx) % bookColors.length;
          fillRectPx(ctx, bx, by, 4, 7, bookColors[ci]);
          fillRectPx(ctx, bx, by, 4, 1, 'rgba(255,255,255,0.35)');
        }
      }
      break;
    }

    case 'library_table': {
      ctx.fillStyle = 'rgba(18, 14, 10, 0.28)';
      ctx.fillRect(x + 4, y + 26, w - 8, 5);
      for (let cx = x + 10; cx < x + w - 12; cx += 18) {
        fillRectPx(ctx, cx, y + 1, 10, 6, '#334155');
        fillRectPx(ctx, cx, y + 25, 10, 6, '#334155');
      }
      fillRectPx(ctx, x + 4, y + 6, w - 8, 20, '#4f2c14');
      fillRectPx(ctx, x + 6, y + 8, w - 12, 16, '#b8763e');
      fillRectPx(ctx, x + 6, y + 8, w - 12, 2, '#d69458');
      // Open books + classic brass emerald-shade library reading lamp!
      fillRectPx(ctx, x + 12, y + 13, 10, 7, '#f8fafc');
      fillRectPx(ctx, x + 42, y + 13, 9, 6, '#fde68a');
      // Brass reading lamp in table center
      fillRectPx(ctx, x + Math.floor(w / 2) - 4, y + 12, 8, 6, '#15803d');
      fillRectPx(ctx, x + Math.floor(w / 2) - 3, y + 13, 6, 3, '#4ade80');
      fillRectPx(ctx, x + Math.floor(w / 2) - 1, y + 17, 2, 3, '#eab308');
      break;
    }

    case 'office_desk_pc': {
      ctx.fillStyle = 'rgba(18, 14, 10, 0.26)';
      ctx.fillRect(x + 4, y + 21, w - 8, 6);
      fillRectPx(ctx, x + 22, y + 20, 14, 10, '#1e293b');
      fillRectPx(ctx, x + 4, y + 5, w - 8, 17, '#4d2b15');
      fillRectPx(ctx, x + 6, y + 7, w - 12, 13, '#b57138');
      fillRectPx(ctx, x + 6, y + 7, w - 12, 2, '#d18e52');
      fillRectPx(ctx, x + 12, y + 4, 16, 10, '#0f172a');
      fillRectPx(ctx, x + 14, y + 6, 12, 6, '#38bdf8');
      fillRectPx(ctx, x + 36, y + 10, 12, 7, '#f8fafc');
      fillRectPx(ctx, x + 50, y + 11, 4, 4, '#eab308');
      break;
    }

    case 'office_desk': {
      ctx.fillStyle = 'rgba(18, 14, 10, 0.25)';
      ctx.fillRect(x + 3, y + 21, 26, 6);
      fillRectPx(ctx, x + 10, y + 21, 12, 8, '#1e293b');
      fillRectPx(ctx, x + 3, y + 6, 26, 16, '#4d2b15');
      fillRectPx(ctx, x + 5, y + 8, 22, 12, '#be7a3e');
      fillRectPx(ctx, x + 5, y + 8, 22, 2, '#d9985b');
      fillRectPx(ctx, x + 9, y + 11, 9, 6, '#f8fafc');
      fillRectPx(ctx, x + 20, y + 12, 4, 4, '#ef4444');
      break;
    }

    case 'fridge': {
      ctx.fillStyle = 'rgba(14, 18, 26, 0.28)';
      ctx.fillRect(x + 4, y + 27, 24, 4);
      fillRectPx(ctx, x + 4, y + 2, 24, 28, '#334155');
      fillRectPx(ctx, x + 6, y + 4, 20, 24, '#dce4ee');
      fillRectPx(ctx, x + 6, y + 4, 20, 3, '#f8fafc');
      fillRectPx(ctx, x + 6, y + 13, 20, 2, '#94a3b8');
      fillRectPx(ctx, x + 22, y + 7, 2, 5, '#475569');
      fillRectPx(ctx, x + 22, y + 17, 2, 7, '#475569');
      // Colorful fridge magnets
      fillRectPx(ctx, x + 10, y + 7, 3, 3, '#ef4444');
      fillRectPx(ctx, x + 14, y + 9, 3, 2, '#3b82f6');
      break;
    }

    case 'kitchen_cabinet': {
      // Upper hanging kitchen wall cabinets + utensils
      fillRectPx(ctx, x + 4, y + 16, w - 8, 14, '#475569');
      fillRectPx(ctx, x + 6, y + 18, w - 12, 10, '#cbd5e1');
      fillRectPx(ctx, x + 6, y + 18, w - 12, 2, '#f1f5f9');
      for (let cx = x + 6; cx < x + w - 10; cx += 18) {
        fillRectPx(ctx, cx + 17, y + 18, 1, 10, '#64748b');
        fillRectPx(ctx, cx + 13, y + 24, 2, 2, '#334155');
      }
      break;
    }

    case 'kitchen_counter_stove': {
      fillRectPx(ctx, x + 2, y + 4, w - 4, 24, '#334155');
      fillRectPx(ctx, x + 4, y + 6, w - 8, 20, '#d6dee8');
      fillRectPx(ctx, x + 10, y + 8, 26, 16, '#1e293b');
      const burners = [
        [16, 12],
        [29, 12],
        [16, 20],
        [29, 20],
      ];
      for (const [bx, by] of burners) {
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(x + bx, y + by, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Stainless cooking pot on top-left burner + skillet handle
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.arc(x + 16, y + 12, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(x + 15, y + 11, 3, 0, Math.PI * 2);
      ctx.fill();
      fillRectPx(ctx, x + 42, y + 10, 14, 12, '#b45309'); // wooden cutting board
      break;
    }

    case 'kitchen_counter_sink': {
      fillRectPx(ctx, x + 2, y + 4, w - 4, 24, '#334155');
      fillRectPx(ctx, x + 4, y + 6, w - 8, 20, '#d6dee8');
      fillRectPx(ctx, x + 16, y + 9, 26, 14, '#475569');
      fillRectPx(ctx, x + 18, y + 11, 22, 10, '#94a3b8');
      fillRectPx(ctx, x + 20, y + 13, 18, 6, '#bae6fd');
      fillRectPx(ctx, x + 27, y + 7, 4, 6, '#f8fafc');
      break;
    }

    case 'kitchen_table': {
      ctx.fillStyle = 'rgba(18, 14, 10, 0.24)';
      ctx.fillRect(x + 4, y + 25, w - 8, 5);
      for (let cx = x + 8; cx < x + w - 10; cx += 16) {
        fillRectPx(ctx, cx, y + 2, 10, 5, '#6e3d1d');
        fillRectPx(ctx, cx, y + 25, 10, 5, '#6e3d1d');
      }
      fillRectPx(ctx, x + 4, y + 6, w - 8, 20, '#4f2c14');
      fillRectPx(ctx, x + 6, y + 8, w - 12, 16, '#d49456');
      fillRectPx(ctx, x + 6, y + 8, w - 12, 2, '#ebaf73');
      // Subtle plates & cups on dining table
      fillRectPx(ctx, x + 16, y + 13, 6, 6, '#f8fafc');
      fillRectPx(ctx, x + 44, y + 12, 6, 6, '#f8fafc');
      fillRectPx(ctx, x + 70, y + 14, 5, 5, '#fde68a');
      break;
    }

    case 'toilet_stall_pink':
    case 'toilet_stall_blue': {
      const wallCol =
        prop.kind === 'toilet_stall_pink' ? '#b36b87' : '#50799c';
      fillRectPx(ctx, x + 2, y + 2, 28, 28, wallCol);
      fillRectPx(
        ctx,
        x + 4,
        y + 4,
        24,
        24,
        prop.kind === 'toilet_stall_pink' ? '#f7d5e0' : '#d2e7f7'
      );
      fillRectPx(ctx, x + 10, y + 5, 12, 6, '#ffffff');
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 16, 6, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 16, 3.5, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'urinal': {
      fillRectPx(ctx, x + 9, y + 5, 14, 16, '#64748b');
      fillRectPx(ctx, x + 11, y + 7, 10, 12, '#ffffff');
      fillRectPx(ctx, x + 13, y + 10, 6, 6, '#bae6fd');
      break;
    }

    case 'sink_mirror': {
      fillRectPx(ctx, x + 4, y + 8, 24, 18, '#475569');
      fillRectPx(ctx, x + 6, y + 10, 20, 14, '#e2e8f0');
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.ellipse(x + 16, y + 17, 6, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      // Reflective bathroom mirror strip
      fillRectPx(ctx, x + 7, y + 24, 18, 4, '#38bdf8');
      fillRectPx(ctx, x + 9, y + 25, 6, 2, '#e0f2fe');
      break;
    }

    case 'water_fountain': {
      ctx.fillStyle = 'rgba(14, 18, 26, 0.24)';
      ctx.fillRect(x + 7, y + 24, 18, 4);
      fillRectPx(ctx, x + 7, y + 6, 18, 20, '#334155');
      fillRectPx(ctx, x + 9, y + 8, 14, 16, '#cbd5e1');
      fillRectPx(ctx, x + 11, y + 11, 10, 9, '#0ea5e9');
      fillRectPx(ctx, x + 12, y + 12, 8, 4, '#7dd3fc');
      fillRectPx(ctx, x + 15, y + 9, 2, 4, '#ffffff');
      break;
    }

    case 'trash_bin': {
      ctx.fillStyle = 'rgba(14, 18, 26, 0.24)';
      ctx.fillRect(x + 9, y + 24, 14, 4);
      fillRectPx(ctx, x + 9, y + 8, 14, 18, '#141a24');
      fillRectPx(ctx, x + 11, y + 10, 10, 14, '#334155');
      fillRectPx(ctx, x + 11, y + 10, 10, 4, '#0f172a');
      fillRectPx(ctx, x + 12, y + 16, 8, 2, '#10b981'); // recycling stripe
      break;
    }

    case 'fence_pillar': {
      ctx.fillStyle = 'rgba(14, 18, 26, 0.28)';
      ctx.fillRect(x + 6, y + 27, 20, 4);
      fillRectPx(ctx, x + 6, y + 2, 20, 28, '#542617');
      fillRectPx(ctx, x + 8, y + 4, 16, 24, '#b55635');
      fillRectPx(ctx, x + 8, y + 10, 16, 2, '#7d3a23');
      fillRectPx(ctx, x + 8, y + 18, 16, 2, '#7d3a23');
      fillRectPx(ctx, x + 5, y + 2, 22, 6, '#dad3c7');
      fillRectPx(ctx, x + 7, y + 3, 18, 2, '#f5efe6');
      break;
    }

    case 'fence_rail': {
      fillRectPx(ctx, x, y + 22, ts, 8, '#733722');
      fillRectPx(ctx, x, y + 22, ts, 2, '#c26946');
      fillRectPx(ctx, x, y + 8, ts, 3, '#141820');
      fillRectPx(ctx, x, y + 19, ts, 3, '#141820');
      for (let px = x + 3; px < x + ts; px += 6) {
        fillRectPx(ctx, px, y + 4, 2, 18, '#1f2530');
        fillRectPx(ctx, px, y + 3, 2, 2, '#64748b');
      }
      break;
    }

    case 'fence_gate_double': {
      fillRectPx(ctx, x, y + 4, 6, 24, '#141820');
      fillRectPx(ctx, x + w - 6, y + 4, 6, 24, '#141820');
      fillRectPx(ctx, x + 4, y - 10, 4, 20, '#272f3d');
      fillRectPx(ctx, x + w - 8, y - 10, 4, 20, '#272f3d');
      fillRectPx(ctx, x + 6, y + 8, w - 12, 16, '#b8b3ab');
      fillRectPx(ctx, x + 8, y + 10, w - 16, 12, '#d4cfc7');
      break;
    }

    case 'fence_gate_single': {
      fillRectPx(ctx, x, y + 4, 5, 24, '#141820');
      fillRectPx(ctx, x + w - 5, y + 4, 5, 24, '#141820');
      fillRectPx(ctx, x + 5, y + 8, w - 10, 16, '#d4cfc7');
      break;
    }

    case 'hedge': {
      ctx.fillStyle = 'rgba(14, 24, 14, 0.26)';
      ctx.fillRect(x, y + 25, ts, 4);
      fillRectPx(ctx, x, y + 5, ts, 23, '#1c4418');
      fillRectPx(ctx, x + 1, y + 7, ts - 2, 18, '#367a2a');
      fillRectPx(ctx, x + 3, y + 8, ts - 6, 9, '#55a63c');
      fillRectPx(ctx, x + 5, y + 9, 8, 3, '#7bc94e');
      break;
    }
  }
}
