import type { WebSocket } from 'ws';
import { buildET7Blueprint } from '../game/mapBlueprint';
import type { Direction, MapBlueprint, MapProp } from '../game/types';
import {
  POWER_BY_ID,
  POWER_CATALOG,
  xpNeededForLevel,
  type AccessoryId,
  type CapturePointState,
  type EnemyKind,
  type ExplorationNodeState,
  type GameMode,
  type LootKind,
  type MatchResultState,
  type PlayerSurvivalStats,
  type PowerId,
  type RoomSnapshotPayload,
  type ServerEnemyState,
  type ServerLootState,
  type ServerMissionState,
  type ServerProjectileState,
  type ServerRubbleState,
  type ServerTrapState,
  type ServerVfxEvent,
  type WorldEventKind,
  type WorldEventState,
} from '../game/survivalConfig';
import type { ProfileStore } from './profileStore';

const BLUEPRINT: MapBlueprint = buildET7Blueprint();
const TS = BLUEPRINT.tileSize;
const WORLD_W = BLUEPRINT.cols * TS;
const WORLD_H = BLUEPRINT.rows * TS;
const REGEN_SECONDS = 10;
const MATCH_DURATION_SEC = 180;

// Fast lookup of destructible props by tile coordinates
const PROP_BY_TILE = new Map<string, MapProp>();
for (const prop of BLUEPRINT.props) {
  if (prop.kind === 'flagpole') continue;
  const w = prop.w ?? 1;
  const h = prop.h ?? 1;
  for (let dy = 0; dy < h; dy++) {
    for (let dx = 0; dx < w; dx++) {
      PROP_BY_TILE.set(`${prop.tx + dx},${prop.ty + dy}`, prop);
    }
  }
}

const SPAWN_POINTS: { tx: number; ty: number; team?: 'celeste' | 'rojo' }[] = [
  { tx: 43, ty: 38, team: 'celeste' },
  { tx: 22, ty: 28, team: 'celeste' },
  { tx: 29, ty: 24, team: 'celeste' },
  { tx: 37, ty: 24, team: 'rojo' },
  { tx: 43, ty: 18, team: 'rojo' },
  { tx: 22, ty: 35, team: 'rojo' },
];

const ENEMY_SPAWN_SPOTS: { tx: number; ty: number; kind: EnemyKind }[] = [
  { tx: 16, ty: 14, kind: 'ghost' }, // SUM
  { tx: 33, ty: 24, kind: 'slime' }, // Courtyard north
  { tx: 33, ty: 33, kind: 'slime' }, // Courtyard south
  { tx: 14, ty: 26, kind: 'robot' }, // Lab 1
  { tx: 48, ty: 29, kind: 'robot' }, // Taller Este
  { tx: 28, ty: 36, kind: 'shadow' }, // South corridor
  { tx: 36, ty: 6, kind: 'shadow' }, // Sports court
  { tx: 48, ty: 24, kind: 'ghost' }, // Biblioteca
];

function dirToVec(dir: Direction): [number, number] {
  if (dir === 'up') return [0, -1];
  if (dir === 'down') return [0, 1];
  if (dir === 'left') return [-1, 0];
  return [1, 0];
}

function propResistance(kind: MapProp['kind']): number {
  if (
    kind === 'locker_bank' ||
    kind === 'workshop_machine' ||
    kind === 'fridge' ||
    kind === 'fence_pillar'
  ) {
    return 55;
  }
  if (kind === 'potted_plant' || kind === 'bush_flower' || kind === 'hedge') {
    return 20;
  }
  return 35;
}

interface InternalPlayer extends PlayerSurvivalStats {
  knockVx: number;
  knockVy: number;
  visitedZones: Set<string>;
}

interface InternalEnemy extends ServerEnemyState {
  homeX: number;
  homeY: number;
  patrolAngle: number;
  attackCooldown: number;
  specialCooldown: number;
  knockVx: number;
  knockVy: number;
}

interface InternalProjectile extends ServerProjectileState {
  damage: number;
  life: number;
  maxRange: number;
  traveled: number;
  hitIds: Set<string>;
}

interface InternalTrap extends ServerTrapState {
  expiresAt: number;
}

export class SurvivalRoomEngine {
  public readonly id: string;
  public mode: GameMode = 'coop';
  public matchTimeLeft = MATCH_DURATION_SEC;
  public teamScores = { celeste: 0, rojo: 0 };
  public players = new Map<string, InternalPlayer>();
  public clients = new Map<string, WebSocket>();

  private enemies = new Map<string, InternalEnemy>();
  private loot = new Map<string, ServerLootState>();
  private projectiles = new Map<string, InternalProjectile>();
  private traps = new Map<string, InternalTrap>();
  private rubble = new Map<string, ServerRubbleState>();
  private brokenTiles = new Set<string>();
  private missions: ServerMissionState[] = [];
  private capturePoints: CapturePointState[] = [];
  private explorationNodes: ExplorationNodeState[] = [];
  private activeEvent: WorldEventState | null = null;
  private matchResult: MatchResultState | null = null;
  private pendingVfx: ServerVfxEvent[] = [];

  private nextEventTimer = 32;
  private enemySpawnTimer = 5;
  private seq = 0;
  private profileStore: ProfileStore;

  constructor(roomId: string, profileStore: ProfileStore) {
    this.id = roomId;
    this.profileStore = profileStore;
    this.resetWorldForMode(this.mode);
  }

  private nextId(prefix: string): string {
    this.seq += 1;
    return `${prefix}_${this.seq}`;
  }

  private pushVfx(ev: Omit<ServerVfxEvent, 'id'>) {
    this.pendingVfx.push({ id: this.nextId('vfx'), ...ev });
    if (this.pendingVfx.length > 48) {
      this.pendingVfx.shift();
    }
  }

