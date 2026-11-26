import type { Direction } from '../types';

export const SPRITE_FRAME_SIZE = 32;
export const SPRITE_COLS = 8; // 0-1 Idle (1 has subtle blink), 2-5 Walk, 6 Run, 7 Jump/Cast
export const SPRITE_ROWS = 4;

export const DIRECTION_ROW: Record<Direction, number> = {
  down: 0,
  up: 1,
  left: 2,
  right: 3,
};

export interface StudentPalette {
  outline: string;
  hairDark: string;
  hairMid: string;
  hairLight: string;
  skin: string;
  skinShade: string;
  cheek: string;
  eye: string;
  eyeWhite: string;
  jacketDark: string;
  jacketMid: string;
  jacketLight: string;
  stripe: string;
  shirtWhite: string;
  bagDark: string;
  bagMid: string;
  bagLight: string;
  bagBuckle: string;
  strap: string;
  pantsDark: string;
  pantsMid: string;
  pantsLight: string;
  shoeWhite: string;
  shoeShade: string;
  shoeAccent: string;
  shoeSole: string;
  hasBackpack: boolean;
}

const BASE_COMMON = {
  outline: '#141720',
  eye: '#171f2e',
  eyeWhite: '#ffffff',
  shirtWhite: '#f4f8fc',
  bagBuckle: '#f0ca59',
  shoeWhite: '#edf2f7',
  shoeShade: '#b8c5d4',
  shoeSole: '#1a1f29',
  cheek: '#e69b8a',
};

