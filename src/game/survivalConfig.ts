import type { Direction } from './types';

export const SCHOOL_LOGO_URL =
  'https://i.ibb.co/4nMGCKVR/transparent-Photoroom.png';

export type GameMode = 'ffa' | 'team3v3' | 'coop';

export type PowerId =
  | 'electricity'
  | 'fireball'
  | 'freeze'
  | 'magic_shield'
  | 'teleport'
  | 'heal'
  | 'invisibility'
  | 'shockwave'
  | 'electric_trap'
  | 'super_speed';

export type AccessoryId =
  | 'none'
  | 'visor'
  | 'cap'
  | 'headphones'
  | 'crown'
  | 'halo';

export interface PowerDefinition {
  id: PowerId;
  name: string;
  shortName: string;
  description: string;
  energyCost: number;
  cooldownSec: number;
  rangePx: number;
  damage: number;
  color: string;
  accent: string;
  unlockLevel: number;
  unlockCoins: number;
  kind: 'projectile' | 'aoe' | 'buff' | 'teleport' | 'trap';
}

export const POWER_CATALOG: PowerDefinition[] = [
  {
    id: 'electricity',
    name: 'Electricidad',
    shortName: 'Rayo',
    description: 'Rayo voltaico rápido que encadena a enemigos cercanos y aturde.',
    energyCost: 18,
    cooldownSec: 1.6,
    rangePx: 270,
    damage: 24,
    color: '#38bdf8',
    accent: '#bae6fd',
    unlockLevel: 1,
    unlockCoins: 0,
    kind: 'projectile',
  },
  {
    id: 'fireball',
    name: 'Bola de Fuego',
    shortName: 'Fuego',
    description: 'Esfera ígnea explosiva que rompe muebles/paredes y daña en área.',
    energyCost: 24,
    cooldownSec: 2.4,
    rangePx: 300,
    damage: 32,
    color: '#f97316',
    accent: '#fde047',
    unlockLevel: 1,
    unlockCoins: 0,
    kind: 'projectile',
  },
  {
    id: 'freeze',
    name: 'Congelamiento',
    shortName: 'Hielo',
    description: 'Lanza criogénica que congela e inmoviliza objetivos por 2.2s.',
    energyCost: 22,
    cooldownSec: 3.4,
    rangePx: 245,
    damage: 18,
    color: '#22d3ee',
    accent: '#ecfeff',
    unlockLevel: 1,
    unlockCoins: 0,
    kind: 'projectile',
  },
  {
    id: 'magic_shield',
    name: 'Escudo Mágico',
    shortName: 'Escudo',
    description: 'Recarga +35 de escudo y genera una barrera reductora de daño.',
    energyCost: 26,
    cooldownSec: 6.5,
    rangePx: 0,
    damage: 0,
    color: '#6366f1',
    accent: '#c7d2fe',
    unlockLevel: 1,
    unlockCoins: 0,
    kind: 'buff',
  },
  {
    id: 'shockwave',
    name: 'Onda Expansiva',
    shortName: 'Onda',
    description: 'Supernova destructiva que arrasa objetos y empuja enemigos.',
    energyCost: 34,
    cooldownSec: 5.2,
    rangePx: 156,
    damage: 36,
    color: '#f43f5e',
    accent: '#fbbf24',
    unlockLevel: 1,
    unlockCoins: 0,
    kind: 'aoe',
  },
  {
    id: 'heal',
    name: 'Curación',
    shortName: 'Curar',
    description: 'Restaura +36 de vida propia y sana a compañeros cercanos.',
    energyCost: 26,
    cooldownSec: 6.8,
    rangePx: 120,
    damage: 0,
    color: '#10b981',
    accent: '#a7f3d0',
    unlockLevel: 1,
    unlockCoins: 0,
    kind: 'buff',
  },
  {
    id: 'super_speed',
    name: 'Súper Velocidad',
    shortName: 'Turbo',
    description: 'Acelera un 65% tu movimiento durante 4.5s con estela eléctrica.',
    energyCost: 20,
    cooldownSec: 7.0,
    rangePx: 0,
    damage: 0,
    color: '#eab308',
    accent: '#fef08a',
    unlockLevel: 1,
    unlockCoins: 0,
    kind: 'buff',
  },
  {
    id: 'teleport',
    name: 'Teletransporte',
    shortName: 'Blink',
    description: 'Salto cuántico instantáneo hacia adelante respetando paredes.',
    energyCost: 20,
    cooldownSec: 4.2,
    rangePx: 148,
    damage: 0,
    color: '#a855f7',
    accent: '#f3e8ff',
    unlockLevel: 2,
    unlockCoins: 40,
    kind: 'teleport',
  },
  {
    id: 'invisibility',
    name: 'Invisibilidad',
    shortName: 'Sigilo',
    description: 'Te vuelve invisible ante enemigos y rivales por 4.5 segundos.',
    energyCost: 24,
    cooldownSec: 8.5,
    rangePx: 0,
    damage: 0,
    color: '#94a3b8',
    accent: '#e2e8f0',
    unlockLevel: 2,
    unlockCoins: 60,
    kind: 'buff',
  },
  {
    id: 'electric_trap',
    name: 'Trampa Eléctrica',
    shortName: 'Trampa',
    description: 'Coloca una mina de alto voltaje que explota y aturde al pisarla.',
    energyCost: 22,
    cooldownSec: 5.0,
    rangePx: 42,
    damage: 34,
    color: '#facc15',
    accent: '#38bdf8',
    unlockLevel: 2,
    unlockCoins: 80,
    kind: 'trap',
  },
];