  public isWallBlocked(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= BLUEPRINT.cols || ty >= BLUEPRINT.rows) {
      return true;
    }
    if (this.brokenTiles.has(`${tx},${ty}`)) return false;
    return BLUEPRINT.walls[ty][tx];
  }

  public isTileSolid(tx: number, ty: number): boolean {
    if (tx < 0 || ty < 0 || tx >= BLUEPRINT.cols || ty >= BLUEPRINT.rows) {
      return true;
    }
    if (this.brokenTiles.has(`${tx},${ty}`)) return false;
    return BLUEPRINT.collision[ty][tx];
  }

  /**
   * Server-side line-of-sight check ensuring attacks cannot hit through solid unbroken walls.
   */
  public hasLineOfSight(x1: number, y1: number, x2: number, y2: number): boolean {
    const dist = Math.hypot(x2 - x1, y2 - y1);
    const steps = Math.max(1, Math.ceil(dist / 12));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = x1 + (x2 - x1) * t;
      const sy = y1 + (y2 - y1) * t;
      const tx = Math.floor(sx / TS);
      const ty = Math.floor(sy / TS);
      if (this.isWallBlocked(tx, ty)) {
        return false;
      }
    }
    return true;
  }

  public setMode(newMode: GameMode) {
    if (!['ffa', 'team3v3', 'coop'].includes(newMode)) return;
    this.mode = newMode;
    this.resetWorldForMode(newMode);
    this.broadcastSystemNotice(
      `Modo cambiado a ${
        newMode === 'ffa'
          ? 'Todos contra Todos'
          : newMode === 'team3v3'
          ? 'Equipos 3 vs 3'
          : 'Cooperativo vs Jefe Final'
      }`
    );
  }

  public resetWorldForMode(mode: GameMode) {
    this.mode = mode;
    this.matchTimeLeft = MATCH_DURATION_SEC;
    this.teamScores = { celeste: 0, rojo: 0 };
    this.enemies.clear();
    this.loot.clear();
    this.projectiles.clear();
    this.traps.clear();
    this.rubble.clear();
    this.brokenTiles.clear();
    this.activeEvent = null;
    this.matchResult = null;
    this.nextEventTimer = 35;

    // Assign teams & reset live match combat stats (persistent profile stays untouched!)
    let idx = 0;
    this.players.forEach((p) => {
      const team: 'none' | 'celeste' | 'rojo' =
        mode === 'team3v3' ? (idx % 2 === 0 ? 'celeste' : 'rojo') : 'none';
      const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
      p.team = team;
      p.x = sp.tx * TS + TS / 2;
      p.y = sp.ty * TS + TS / 2;
      p.z = 0;
      p.hp = p.maxHp;
      p.energy = p.maxEnergy;
      p.shield = p.maxShield;
      p.score = 0;
      p.kills = 0;
      p.deaths = 0;
      p.status = 'alive';
      p.stunTimer = 0;
      p.freezeTimer = 0;
      p.invisTimer = 0;
      p.speedTimer = 0;
      p.shieldBuffTimer = 0;
      p.respawnTimer = 0;
      p.knockVx = 0;
      p.knockVy = 0;
      idx += 1;
    });

    // Capture points for 3v3 mode
    this.capturePoints =
      mode === 'team3v3'
        ? [
            {
              id: 'cp_courtyard',
              name: 'Patio Central',
              tx: 33,
              ty: 24,
              radius: 56,
              owner: 'none',
              progress: 0,
            },
            {
              id: 'cp_sum',
              name: 'SUM',
              tx: 16,
              ty: 13,
              radius: 56,
              owner: 'none',
              progress: 0,
            },
            {
              id: 'cp_court',
              name: 'Cancha Exterior',
              tx: 36,
              ty: 6,
              radius: 60,
              owner: 'none',
              progress: 0,
            },
          ]
        : [];

    // Environment-specific exploration nodes across all 6 school zones
    this.explorationNodes = [
      {
        id: 'exp_locker_n',
        tx: 26,
        ty: 21,
        kind: 'locker',
        label: 'Casilleros del Pasillo',
        zoneLabel: 'Pasillos',
        ready: true,
        cooldown: 0,
      },
      {
        id: 'exp_chest_corridor',
        tx: 22,
        ty: 34,
        kind: 'chest',
        label: 'Cofre de Mochilas',
        zoneLabel: 'Pasillos',
        ready: true,
        cooldown: 0,
      },
      {
        id: 'exp_aula_n',
        tx: 33,
        ty: 17,
        kind: 'chest',
        label: 'Escritorio Oculto',
        zoneLabel: 'Aulas',
        ready: true,
        cooldown: 0,
      },
      {
        id: 'exp_pc_lab1',
        tx: 14,
        ty: 26,
        kind: 'computer',
        label: 'Servidor Informática I',
        zoneLabel: 'Informática',
        ready: true,
        cooldown: 0,
      },
      {
        id: 'exp_pc_lab2',
        tx: 14,
        ty: 32,
        kind: 'computer',
        label: 'Terminal de Redes II',
        zoneLabel: 'Informática',
        ready: true,
        cooldown: 0,
      },
      {
        id: 'exp_library_secret',
        tx: 48,
        ty: 24,
        kind: 'bookshelf_secret',
        label: 'Pergamino Secreto',
        zoneLabel: 'Biblioteca',
        ready: true,
        cooldown: 0,
      },
      {
        id: 'exp_kitchen_med',
        tx: 13,
        ty: 41,
        kind: 'kitchen_med',
        label: 'Botiquín y Bebidas',
        zoneLabel: 'Cocina',
        ready: true,
        cooldown: 0,
      },
      {
        id: 'exp_workshop_parts',
        tx: 48,
        ty: 29,
        kind: 'workshop_parts',
        label: 'Componentes de Taller',
        zoneLabel: 'Taller',
        ready: true,
        cooldown: 0,
      },
    ];

    // Seed initial dynamic missions
    this.missions = [
      this.createRandomMission('destroy'),
      this.createRandomMission('defeat'),
      this.createRandomMission('computer'),
    ];

    // Seed initial enemies (and Boss immediately in Coop!)
    this.spawnWaveEnemies(mode === 'coop' ? 5 : 4);
    if (mode === 'coop') {
      this.spawnBoss();
    }

    // Seed a couple initial loot pickups across the courtyard & corridors
    this.spawnLootAt(33 * TS + 16, 33 * TS + 16, 'coin', 15);
    this.spawnLootAt(22 * TS + 16, 25 * TS + 16, 'shield', 25);
    this.spawnLootAt(43 * TS + 16, 28 * TS + 16, 'energy', 35);
  }

  private createRandomMission(
    forcedKind?: ServerMissionState['kind']
  ): ServerMissionState {
    const kinds: ServerMissionState['kind'][] = [
      'destroy',
      'chest',
      'visit',
      'computer',
      'defeat',
      'keys',
      'recover',
    ];
    const kind =
      forcedKind ?? kinds[Math.floor(Math.random() * kinds.length)];

    switch (kind) {
      case 'destroy':
        return {
          id: this.nextId('mis'),
          kind,
          title: 'Demolición Controlada',
          description: 'Rompé 6 objetos o paredes en la escuela.',
          progress: 0,
          target: 6,
          timeLeft: 90,
          maxTime: 90,
          rewardCoins: 35,
          rewardXp: 55,
          status: 'active',
        };
      case 'chest':
        return {
          id: this.nextId('mis'),
          kind,
          title: 'Cazador de Cofres',
          description: 'Inspeccioná 3 cofres, casilleros o puestos especiales.',
          progress: 0,
          target: 3,
          timeLeft: 100,
          maxTime: 100,
          rewardCoins: 45,
          rewardXp: 65,
          status: 'active',
        };
      case 'visit': {
        const z =
          BLUEPRINT.zones[Math.floor(Math.random() * BLUEPRINT.zones.length)];
        return {
          id: this.nextId('mis'),
          kind,
          title: `Patrulla: ${z.name}`,
          description: `Visitá el sector ${z.name}.`,
          progress: 0,
          target: 1,
          timeLeft: 75,
          maxTime: 75,
          rewardCoins: 30,
          rewardXp: 45,
          status: 'active',
          zoneTarget: z.id,
        };
      }
      case 'computer':
        return {
          id: this.nextId('mis'),
          kind,
          title: 'Activar Terminales',
          description: 'Activá 2 computadoras en Informática o Biblioteca (E).',
          progress: 0,
          target: 2,
          timeLeft: 95,
          maxTime: 95,
          rewardCoins: 40,
          rewardXp: 60,
          status: 'active',
        };
      case 'defeat':
        return {
          id: this.nextId('mis'),
          kind,
          title: 'Despejar la Escuela',
          description: 'Derrotá 4 enemigos o rivales en combate.',
          progress: 0,
          target: 4,
          timeLeft: 110,
          maxTime: 110,
          rewardCoins: 55,
          rewardXp: 80,
          status: 'active',
        };
      case 'keys':
        return {
          id: this.nextId('mis'),
          kind,
          title: 'Maestro de Llaves',
          description: 'Encontrá 2 llaves ocultas rompiendo objetos o cofres.',
          progress: 0,
          target: 2,
          timeLeft: 115,
          maxTime: 115,
          rewardCoins: 50,
          rewardXp: 70,
          status: 'active',
        };
      default:
        return {
          id: this.nextId('mis'),
          kind: 'recover',
          title: 'Recuperar Suministros',
          description: 'Recolectá 5 recompensas en el mapa.',
          progress: 0,
          target: 5,
          timeLeft: 95,
          maxTime: 95,
          rewardCoins: 40,
          rewardXp: 60,
          status: 'active',
        };
    }
  }

  private advanceMissions(
    kind: ServerMissionState['kind'],
    amount = 1,
    zoneId?: string
  ) {
    for (const m of this.missions) {
      if (m.status !== 'active' || m.kind !== kind) continue;
      if (kind === 'visit' && m.zoneTarget && m.zoneTarget !== zoneId) continue;

      m.progress = Math.min(m.target, m.progress + amount);
      if (m.progress >= m.target) {
        m.status = 'completed';
        // Reward all active players in the room
        this.players.forEach((p) => {
          this.grantRewards(p, m.rewardXp, m.rewardCoins);
        });
        this.broadcastSystemNotice(
          `Misión completada: ${m.title} (+${m.rewardCoins} monedas, +${m.rewardXp} XP)`
        );
      }
    }
  }

  public addPlayer(
    pid: string,
    profileId: string,
    name: string,
    colorIndex: number,
    ws: WebSocket
  ): InternalPlayer {
    const profile = this.profileStore.getOrCreate(profileId, name);
    const idx = this.players.size;
    const team: 'none' | 'celeste' | 'rojo' =
      this.mode === 'team3v3'
        ? this.countTeam('celeste') <= this.countTeam('rojo')
          ? 'celeste'
          : 'rojo'
        : 'none';

    const sp = SPAWN_POINTS[idx % SPAWN_POINTS.length];
    const player: InternalPlayer = {
      id: pid,
      profileId: profile.profileId,
      name: profile.name,
      colorIndex: Math.max(0, Math.min(5, Math.floor(colorIndex || 0))),
      accessory: profile.equippedAccessory,
      team,
      x: sp.tx * TS + TS / 2,
      y: sp.ty * TS + TS / 2,
      z: 0,
      dir: 'up',
      moving: false,
      running: false,
      hp: 100,
      maxHp: 100,
      energy: 100,
      maxEnergy: 100,
      shield: 50,
      maxShield: 50,
      level: profile.level,
      xp: profile.xp,
      nextLevelXp: xpNeededForLevel(profile.level),
      coins: profile.coins,
      keys: 0,
      score: 0,
      kills: 0,
      deaths: 0,
      objectsBroken: 0,
      status: 'alive',
      stunTimer: 0,
      freezeTimer: 0,
      invisTimer: 0,
      speedTimer: 0,
      shieldBuffTimer: 0,
      respawnTimer: 0,
      hurtFlash: 0,
      castFlash: 0,
      equippedPowers: [...profile.equippedPowers] as [PowerId, PowerId],
      powerCooldowns: [0, 0],
      basicCooldown: 0,
      tempPower: null,
      tempPowerTimer: 0,
      inventory: [
        { id: 'inv_medkit', kind: 'medkit', name: 'Poción de Vida', qty: 1 },
        { id: 'inv_energy', kind: 'energy', name: 'Batería Energía', qty: 1 },
        { id: 'inv_shield', kind: 'shield', name: 'Celda Escudo', qty: 1 },
      ],
      knockVx: 0,
      knockVy: 0,
      visitedZones: new Set(),
    };

    this.players.set(pid, player);
    this.clients.set(pid, ws);
    this.profileStore.recordStat(profile.profileId, { matchesPlayed: 1 });
    return player;
  }

  public removePlayer(pid: string) {
    this.players.delete(pid);
    this.clients.delete(pid);
  }

  private countTeam(team: 'celeste' | 'rojo'): number {
    let c = 0;
    this.players.forEach((p) => {
      if (p.team === team) c++;
    });
    return c;
  }

  public handlePlayerMove(
    pid: string,
    x: number,
    y: number,
    z: number,
    dir: Direction,
    moving: boolean,
    running: boolean
  ) {
    const p = this.players.get(pid);
    if (!p || p.status === 'dead') return;
    if (p.stunTimer > 0 || p.freezeTimer > 0) return;

    // Server-side sanity bounds + anti-teleport clamp
    const clampedX = Math.max(16, Math.min(WORLD_W - 16, Number(x) || p.x));
    const clampedY = Math.max(16, Math.min(WORLD_H - 16, Number(y) || p.y));
    const maxStep = p.speedTimer > 0 ? 115 : 85;
    const dist = Math.hypot(clampedX - p.x, clampedY - p.y);
    if (dist <= maxStep) {
      const tx = Math.floor(clampedX / TS);
      const ty = Math.floor(clampedY / TS);
      if (!this.isWallBlocked(tx, ty)) {
        p.x = clampedX;
        p.y = clampedY;
      }
    }
    p.z = Math.max(0, Math.min(90, Number(z) || 0));
    if (['up', 'down', 'left', 'right'].includes(dir)) {
      p.dir = dir;
    }
    p.moving = Boolean(moving);
    p.running = Boolean(running);

    // Check zone visit for dynamic mission
    const curTx = Math.floor(p.x / TS);
    const curTy = Math.floor(p.y / TS);
    const zone = BLUEPRINT.zones.find(
      (zn) =>
        curTx >= zn.x &&
        curTx < zn.x + zn.w &&
        curTy >= zn.y &&
        curTy < zn.y + zn.h
    );
    if (zone && !p.visitedZones.has(zone.id)) {
      p.visitedZones.add(zone.id);
      this.advanceMissions('visit', 1, zone.id);
    }
  }

  public handleProfileUpdate(pid: string, name?: string, colorIndex?: number) {
    const p = this.players.get(pid);
    if (!p) return;
    if (typeof name === 'string' && name.trim()) {
      const cleanName = name.trim().slice(0, 16);
      p.name = cleanName;
      this.profileStore.getOrCreate(p.profileId, cleanName);
    }
    if (typeof colorIndex === 'number' && Number.isFinite(colorIndex)) {
      p.colorIndex = Math.max(0, Math.min(5, Math.floor(colorIndex)));
    }
    this.sendProfileToPlayer(pid);
  }

  public handleTeleportZone(pid: string, zoneId: string) {
    const p = this.players.get(pid);
    if (!p || p.status === 'dead' || p.stunTimer > 0 || p.freezeTimer > 0) return;
    const zone = BLUEPRINT.zones.find((z) => z.id === zoneId);
    if (!zone) return;

    let bestTx = Math.floor(zone.x + zone.w / 2);
    let bestTy = Math.floor(zone.y + zone.h / 2);
    let found = false;

    for (let radius = 0; radius <= 8 && !found; radius++) {
      for (let dy = -radius; dy <= radius && !found; dy++) {
        for (let dx = -radius; dx <= radius && !found; dx++) {
          const cx = bestTx + dx;
          const cy = bestTy + dy;
          if (
            cx >= zone.x &&
            cx < zone.x + zone.w &&
            cy >= zone.y &&
            cy < zone.y + zone.h &&
            !this.isTileSolid(cx, cy)
          ) {
            bestTx = cx;
            bestTy = cy;
            found = true;
          }
        }
      }
    }

    p.x = bestTx * TS + TS / 2;
    p.y = bestTy * TS + TS / 2;
    p.z = 0;
    if (!p.visitedZones.has(zone.id)) {
      p.visitedZones.add(zone.id);
      this.advanceMissions('visit', 1, zone.id);
    }
    this.pushVfx({
      kind: 'teleport',
      x: p.x,
      y: p.y,
      color: '#38bdf8',
    });
  }

  public handleBasicAttack(pid: string) {
    const p = this.players.get(pid);
    if (!p || p.status === 'dead' || p.stunTimer > 0 || p.freezeTimer > 0) {
      return;
    }
    if (p.basicCooldown > 0) return;

    p.basicCooldown = 0.42;
    p.castFlash = 0.2;
    p.invisTimer = 0; // Attacking breaks stealth

    const [vx, vy] = dirToVec(p.dir);
    const sx = p.x + vx * 16;
    const sy = p.y + vy * 16;

    // 1. Proximity melee sweep (respects walls)
    const meleeRange = 54;
    this.applyMeleeHit(p, sx, sy, meleeRange, 14, 150);

    // 2. Short-range plasma bolt
    const projId = this.nextId('proj');
    this.projectiles.set(projId, {
      id: projId,
      ownerId: p.id,
      ownerKind: 'player',
      team: p.team,
      kind: 'basic',
      x: sx,
      y: sy,
      vx: vx * 390,
      vy: vy * 390,
      radius: 7,
      color: '#38bdf8',
      damage: 14,
      life: 0.45,
      maxRange: 175,
      traveled: 0,
      hitIds: new Set(),
    });
  }

  public handleCastPower(pid: string, slot: 0 | 1) {
    const p = this.players.get(pid);
    if (!p || p.status === 'dead' || p.stunTimer > 0 || p.freezeTimer > 0) {
      return;
    }
    const powerId =
      slot === 0 && p.tempPower ? p.tempPower : p.equippedPowers[slot];
    const def = POWER_BY_ID[powerId];
    if (!def) return;

    if (p.powerCooldowns[slot] > 0) return;
    if (p.energy < def.energyCost) return;

    // Authoritative energy deduction & cooldown start
    p.energy = Math.max(0, p.energy - def.energyCost);
    p.powerCooldowns[slot] = def.cooldownSec;
    p.castFlash = 0.35;

    if (powerId !== 'invisibility') {
      p.invisTimer = 0;
    }

    const [vx, vy] = dirToVec(p.dir);
    const sx = p.x + vx * 16;
    const sy = p.y + vy * 16;

    switch (powerId) {
      case 'electricity': {
        const id = this.nextId('proj');
        this.projectiles.set(id, {
          id,
          ownerId: p.id,
          ownerKind: 'player',
          team: p.team,
          kind: 'electricity',
          x: sx,
          y: sy,
          vx: vx * 480,
          vy: vy * 480,
          radius: 9,
          color: def.color,
          damage: def.damage,
          life: 0.7,
          maxRange: def.rangePx,
          traveled: 0,
          hitIds: new Set(),
        });
        break;
      }

      case 'fireball': {
        const id = this.nextId('proj');
        this.projectiles.set(id, {
          id,
          ownerId: p.id,
          ownerKind: 'player',
          team: p.team,
          kind: 'fireball',
          x: sx,
          y: sy,
          vx: vx * 390,
          vy: vy * 390,
          radius: 11,
          color: def.color,
          damage: def.damage,
          life: 0.9,
          maxRange: def.rangePx,
          traveled: 0,
          hitIds: new Set(),
        });
        break;
      }

      case 'freeze': {
        const id = this.nextId('proj');
        this.projectiles.set(id, {
          id,
          ownerId: p.id,
          ownerKind: 'player',
          team: p.team,
          kind: 'freeze',
          x: sx,
          y: sy,
          vx: vx * 420,
          vy: vy * 420,
          radius: 10,
          color: def.color,
          damage: def.damage,
          life: 0.72,
          maxRange: def.rangePx,
          traveled: 0,
          hitIds: new Set(),
        });
        break;
      }

      case 'magic_shield': {
        p.shield = Math.min(p.maxShield, p.shield + 35);
        p.shieldBuffTimer = 4.2;
        this.pushVfx({
          kind: 'shield',
          x: p.x,
          y: p.y,
          radius: 36,
          color: def.color,
          label: '+35 ESCUDO',
        });
        break;
      }

      case 'teleport': {
        const oldX = p.x;
        const oldY = p.y;
        const steps = 12;
        let bestX = p.x;
        let bestY = p.y;
        for (let i = 1; i <= steps; i++) {
          const nx = p.x + vx * ((def.rangePx * i) / steps);
          const ny = p.y + vy * ((def.rangePx * i) / steps);
          const tx = Math.floor(nx / TS);
          const ty = Math.floor(ny / TS);
          if (this.isWallBlocked(tx, ty)) break;
          if (!this.isTileSolid(tx, ty)) {
            bestX = nx;
            bestY = ny;
          }
        }
        p.x = Math.max(20, Math.min(WORLD_W - 20, bestX));
        p.y = Math.max(20, Math.min(WORLD_H - 20, bestY));
        this.pushVfx({
          kind: 'teleport',
          x: oldX,
          y: oldY,
          x2: p.x,
          y2: p.y,
          color: def.color,
        });
        break;
      }

      case 'heal': {
        p.hp = Math.min(p.maxHp, p.hp + 36);
        this.pushVfx({
          kind: 'heal',
          x: p.x,
          y: p.y,
          radius: 44,
          color: def.color,
          label: '+36 VIDA',
        });
        // Heal nearby teammates in Coop / 3v3
        this.players.forEach((ally) => {
          if (ally.id === p.id || ally.status === 'dead') return;
          const isAlly =
            this.mode === 'coop' ||
            (this.mode === 'team3v3' && ally.team === p.team);
          if (isAlly && Math.hypot(ally.x - p.x, ally.y - p.y) <= def.rangePx) {
            ally.hp = Math.min(ally.maxHp, ally.hp + 28);
            this.pushVfx({
              kind: 'heal',
              x: ally.x,
              y: ally.y,
              radius: 30,
              color: def.color,
              label: '+28 VIDA',
            });
          }
        });
        break;
      }

      case 'invisibility': {
        p.invisTimer = 4.5;
        this.pushVfx({
          kind: 'shield',
          x: p.x,
          y: p.y,
          radius: 26,
          color: '#cbd5e1',
          label: 'INVISIBLE',
        });
        break;
      }

      case 'shockwave': {
        this.triggerShockwave(p, p.x, p.y, def.rangePx, def.damage);
        break;
      }

      case 'electric_trap': {
        const trapId = this.nextId('trap');
        this.traps.set(trapId, {
          id: trapId,
          ownerId: p.id,
          team: p.team,
          x: p.x,
          y: p.y,
          radius: 34,
          expiresAt: Date.now() + 18000,
        });
        this.pushVfx({
          kind: 'shield',
          x: p.x,
          y: p.y,
          radius: 28,
          color: '#facc15',
          label: 'TRAMPA LISTA',
        });
        break;
      }

      case 'super_speed': {
        p.speedTimer = 4.5;
        this.pushVfx({
          kind: 'shield',
          x: p.x,
          y: p.y,
          radius: 32,
          color: '#eab308',
          label: 'TURBO x1.65',
        });
        break;
      }
    }
  }

  public handleUseInventory(
    pid: string,
    kind: 'medkit' | 'energy' | 'shield' | 'food' | 'scroll' | 'legendary'
  ) {
    const p = this.players.get(pid);
    if (!p || p.status === 'dead') return;
    const slot = p.inventory.find((i) => i.kind === kind && i.qty > 0);
    if (!slot) return;

    slot.qty -= 1;
    if (kind === 'medkit' || kind === 'food') {
      const healAmt = kind === 'medkit' ? 40 : 24;
      p.hp = Math.min(p.maxHp, p.hp + healAmt);
      this.pushVfx({
        kind: 'heal',
        x: p.x,
        y: p.y,
        radius: 32,
        color: '#10b981',
        label: `+${healAmt} HP`,
      });
    } else if (kind === 'energy') {
      p.energy = Math.min(p.maxEnergy, p.energy + 45);
      this.pushVfx({
        kind: 'shield',
        x: p.x,
        y: p.y,
        radius: 30,
        color: '#38bdf8',
        label: '+45 ENERGÍA',
      });
    } else if (kind === 'shield') {
      p.shield = Math.min(p.maxShield, p.shield + 35);
      this.pushVfx({
        kind: 'shield',
        x: p.x,
        y: p.y,
        radius: 30,
        color: '#6366f1',
        label: '+35 ESCUDO',
      });
    } else if (kind === 'scroll' || kind === 'legendary') {
      p.hp = p.maxHp;
      p.shield = p.maxShield;
      p.energy = p.maxEnergy;
      p.speedTimer = Math.max(p.speedTimer, 4.0);
      this.pushVfx({
        kind: 'level_up',
        x: p.x,
        y: p.y,
        radius: 48,
        color: '#fbbf24',
        label: 'PODER TOTAL',
      });
    }
  }

  public handleWorkshopCraft(pid: string) {
    const p = this.players.get(pid);
    if (!p || p.status === 'dead') return;
    const comp = p.inventory.find((i) => i.kind === 'component' && i.qty >= 2);
    if (!comp) return;
    comp.qty -= 2;
    this.addInventoryItem(p, 'legendary', 'Núcleo Técnico ET7', 1);
    this.grantRewards(p, 35, 25);
    this.pushVfx({
      kind: 'level_up',
      x: p.x,
      y: p.y,
      radius: 40,
      color: '#fbbf24',
      label: 'FABRICADO: NÚCLEO',
    });
  }

  public handleInteractNode(pid: string) {
    const p = this.players.get(pid);
    if (!p || p.status === 'dead') return;

    let closest: ExplorationNodeState | null = null;
    let bestD = 76;
    for (const node of this.explorationNodes) {
      if (!node.ready) continue;
      const nx = node.tx * TS + TS / 2;
      const ny = node.ty * TS + TS / 2;
      const d = Math.hypot(p.x - nx, p.y - ny);
      if (d < bestD) {
        bestD = d;
        closest = node;
      }
    }
    if (!closest) return;

    closest.ready = false;
    closest.cooldown = 28;
    const nx = closest.tx * TS + TS / 2;
    const ny = closest.ty * TS + TS / 2;

    this.profileStore.recordStat(p.profileId, { chestsOpened: 1 });
    this.advanceMissions('chest', 1);

    if (closest.kind === 'computer') {
      this.advanceMissions('computer', 1);
      this.grantRewards(p, 30, 20);
      this.spawnLootAt(nx, ny + 18, 'energy', 40);
      this.spawnLootAt(nx + 14, ny + 14, 'component', 1);
      this.pushVfx({
        kind: 'loot_pickup',
        x: nx,
        y: ny,
        color: '#38bdf8',
        label: 'TERMINAL ACTIVA +20$',
      });
    } else if (closest.kind === 'kitchen_med') {
      this.addInventoryItem(p, 'medkit', 'Poción de Vida', 1);
      this.addInventoryItem(p, 'food', 'Merienda ET7', 1);
      this.spawnLootAt(nx, ny + 16, 'energy', 35);
      this.pushVfx({
        kind: 'heal',
        x: nx,
        y: ny,
        radius: 36,
        color: '#10b981',
        label: 'BOTIQUÍN + ALIMENTO',
      });
    } else if (closest.kind === 'workshop_parts') {
      this.addInventoryItem(p, 'component', 'Componente Taller', 2);
      this.grantRewards(p, 25, 18);
      this.pushVfx({
        kind: 'loot_pickup',
        x: nx,
        y: ny,
        color: '#f59e0b',
        label: '+2 COMPONENTES',
      });
    } else if (closest.kind === 'bookshelf_secret') {
      this.addInventoryItem(p, 'scroll', 'Pergamino Secreto', 1);
      this.grantRewards(p, 40, 25);
      this.pushVfx({
        kind: 'level_up',
        x: nx,
        y: ny,
        radius: 34,
        color: '#a855f7',
        label: 'PERGAMINO SECRETO',
      });
    } else {
      // Lockers / Chests in corridors & classrooms
      this.spawnLootAt(nx - 10, ny + 16, 'coin', 22);
      if (Math.random() < 0.55) {
        this.spawnLootAt(nx + 12, ny + 16, 'key', 1);
      } else {
        this.spawnLootAt(nx + 12, ny + 16, 'shield', 30);
      }
      this.pushVfx({
        kind: 'loot_pickup',
        x: nx,
        y: ny,
        color: '#fbbf24',
        label: 'COFRE ABIERTO',
      });
    }
  }

  public handleEquipPowers(pid: string, slot0: PowerId, slot1: PowerId) {
    const p = this.players.get(pid);
    if (!p) return;
    const updated = this.profileStore.equipPowers(p.profileId, slot0, slot1);
    p.equippedPowers = [...updated.equippedPowers] as [PowerId, PowerId];
    this.sendProfileToPlayer(pid);
  }

  public handleUnlockPower(pid: string, powerId: PowerId) {
    const p = this.players.get(pid);
    if (!p) return;
    const res = this.profileStore.unlockPower(p.profileId, powerId);
    p.coins = res.profile.coins;
    this.sendProfileToPlayer(pid, res.ok ? undefined : res.reason);
  }

  public handleAccessoryAction(pid: string, accessoryId: AccessoryId) {
    const p = this.players.get(pid);
    if (!p) return;
    const res = this.profileStore.unlockOrEquipAccessory(p.profileId, accessoryId);
    p.coins = res.profile.coins;
    p.accessory = res.profile.equippedAccessory;
    this.sendProfileToPlayer(pid, res.ok ? undefined : res.reason);
  }

  public sendProfileToPlayer(pid: string, error?: string) {
    const p = this.players.get(pid);
    const ws = this.clients.get(pid);
    if (!p || !ws || ws.readyState !== 1) return;
    const profile = this.profileStore.getOrCreate(p.profileId, p.name);
    ws.send(
      JSON.stringify({
        type: 'profile:data',
        profile,
        leaderboard: this.profileStore.getLeaderboard(12),
        error,
      })
    );
  }

  private addInventoryItem(
    p: InternalPlayer,
    kind: PlayerSurvivalStats['inventory'][number]['kind'],
    name: string,
    qty = 1
  ) {
    const existing = p.inventory.find((i) => i.kind === kind);
    if (existing) {
      existing.qty += qty;
    } else {
      p.inventory.push({ id: `inv_${kind}`, kind, name, qty });
    }
  }

  private grantRewards(p: InternalPlayer, xp: number, coins: number) {
    const { profile, leveledUp } = this.profileStore.addXpAndCoins(
      p.profileId,
      xp,
      coins
    );
    p.level = profile.level;
    p.xp = profile.xp;
    p.nextLevelXp = xpNeededForLevel(profile.level);
    p.coins = profile.coins;
    p.score += Math.floor(xp + coins);
    if (leveledUp) {
      p.hp = p.maxHp;
      p.shield = p.maxShield;
      p.energy = p.maxEnergy;
      this.pushVfx({
        kind: 'level_up',
        x: p.x,
        y: p.y,
        radius: 50,
        color: '#fbbf24',
        label: `¡NIVEL ${p.level}!`,
      });
      this.sendProfileToPlayer(p.id);
    }
  }

  private canPlayerHurtPlayer(a: InternalPlayer, b: InternalPlayer): boolean {
    if (a.id === b.id || b.status === 'dead') return false;
    if (this.mode === 'coop') return false;
    if (this.mode === 'team3v3' && a.team === b.team) return false;
    return true;
  }

  private applyDamageToPlayer(
    target: InternalPlayer,
    rawDmg: number,
    knockX: number,
    knockY: number,
    attacker?: InternalPlayer
  ) {
    if (target.status === 'dead') return;
    const dmg = Math.max(
      1,
      Math.round(target.shieldBuffTimer > 0 ? rawDmg * 0.6 : rawDmg)
    );

    let remaining = dmg;
    if (target.shield > 0) {
      const absorbed = Math.min(target.shield, remaining);
      target.shield -= absorbed;
      remaining -= absorbed;
    }
    if (remaining > 0) {
      target.hp = Math.max(0, target.hp - remaining);
    }

    target.hurtFlash = 0.25;
    target.knockVx += knockX;
    target.knockVy += knockY;

    this.pushVfx({
      kind: 'hit',
      x: target.x,
      y: target.y - 8,
      color: '#f43f5e',
      label: `-${dmg}`,
    });

    if (target.hp <= 0) {
      target.status = 'dead';
      target.deaths += 1;
      target.respawnTimer = 3.5;
      target.invisTimer = 0;
      target.stunTimer = 0;
      target.freezeTimer = 0;

      // Drop some coins on elimination
      this.spawnLootAt(target.x, target.y, 'coin', 20);

      if (attacker) {
        attacker.kills += 1;
        attacker.score += 100;
        this.profileStore.recordStat(attacker.profileId, { kills: 1 });
        this.grantRewards(attacker, 45, 30);
        this.advanceMissions('defeat', 1);

        if (this.mode === 'ffa' && attacker.kills >= 5 && !this.matchResult) {
          this.finishMatch(
            `¡${attacker.name} gana Todos contra Todos!`,
            `Alcanzó ${attacker.kills} eliminaciones en la ET7.`,
            [attacker.id]
          );
        }
      }
    }
  }

  private applyDamageToEnemy(
    enemy: InternalEnemy,
    dmg: number,
    knockX: number,
    knockY: number,
    attacker?: InternalPlayer
  ) {
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlash = 0.2;
    enemy.knockVx += knockX * (enemy.kind === 'boss' ? 0.25 : 1);
    enemy.knockVy += knockY * (enemy.kind === 'boss' ? 0.25 : 1);

    this.pushVfx({
      kind: 'hit',
      x: enemy.x,
      y: enemy.y - 10,
      color: '#fbbf24',
      label: `-${dmg}`,
    });

    // Boss 3-phase transition checks!
    if (enemy.kind === 'boss' && enemy.hp > 0) {
      const ratio = enemy.hp / enemy.maxHp;
      const newPhase: 1 | 2 | 3 = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
      if (newPhase > enemy.phase) {
        enemy.phase = newPhase;
        this.pushVfx({
          kind: 'boss_phase',
          x: enemy.x,
          y: enemy.y,
          radius: 120,
          color: newPhase === 3 ? '#f43f5e' : '#a855f7',
          label: `FASE ${newPhase} DEL JEFE`,
        });
        this.broadcastSystemNotice(
          `¡Director Cyber-X entra en FASE ${newPhase}!`
        );
        if (newPhase === 2) {
          this.spawnEnemyAt(enemy.x - 48, enemy.y + 24, 'robot');
          this.spawnEnemyAt(enemy.x + 48, enemy.y + 24, 'robot');
        }
      }
    }

    if (enemy.hp <= 0) {
      this.enemies.delete(enemy.id);
      const isBoss = enemy.kind === 'boss';
      this.pushVfx({
        kind: 'explosion',
        x: enemy.x,
        y: enemy.y,
        radius: isBoss ? 110 : 38,
        color: isBoss ? '#fbbf24' : '#a855f7',
        label: isBoss ? '¡JEFE DERROTADO!' : undefined,
      });

      // Drop guaranteed rewards
      this.spawnLootAt(enemy.x, enemy.y, 'coin', isBoss ? 80 : 16);
      this.spawnLootAt(enemy.x + 16, enemy.y, 'xp_orb', isBoss ? 120 : 28);
      if (isBoss || Math.random() < 0.45) {
        this.spawnLootAt(
          enemy.x - 16,
          enemy.y + 8,
          isBoss ? 'legendary' : Math.random() < 0.5 ? 'medkit' : 'shield',
          35
        );
      }

      if (attacker) {
        attacker.kills += 1;
        this.profileStore.recordStat(
          attacker.profileId,
          { enemiesDefeated: 1 },
          isBoss
        );
        this.grantRewards(attacker, isBoss ? 120 : 30, isBoss ? 75 : 15);
      }
      this.advanceMissions('defeat', 1);

      if (isBoss && this.mode === 'coop' && !this.matchResult) {
        const winners = Array.from(this.players.keys());
        this.finishMatch(
          '¡Victoria Cooperativa ET7!',
          'El equipo derrotó al Jefe Final Director Cyber-X.',
          winners
        );
      }
    }
  }

  private applyMeleeHit(
    attacker: InternalPlayer,
    cx: number,
    cy: number,
    radius: number,
    dmg: number,
    knockForce: number
  ) {
    // Hit enemies
    this.enemies.forEach((e) => {
      const d = Math.hypot(e.x - cx, e.y - cy);
      if (d <= radius && this.hasLineOfSight(attacker.x, attacker.y, e.x, e.y)) {
        const nx = d > 1 ? (e.x - attacker.x) / d : 0;
        const ny = d > 1 ? (e.y - attacker.y) / d : 1;
        this.applyDamageToEnemy(e, dmg, nx * knockForce, ny * knockForce, attacker);
      }
    });

    // Hit rival players
    this.players.forEach((other) => {
      if (!this.canPlayerHurtPlayer(attacker, other)) return;
      const d = Math.hypot(other.x - cx, other.y - cy);
      if (
        d <= radius &&
        this.hasLineOfSight(attacker.x, attacker.y, other.x, other.y)
      ) {
        const nx = d > 1 ? (other.x - attacker.x) / d : 0;
        const ny = d > 1 ? (other.y - attacker.y) / d : 1;
        this.applyDamageToPlayer(
          other,
          dmg,
          nx * knockForce,
          ny * knockForce,
          attacker
        );
      }
    });

    // Damage destructible tile directly ahead
    const tx = Math.floor(cx / TS);
    const ty = Math.floor(cy / TS);
    this.damageDestructibleTile(tx, ty, dmg, attacker);
  }

  private triggerShockwave(
    attacker: InternalPlayer,
    x: number,
    y: number,
    radius: number,
    damage: number
  ) {
    this.pushVfx({
      kind: 'shockwave',
      x,
      y,
      radius,
      color: '#f43f5e',
    });

    // Damage enemies in radius (respecting line of sight)
    this.enemies.forEach((e) => {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= radius && this.hasLineOfSight(x, y, e.x, e.y)) {
        const nx = d > 1 ? (e.x - x) / d : 0;
        const ny = d > 1 ? (e.y - y) / d : 1;
        this.applyDamageToEnemy(e, damage, nx * 240, ny * 240, attacker);
      }
    });

    // Damage rival players in radius
    this.players.forEach((other) => {
      if (!this.canPlayerHurtPlayer(attacker, other)) return;
      const d = Math.hypot(other.x - x, other.y - y);
      if (d <= radius && this.hasLineOfSight(x, y, other.x, other.y)) {
        const nx = d > 1 ? (other.x - x) / d : 0;
        const ny = d > 1 ? (other.y - y) / d : 1;
        other.stunTimer = Math.max(other.stunTimer, 0.7);
        this.applyDamageToPlayer(other, damage, nx * 260, ny * 260, attacker);
      }
    });

    // Smash destructible objects & walls inside blast radius
    const minTx = Math.max(1, Math.floor((x - radius) / TS));
    const maxTx = Math.min(BLUEPRINT.cols - 2, Math.floor((x + radius) / TS));
    const minTy = Math.max(1, Math.floor((y - radius) / TS));
    const maxTy = Math.min(BLUEPRINT.rows - 2, Math.floor((y + radius) / TS));
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        const cx = tx * TS + TS / 2;
        const cy = ty * TS + TS / 2;
        if (Math.hypot(cx - x, cy - y) <= radius) {
          this.damageDestructibleTile(tx, ty, 90, attacker);
        }
      }
    }
  }

  public damageDestructibleTile(
    tx: number,
    ty: number,
    dmg: number,
    attacker?: InternalPlayer
  ): boolean {
    if (
      tx <= 0 ||
      ty <= 0 ||
      tx >= BLUEPRINT.cols - 1 ||
      ty >= BLUEPRINT.rows - 1
    ) {
      return false;
    }

    const cellKey = `${tx},${ty}`;
    if (this.brokenTiles.has(cellKey)) return false;

    const prop = PROP_BY_TILE.get(cellKey);
    if (prop) {
      const key = `prop_${prop.id}`;
      let entry = this.rubble.get(key);
      if (!entry) {
        const maxHp = propResistance(prop.kind);
        entry = {
          key,
          tx: prop.tx,
          ty: prop.ty,
          w: prop.w ?? 1,
          h: prop.h ?? 1,
          kind: 'prop',
          hp: maxHp,
          maxHp,
          destroyed: false,
          respawnTimer: REGEN_SECONDS,
          maxTimer: REGEN_SECONDS,
        };
        this.rubble.set(key, entry);
      }
      if (entry.destroyed) return false;
      entry.hp = Math.max(0, entry.hp - dmg);
      if (entry.hp <= 0) {
        entry.destroyed = true;
        entry.respawnTimer = REGEN_SECONDS;
        for (let dy = 0; dy < entry.h; dy++) {
          for (let dx = 0; dx < entry.w; dx++) {
            this.brokenTiles.add(`${entry.tx + dx},${entry.ty + dy}`);
          }
        }
        const cx = (entry.tx + entry.w / 2) * TS;
        const cy = (entry.ty + entry.h / 2) * TS;
        this.onObjectDestroyed(cx, cy, attacker);
      }
      return true;
    }

    if (BLUEPRINT.walls[ty][tx]) {
      const key = `wall_${tx}_${ty}`;
      let entry = this.rubble.get(key);
      if (!entry) {
        entry = {
          key,
          tx,
          ty,
          w: 1,
          h: 1,
          kind: 'wall',
          hp: 65,
          maxHp: 65,
          destroyed: false,
          respawnTimer: REGEN_SECONDS,
          maxTimer: REGEN_SECONDS,
        };
        this.rubble.set(key, entry);
      }
      if (entry.destroyed) return false;
      entry.hp = Math.max(0, entry.hp - dmg);
      if (entry.hp <= 0) {
        entry.destroyed = true;
        entry.respawnTimer = REGEN_SECONDS;
        this.brokenTiles.add(cellKey);
        this.onObjectDestroyed(tx * TS + TS / 2, ty * TS + TS / 2, attacker);
      }
      return true;
    }

    return false;
  }

  private onObjectDestroyed(x: number, y: number, attacker?: InternalPlayer) {
    this.pushVfx({ kind: 'explosion', x, y, radius: 24, color: '#fbbf24' });
    if (attacker) {
      attacker.objectsBroken += 1;
      attacker.score += 10;
      this.profileStore.recordStat(attacker.profileId, { objectsDestroyed: 1 });
    }
    this.advanceMissions('destroy', 1);

    // Random server-authoritative reward table
    const roll = Math.random();
    if (roll < 0.34) {
      this.spawnLootAt(x, y, 'coin', 8 + Math.floor(Math.random() * 10));
    } else if (roll < 0.46) {
      this.spawnLootAt(x, y, 'medkit', 30);
    } else if (roll < 0.58) {
      this.spawnLootAt(x, y, 'energy', 35);
    } else if (roll < 0.68) {
      this.spawnLootAt(x, y, 'shield', 25);
    } else if (roll < 0.77) {
      this.spawnLootAt(x, y, 'xp_orb', 25);
    } else if (roll < 0.84) {
      this.spawnLootAt(x, y, 'key', 1);
    } else if (roll < 0.90) {
      const randPow =
        POWER_CATALOG[Math.floor(Math.random() * POWER_CATALOG.length)].id;
      this.spawnLootAt(x, y, 'temp_power', 15, randPow);
    } else if (roll < 0.94) {
      this.spawnLootAt(x, y, 'legendary', 50);
    }
  }

  private spawnLootAt(
    x: number,
    y: number,
    kind: LootKind,
    value: number,
    powerId?: PowerId,
    isChest = false
  ) {
    if (this.loot.size >= 42) {
      const firstKey = this.loot.keys().next().value;
      if (firstKey) this.loot.delete(firstKey);
    }

    const meta: Record<LootKind, { label: string; color: string }> = {
      coin: { label: `+${value} Monedas`, color: '#fbbf24' },
      medkit: { label: 'Poción de Vida', color: '#10b981' },
      energy: { label: 'Batería Energía', color: '#38bdf8' },
      shield: { label: 'Escudo Extra', color: '#6366f1' },
      key: { label: 'Llave ET7', color: '#facc15' },
      xp_orb: { label: `+${value} XP`, color: '#a855f7' },
      temp_power: {
        label: `Poder: ${powerId ? POWER_BY_ID[powerId].shortName : 'Especial'}`,
        color: '#f43f5e',
      },
      legendary: { label: 'Objeto Legendario', color: '#f59e0b' },
      food: { label: 'Alimento', color: '#fb923c' },
      component: { label: 'Componente', color: '#94a3b8' },
      scroll: { label: 'Pergamino', color: '#c084fc' },
    };

    const id = this.nextId('loot');
    this.loot.set(id, {
      id,
      kind,
      label: meta[kind].label,
      x: Math.max(24, Math.min(WORLD_W - 24, x)),
      y: Math.max(24, Math.min(WORLD_H - 24, y)),
      value,
      color: meta[kind].color,
      powerId,
      isChest,
    });
  }

  private spawnEnemyAt(x: number, y: number, kind: EnemyKind) {
    const id = this.nextId('en');
    const configs: Record<
      EnemyKind,
      { name: string; hp: number; speed: number; damage: number }
    > = {
      ghost: { name: 'Fantasma del Pasillo', hp: 55, speed: 78, damage: 12 },
      slime: { name: 'Slime de Laboratorio', hp: 70, speed: 56, damage: 14 },
      robot: { name: 'Robot Defectuoso', hp: 85, speed: 62, damage: 15 },
      shadow: { name: 'Criatura Oscura', hp: 95, speed: 74, damage: 18 },
      boss: { name: 'DIRECTOR CYBER-X', hp: 620, speed: 68, damage: 22 },
    };
    const cfg = configs[kind];
    this.enemies.set(id, {
      id,
      kind,
      name: cfg.name,
      x,
      y,
      dir: 'down',
      hp: cfg.hp,
      maxHp: cfg.hp,
      phase: 1,
      speed: cfg.speed,
      damage: cfg.damage,
      stunTimer: 0,
      freezeTimer: 0,
      hitFlash: 0,
      attackFlash: 0,
      homeX: x,
      homeY: y,
      patrolAngle: Math.random() * Math.PI * 2,
      attackCooldown: 0.8,
      specialCooldown: 4.5,
      knockVx: 0,
      knockVy: 0,
    });
  }

  private spawnWaveEnemies(count: number) {
    for (let i = 0; i < count; i++) {
      if (this.enemies.size >= 11) break;
      const spot =
        ENEMY_SPAWN_SPOTS[Math.floor(Math.random() * ENEMY_SPAWN_SPOTS.length)];
      this.spawnEnemyAt(
        spot.tx * TS + TS / 2,
        spot.ty * TS + TS / 2,
        spot.kind
      );
    }
  }

  public spawnBoss() {
    let hasBoss = false;
    this.enemies.forEach((e) => {
      if (e.kind === 'boss') hasBoss = true;
    });
    if (hasBoss) return;
    // Spawn Boss in the wide open Patio Interno Central north plaza
    this.spawnEnemyAt(33 * TS + 16, 24 * TS + 16, 'boss');
    this.broadcastSystemNotice(
      '¡ALERTA! Apareció el Jefe Final DIRECTOR CYBER-X en el Patio Central!'
    );
  }

  private triggerRandomWorldEvent() {
    const events: {
      kind: WorldEventKind;
      title: string;
      subtitle: string;
      duration: number;
    }[] = [
      {
        kind: 'blackout',
        title: 'APAGÓN ESCOLAR',
        subtitle: 'Se cortó la luz en toda la ET7. ¡Usá tus poderes para iluminar!',
        duration: 24,
      },
      {
        kind: 'invasion',
        title: 'INVASIÓN EN LA ET7',
        subtitle: 'Oleada de fantasmas, slimes y robots defectuosos en los pasillos.',
        duration: 22,
      },
      {
        kind: 'coin_rain',
        title: 'LLUVIA DE MONEDAS',
        subtitle: '¡Monedas doradas cayendo por el Patio Central y la Cancha!',
        duration: 18,
      },
      {
        kind: 'legendary_chest',
        title: 'COFRE LEGENDARIO',
        subtitle: 'Apareció un cofre dorado legendario en el centro de la escuela.',
        duration: 25,
      },
      {
        kind: 'overload',
        title: 'SOBRECARGA ELÉCTRICA',
        subtitle: 'Regeneración de energía x2 para todos los estudiantes.',
        duration: 20,
      },
      {
        kind: 'boss_spawn',
        title: 'APARICIÓN DEL JEFE',
        subtitle: 'Director Cyber-X irrumpió en el Patio Interno Central.',
        duration: 28,
      },
    ];

    const pick = events[Math.floor(Math.random() * events.length)];
    this.activeEvent = {
      kind: pick.kind,
      title: pick.title,
      subtitle: pick.subtitle,
      timeLeft: pick.duration,
      maxTime: pick.duration,
    };

    if (pick.kind === 'invasion') {
      this.spawnWaveEnemies(4);
    } else if (pick.kind === 'coin_rain') {
      for (let i = 0; i < 10; i++) {
        const cx = (25 + Math.random() * 17) * TS;
        const cy = (23 + Math.random() * 11) * TS;
        if (!this.isTileSolid(Math.floor(cx / TS), Math.floor(cy / TS))) {
          this.spawnLootAt(cx, cy, 'coin', 15);
        }
      }
    } else if (pick.kind === 'legendary_chest') {
      this.spawnLootAt(33 * TS + 16, 33 * TS + 16, 'legendary', 75, undefined, true);
    } else if (pick.kind === 'boss_spawn') {
      this.spawnBoss();
    }

    this.broadcastSystemNotice(`EVENTO: ${pick.title} — ${pick.subtitle}`);
  }

  private finishMatch(
    winnerTitle: string,
    reason: string,
    winnerIds: string[]
  ) {
    const standings = Array.from(this.players.values())
      .sort((a, b) => b.score - a.score || b.kills - a.kills)
      .map((p) => ({
        id: p.id,
        name: p.name,
        team: p.team,
        score: p.score,
        kills: p.kills,
        deaths: p.deaths,
        coins: p.coins,
        level: p.level,
      }));

    for (const wid of winnerIds) {
      const wp = this.players.get(wid);
      if (wp) {
        this.profileStore.recordStat(wp.profileId, { wins: 1 });
        this.grantRewards(wp, 80, 60);
        this.sendProfileToPlayer(wp.id);
      }
    }

    this.matchResult = {
      mode: this.mode,
      winnerTitle,
      reason,
      restartIn: 12,
      standings,
    };
  }

  private broadcastSystemNotice(message: string) {
    const payload = JSON.stringify({ type: 'room:notice', message });
    this.clients.forEach((ws) => {
      if (ws.readyState === 1) ws.send(payload);
    });
  }

  /**
   * Authoritative 20Hz simulation tick (dt = 0.05s)
   */
  public tick(dt: number) {
    if (this.players.size === 0) return;

    // 1. Handle match-end countdown & auto-restart
    if (this.matchResult) {
      this.matchResult.restartIn -= dt;
      if (this.matchResult.restartIn <= 0) {
        this.resetWorldForMode(this.mode);
      }
      this.broadcastSnapshot();
      return;
    }

    // 2. Match timer
    this.matchTimeLeft = Math.max(0, this.matchTimeLeft - dt);
    if (this.matchTimeLeft <= 0) {
      if (this.mode === 'team3v3') {
        const winner =
          this.teamScores.celeste >= this.teamScores.rojo ? 'celeste' : 'rojo';
        const winIds = Array.from(this.players.values())
          .filter((p) => p.team === winner)
          .map((p) => p.id);
        this.finishMatch(
          winner === 'celeste' ? '¡Gana el Equipo Celeste!' : '¡Gana el Equipo Rojo!',
          `Marcador final: Celeste ${Math.round(this.teamScores.celeste)} - Rojo ${Math.round(this.teamScores.rojo)}`,
          winIds
        );
      } else if (this.mode === 'ffa') {
        const sorted = Array.from(this.players.values()).sort(
          (a, b) => b.score - a.score
        );
        const top = sorted[0];
        this.finishMatch(
          top ? `¡${top.name} domina la ET7!` : 'Fin de la Ronda',
          'Mayor puntuación al finalizar el tiempo.',
          top ? [top.id] : []
        );
      } else {
        this.finishMatch(
          'Tiempo agotado en Cooperativo',
          '¡Vuelvan a intentarlo para derrotar a Director Cyber-X!',
          []
        );
      }
      this.broadcastSnapshot();
      return;
    }

    // 3. World Events timer
    if (this.activeEvent) {
      this.activeEvent.timeLeft -= dt;
      if (this.activeEvent.timeLeft <= 0) {
        this.activeEvent = null;
      }
    } else {
      this.nextEventTimer -= dt;
      if (this.nextEventTimer <= 0) {
        this.nextEventTimer = 42 + Math.random() * 18;
        this.triggerRandomWorldEvent();
      }
    }

    // 4. Update Players (energy regen, buffs, stun/freeze, knockback, respawn, loot pickup)
    const energyRegen =
      this.activeEvent?.kind === 'overload' ? 24 : 12;

    this.players.forEach((p) => {
      if (p.hurtFlash > 0) p.hurtFlash = Math.max(0, p.hurtFlash - dt);
      if (p.castFlash > 0) p.castFlash = Math.max(0, p.castFlash - dt);
      if (p.basicCooldown > 0) p.basicCooldown = Math.max(0, p.basicCooldown - dt);
      p.powerCooldowns[0] = Math.max(0, p.powerCooldowns[0] - dt);
      p.powerCooldowns[1] = Math.max(0, p.powerCooldowns[1] - dt);

      if (p.status === 'dead') {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          const sp =
            SPAWN_POINTS[Math.floor(Math.random() * SPAWN_POINTS.length)];
          p.x = sp.tx * TS + TS / 2;
          p.y = sp.ty * TS + TS / 2;
          p.hp = p.maxHp;
          p.shield = p.maxShield;
          p.energy = p.maxEnergy;
          p.status = 'alive';
          p.respawnTimer = 0;
        }
        return;
      }

      p.energy = Math.min(p.maxEnergy, p.energy + energyRegen * dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
      if (p.freezeTimer > 0) p.freezeTimer = Math.max(0, p.freezeTimer - dt);
      if (p.invisTimer > 0) p.invisTimer = Math.max(0, p.invisTimer - dt);
      if (p.speedTimer > 0) p.speedTimer = Math.max(0, p.speedTimer - dt);
      if (p.shieldBuffTimer > 0) {
        p.shieldBuffTimer = Math.max(0, p.shieldBuffTimer - dt);
      }
      if (p.tempPowerTimer > 0) {
        p.tempPowerTimer -= dt;
        if (p.tempPowerTimer <= 0) {
          p.tempPower = null;
          p.tempPowerTimer = 0;
        }
      }

      // Apply decaying knockback safely against walls
      if (Math.abs(p.knockVx) > 4 || Math.abs(p.knockVy) > 4) {
        const nx = p.x + p.knockVx * dt;
        const ny = p.y + p.knockVy * dt;
        if (!this.isWallBlocked(Math.floor(nx / TS), Math.floor(p.y / TS))) {
          p.x = Math.max(20, Math.min(WORLD_W - 20, nx));
        }
        if (!this.isWallBlocked(Math.floor(p.x / TS), Math.floor(ny / TS))) {
          p.y = Math.max(20, Math.min(WORLD_H - 20, ny));
        }
        p.knockVx *= Math.pow(0.04, dt);
        p.knockVy *= Math.pow(0.04, dt);
      }

      // Compute primary visual status flag
      if (p.freezeTimer > 0) p.status = 'frozen';
      else if (p.stunTimer > 0) p.status = 'stunned';
      else if (p.invisTimer > 0) p.status = 'invisible';
      else if (p.shieldBuffTimer > 0) p.status = 'shielded';
      else if (p.speedTimer > 0) p.status = 'speed';
      else p.status = 'alive';

      // Atomic server-side loot pickup (impossible to duplicate!)
      for (const [lootId, item] of Array.from(this.loot.entries())) {
        if (Math.hypot(p.x - item.x, p.y - item.y) <= 28) {
          this.loot.delete(lootId);
          this.applyLootToPlayer(p, item);
        }
      }
    });

    // 5. Update Projectiles (wall collision + enemy/player hit + special power effects)
    for (const [id, proj] of Array.from(this.projectiles.entries())) {
      proj.life -= dt;
      const stepX = proj.vx * dt;
      const stepY = proj.vy * dt;
      proj.x += stepX;
      proj.y += stepY;
      proj.traveled += Math.hypot(stepX, stepY);

      if (proj.life <= 0 || proj.traveled >= proj.maxRange) {
        this.projectiles.delete(id);
        continue;
      }

      const tx = Math.floor(proj.x / TS);
      const ty = Math.floor(proj.y / TS);
      const ownerPlayer =
        proj.ownerKind === 'player' ? this.players.get(proj.ownerId) : undefined;

      // Hit wall or destructible prop
      const hitWall = this.isWallBlocked(tx, ty);
      const hitProp =
        proj.ownerKind === 'player' &&
        PROP_BY_TILE.has(`${tx},${ty}`) &&
        !this.brokenTiles.has(`${tx},${ty}`);

      if (hitWall || hitProp) {
        if (proj.ownerKind === 'player') {
          this.damageDestructibleTile(tx, ty, proj.damage + 16, ownerPlayer);
          if (proj.kind === 'fireball') {
            this.explodeFireball(proj.x, proj.y, ownerPlayer);
          }
        }
        this.projectiles.delete(id);
        continue;
      }

      // Check hits on targets
      let consumed = false;
      if (proj.ownerKind === 'player' && ownerPlayer) {
        // Enemies
        for (const enemy of Array.from(this.enemies.values())) {
          if (proj.hitIds.has(enemy.id)) continue;
          const rad = enemy.kind === 'boss' ? 30 : 18;
          if (Math.hypot(proj.x - enemy.x, proj.y - enemy.y) <= rad + proj.radius) {
            proj.hitIds.add(enemy.id);
            const mag = Math.hypot(proj.vx, proj.vy) || 1;
            const kx = (proj.vx / mag) * 160;
            const ky = (proj.vy / mag) * 160;

            if (proj.kind === 'freeze') {
              enemy.freezeTimer = Math.max(enemy.freezeTimer, 2.2);
              this.pushVfx({
                kind: 'freeze',
                x: enemy.x,
                y: enemy.y,
                radius: 28,
                color: '#22d3ee',
                label: 'CONGELADO',
              });
            } else if (proj.kind === 'electricity') {
              enemy.stunTimer = Math.max(enemy.stunTimer, 0.9);
              this.chainLightningFrom(enemy.x, enemy.y, ownerPlayer, enemy.id);
            } else if (proj.kind === 'fireball') {
              this.explodeFireball(proj.x, proj.y, ownerPlayer);
            }

            this.applyDamageToEnemy(enemy, proj.damage, kx, ky, ownerPlayer);
            consumed = true;
            break;
          }
        }

        // Rival players
        if (!consumed) {
          for (const other of Array.from(this.players.values())) {
            if (!this.canPlayerHurtPlayer(ownerPlayer, other)) continue;
            if (Math.hypot(proj.x - other.x, proj.y - other.y) <= 18 + proj.radius) {
              const mag = Math.hypot(proj.vx, proj.vy) || 1;
              if (proj.kind === 'freeze') {
                other.freezeTimer = Math.max(other.freezeTimer, 2.0);
              } else if (proj.kind === 'electricity') {
                other.stunTimer = Math.max(other.stunTimer, 0.9);
              } else if (proj.kind === 'fireball') {
                this.explodeFireball(proj.x, proj.y, ownerPlayer);
              }
              this.applyDamageToPlayer(
                other,
                proj.damage,
                (proj.vx / mag) * 185,
                (proj.vy / mag) * 185,
                ownerPlayer
              );
              consumed = true;
              break;
            }
          }
        }
      } else {
        // Enemy projectile hitting players
        for (const target of Array.from(this.players.values())) {
          if (target.status === 'dead') continue;
          if (Math.hypot(proj.x - target.x, proj.y - target.y) <= 16 + proj.radius) {
            const mag = Math.hypot(proj.vx, proj.vy) || 1;
            this.applyDamageToPlayer(
              target,
              proj.damage,
              (proj.vx / mag) * 140,
              (proj.vy / mag) * 140
            );
            consumed = true;
            break;
          }
        }
      }

      if (consumed) {
        this.projectiles.delete(id);
      }
    }

    // 6. Update Electric Traps
    const nowMs = Date.now();
    for (const [trapId, trap] of Array.from(this.traps.entries())) {
      if (nowMs >= trap.expiresAt) {
        this.traps.delete(trapId);
        continue;
      }
      const owner = this.players.get(trap.ownerId);
      let triggered = false;

      this.enemies.forEach((e) => {
        if (triggered) return;
        if (Math.hypot(e.x - trap.x, e.y - trap.y) <= trap.radius) {
          triggered = true;
          e.stunTimer = Math.max(e.stunTimer, 1.8);
          this.applyDamageToEnemy(e, 34, 0, 0, owner);
        }
      });

      if (!triggered && owner) {
        this.players.forEach((other) => {
          if (triggered || !this.canPlayerHurtPlayer(owner, other)) return;
          if (Math.hypot(other.x - trap.x, other.y - trap.y) <= trap.radius) {
            triggered = true;
            other.stunTimer = Math.max(other.stunTimer, 1.8);
            this.applyDamageToPlayer(other, 34, 0, 0, owner);
          }
        });
      }

      if (triggered) {
        this.pushVfx({
          kind: 'trap_trigger',
          x: trap.x,
          y: trap.y,
          radius: 48,
          color: '#facc15',
          label: '¡TRAMPA!',
        });
        this.traps.delete(trapId);
      }
    }

    // 7. Update AI Enemies & 3-Phase Boss
    this.updateEnemies(dt);
    this.enemySpawnTimer -= dt;
    if (this.enemySpawnTimer <= 0) {
      this.enemySpawnTimer = 14;
      if (this.enemies.size < 6) {
        this.spawnWaveEnemies(2);
      }
    }

    // 8. Update Rubble 10s Regeneration
    for (const [key, patch] of Array.from(this.rubble.entries())) {
      if (!patch.destroyed) continue;
      patch.respawnTimer -= dt;
      if (patch.respawnTimer <= 0) {
        this.rubble.delete(key);
        for (let dy = 0; dy < patch.h; dy++) {
          for (let dx = 0; dx < patch.w; dx++) {
            this.brokenTiles.delete(`${patch.tx + dx},${patch.ty + dy}`);
          }
        }
      }
    }

    // 9. Update Exploration Node Cooldowns & Dynamic Mission Timers
    for (const node of this.explorationNodes) {
      if (!node.ready) {
        node.cooldown -= dt;
        if (node.cooldown <= 0) {
          node.cooldown = 0;
          node.ready = true;
        }
      }
    }

    for (let i = 0; i < this.missions.length; i++) {
      const m = this.missions[i];
      if (m.status === 'active') {
        m.timeLeft -= dt;
        if (m.timeLeft <= 0) {
          m.status = 'expired';
          this.missions[i] = this.createRandomMission();
        }
      } else {
        m.timeLeft -= dt;
        if (m.timeLeft <= 0 || m.status === 'completed') {
          // Replace completed mission after a short pause
          if (m.timeLeft > 4) m.timeLeft = 4;
          if (m.timeLeft <= 0) {
            this.missions[i] = this.createRandomMission();
          }
        }
      }
    }

    // 10. Update 3v3 Capture Points
    if (this.mode === 'team3v3') {
      for (const cp of this.capturePoints) {
        const cx = cp.tx * TS + TS / 2;
        const cy = cp.ty * TS + TS / 2;
        let celesteIn = 0;
        let rojoIn = 0;
        this.players.forEach((p) => {
          if (p.status === 'dead') return;
          if (Math.hypot(p.x - cx, p.y - cy) <= cp.radius) {
            if (p.team === 'celeste') celesteIn++;
            else if (p.team === 'rojo') rojoIn++;
          }
        });
        if (celesteIn > rojoIn) {
          cp.progress = Math.min(100, cp.progress + (celesteIn - rojoIn) * 24 * dt);
        } else if (rojoIn > celesteIn) {
          cp.progress = Math.max(-100, cp.progress - (rojoIn - celesteIn) * 24 * dt);
        }
        if (cp.progress >= 80) cp.owner = 'celeste';
        else if (cp.progress <= -80) cp.owner = 'rojo';

        if (cp.owner === 'celeste') this.teamScores.celeste += 1.4 * dt;
        if (cp.owner === 'rojo') this.teamScores.rojo += 1.4 * dt;
      }

      if (this.teamScores.celeste >= 100 || this.teamScores.rojo >= 100) {
        const winTeam =
          this.teamScores.celeste >= 100 ? 'celeste' : 'rojo';
        const winIds = Array.from(this.players.values())
          .filter((p) => p.team === winTeam)
          .map((p) => p.id);
        this.finishMatch(
          winTeam === 'celeste'
            ? '¡Equipo Celeste Captura la ET7!'
            : '¡Equipo Rojo Captura la ET7!',
          'Alcanzaron los 100 puntos de control escolar.',
          winIds
        );
      }
    }

    this.broadcastSnapshot();
  }

  private applyLootToPlayer(p: InternalPlayer, item: ServerLootState) {
    this.advanceMissions('recover', 1);
    if (item.isChest) {
      this.profileStore.recordStat(p.profileId, { chestsOpened: 1 });
      this.advanceMissions('chest', 1);
    }

    switch (item.kind) {
      case 'coin':
        this.grantRewards(p, 5, item.value);
        break;
      case 'xp_orb':
        this.grantRewards(p, item.value, 0);
        break;
      case 'medkit':
        if (p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + 30);
        } else {
          this.addInventoryItem(p, 'medkit', 'Poción de Vida', 1);
        }
        break;
      case 'energy':
        p.energy = Math.min(p.maxEnergy, p.energy + 35);
        break;
      case 'shield':
        p.shield = Math.min(p.maxShield, p.shield + 28);
        break;
      case 'key':
        p.keys += 1;
        this.advanceMissions('keys', 1);
        this.grantRewards(p, 20, 15);
        break;
      case 'temp_power':
        if (item.powerId) {
          p.tempPower = item.powerId;
          p.tempPowerTimer = 18;
        }
        break;
      case 'legendary':
        this.addInventoryItem(p, 'legendary', 'Reliquia ET7', 1);
        this.grantRewards(p, 55, 45);
        break;
      case 'component':
        this.addInventoryItem(p, 'component', 'Componente Taller', 1);
        break;
      case 'food':
        p.hp = Math.min(p.maxHp, p.hp + 20);
        break;
      case 'scroll':
        this.addInventoryItem(p, 'scroll', 'Pergamino Secreto', 1);
        break;
    }

    this.pushVfx({
      kind: 'loot_pickup',
      x: item.x,
      y: item.y,
      color: item.color,
      label: item.label,
    });
  }

  private chainLightningFrom(
    x: number,
    y: number,
    attacker: InternalPlayer,
    skipEnemyId: string
  ) {
    let jumps = 0;
    this.enemies.forEach((other) => {
      if (jumps >= 2 || other.id === skipEnemyId) return;
      if (Math.hypot(other.x - x, other.y - y) <= 115) {
        jumps += 1;
        other.stunTimer = Math.max(other.stunTimer, 0.7);
        this.pushVfx({
          kind: 'chain_lightning',
          x,
          y,
          x2: other.x,
          y2: other.y,
          color: '#38bdf8',
        });
        this.applyDamageToEnemy(other, 14, 0, 0, attacker);
      }
    });
  }

  private explodeFireball(x: number, y: number, attacker?: InternalPlayer) {
    const r = 68;
    this.pushVfx({ kind: 'explosion', x, y, radius: r, color: '#f97316' });
    this.enemies.forEach((e) => {
      const d = Math.hypot(e.x - x, e.y - y);
      if (d <= r) {
        this.applyDamageToEnemy(e, 18, 0, 0, attacker);
      }
    });
    if (attacker) {
      this.players.forEach((other) => {
        if (!this.canPlayerHurtPlayer(attacker, other)) return;
        if (Math.hypot(other.x - x, other.y - y) <= r) {
          this.applyDamageToPlayer(other, 18, 0, 0, attacker);
        }
      });
    }
    const cx = Math.floor(x / TS);
    const cy = Math.floor(y / TS);
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        this.damageDestructibleTile(cx + dx, cy + dy, 45, attacker);
      }
    }
  }

  private updateEnemies(dt: number) {
    this.enemies.forEach((e) => {
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.attackFlash > 0) e.attackFlash = Math.max(0, e.attackFlash - dt);
      if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
      if (e.specialCooldown > 0) {
        e.specialCooldown = Math.max(0, e.specialCooldown - dt);
      }

      // Knockback decay
      if (Math.abs(e.knockVx) > 4 || Math.abs(e.knockVy) > 4) {
        const nx = e.x + e.knockVx * dt;
        const ny = e.y + e.knockVy * dt;
        if (!this.isWallBlocked(Math.floor(nx / TS), Math.floor(e.y / TS))) {
          e.x = nx;
        }
        if (!this.isWallBlocked(Math.floor(e.x / TS), Math.floor(ny / TS))) {
          e.y = ny;
        }
        e.knockVx *= Math.pow(0.05, dt);
        e.knockVy *= Math.pow(0.05, dt);
      }

      if (e.freezeTimer > 0) {
        e.freezeTimer = Math.max(0, e.freezeTimer - dt);
        return;
      }
      if (e.stunTimer > 0) {
        e.stunTimer = Math.max(0, e.stunTimer - dt);
        return;
      }

      // Find nearest visible alive player within aggro range
      let target: InternalPlayer | null = null;
      let bestDist = e.kind === 'boss' ? 440 : 230;
      this.players.forEach((p) => {
        if (p.status === 'dead' || p.invisTimer > 0) return;
        const d = Math.hypot(p.x - e.x, p.y - e.y);
        if (d < bestDist) {
          bestDist = d;
          target = p;
        }
      });

      if (target) {
        const tgt = target as InternalPlayer;
        const dx = tgt.x - e.x;
        const dy = tgt.y - e.y;
        const dist = Math.hypot(dx, dy) || 1;
        const nx = dx / dist;
        const ny = dy / dist;

        if (Math.abs(nx) > Math.abs(ny)) e.dir = nx < 0 ? 'left' : 'right';
        else e.dir = ny < 0 ? 'up' : 'down';

        // Move toward player if outside melee range (ghosts float smoothly around obstacles)
        const stopDist = e.kind === 'robot' ? 115 : e.kind === 'boss' ? 76 : 24;
        if (dist > stopDist) {
          const spd = e.speed * (e.kind === 'boss' && e.phase === 3 ? 1.35 : 1);
          const tryX = e.x + nx * spd * dt;
          const tryY = e.y + ny * spd * dt;
          const ignoreWalls = e.kind === 'ghost';
          if (
            ignoreWalls ||
            !this.isWallBlocked(Math.floor(tryX / TS), Math.floor(e.y / TS))
          ) {
            e.x = Math.max(24, Math.min(WORLD_W - 24, tryX));
          }
          if (
            ignoreWalls ||
            !this.isWallBlocked(Math.floor(e.x / TS), Math.floor(tryY / TS))
          ) {
            e.y = Math.max(24, Math.min(WORLD_H - 24, tryY));
          }
        }

        // Melee / Ranged Attacks
        if (e.kind === 'boss') {
          this.runBossCombatAI(e, tgt, dist, nx, ny);
        } else if (e.kind === 'robot' && dist < 220 && e.attackCooldown <= 0) {
          e.attackCooldown = 1.65;
          e.attackFlash = 0.2;
          const pid = this.nextId('eproj');
          this.projectiles.set(pid, {
            id: pid,
            ownerId: e.id,
            ownerKind: 'enemy',
            team: 'none',
            kind: 'robot_zap',
            x: e.x + nx * 14,
            y: e.y + ny * 14,
            vx: nx * 240,
            vy: ny * 240,
            radius: 6,
            color: '#facc15',
            damage: e.damage,
            life: 1.1,
            maxRange: 240,
            traveled: 0,
            hitIds: new Set(),
          });
        } else if (dist <= 32 && e.attackCooldown <= 0) {
          e.attackCooldown = 1.1;
          e.attackFlash = 0.25;
          this.applyDamageToPlayer(tgt, e.damage, nx * 160, ny * 160);
        }
      } else {
        // Gentle patrol around home anchor
        e.patrolAngle += dt * 0.85;
        const tx = e.homeX + Math.cos(e.patrolAngle) * 48;
        const ty = e.homeY + Math.sin(e.patrolAngle) * 48;
        const dx = tx - e.x;
        const dy = ty - e.y;
        const d = Math.hypot(dx, dy) || 1;
        const step = e.speed * 0.45 * dt;
        const nx = e.x + (dx / d) * step;
        const ny = e.y + (dy / d) * step;
        if (!this.isWallBlocked(Math.floor(nx / TS), Math.floor(e.y / TS))) {
          e.x = nx;
        }
        if (!this.isWallBlocked(Math.floor(e.x / TS), Math.floor(ny / TS))) {
          e.y = ny;
        }
      }
    });
  }

  private runBossCombatAI(
    boss: InternalEnemy,
    tgt: InternalPlayer,
    dist: number,
    nx: number,
    ny: number
  ) {
    // Melee slam if close
    if (dist <= 44 && boss.attackCooldown <= 0) {
      boss.attackCooldown = 1.1;
      boss.attackFlash = 0.3;
      this.applyDamageToPlayer(tgt, boss.damage, nx * 240, ny * 240);
      return;
    }

    // Twin aimed bolts (all phases)
    if (boss.attackCooldown <= 0) {
      boss.attackCooldown = boss.phase === 3 ? 0.95 : 1.35;
      boss.attackFlash = 0.25;
      const baseAngle = Math.atan2(ny, nx);
      const offsets = boss.phase === 1 ? [-0.14, 0.14] : [-0.22, 0, 0.22];
      for (const off of offsets) {
        const ang = baseAngle + off;
        const id = this.nextId('bproj');
        this.projectiles.set(id, {
          id,
          ownerId: boss.id,
          ownerKind: 'enemy',
          team: 'none',
          kind: 'boss_orb',
          x: boss.x + Math.cos(ang) * 20,
          y: boss.y + Math.sin(ang) * 20,
          vx: Math.cos(ang) * 245,
          vy: Math.sin(ang) * 245,
          radius: 8,
          color: boss.phase === 3 ? '#f43f5e' : '#a855f7',
          damage: 16,
          life: 1.5,
          maxRange: 360,
          traveled: 0,
          hitIds: new Set(),
        });
      }
    }

    // Phase 2 & 3 radial nova & phase 3 shockwave dash
    if (boss.phase >= 2 && boss.specialCooldown <= 0) {
      boss.specialCooldown = boss.phase === 3 ? 4.2 : 5.5;
      const rays = boss.phase === 3 ? 12 : 8;
      for (let i = 0; i < rays; i++) {
        const ang = (Math.PI * 2 * i) / rays;
        const id = this.nextId('bnova');
        this.projectiles.set(id, {
          id,
          ownerId: boss.id,
          ownerKind: 'enemy',
          team: 'none',
          kind: 'boss_orb',
          x: boss.x,
          y: boss.y,
          vx: Math.cos(ang) * 210,
          vy: Math.sin(ang) * 210,
          radius: 7,
          color: boss.phase === 3 ? '#fbbf24' : '#c084fc',
          damage: 15,
          life: 1.4,
          maxRange: 300,
          traveled: 0,
          hitIds: new Set(),
        });
      }
      this.pushVfx({
        kind: 'shockwave',
        x: boss.x,
        y: boss.y,
        radius: 110,
        color: boss.phase === 3 ? '#f43f5e' : '#a855f7',
      });
    }
  }

  public getSnapshotPayload(): RoomSnapshotPayload {
    const players: PlayerSurvivalStats[] = Array.from(this.players.values()).map(
      ({ knockVx: _kx, knockVy: _ky, visitedZones: _vz, ...rest }) => rest
    );
    const enemies: ServerEnemyState[] = Array.from(this.enemies.values()).map(
      ({
        homeX: _hx,
        homeY: _hy,
        patrolAngle: _pa,
        attackCooldown: _ac,
        specialCooldown: _sc,
        knockVx: _kx,
        knockVy: _ky,
        ...rest
      }) => rest
    );
    const projectiles: ServerProjectileState[] = Array.from(
      this.projectiles.values()
    ).map(({ damage: _d, life: _l, maxRange: _mr, traveled: _t, hitIds: _h, ...rest }) => rest);
    const traps: ServerTrapState[] = Array.from(this.traps.values()).map(
      ({ expiresAt: _ex, ...rest }) => rest
    );

    const payload: RoomSnapshotPayload = {
      roomId: this.id,
      mode: this.mode,
      matchTimeLeft: Math.ceil(this.matchTimeLeft),
      teamScores: {
        celeste: Math.floor(this.teamScores.celeste),
        rojo: Math.floor(this.teamScores.rojo),
      },
      players,
      enemies,
      loot: Array.from(this.loot.values()),
      projectiles,
      traps,
      rubble: Array.from(this.rubble.values()),
      missions: this.missions,
      capturePoints: this.capturePoints,
      explorationNodes: this.explorationNodes,
      activeEvent: this.activeEvent,
      matchResult: this.matchResult,
      vfx: this.pendingVfx,
    };

    this.pendingVfx = [];
    return payload;
  }

  private broadcastSnapshot() {
    const payload = JSON.stringify({
      type: 'room:state',
      state: this.getSnapshotPayload(),
    });
    this.clients.forEach((ws) => {
      if (ws.readyState === 1) {
        ws.send(payload);
      }
    });
  }
}