export const STUDENT_PALETTES: StudentPalette[] = [
  // 0: Azul ET7
  {
    ...BASE_COMMON,
    hairDark: '#2e1b13',
    hairMid: '#523426',
    hairLight: '#7a523c',
    skin: '#f4caa4',
    skinShade: '#d49d74',
    jacketDark: '#132642',
    jacketMid: '#234675',
    jacketLight: '#3c6cb0',
    stripe: '#6cc4f4',
    bagDark: '#782e14',
    bagMid: '#bf5126',
    bagLight: '#e37342',
    strap: '#662610',
    pantsDark: '#1a202c',
    pantsMid: '#2a3447',
    pantsLight: '#3e4c66',
    shoeAccent: '#2563eb',
    hasBackpack: true,
  },
  // 1: Esmeralda
  {
    ...BASE_COMMON,
    hairDark: '#171514',
    hairMid: '#2e2926',
    hairLight: '#4d4640',
    skin: '#e3b086',
    skinShade: '#bf875c',
    jacketDark: '#0f3d2e',
    jacketMid: '#1b6e52',
    jacketLight: '#2fa17b',
    stripe: '#e2e8f0',
    bagDark: '#262e3d',
    bagMid: '#475569',
    bagLight: '#6e7f96',
    strap: '#334155',
    pantsDark: '#1c2333',
    pantsMid: '#2d3952',
    pantsLight: '#425275',
    shoeAccent: '#10b981',
    hasBackpack: true,
  },
  // 2: Carmesí
  {
    ...BASE_COMMON,
    hairDark: '#664318',
    hairMid: '#9e6f2b',
    hairLight: '#d19d47',
    skin: '#f8d3b4',
    skinShade: '#d9a680',
    jacketDark: '#591724',
    jacketMid: '#99283e',
    jacketLight: '#cc415b',
    stripe: '#fde68a',
    bagDark: '#1e2736',
    bagMid: '#374151',
    bagLight: '#525f73',
    strap: '#1f2937',
    pantsDark: '#212636',
    pantsMid: '#353e57',
    pantsLight: '#4b5778',
    shoeAccent: '#e11d48',
    hasBackpack: true,
  },
  // 3: Celeste Taller
  {
    ...BASE_COMMON,
    hairDark: '#21150f',
    hairMid: '#3d271e',
    hairLight: '#613f30',
    skin: '#cc946a',
    skinShade: '#a66f47',
    jacketDark: '#183f6b',
    jacketMid: '#2b67ab',
    jacketLight: '#478bd6',
    stripe: '#bae6fd',
    bagDark: '#573619',
    bagMid: '#8f5b2b',
    bagLight: '#bd7c40',
    strap: '#573619',
    pantsDark: '#191e29',
    pantsMid: '#2c3445',
    pantsLight: '#424d63',
    shoeAccent: '#38bdf8',
    hasBackpack: true,
  },
  // 4: Ámbar Dorado
  {
    ...BASE_COMMON,
    hairDark: '#542014',
    hairMid: '#8c3b24',
    hairLight: '#bf5939',
    skin: '#f7cfb2',
    skinShade: '#d6a381',
    jacketDark: '#75460f',
    jacketMid: '#bd761c',
    jacketLight: '#e69b32',
    stripe: '#fef3c7',
    bagDark: '#1a382f',
    bagMid: '#2f6152',
    bagLight: '#468a75',
    strap: '#1a382f',
    pantsDark: '#1c222e',
    pantsMid: '#2e384a',
    pantsLight: '#44526b',
    shoeAccent: '#f59e0b',
    hasBackpack: true,
  },
  // 5: Soccer Celeste
  {
    ...BASE_COMMON,
    hairDark: '#1f1712',
    hairMid: '#382a21',
    hairLight: '#594436',
    skin: '#edbca0',
    skinShade: '#c99369',
    jacketDark: '#2372b0',
    jacketMid: '#48a4e3',
    jacketLight: '#82c8fa',
    stripe: '#ffffff',
    bagDark: '#1e293b',
    bagMid: '#334155',
    bagLight: '#475569',
    strap: '#1e293b',
    pantsDark: '#141924',
    pantsMid: '#202a3b',
    pantsLight: '#33425c',
    shoeAccent: '#38bdf8',
    hasBackpack: false,
  },
  // 6: Soccer Rojo
  {
    ...BASE_COMMON,
    hairDark: '#452d15',
    hairMid: '#704c25',
    hairLight: '#9e703c',
    skin: '#dba279',
    skinShade: '#b87d56',
    jacketDark: '#821818',
    jacketMid: '#cc2d2d',
    jacketLight: '#f05454',
    stripe: '#f8fafc',
    bagDark: '#1e293b',
    bagMid: '#334155',
    bagLight: '#475569',
    strap: '#1e293b',
    pantsDark: '#191e29',
    pantsMid: '#293242',
    pantsLight: '#3e4b63',
    shoeAccent: '#ef4444',
    hasBackpack: false,
  },
  // 7: Violeta
  {
    ...BASE_COMMON,
    hairDark: '#12141d',
    hairMid: '#262b3d',
    hairLight: '#424963',
    skin: '#f2c7a4',
    skinShade: '#d19b73',
    jacketDark: '#3c1f57',
    jacketMid: '#673991',
    jacketLight: '#8d54bf',
    stripe: '#e9d5ff',
    bagDark: '#6b2a19',
    bagMid: '#a8472c',
    bagLight: '#d16443',
    strap: '#6b2a19',
    pantsDark: '#1b202c',
    pantsMid: '#2c3447',
    pantsLight: '#404c66',
    shoeAccent: '#a855f7',
    hasBackpack: true,
  },
  // 8: Preceptor / Docente
  {
    ...BASE_COMMON,
    hairDark: '#474c57',
    hairMid: '#6d7382',
    hairLight: '#989fb0',
    skin: '#edc19c',
    skinShade: '#cc9972',
    jacketDark: '#232a36',
    jacketMid: '#3b4657',
    jacketLight: '#56667d',
    stripe: '#cbd5e1',
    bagDark: '#3b2416',
    bagMid: '#593722',
    bagLight: '#754b30',
    strap: '#3b2416',
    pantsDark: '#181c26',
    pantsMid: '#262d3b',
    pantsLight: '#394357',
    shoeAccent: '#64748b',
    hasBackpack: false,
  },
];

export const PLAYABLE_COLOR_OPTIONS = [
  {
    index: 0,
    name: 'Azul ET7',
    hex: '#234675',
    accent: '#6cc4f4',
    paletteIndex: 0,
  },
  {
    index: 1,
    name: 'Esmeralda',
    hex: '#1b6e52',
    accent: '#10b981',
    paletteIndex: 1,
  },
  {
    index: 2,
    name: 'Carmesí',
    hex: '#99283e',
    accent: '#fb7185',
    paletteIndex: 2,
  },
  {
    index: 3,
    name: 'Celeste Taller',
    hex: '#2b67ab',
    accent: '#38bdf8',
    paletteIndex: 3,
  },
  {
    index: 4,
    name: 'Ámbar Dorado',
    hex: '#bd761c',
    accent: '#fbbf24',
    paletteIndex: 4,
  },
  {
    index: 5,
    name: 'Violeta',
    hex: '#673991',
    accent: '#c084fc',
    paletteIndex: 7,
  },
];

