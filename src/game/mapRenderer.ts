import type { MapBlueprint } from './types';
import {
  drawCourtyardGardenBorder,
  drawDoorFrame,
  drawFloorAmbientOcclusion,
  drawFloorTile,
  drawSportsCourtOverlay,
  drawSumStageOverlay,
  drawWallTile,
  drawWindowOnWall,
  fillRectPx,
} from './graphics/tilesets';
import { drawPropBase, drawTreeCanopy } from './graphics/furniture';

/**
 * Draws the waving Argentine flag at the flagpole top.
 */
export function drawArgentineFlag(
  ctx: CanvasRenderingContext2D,
  flagTx: number,
  flagTy: number,
  ts: number,
  timeMs = 0
) {
  const bx = flagTx * ts + 18;
  const by = flagTy * ts - 52;
  const flagW = 30;
  const stripeH = 6;

  for (let i = 0; i < 6; i++) {
    const sx = bx + i * 5;
    const wave = Math.round(Math.sin(timeMs * 0.0055 + i * 0.7) * (i * 0.45));
    const shade = i % 2 === 1 ? '#5bb7eb' : '#6cc4f4';
    const whiteShade = i % 2 === 1 ? '#e8eff7' : '#f8fafc';
    fillRectPx(ctx, sx, by + wave, 5, stripeH, shade);
    fillRectPx(ctx, sx, by + stripeH + wave, 5, stripeH, whiteShade);
    fillRectPx(ctx, sx, by + stripeH * 2 + wave, 5, stripeH, shade);
    fillRectPx(ctx, sx, by + wave - 1, 5, 1, '#1e293b');
    fillRectPx(ctx, sx, by + stripeH * 3 + wave, 5, 1, '#1e293b');
  }
  const endWave = Math.round(Math.sin(timeMs * 0.0055 + 3.5) * 2.2);
  fillRectPx(ctx, bx + flagW, by + endWave - 1, 1, stripeH * 3 + 2, '#1e293b');

  const sunWave = Math.round(Math.sin(timeMs * 0.0055 + 1.8) * 1.1);
  fillRectPx(ctx, bx + 12, by + stripeH + 1 + sunWave, 6, 4, '#eab308');
  fillRectPx(ctx, bx + 13, by + stripeH + 2 + sunWave, 4, 2, '#fef08a');
}

/**
 * Renders only the HD-2D floor tiles + court/stage/garden overlays (no walls, no props).
 * Revealed cleanly underneath destroyed walls or furniture during the 10s regeneration window.
 */
export function renderET7FloorCanvas(blueprint: MapBlueprint): HTMLCanvasElement {
  const ts = blueprint.tileSize;
  const canvas = document.createElement('canvas');
  canvas.width = blueprint.cols * ts;
  canvas.height = blueprint.rows * ts;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;

  for (let ty = 0; ty < blueprint.rows; ty++) {
    for (let tx = 0; tx < blueprint.cols; tx++) {
      drawFloorTile(ctx, blueprint.floors[ty][tx], tx, ty, ts);
    }
  }

  drawSportsCourtOverlay(ctx, blueprint);
  drawSumStageOverlay(ctx, blueprint);
  drawCourtyardGardenBorder(ctx, blueprint);

  return canvas;
}

/**
 * Renders the foreground depth layer (tall leafy tree canopies) drawn ABOVE characters,
 * enabling authentic HD-2D multi-layer occlusion as students walk underneath trees!
 */
export function renderET7ForegroundCanvas(
  blueprint: MapBlueprint
): HTMLCanvasElement {
  const ts = blueprint.tileSize;
  const canvas = document.createElement('canvas');
  canvas.width = blueprint.cols * ts;
  canvas.height = blueprint.rows * ts;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;

  const trees = blueprint.props
    .filter(
      (p) =>
        p.kind === 'tree_green' ||
        p.kind === 'tree_pink' ||
        p.kind === 'tree_courtyard'
    )
    .sort((a, b) => a.ty - b.ty);

  for (const prop of trees) {
    const x = prop.tx * ts;
    const y = prop.ty * ts;
    if (prop.kind === 'tree_green') {
      drawTreeCanopy(ctx, x + ts / 2, y + ts / 2, 30, 'tree_green');
    } else if (prop.kind === 'tree_pink') {
      drawTreeCanopy(ctx, x + ts / 2, y + ts / 2, 29, 'tree_pink');
    } else if (prop.kind === 'tree_courtyard') {
      drawTreeCanopy(ctx, x + ts / 2, y + ts / 2 + 4, 36, 'tree_courtyard');
    }
  }

  return canvas;
}

/**
 * Renders the complete HD-2D Escuela ET7 base map onto an offscreen 2048x1536 canvas.
 * Tree canopies are split to renderET7ForegroundCanvas when includeTreeCanopies is false.
 */
export function renderET7MapCanvas(
  blueprint: MapBlueprint,
  options?: { includeStaticFlag?: boolean; includeTreeCanopies?: boolean }
): HTMLCanvasElement {
  const ts = blueprint.tileSize;
  const canvas = document.createElement('canvas');
  canvas.width = blueprint.cols * ts;
  canvas.height = blueprint.rows * ts;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;

  // 1. Rich HD-2D Floor Tiles
  for (let ty = 0; ty < blueprint.rows; ty++) {
    for (let tx = 0; tx < blueprint.cols; tx++) {
      drawFloorTile(ctx, blueprint.floors[ty][tx], tx, ty, ts, blueprint.walls);
    }
  }

  // 2. Specialized Floor Overlays
  drawSportsCourtOverlay(ctx, blueprint);
  drawSumStageOverlay(ctx, blueprint);
  drawCourtyardGardenBorder(ctx, blueprint);

  // 3. Baked Ambient Occlusion shadows along walls & corners
  for (let ty = 0; ty < blueprint.rows; ty++) {
    for (let tx = 0; tx < blueprint.cols; tx++) {
      drawFloorAmbientOcclusion(ctx, blueprint.walls, tx, ty, ts);
    }
  }

  // 4. Architectural Walls
  for (let ty = 0; ty < blueprint.rows; ty++) {
    for (let tx = 0; tx < blueprint.cols; tx++) {
      if (blueprint.walls[ty][tx]) {
        drawWallTile(ctx, blueprint.walls, tx, ty, ts);
      }
    }
  }

  // 5. Recessed School Windows on walls
  for (const win of blueprint.windows) {
    drawWindowOnWall(ctx, win, ts);
  }

  // 6. Door Frames & Thresholds
  for (const d of blueprint.doors) {
    drawDoorFrame(ctx, d.tx, d.ty, d.orientation, ts);
  }

  // 7. Props sorted top-to-bottom by Y
  const sortedProps = [...blueprint.props].sort((a, b) => a.ty - b.ty);
  const includeCanopies = options?.includeTreeCanopies ?? false;
  for (const prop of sortedProps) {
    drawPropBase(ctx, prop, ts, includeCanopies);
  }

  // 8. Optional static flag
  if (options?.includeStaticFlag) {
    drawArgentineFlag(ctx, blueprint.flagTile.tx, blueprint.flagTile.ty, ts, 0);
  }

  return canvas;
}