export const POWER_BY_ID: Record<PowerId, PowerDefinition> = POWER_CATALOG.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<PowerId, PowerDefinition>
);

export interface AccessoryOption {
  id: AccessoryId;
  name: string;
  costCoins: number;
  unlockLevel: number;
  accent: string;
}

export const ACCESSORY_CATALOG: AccessoryOption[] = [
  { id: 'none', name: 'Sin accesorio', costCoins: 0, unlockLevel: 1, accent: '#94a3b8' },
  { id: 'cap', name: 'Gorra ET7', costCoins: 30, unlockLevel: 1, accent: '#38bdf8' },
  { id: 'visor', name: 'Visor Cyber', costCoins: 65, unlockLevel: 2, accent: '#22d3ee' },
  { id: 'headphones', name: 'Auriculares Pro', costCoins: 90, unlockLevel: 2, accent: '#f43f5e' },
  { id: 'halo', name: 'Halo Voltaico', costCoins: 140, unlockLevel: 3, accent: '#facc15' },
  { id: 'crown', name: 'Corona Técnica', costCoins: 200, unlockLevel: 4, accent: '#fbbf24' },
];

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  rewardCoins: number;
}

export const ACHIEVEMENT_CATALOG: AchievementDef[] = [
  {
    id: 'first_blood',
    name: 'Primer Combate',
    description: 'Derrota a tu primer enemigo o rival.',
    rewardCoins: 25,
  },
  {
    id: 'demolition',
    name: 'Demoledor ET7',
    description: 'Destruye 15 objetos o paredes.',
    rewardCoins: 40,
  },
  {
    id: 'treasure_hunter',
    name: 'Buscador de Tesoros',
    description: 'Abre o recolecta 10 cofres y objetos especiales.',
    rewardCoins: 45,
  },
  {
    id: 'boss_slayer',
    name: 'Héroe de la Escuela',
    description: 'Derrota al Jefe Final Director Cyber-X.',
    rewardCoins: 100,
  },
  {
    id: 'champion',
    name: 'Campeón ET7',
    description: 'Gana una partida en cualquier modalidad.',
    rewardCoins: 75,
  },
  {
    id: 'veteran',
    name: 'Técnico Veterano',
    description: 'Alcanza el Nivel 4 de progresión.',
    rewardCoins: 80,
  },
];

export type LootKind =
  | 'coin'
  | 'medkit'
  | 'energy'
  | 'shield'
  | 'key'
  | 'xp_orb'
  | 'temp_power'
  | 'legendary'
  | 'food'
  | 'component'
  | 'scroll';

export interface InventoryItem {
  id: string;
  kind: 'medkit' | 'energy' | 'shield' | 'food' | 'component' | 'scroll' | 'legendary';
  name: string;
  qty: number;
}

export type PlayerStatusFlag =
  | 'alive'
  | 'dead'
  | 'stunned'
  | 'frozen'
  | 'invisible'
  | 'speed'
  | 'shielded';

export interface PlayerSurvivalStats {
  id: string;
  profileId: string;
  name: string;
  colorIndex: number;
  accessory: AccessoryId;
  team: 'none' | 'celeste' | 'rojo';
  x: number;
  y: number;
  z: number;
  dir: Direction;
  moving: boolean;
  running: boolean;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  shield: number;
  maxShield: number;
  level: number;
  xp: number;
  nextLevelXp: number;
  coins: number;
  keys: number;
  score: number;
  kills: number;
  deaths: number;
  objectsBroken: number;
  status: PlayerStatusFlag;
  stunTimer: number;
  freezeTimer: number;
  invisTimer: number;
  speedTimer: number;
  shieldBuffTimer: number;
  respawnTimer: number;
  hurtFlash: number;
  castFlash: number;
  equippedPowers: [PowerId, PowerId];
  powerCooldowns: [number, number];
  basicCooldown: number;
  tempPower: PowerId | null;
  tempPowerTimer: number;
  inventory: InventoryItem[];
}