function px(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(ox + x, oy + y, w, h);
}

function drawFrontFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  col: number,
  p: StudentPalette
) {
  const isIdle2 = col === 1;
  const isStepL = col === 2;
  const isStepR = col === 4;
  const isPass = col === 3 || col === 5;
  const isRun = col === 6;
  const isAction = col === 7; // Jump / Interact / Power Cast

  const headBob = isIdle2 ? 1 : isPass || isRun ? -1 : isAction ? -2 : 0;
  const bodyBob = isIdle2 ? 1 : isPass || isRun ? -1 : isAction ? -1 : 0;

  // Backpack edges peeking out from shoulders
  if (p.hasBackpack) {
    px(ctx, ox, oy + bodyBob, 8, 14, 2, 7, p.outline);
    px(ctx, ox, oy + bodyBob, 9, 15, 1, 5, p.bagMid);
    px(ctx, ox, oy + bodyBob, 22, 14, 2, 7, p.outline);
    px(ctx, ox, oy + bodyBob, 22, 15, 1, 5, p.bagMid);
  }

  // Legs & sneakers
  const leftLegY = isAction ? 20 : isRun ? 20 : isStepL ? 22 : isStepR ? 21 : 22;
  const leftLegH = isAction ? 5 : isRun ? 6 : isStepL ? 6 : isStepR ? 4 : 5;
  const rightLegY = isAction ? 21 : isRun ? 22 : isStepR ? 22 : isStepL ? 21 : 22;
  const rightLegH = isAction ? 4 : isRun ? 6 : isStepR ? 6 : isStepL ? 4 : 5;

  // Left leg
  px(ctx, ox, oy, 11, leftLegY, 4, leftLegH, p.outline);
  px(ctx, ox, oy, 12, leftLegY, 2, leftLegH - 1, p.pantsMid);
  if (isStepL || isRun) px(ctx, ox, oy, 12, leftLegY, 2, 2, p.pantsLight);
  const lShoeY = leftLegY + leftLegH - 2;
  px(ctx, ox, oy, 10, lShoeY, 5, 3, p.outline);
  px(ctx, ox, oy, 11, lShoeY, 3, 2, p.shoeWhite);
  px(ctx, ox, oy, 11, lShoeY + 1, 2, 1, p.shoeAccent);
  px(ctx, ox, oy, 11, lShoeY + 2, 3, 1, p.shoeSole);

  // Right leg
  px(ctx, ox, oy, 17, rightLegY, 4, rightLegH, p.outline);
  px(ctx, ox, oy, 18, rightLegY, 2, rightLegH - 1, p.pantsMid);
  if (isStepR || isRun) px(ctx, ox, oy, 18, rightLegY, 2, 2, p.pantsLight);
  const rShoeY = rightLegY + rightLegH - 2;
  px(ctx, ox, oy, 17, rShoeY, 5, 3, p.outline);
  px(ctx, ox, oy, 18, rShoeY, 3, 2, p.shoeWhite);
  px(ctx, ox, oy, 19, rShoeY + 1, 2, 1, p.shoeAccent);
  px(ctx, ox, oy, 18, rShoeY + 2, 3, 1, p.shoeSole);

  // Waist / belt
  px(ctx, ox, oy + bodyBob, 11, 21, 10, 2, p.outline);
  px(ctx, ox, oy + bodyBob, 12, 21, 8, 1, p.pantsDark);

  // Jacket torso with crisp shading & collar
  px(ctx, ox, oy + bodyBob, 10, 14, 12, 8, p.outline);
  px(ctx, ox, oy + bodyBob, 11, 15, 10, 6, p.jacketMid);
  px(ctx, ox, oy + bodyBob, 11, 15, 10, 1, p.jacketLight);
  px(ctx, ox, oy + bodyBob, 11, 20, 10, 1, p.jacketDark);
  px(ctx, ox, oy + bodyBob, 14, 14, 4, 2, p.shirtWhite);
  px(ctx, ox, oy + bodyBob, 15, 16, 2, 5, p.jacketDark);
  px(ctx, ox, oy + bodyBob, 11, 18, 4, 1, p.stripe);
  px(ctx, ox, oy + bodyBob, 17, 18, 4, 1, p.stripe);

  if (p.hasBackpack) {
    px(ctx, ox, oy + bodyBob, 11, 15, 2, 5, p.strap);
    px(ctx, ox, oy + bodyBob, 19, 15, 2, 5, p.strap);
    px(ctx, ox, oy + bodyBob, 11, 19, 2, 1, p.bagBuckle);
    px(ctx, ox, oy + bodyBob, 19, 19, 2, 1, p.bagBuckle);
  }

  // Arms (raised in Action/Jump pose, pumping in Run pose)
  if (isAction) {
    px(ctx, ox, oy + bodyBob, 7, 12, 3, 5, p.outline);
    px(ctx, ox, oy + bodyBob, 8, 13, 2, 3, p.jacketLight);
    px(ctx, ox, oy + bodyBob, 8, 12, 2, 1, p.skin);

    px(ctx, ox, oy + bodyBob, 22, 12, 3, 5, p.outline);
    px(ctx, ox, oy + bodyBob, 22, 13, 2, 3, p.jacketLight);
    px(ctx, ox, oy + bodyBob, 22, 12, 2, 1, p.skin);
  } else {
    const leftArmY =
      15 + bodyBob + (isRun ? -2 : isStepR ? -1 : isStepL ? 1 : 0);
    const rightArmY =
      15 + bodyBob + (isRun ? 1 : isStepL ? -1 : isStepR ? 1 : 0);

    px(ctx, ox, oy, 8, leftArmY, 3, 6, p.outline);
    px(ctx, ox, oy, 9, leftArmY + 1, 2, 3, p.jacketMid);
    px(ctx, ox, oy, 9, leftArmY + 3, 2, 1, p.jacketLight);
    px(ctx, ox, oy, 9, leftArmY + 4, 2, 1, p.skin);

    px(ctx, ox, oy, 21, rightArmY, 3, 6, p.outline);
    px(ctx, ox, oy, 21, rightArmY + 1, 2, 3, p.jacketMid);
    px(ctx, ox, oy, 21, rightArmY + 3, 2, 1, p.jacketLight);
    px(ctx, ox, oy, 21, rightArmY + 4, 2, 1, p.skin);
  }

  // Head with rich warm shading
  px(ctx, ox, oy + headBob, 10, 3, 12, 11, p.outline);
  px(ctx, ox, oy + headBob, 9, 5, 14, 7, p.outline);
  px(ctx, ox, oy + headBob, 11, 7, 10, 6, p.skin);
  px(ctx, ox, oy + headBob, 10, 8, 12, 4, p.skin);
  px(ctx, ox, oy + headBob, 11, 12, 10, 1, p.skinShade);
  // Subtle warm cheeks
  px(ctx, ox, oy + headBob, 11, 11, 2, 1, p.cheek);
  px(ctx, ox, oy + headBob, 19, 11, 2, 1, p.cheek);

  // Expressive eyes (idle frame 1 blinks gently!)
  if (isIdle2) {
    px(ctx, ox, oy + headBob, 12, 10, 2, 1, p.eye);
    px(ctx, ox, oy + headBob, 18, 10, 2, 1, p.eye);
  } else {
    px(ctx, ox, oy + headBob, 12, 9, 2, 2, p.eye);
    px(ctx, ox, oy + headBob, 18, 9, 2, 2, p.eye);
    px(ctx, ox, oy + headBob, 12, 9, 1, 1, p.eyeWhite);
    px(ctx, ox, oy + headBob, 18, 9, 1, 1, p.eyeWhite);
  }

  // Layered hair with sunlit crown highlight & locks
  px(ctx, ox, oy + headBob, 11, 4, 10, 4, p.hairMid);
  px(ctx, ox, oy + headBob, 10, 5, 12, 3, p.hairMid);
  px(ctx, ox, oy + headBob, 10, 7, 2, 2, p.hairDark);
  px(ctx, ox, oy + headBob, 20, 7, 2, 2, p.hairDark);
  px(ctx, ox, oy + headBob, 12, 4, 7, 1, p.hairLight);
  px(ctx, ox, oy + headBob, 13, 5, 5, 1, p.hairLight);
  px(ctx, ox, oy + headBob, 13, 7, 2, 1, p.hairDark);
  px(ctx, ox, oy + headBob, 17, 7, 2, 1, p.hairDark);
}

function drawBackFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  col: number,
  p: StudentPalette
) {
  const isIdle2 = col === 1;
  const isStepL = col === 2;
  const isStepR = col === 4;
  const isPass = col === 3 || col === 5;
  const isRun = col === 6;
  const isAction = col === 7;

  const headBob = isIdle2 ? 1 : isPass || isRun ? -1 : isAction ? -2 : 0;
  const bodyBob = isIdle2 ? 1 : isPass || isRun ? -1 : isAction ? -1 : 0;

  const leftLegY = isAction ? 20 : isRun ? 20 : isStepL ? 21 : isStepR ? 22 : 22;
  const leftLegH = isAction ? 4 : isRun ? 6 : isStepL ? 4 : isStepR ? 6 : 5;
  const rightLegY = isAction ? 21 : isRun ? 22 : isStepR ? 21 : isStepL ? 22 : 22;
  const rightLegH = isAction ? 4 : isRun ? 6 : isStepR ? 4 : isStepL ? 6 : 5;

  px(ctx, ox, oy, 11, leftLegY, 4, leftLegH, p.outline);
  px(ctx, ox, oy, 12, leftLegY, 2, leftLegH - 1, p.pantsMid);
  const lShoeY = leftLegY + leftLegH - 2;
  px(ctx, ox, oy, 10, lShoeY, 5, 3, p.outline);
  px(ctx, ox, oy, 11, lShoeY, 3, 2, p.shoeShade);
  px(ctx, ox, oy, 11, lShoeY + 2, 3, 1, p.shoeSole);

  px(ctx, ox, oy, 17, rightLegY, 4, rightLegH, p.outline);
  px(ctx, ox, oy, 18, rightLegY, 2, rightLegH - 1, p.pantsMid);
  const rShoeY = rightLegY + rightLegH - 2;
  px(ctx, ox, oy, 17, rShoeY, 5, 3, p.outline);
  px(ctx, ox, oy, 18, rShoeY, 3, 2, p.shoeShade);
  px(ctx, ox, oy, 18, rShoeY + 2, 3, 1, p.shoeSole);

  px(ctx, ox, oy + bodyBob, 11, 21, 10, 2, p.outline);
  px(ctx, ox, oy + bodyBob, 12, 21, 8, 1, p.pantsDark);

  if (isAction) {
    px(ctx, ox, oy + bodyBob, 7, 12, 3, 5, p.outline);
    px(ctx, ox, oy + bodyBob, 8, 13, 2, 3, p.jacketMid);
    px(ctx, ox, oy + bodyBob, 22, 12, 3, 5, p.outline);
    px(ctx, ox, oy + bodyBob, 22, 13, 2, 3, p.jacketMid);
  } else {
    const leftArmY =
      15 + bodyBob + (isRun ? -2 : isStepR ? -1 : isStepL ? 1 : 0);
    const rightArmY =
      15 + bodyBob + (isRun ? 1 : isStepL ? -1 : isStepR ? 1 : 0);

    px(ctx, ox, oy, 8, leftArmY, 3, 6, p.outline);
    px(ctx, ox, oy, 9, leftArmY + 1, 2, 3, p.jacketMid);
    px(ctx, ox, oy, 9, leftArmY + 4, 2, 1, p.skinShade);

    px(ctx, ox, oy, 21, rightArmY, 3, 6, p.outline);
    px(ctx, ox, oy, 21, rightArmY + 1, 2, 3, p.jacketMid);
    px(ctx, ox, oy, 21, rightArmY + 4, 2, 1, p.skinShade);
  }

  px(ctx, ox, oy + bodyBob, 10, 14, 12, 8, p.outline);
  px(ctx, ox, oy + bodyBob, 11, 15, 10, 6, p.jacketMid);
  px(ctx, ox, oy + bodyBob, 11, 18, 10, 1, p.stripe);

  if (p.hasBackpack) {
    px(ctx, ox, oy + bodyBob, 10, 14, 12, 8, p.outline);
    px(ctx, ox, oy + bodyBob, 11, 15, 10, 6, p.bagMid);
    px(ctx, ox, oy + bodyBob, 12, 15, 8, 2, p.bagLight);
    px(ctx, ox, oy + bodyBob, 12, 18, 8, 2, p.bagDark);
    px(ctx, ox, oy + bodyBob, 13, 18, 6, 1, p.bagMid);
    px(ctx, ox, oy + bodyBob, 14, 13, 4, 1, p.outline);
    px(ctx, ox, oy + bodyBob, 13, 17, 2, 1, p.bagBuckle);
    px(ctx, ox, oy + bodyBob, 17, 17, 2, 1, p.bagBuckle);
  }

  // Head back
  px(ctx, ox, oy + headBob, 10, 3, 12, 11, p.outline);
  px(ctx, ox, oy + headBob, 9, 5, 14, 7, p.outline);
  px(ctx, ox, oy + headBob, 10, 5, 12, 8, p.hairMid);
  px(ctx, ox, oy + headBob, 11, 4, 10, 8, p.hairMid);
  px(ctx, ox, oy + headBob, 12, 4, 8, 2, p.hairLight);
  px(ctx, ox, oy + headBob, 11, 11, 10, 2, p.hairDark);
  px(ctx, ox, oy + headBob, 9, 9, 1, 2, p.skinShade);
  px(ctx, ox, oy + headBob, 22, 9, 1, 2, p.skinShade);
  px(ctx, ox, oy + headBob, 13, 13, 6, 1, p.skinShade);
}

function drawSideFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  col: number,
  facingRight: boolean,
  p: StudentPalette
) {
  const isIdle2 = col === 1;
  const isStepA = col === 2;
  const isStepB = col === 4;
  const isPass = col === 3 || col === 5;
  const isRun = col === 6;
  const isAction = col === 7;

  const headBob = isIdle2 ? 1 : isPass || isRun ? -1 : isAction ? -2 : 0;
  const bodyBob = isIdle2 ? 1 : isPass || isRun ? -1 : isAction ? -1 : 0;
  const leanX = isRun ? 1 : 0;

  ctx.save();
  if (!facingRight) {
    ctx.translate(ox + SPRITE_FRAME_SIZE, oy);
    ctx.scale(-1, 1);
    ox = 0;
    oy = 0;
  }

  const backLegX = isRun ? 9 : isAction ? 10 : isStepA ? 11 : isStepB ? 16 : 13;
  const frontLegX = isRun ? 18 : isAction ? 17 : isStepA ? 17 : isStepB ? 11 : 15;
  const backLegY = isRun || isAction ? 21 : isStepA ? 22 : isStepB ? 21 : 22;
  const frontLegY = isRun || isAction ? 21 : isStepB ? 22 : isStepA ? 21 : 22;

  px(ctx, ox, oy, backLegX, backLegY, 4, 5, p.outline);
  px(ctx, ox, oy, backLegX + 1, backLegY, 2, 4, p.pantsDark);
  px(ctx, ox, oy, backLegX, backLegY + 4, 6, 3, p.outline);
  px(ctx, ox, oy, backLegX + 1, backLegY + 4, 4, 2, p.shoeShade);
  px(ctx, ox, oy, backLegX + 1, backLegY + 6, 4, 1, p.shoeSole);

  px(ctx, ox, oy, frontLegX, frontLegY, 4, 5, p.outline);
  px(ctx, ox, oy, frontLegX + 1, frontLegY, 2, 4, p.pantsMid);
  px(ctx, ox, oy, frontLegX, frontLegY + 4, 6, 3, p.outline);
  px(ctx, ox, oy, frontLegX + 1, frontLegY + 4, 4, 2, p.shoeWhite);
  px(ctx, ox, oy, frontLegX + 3, frontLegY + 5, 2, 1, p.shoeAccent);
  px(ctx, ox, oy, frontLegX + 1, frontLegY + 6, 4, 1, p.shoeSole);

  if (p.hasBackpack) {
    px(ctx, ox + leanX, oy + bodyBob, 8, 14, 6, 8, p.outline);
    px(ctx, ox + leanX, oy + bodyBob, 9, 15, 4, 6, p.bagMid);
    px(ctx, ox + leanX, oy + bodyBob, 9, 15, 3, 2, p.bagLight);
    px(ctx, ox + leanX, oy + bodyBob, 9, 18, 3, 2, p.bagDark);
    px(ctx, ox + leanX, oy + bodyBob, 10, 17, 2, 1, p.bagBuckle);
  }

  px(ctx, ox + leanX, oy + bodyBob, 12, 14, 9, 8, p.outline);
  px(ctx, ox + leanX, oy + bodyBob, 13, 15, 7, 6, p.jacketMid);
  px(ctx, ox + leanX, oy + bodyBob, 14, 15, 5, 1, p.jacketLight);
  px(ctx, ox + leanX, oy + bodyBob, 18, 14, 2, 2, p.shirtWhite);
  px(ctx, ox + leanX, oy + bodyBob, 13, 18, 7, 1, p.stripe);
  if (p.hasBackpack) {
    px(ctx, ox + leanX, oy + bodyBob, 13, 15, 2, 5, p.strap);
  }

  // Forward thrust arm in Jump/Cast or athletic swing in Run
  if (isAction) {
    px(ctx, ox + leanX, oy + bodyBob, 18, 14, 6, 4, p.outline);
    px(ctx, ox + leanX, oy + bodyBob, 19, 15, 3, 2, p.jacketLight);
    px(ctx, ox + leanX, oy + bodyBob, 22, 15, 2, 2, p.skin);
  } else {
    const armOffset = isRun ? 3 : isStepA ? -2 : isStepB ? 2 : 0;
    px(ctx, ox + leanX, oy + bodyBob, 14 + armOffset, 15, 4, 6, p.outline);
    px(ctx, ox + leanX, oy + bodyBob, 15 + armOffset, 16, 2, 3, p.jacketLight);
    px(ctx, ox + leanX, oy + bodyBob, 15 + armOffset, 19, 2, 1, p.skin);
  }

  // Head
  px(ctx, ox + leanX, oy + headBob, 10, 3, 12, 11, p.outline);
  px(ctx, ox + leanX, oy + headBob, 9, 5, 13, 7, p.outline);
  px(ctx, ox + leanX, oy + headBob, 15, 7, 6, 6, p.skin);
  px(ctx, ox + leanX, oy + headBob, 16, 12, 5, 1, p.skinShade);
  px(ctx, ox + leanX, oy + headBob, 17, 11, 2, 1, p.cheek);

  if (isIdle2) {
    px(ctx, ox + leanX, oy + headBob, 18, 10, 2, 1, p.eye);
  } else {
    px(ctx, ox + leanX, oy + headBob, 18, 9, 2, 2, p.eye);
    px(ctx, ox + leanX, oy + headBob, 19, 9, 1, 1, p.eyeWhite);
  }

  px(ctx, ox + leanX, oy + headBob, 10, 4, 11, 4, p.hairMid);
  px(ctx, ox + leanX, oy + headBob, 10, 5, 6, 7, p.hairMid);
  px(ctx, ox + leanX, oy + headBob, 11, 4, 8, 2, p.hairLight);
  px(ctx, ox + leanX, oy + headBob, 10, 10, 5, 2, p.hairDark);
  px(ctx, ox + leanX, oy + headBob, 15, 7, 1, 3, p.hairDark);
  px(ctx, ox + leanX, oy + headBob, 14, 9, 2, 2, p.skinShade);

  ctx.restore();
}