export type EnemyKind = 'ghost' | 'slime' | 'robot' | 'shadow' | 'boss';

export interface ServerEnemyState {
  id: string;
  kind: EnemyKind;
  name: string;
  x: number;
  y: number;
  dir: Direction;
  hp: number;
  maxHp: number;
  phase: 1 | 2 | 3;
  speed: number;
  damage: number;
  stunTimer: number;
  freezeTimer: number;
  hitFlash: number;
  attackFlash: number;
}

export interface ServerLootState {
  id: string;
  kind: LootKind;
  label: string;
  x: number;
  y: number;
  value: number;
  color: string;
  powerId?: PowerId;
  isChest?: boolean;
}

export interface ServerProjectileState {
  id: string;
  ownerId: string;
  ownerKind: 'player' | 'enemy';
  team: 'none' | 'celeste' | 'rojo';
  kind: 'basic' | 'electricity' | 'fireball' | 'freeze' | 'boss_orb' | 'robot_zap';
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
}

export interface ServerTrapState {
  id: string;
  ownerId: string;
  team: 'none' | 'celeste' | 'rojo';
  x: number;
  y: number;
  radius: number;
}

export interface ServerRubbleState {
  key: string;
  tx: number;
  ty: number;
  w: number;
  h: number;
  kind: 'wall' | 'prop';
  hp: number;
  maxHp: number;
  destroyed: boolean;
  respawnTimer: number;
  maxTimer: number;
}

export interface ServerMissionState {
  id: string;
  title: string;
  description: string;
  kind: 'destroy' | 'chest' | 'visit' | 'computer' | 'defeat' | 'keys' | 'recover';
  progress: number;
  target: number;
  timeLeft: number;
  maxTime: number;
  rewardCoins: number;
  rewardXp: number;
  status: 'active' | 'completed' | 'expired';
  zoneTarget?: string;
}

export interface CapturePointState {
  id: string;
  name: string;
  tx: number;
  ty: number;
  radius: number;
  owner: 'none' | 'celeste' | 'rojo';
  progress: number; // -100 (rojo) .. +100 (celeste)
}

export type WorldEventKind =
  | 'blackout'
  | 'invasion'
  | 'coin_rain'
  | 'legendary_chest'
  | 'overload'
  | 'boss_spawn';

export interface WorldEventState {
  kind: WorldEventKind;
  title: string;
  subtitle: string;
  timeLeft: number;
  maxTime: number;
}

export interface FloatingCombatText {
  id: string;
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface ServerVfxEvent {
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
  radius?: number;
  color?: string;
  label?: string;
}

export interface MatchResultState {
  mode: GameMode;
  winnerTitle: string;
  reason: string;
  restartIn: number;
  standings: {
    id: string;
    name: string;
    team: 'none' | 'celeste' | 'rojo';
    score: number;
    kills: number;
    deaths: number;
    coins: number;
    level: number;
  }[];
}

export interface PersistentProfile {
  profileId: string;
  name: string;
  level: number;
  xp: number;
  coins: number;
  kills: number;
  wins: number;
  matchesPlayed: number;
  enemiesDefeated: number;
  objectsDestroyed: number;
  chestsOpened: number;
  unlockedPowers: PowerId[];
  unlockedAccessories: AccessoryId[];
  equippedPowers: [PowerId, PowerId];
  equippedAccessory: AccessoryId;
  achievements: string[];
  updatedAt: number;
}

export interface ExplorationNodeState {
  id: string;
  tx: number;
  ty: number;
  kind: 'locker' | 'chest' | 'computer' | 'bookshelf_secret' | 'kitchen_med' | 'workshop_parts';
  label: string;
  zoneLabel: string;
  ready: boolean;
  cooldown: number;
}

export interface RoomSnapshotPayload {
  roomId: string;
  mode: GameMode;
  matchTimeLeft: number;
  teamScores: { celeste: number; rojo: number };
  players: PlayerSurvivalStats[];
  enemies: ServerEnemyState[];
  loot: ServerLootState[];
  projectiles: ServerProjectileState[];
  traps: ServerTrapState[];
  rubble: ServerRubbleState[];
  missions: ServerMissionState[];
  capturePoints: CapturePointState[];
  explorationNodes: ExplorationNodeState[];
  activeEvent: WorldEventState | null;
  matchResult: MatchResultState | null;
  vfx: ServerVfxEvent[];
}

export function xpNeededForLevel(level: number): number {
  return Math.floor(100 * Math.pow(1.35, Math.max(0, level - 1)));
}

export function getDefaultUnlockedPowers(): PowerId[] {
  return POWER_CATALOG.filter((p) => p.unlockCoins === 0).map((p) => p.id);
}