const cachedVariantSheets = new Map<number, HTMLCanvasElement>();

/**
 * Generates (or returns cached) 256x128 (8 cols x 4 rows) HD-2D student sprite sheet.
 * Col 0-1: Idle (+ blink), Col 2-5: Walk, Col 6: Run stride, Col 7: Jump / Cast pose.
 */
export function getStudentSpriteSheet(variant = 0): HTMLCanvasElement {
  const safeVariant =
    ((variant % STUDENT_PALETTES.length) + STUDENT_PALETTES.length) %
    STUDENT_PALETTES.length;
  const existing = cachedVariantSheets.get(safeVariant);
  if (existing) return existing;

  const palette = STUDENT_PALETTES[safeVariant];
  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_COLS * SPRITE_FRAME_SIZE;
  canvas.height = SPRITE_ROWS * SPRITE_FRAME_SIZE;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let col = 0; col < SPRITE_COLS; col++) {
    const ox = col * SPRITE_FRAME_SIZE;
    drawFrontFrame(ctx, ox, 0 * SPRITE_FRAME_SIZE, col, palette);
    drawBackFrame(ctx, ox, 1 * SPRITE_FRAME_SIZE, col, palette);
    drawSideFrame(ctx, ox, 2 * SPRITE_FRAME_SIZE, col, false, palette);
    drawSideFrame(ctx, ox, 3 * SPRITE_FRAME_SIZE, col, true, palette);
  }

  cachedVariantSheets.set(safeVariant, canvas);
  return canvas;
}
