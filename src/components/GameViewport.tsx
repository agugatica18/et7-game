import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Backpack,
  Coins,
  Compass,
  Cpu,
  Flame,
  Heart,
  HelpCircle,
  KeyRound,
  MapPin,
  Moon,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Sun,
  Sunset,
  Swords,
  Target,
  UserCheck,
  Users,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { gameAudio } from '../game/audio';
import {
  createAmbientMotes,
  drawAtmosphericParticles,
  drawLivingPropMicroAnimations,
  updateAmbientMotes,
  type AmbientMote,
} from '../game/graphics/atmosphere';
import {
  drawBlackoutOverlay,
  drawCapturePoints,
  drawCharacterAccessory,
  drawDamagedRubbleCracks,
  drawElectricTraps,
  drawExplorationNodes,
  drawFloatingCombatTexts,
  drawPlayerSurvivalEffects,
  drawServerEnemy,
  drawServerLoot,
  drawServerProjectiles,
  drawVisualBursts,
  type ActiveVisualBurst,
} from '../game/graphics/combatVfx';
import {
  drawScreenVignette,
  drawWorldLightingPass,
} from '../game/graphics/lighting';
import {
  drawArgentineFlag,
  renderET7FloorCanvas,
  renderET7ForegroundCanvas,
  renderET7MapCanvas,
} from '../game/mapRenderer';
import { createCampusCollectibles, createCampusNpcs } from '../game/npcs';
import {
  DIRECTION_ROW,
  getStudentSpriteSheet,
  PLAYABLE_COLOR_OPTIONS,
  SPRITE_FRAME_SIZE,
  STUDENT_PALETTES,
} from '../game/spriteSheet';
import {
  POWER_BY_ID,
  SCHOOL_LOGO_URL,
  type AccessoryId,
  type FloatingCombatText,
  type GameMode,
  type PersistentProfile,
  type PlayerSurvivalStats,
  type PowerId,
  type RoomSnapshotPayload,
  type ServerEnemyState,
} from '../game/survivalConfig';
import type {
  CampusZone,
  CollectibleItem,
  Direction,
  DustParticle,
  EnergyProjectile,
  GameState,
  InteractiveSpot,
  LightingMood,
  MapBlueprint,
  MapProp,
  NpcStudent,
  RemotePlayer,
  RubblePatch,
  ShockwaveEffect,
  SoccerBall,
} from '../game/types';
import { SurvivalHud, type LeaderboardEntry } from './SurvivalHud';
import { TouchJoystick, type JoystickVector } from './TouchJoystick';

export type GameOverlayPanel =
  | 'none'
  | 'map'
  | 'missions'
  | 'powers'
  | 'ranking'
  | 'controls';

interface GameViewportProps {
  blueprint: MapBlueprint;
  gameState: GameState;
  setGameState: React.Dispatch<React.SetStateAction<GameState>>;
  activePanel: GameOverlayPanel;
  setActivePanel: React.Dispatch<React.SetStateAction<GameOverlayPanel>>;
}

type ZoomMode = 1 | 1.5 | 2;

const GRAVITY = 780;
const JUMP_VELOCITY = 255;
const REGEN_SECONDS = 10;

function getOrCreateProfileId(): string {
  if (typeof window === 'undefined') {
    return `prof_${Math.random().toString(36).slice(2, 10)}`;
  }
  const existing = localStorage.getItem('et7_profile_id');
  if (existing && existing.length >= 6) return existing;
  const created = `prof_${Date.now().toString(36)}_${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  localStorage.setItem('et7_profile_id', created);
  return created;
}

export const GameViewport: React.FC<GameViewportProps> = ({
  blueprint,
  gameState,
  setGameState,
  activePanel,
  setActivePanel,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const avatarPreviewRef = useRef<HTMLCanvasElement | null>(null);
  const profileIdRef = useRef<string>(getOrCreateProfileId());

  // Player Customization & Online Room State
  const [playerName, setPlayerName] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('et7_player_name') || 'Agus ET7';
    }
    return 'Agus ET7';
  });
  const [playerColorIdx, setPlayerColorIdx] = useState<number>(() => {
    if (typeof window !== 'undefined') {
      const saved = Number(localStorage.getItem('et7_player_color'));
      if (!Number.isNaN(saved) && saved >= 0 && saved <= 5) return saved;
    }
    return 0;
  });
  const [selectedMode, setSelectedMode] = useState<GameMode>('coop');
  const [roomCodeInput, setRoomCodeInput] = useState<string>('et7-sala-1');
  const [activeRoomId, setActiveRoomId] = useState<string>('et7-sala-1');
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [onlineRoster, setOnlineRoster] = useState<
    { id: string; name: string; colorIndex: number; isSelf: boolean; team?: string }[]
  >([]);

  // Authoritative Survival RPG State
  const [snapshot, setSnapshot] = useState<RoomSnapshotPayload | null>(null);
  const [profile, setProfile] = useState<PersistentProfile | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [systemNotice, setSystemNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [zoom, setZoom] = useState<ZoomMode>(1.5);
  const [lightingMood, setLightingMood] = useState<LightingMood>('golden');
  const [muted, setMuted] = useState(false);
  const [currentZone, setCurrentZone] = useState<CampusZone | null>(null);
  const [discoveredZones, setDiscoveredZones] = useState<string[]>([]);
  const [talkedNpcs, setTalkedNpcs] = useState<string[]>([]);
  const [collectedItems, setCollectedItems] = useState<string[]>([]);
  const [goalsScored, setGoalsScored] = useState(0);
  const [destroyedCount, setDestroyedCount] = useState(0);
  const [showHelpHud, setShowHelpHud] = useState(true);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(pointer: coarse)').matches ||
      navigator.maxTouchPoints > 0
    );
  });
  const [activeDialog, setActiveDialog] = useState<{
    title: string;
    message: string;
  } | null>(null);
  const [nearbyPrompt, setNearbyPrompt] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(pointer: coarse)');
    const update = () => {
      setIsTouchDevice(mq.matches || navigator.maxTouchPoints > 0);
    };
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  // Pre-rendered HD-2D base map, floor-only canvas (destruction reveal), and foreground tree canopy layer
  const mapCanvas = useMemo(
    () =>
      renderET7MapCanvas(blueprint, {
        includeStaticFlag: false,
        includeTreeCanopies: false,
      }),
    [blueprint]
  );
  const floorCanvas = useMemo(
    () => renderET7FloorCanvas(blueprint),
    [blueprint]
  );
  const foregroundCanvas = useMemo(
    () => renderET7ForegroundCanvas(blueprint),
    [blueprint]
  );
  const treeCanopyList = useMemo(
    () =>
      blueprint.props
        .filter(
          (p) =>
            p.kind === 'tree_green' ||
            p.kind === 'tree_pink' ||
            p.kind === 'tree_courtyard'
        )
        .map((p) => ({
          tx: p.tx,
          ty: p.ty,
          cx: p.tx * blueprint.tileSize + blueprint.tileSize / 2,
          cy:
            p.ty * blueprint.tileSize +
            blueprint.tileSize / 2 +
            (p.kind === 'tree_courtyard' ? 4 : 0),
          r: p.kind === 'tree_courtyard' ? 42 : 36,
        })),
    [blueprint]
  );
  const spriteSheets = useMemo(
    () => STUDENT_PALETTES.map((_, idx) => getStudentSpriteSheet(idx)),
    []
  );

  // Fast prop lookup by tile coordinates
  const propByTileMap = useMemo(() => {
    const map = new Map<string, MapProp>();
    for (const p of blueprint.props) {
      if (p.kind === 'flagpole') continue;
      const w = p.w ?? 1;
      const h = p.h ?? 1;
      for (let dy = 0; dy < h; dy++) {
        for (let dx = 0; dx < w; dx++) {
          map.set(`${p.tx + dx},${p.ty + dy}`, p);
        }
      }
    }
    return map;
  }, [blueprint.props]);

  // Live simulation refs
  const playerRef = useRef({
    id: `p_${Math.random().toString(36).slice(2, 10)}`,
    name: playerName,
    colorIndex: playerColorIdx,
    x: blueprint.spawn.tx * blueprint.tileSize + blueprint.tileSize / 2,
    y: blueprint.spawn.ty * blueprint.tileSize + blueprint.tileSize / 2,
    z: 0,
    vz: 0,
    dir: 'up' as Direction,
    moving: false,
    running: false,
    animTime: 0,
    stepAccum: 0,
    targetX: null as number | null,
    targetY: null as number | null,
    castFlash: 0,
  });

  const remotePlayersRef = useRef<Map<string, RemotePlayer>>(new Map());
  const wsRef = useRef<WebSocket | null>(null);
  const snapshotRef = useRef<RoomSnapshotPayload | null>(null);
  const selfStatsRef = useRef<PlayerSurvivalStats | null>(null);
  const visualBurstsRef = useRef<ActiveVisualBurst[]>([]);
  const floatingTextsRef = useRef<FloatingCombatText[]>([]);
  const prevBrokenCountRef = useRef<number>(0);
  const prevEventKindRef = useRef<string | null>(null);
  const noticeTimeoutRef = useRef<number | null>(null);
  const npcsRef = useRef<NpcStudent[]>(createCampusNpcs(blueprint));
  const itemsRef = useRef<CollectibleItem[]>(createCampusCollectibles());
  const ambientMotesRef = useRef<AmbientMote[]>(createAmbientMotes(blueprint));
  const particlesRef = useRef<DustParticle[]>([]);
  const projectilesRef = useRef<EnergyProjectile[]>([]);
  const shockwavesRef = useRef<ShockwaveEffect[]>([]);
  const rubbleMapRef = useRef<Map<string, RubblePatch>>(new Map());
  const brokenTilesRef = useRef<Set<string>>(new Set());
  const shakeRef = useRef<number>(0);

  const ballRef = useRef<SoccerBall>({
    x: (blueprint.courtRect.x + blueprint.courtRect.w / 2) * blueprint.tileSize,
    y: (blueprint.courtRect.y + blueprint.courtRect.h / 2) * blueprint.tileSize,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
  });

  const cameraRef = useRef({
    x: playerRef.current.x,
    y: playerRef.current.y,
  });

  const keysRef = useRef<Set<string>>(new Set());
  const joystickVecRef = useRef<JoystickVector>({
    x: 0,
    y: 0,
    active: false,
    magnitude: 0,
  });
  const gameStateRef = useRef<GameState>(gameState);
  const zoomRef = useRef<ZoomMode>(zoom);
  const lightingMoodRef = useRef<LightingMood>(lightingMood);
  const lastZoneIdRef = useRef<string | null>(null);
  const discoveredRef = useRef<Set<string>>(new Set());
  const talkedRef = useRef<Set<string>>(new Set());
  const goalCooldownRef = useRef<number>(0);
  const shootCooldownRef = useRef<number>(0);
  const bombCooldownRef = useRef<number>(0);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  useEffect(() => {
    lightingMoodRef.current = lightingMood;
  }, [lightingMood]);

  const syncOnlineRosterState = useCallback(() => {
    const p = playerRef.current;
    const list: {
      id: string;
      name: string;
      colorIndex: number;
      isSelf: boolean;
    }[] = [
      {
        id: p.id,
        name: p.name.trim() || 'Alumno ET7',
        colorIndex: p.colorIndex,
        isSelf: true,
      },
    ];
    remotePlayersRef.current.forEach((rp) => {
      list.push({
        id: rp.id,
        name: rp.name,
        colorIndex: rp.colorIndex,
        isSelf: false,
      });
    });
    setOnlineRoster(list);
  }, []);

  // Keep playerRef synced when user edits name or color in UI
  useEffect(() => {
    const cleanName = playerName.trim().slice(0, 16) || 'Alumno ET7';
    playerRef.current.name = cleanName;
    playerRef.current.colorIndex = playerColorIdx;
    if (typeof window !== 'undefined') {
      localStorage.setItem('et7_player_name', cleanName);
      localStorage.setItem('et7_player_color', String(playerColorIdx));
    }
    syncOnlineRosterState();

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(
        JSON.stringify({
          type: 'player:profile',
          name: cleanName,
          colorIndex: playerColorIdx,
        })
      );
    }
  }, [playerName, playerColorIdx, syncOnlineRosterState]);

  // Draw live pixel-art character preview inside the Title Menu customization card
  useEffect(() => {
    if (gameState !== 'TITLE_MENU') return;
    let raf = 0;
    const start = performance.now();

    const renderAvatar = (now: number) => {
      const canvas = avatarPreviewRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          const opt =
            PLAYABLE_COLOR_OPTIONS[playerColorIdx] ?? PLAYABLE_COLOR_OPTIONS[0];
          const sheet = spriteSheets[opt.paletteIndex];
          const elapsed = (now - start) / 1000;
          const col = 2 + (Math.floor(elapsed * 6) % 4);
          ctx.drawImage(
            sheet,
            col * SPRITE_FRAME_SIZE,
            0,
            SPRITE_FRAME_SIZE,
            SPRITE_FRAME_SIZE,
            8,
            8,
            canvas.width - 16,
            canvas.height - 16
          );
        }
      }
      raf = requestAnimationFrame(renderAvatar);
    };
    raf = requestAnimationFrame(renderAvatar);
    return () => cancelAnimationFrame(raf);
  }, [gameState, playerColorIdx, spriteSheets]);

  const spawnBurst = useCallback(
    (
      x: number,
      y: number,
      count: number,
      colors: string[],
      speedMultiplier = 1,
      withArc = false
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const spd = (28 + Math.random() * 95) * speedMultiplier;
        const col = colors[Math.floor(Math.random() * colors.length)];
        particlesRef.current.push({
          x: x + (Math.random() - 0.5) * 12,
          y: y + (Math.random() - 0.5) * 12,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          life: 0.3 + Math.random() * 0.38,
          maxLife: 0.68,
          size: 2 + Math.floor(Math.random() * 4),
          color: col,
          z: withArc ? 2 : 0,
          vz: withArc ? 90 + Math.random() * 140 : 0,
        });
      }
    },
    []
  );

  // Spawn a directed plasma projectile (either local or remote player!)
  const spawnPlasmaProjectile = useCallback(
    (x: number, y: number, z: number, dir: Direction, isLocal: boolean) => {
      const dirVec =
        dir === 'up'
          ? [0, -1]
          : dir === 'down'
          ? [0, 1]
          : dir === 'left'
          ? [-1, 0]
          : [1, 0];

      const speed = 440;
      const startX = x + dirVec[0] * 14;
      const startY = y - z * 0.4 + dirVec[1] * 14;

      projectilesRef.current.push({
        id: `proj_${performance.now()}_${Math.random()}`,
        x: startX,
        y: startY,
        vx: dirVec[0] * speed,
        vy: dirVec[1] * speed,
        radius: 9,
        life: 0.95,
        maxLife: 0.95,
        trail: [{ x: startX, y: startY }],
      });

      spawnBurst(
        startX,
        startY,
        10,
        ['#38bdf8', '#bae6fd', '#818cf8'],
        0.8,
        false
      );
      if (isLocal || Math.hypot(playerRef.current.x - x, playerRef.current.y - y) < 420) {
        shakeRef.current = Math.max(shakeRef.current, isLocal ? 3.5 : 2);
        gameAudio.playPowerShoot();
      }
    },
    [spawnBurst]
  );

  // Spawn an expansive supernova bomb (either local or remote player!)
  const spawnSupernovaBomb = useCallback(
    (x: number, y: number, isLocal: boolean) => {
      shockwavesRef.current.push({
        id: `wave_${performance.now()}_${Math.random()}`,
        x,
        y,
        radius: 10,
        maxRadius: 156,
        life: 0.55,
        maxLife: 0.55,
        hitCells: new Set<string>(),
      });

      spawnBurst(
        x,
        y,
        46,
        ['#f43f5e', '#fbbf24', '#a855f7', '#38bdf8', '#ffffff'],
        1.85,
        true
      );

      if (isLocal || Math.hypot(playerRef.current.x - x, playerRef.current.y - y) < 480) {
        shakeRef.current = Math.max(shakeRef.current, isLocal ? 15 : 9);
        gameAudio.playMegaBomb();
      }

      for (const npc of npcsRef.current) {
        const d = Math.hypot(npc.x - x, npc.y - y);
        if (d < 190 && npc.z === 0) {
          npc.vz = 195 + Math.random() * 65;
        }
      }
      const ball = ballRef.current;
      const bDist = Math.hypot(ball.x - x, ball.y - y);
      if (bDist < 185 && bDist > 1) {
        ball.vx = ((ball.x - x) / bDist) * 320;
        ball.vy = ((ball.y - y) / bDist) * 320;
        ball.vz = 210;
      }
    },
    [spawnBurst]
  );

  const showTransientNotice = useCallback((text: string) => {
    setSystemNotice(text);
    if (noticeTimeoutRef.current) {
      window.clearTimeout(noticeTimeoutRef.current);
    }
    noticeTimeoutRef.current = window.setTimeout(() => {
      setSystemNotice(null);
    }, 3600);
  }, []);

  const applyServerSnapshot = useCallback(
    (state: RoomSnapshotPayload) => {
      snapshotRef.current = state;
      setSnapshot(state);

      // World event alert SFX
      const nextEventKind = state.activeEvent?.kind ?? null;
      if (nextEventKind && nextEventKind !== prevEventKindRef.current) {
        gameAudio.playEventAlert();
      }
      prevEventKindRef.current = nextEventKind;

      // Sync self + remote players from authoritative server snapshot
      const seenRemoteIds = new Set<string>();
      const roster: {
        id: string;
        name: string;
        colorIndex: number;
        isSelf: boolean;
        team?: string;
      }[] = [];

      for (const sp of state.players) {
        const isSelf = sp.id === playerRef.current.id;
        roster.push({
          id: sp.id,
          name: sp.name,
          colorIndex: sp.colorIndex,
          isSelf,
          team: sp.team,
        });

        if (isSelf) {
          selfStatsRef.current = sp;
          setDestroyedCount(sp.objectsBroken);
          // Authoritative snap on teleport, respawn, knockback, or severe desync
          const p = playerRef.current;
          const drift = Math.hypot(sp.x - p.x, sp.y - p.y);
          if (drift > 82 || sp.status === 'dead') {
            p.x = sp.x;
            p.y = sp.y;
            p.targetX = null;
            p.targetY = null;
          }
          if (sp.castFlash > p.castFlash) {
            p.castFlash = sp.castFlash;
          }
        } else {
          seenRemoteIds.add(sp.id);
          const existing = remotePlayersRef.current.get(sp.id);
          if (existing) {
            existing.name = sp.name;
            existing.colorIndex = sp.colorIndex;
            existing.targetX = sp.x;
            existing.targetY = sp.y;
            existing.targetZ = sp.z || 0;
            existing.dir = sp.dir;
            existing.moving = sp.moving;
            existing.running = sp.running;
            existing.castFlash = Math.max(existing.castFlash, sp.castFlash);
          } else {
            remotePlayersRef.current.set(sp.id, {
              id: sp.id,
              name: sp.name || 'Alumno ET7',
              colorIndex: sp.colorIndex ?? 0,
              x: sp.x,
              y: sp.y,
              z: sp.z || 0,
              targetX: sp.x,
              targetY: sp.y,
              targetZ: sp.z || 0,
              dir: sp.dir || 'down',
              moving: Boolean(sp.moving),
              running: Boolean(sp.running),
              animTime: Math.random(),
              castFlash: sp.castFlash || 0,
            });
          }
        }
      }

      remotePlayersRef.current.forEach((_val, key) => {
        if (!seenRemoteIds.has(key)) {
          remotePlayersRef.current.delete(key);
        }
      });
      setOnlineRoster(roster);

      // Sync authoritative destroyed rubble & 10s regeneration
      const nextBroken = new Set<string>();
      const nextRubble = new Map<string, RubblePatch>();
      for (const r of state.rubble) {
        if (!r.destroyed) continue;
        nextRubble.set(r.key, {
          key: r.key,
          tx: r.tx,
          ty: r.ty,
          w: r.w,
          h: r.h,
          kind: r.kind,
          respawnTimer: r.respawnTimer,
          maxTimer: r.maxTimer,
        });
        for (let dy = 0; dy < r.h; dy++) {
          for (let dx = 0; dx < r.w; dx++) {
            nextBroken.add(`${r.tx + dx},${r.ty + dy}`);
          }
        }
      }
      if (nextBroken.size < prevBrokenCountRef.current) {
        gameAudio.playRegenerate();
      }
      prevBrokenCountRef.current = nextBroken.size;
      brokenTilesRef.current = nextBroken;
      rubbleMapRef.current = nextRubble;

      // Consume authoritative VFX events into bursts, floating damage text & SFX
      if (Array.isArray(state.vfx) && state.vfx.length > 0) {
        const px = playerRef.current.x;
        const py = playerRef.current.y;
        for (const ev of state.vfx) {
          const near = Math.hypot(ev.x - px, ev.y - py) < 560;
          const color = ev.color || '#38bdf8';
          const life =
            ev.kind === 'shockwave' || ev.kind === 'boss_phase'
              ? 0.55
              : ev.kind === 'chain_lightning'
              ? 0.24
              : 0.4;

          visualBurstsRef.current.push({
            id: ev.id,
            kind: ev.kind,
            x: ev.x,
            y: ev.y,
            x2: ev.x2,
            y2: ev.y2,
            radius: ev.radius || 32,
            color,
            life,
            maxLife: life,
          });

          if (ev.label) {
            floatingTextsRef.current.push({
              id: `${ev.id}_txt`,
              x: ev.x + (Math.random() - 0.5) * 14,
              y: ev.y - 14,
              text: ev.label,
              color,
              life: 1.05,
              maxLife: 1.05,
            });
          }

          if (ev.kind === 'shockwave' || ev.kind === 'explosion') {
            spawnBurst(ev.x, ev.y, 26, [color, '#fbbf24', '#ffffff'], 1.45, true);
            if (near) {
              shakeRef.current = Math.max(
                shakeRef.current,
                ev.kind === 'shockwave' ? 12 : 7
              );
              if (ev.kind === 'shockwave') gameAudio.playMegaBomb();
              else gameAudio.playDestroy();
            }
          } else if (ev.kind === 'chain_lightning' || ev.kind === 'trap_trigger') {
            spawnBurst(ev.x, ev.y, 12, ['#38bdf8', '#fde047', '#ffffff'], 1.1, false);
            if (near) gameAudio.playElectric();
          } else if (ev.kind === 'freeze') {
            spawnBurst(ev.x, ev.y, 14, ['#22d3ee', '#ecfeff', '#bae6fd'], 0.9, false);
            if (near) gameAudio.playFreeze();
          } else if (ev.kind === 'heal' || ev.kind === 'shield') {
            spawnBurst(ev.x, ev.y, 12, [color, '#ffffff'], 0.75, true);
            if (near) gameAudio.playHeal();
          } else if (ev.kind === 'teleport') {
            spawnBurst(ev.x, ev.y, 14, ['#a855f7', '#38bdf8', '#ffffff'], 1.0, false);
            if (near) gameAudio.playTeleport();
          } else if (ev.kind === 'level_up') {
            spawnBurst(ev.x, ev.y, 24, ['#fde047', '#38bdf8', '#ffffff'], 1.3, true);
            if (near) gameAudio.playLevelUp();
          } else if (ev.kind === 'boss_phase') {
            spawnBurst(ev.x, ev.y, 32, ['#f43f5e', '#a855f7', '#fbbf24'], 1.6, true);
            shakeRef.current = Math.max(shakeRef.current, 14);
            gameAudio.playEventAlert();
          } else if (ev.kind === 'hit') {
            spawnBurst(ev.x, ev.y, 8, [color, '#ffffff'], 0.85, false);
            if (near) {
              shakeRef.current = Math.max(shakeRef.current, 3);
              gameAudio.playHit();
            }
          } else if (ev.kind === 'loot_pickup') {
            spawnBurst(ev.x, ev.y, 10, [color, '#fef08a', '#ffffff'], 0.8, true);
            if (near) gameAudio.playCollect();
          }
        }
      }
    },
    [spawnBurst]
  );

  // Real-time WebSocket Connection (Authoritative 6-Player Survival Room)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let isUnmounted = false;
    let reconnectTimer: number | undefined;

    const connectWebSocket = () => {
      if (isUnmounted) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (isUnmounted) return;
        setWsConnected(true);
        const p = playerRef.current;
        ws.send(
          JSON.stringify({
            type: 'player:join',
            id: p.id,
            profileId: profileIdRef.current,
            name: p.name,
            colorIndex: p.colorIndex,
            roomId: activeRoomId,
            mode: selectedMode,
            x: Math.round(p.x),
            y: Math.round(p.y),
            dir: p.dir,
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));

          if (msg.type === 'room:init') {
            setActiveRoomId(msg.roomId);
            if (msg.profile) setProfile(msg.profile);
            if (Array.isArray(msg.leaderboard)) setLeaderboard(msg.leaderboard);
            if (msg.state) {
              applyServerSnapshot(msg.state);
              const selfPl = msg.state.players.find(
                (pl: PlayerSurvivalStats) => pl.id === playerRef.current.id
              );
              if (selfPl) {
                playerRef.current.x = selfPl.x;
                playerRef.current.y = selfPl.y;
              }
            }
            return;
          }

          if (msg.type === 'room:state' && msg.state) {
            applyServerSnapshot(msg.state);
            return;
          }

          if (msg.type === 'profile:data') {
            if (msg.profile) setProfile(msg.profile);
            if (Array.isArray(msg.leaderboard)) setLeaderboard(msg.leaderboard);
            if (msg.error) {
              setProfileError(String(msg.error));
              window.setTimeout(() => setProfileError(null), 3200);
            }
            return;
          }

          if (msg.type === 'room:notice' && typeof msg.message === 'string') {
            showTransientNotice(msg.message);
            return;
          }

          if (msg.type === 'player:left') {
            if (remotePlayersRef.current.delete(msg.id)) {
              syncOnlineRosterState();
            }
            return;
          }

          if (msg.type === 'ball:kicked') {
            const b = ballRef.current;
            b.x = msg.x;
            b.y = msg.y;
            b.z = msg.z || 0;
            b.vx = msg.vx;
            b.vy = msg.vy;
            b.vz = msg.vz || 0;
            return;
          }
        } catch {
          // ignore malformed packets
        }
      };

      ws.onclose = () => {
        if (isUnmounted) return;
        setWsConnected(false);
        remotePlayersRef.current.clear();
        syncOnlineRosterState();
        reconnectTimer = window.setTimeout(connectWebSocket, 2200);
      };
    };

    connectWebSocket();

    return () => {
      isUnmounted = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [
    activeRoomId,
    applyServerSnapshot,
    selectedMode,
    showTransientNotice,
    syncOnlineRosterState,
  ]);

  const destroyTileAt = useCallback(
    (tx: number, ty: number, playSfx = true): boolean => {
      if (
        tx <= 0 ||
        ty <= 0 ||
        tx >= blueprint.cols - 1 ||
        ty >= blueprint.rows - 1
      ) {
        return false;
      }

      const ts = blueprint.tileSize;
      const cellKey = `${tx},${ty}`;
      let brokeAnything = false;

      const prop = propByTileMap.get(cellKey);
      if (prop) {
        const propKey = `prop_${prop.id}`;
        if (!rubbleMapRef.current.has(propKey)) {
          const pw = prop.w ?? 1;
          const ph = prop.h ?? 1;
          rubbleMapRef.current.set(propKey, {
            key: propKey,
            tx: prop.tx,
            ty: prop.ty,
            w: pw,
            h: ph,
            kind: 'prop',
            propId: prop.id,
            respawnTimer: REGEN_SECONDS,
            maxTimer: REGEN_SECONDS,
          });
          for (let dy = 0; dy < ph; dy++) {
            for (let dx = 0; dx < pw; dx++) {
              brokenTilesRef.current.add(`${prop.tx + dx},${prop.ty + dy}`);
            }
          }
          const cx = (prop.tx + pw / 2) * ts;
          const cy = (prop.ty + ph / 2) * ts;
          spawnBurst(
            cx,
            cy,
            18,
            ['#fbbf24', '#38bdf8', '#d97706', '#94a3b8', '#f8fafc'],
            1.25,
            true
          );
          brokeAnything = true;
        }
      }

      if (blueprint.walls[ty][tx]) {
        const wallKey = `wall_${tx}_${ty}`;
        if (!rubbleMapRef.current.has(wallKey)) {
          rubbleMapRef.current.set(wallKey, {
            key: wallKey,
            tx,
            ty,
            w: 1,
            h: 1,
            kind: 'wall',
            respawnTimer: REGEN_SECONDS,
            maxTimer: REGEN_SECONDS,
          });
          brokenTilesRef.current.add(cellKey);
          const cx = tx * ts + ts / 2;
          const cy = ty * ts + ts / 2;
          spawnBurst(
            cx,
            cy,
            20,
            ['#64748b', '#94a3b8', '#cbd5e1', '#38bdf8', '#fbbf24'],
            1.35,
            true
          );
          brokeAnything = true;
        }
      }

      if (brokeAnything) {
        if (playSfx) {
          gameAudio.playDestroy();
        }
        shakeRef.current = Math.max(shakeRef.current, 6);
        setDestroyedCount((c) => c + 1);
      }

      return brokeAnything;
    },
    [
      blueprint.cols,
      blueprint.rows,
      blueprint.tileSize,
      blueprint.walls,
      propByTileMap,
      spawnBurst,
    ]
  );

  const sendWs = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  // Basic Combat Attack (Q): Authoritative melee + bolt
  const triggerBasicAttack = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;
    const st = selfStatsRef.current;
    if (st && (st.status === 'dead' || st.stunTimer > 0 || st.freezeTimer > 0)) {
      return;
    }
    playerRef.current.castFlash = 0.2;
    if (sendWs({ type: 'player:attack' })) {
      gameAudio.playPowerShoot();
      return;
    }
    const p = playerRef.current;
    spawnPlasmaProjectile(p.x, p.y, p.z, p.dir, true);
  }, [sendWs, spawnPlasmaProjectile]);

  // Equipped Special Power Cast (Slot 0 = F, Slot 1 = G)
  const triggerCastPower = useCallback(
    (slot: 0 | 1) => {
      if (gameStateRef.current !== 'PLAYING') return;
      const st = selfStatsRef.current;
      if (st && (st.status === 'dead' || st.stunTimer > 0 || st.freezeTimer > 0)) {
        return;
      }
      const p = playerRef.current;
      p.castFlash = slot === 1 ? 0.4 : 0.25;

      if (sendWs({ type: 'player:cast', slot })) {
        const powerId = st?.equippedPowers[slot];
        if (powerId === 'electricity' || powerId === 'electric_trap') {
          gameAudio.playElectric();
        } else if (powerId === 'freeze') {
          gameAudio.playFreeze();
        } else if (powerId === 'heal' || powerId === 'magic_shield') {
          gameAudio.playHeal();
        } else if (powerId === 'teleport') {
          gameAudio.playTeleport();
        } else if (powerId === 'shockwave') {
          gameAudio.playMegaBomb();
        } else {
          gameAudio.playPowerShoot();
        }
        return;
      }

      // Offline fallback preserving local destruction powers
      const now = performance.now();
      if (slot === 0) {
        if (now < shootCooldownRef.current) return;
        shootCooldownRef.current = now + 220;
        spawnPlasmaProjectile(p.x, p.y, p.z, p.dir, true);
      } else {
        if (now < bombCooldownRef.current) return;
        bombCooldownRef.current = now + 900;
        spawnSupernovaBomb(p.x, p.y, true);
      }
    },
    [sendWs, spawnPlasmaProjectile, spawnSupernovaBomb]
  );

  const triggerPowerShoot = useCallback(
    () => triggerCastPower(0),
    [triggerCastPower]
  );

  const triggerExpansiveBomb = useCallback(
    () => triggerCastPower(1),
    [triggerCastPower]
  );

  const triggerUseItem = useCallback(
    (kind: 'medkit' | 'energy' | 'shield' | 'food') => {
      if (gameStateRef.current !== 'PLAYING') return;
      if (sendWs({ type: 'player:use_item', kind })) {
        gameAudio.playHeal();
      }
    },
    [sendWs]
  );

  const triggerCraftWorkshop = useCallback(() => {
    if (sendWs({ type: 'player:craft' })) {
      gameAudio.playInteract();
    }
  }, [sendWs]);

  const handleEquipPowers = useCallback(
    (slot0: PowerId, slot1: PowerId) => {
      sendWs({ type: 'profile:equip_powers', slot0, slot1 });
      gameAudio.playInteract();
    },
    [sendWs]
  );

  const handleUnlockPower = useCallback(
    (powerId: PowerId) => {
      sendWs({ type: 'profile:unlock_power', powerId });
      gameAudio.playCollect();
    },
    [sendWs]
  );

  const handleAccessoryAction = useCallback(
    (accessoryId: AccessoryId) => {
      sendWs({ type: 'profile:accessory', accessoryId });
      gameAudio.playInteract();
    },
    [sendWs]
  );

  const handleChangeMode = useCallback(
    (mode: GameMode) => {
      setSelectedMode(mode);
      sendWs({ type: 'room:set_mode', mode });
    },
    [sendWs]
  );

  const handleSpawnBoss = useCallback(() => {
    sendWs({ type: 'room:spawn_boss' });
    setActivePanel('none');
  }, [sendWs, setActivePanel]);

  const handleRestartMatch = useCallback(() => {
    sendWs({ type: 'room:restart' });
  }, [sendWs]);

  const triggerJump = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;
    const p = playerRef.current;
    if (p.z <= 0.5) {
      p.vz = JUMP_VELOCITY;
      p.z = 1;
      gameAudio.playJump();
      spawnBurst(p.x, p.y + 8, 7, ['#e2e8f0', '#94a3b8'], 0.45, false);

      const ball = ballRef.current;
      const dist = Math.hypot(p.x - ball.x, p.y + 6 - ball.y);
      if (dist < 28) {
        const dirVec =
          p.dir === 'up'
            ? [0, -1]
            : p.dir === 'down'
            ? [0, 1]
            : p.dir === 'left'
            ? [-1, 0]
            : [1, 0];
        ball.vx = dirVec[0] * 265;
        ball.vy = dirVec[1] * 265;
        ball.vz = 175;
        gameAudio.playKick();
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({
              type: 'ball:kick',
              x: Math.round(ball.x),
              y: Math.round(ball.y),
              z: Math.round(ball.z),
              vx: Math.round(ball.vx),
              vy: Math.round(ball.vy),
              vz: Math.round(ball.vz),
            })
          );
        }
      }
    }
  }, [spawnBurst]);

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    gameAudio.muted = next;
  };

  const resetGame = useCallback(() => {
    const ts = blueprint.tileSize;
    playerRef.current.x = blueprint.spawn.tx * ts + ts / 2;
    playerRef.current.y = blueprint.spawn.ty * ts + ts / 2;
    playerRef.current.z = 0;
    playerRef.current.vz = 0;
    playerRef.current.dir = 'up';
    playerRef.current.moving = false;
    playerRef.current.running = false;
    playerRef.current.targetX = null;
    playerRef.current.targetY = null;
    playerRef.current.castFlash = 0;

    ballRef.current = {
      x: (blueprint.courtRect.x + blueprint.courtRect.w / 2) * ts,
      y: (blueprint.courtRect.y + blueprint.courtRect.h / 2) * ts,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    };
    npcsRef.current = createCampusNpcs(blueprint);
    itemsRef.current = createCampusCollectibles();
    particlesRef.current = [];
    projectilesRef.current = [];
    shockwavesRef.current = [];
    rubbleMapRef.current.clear();
    brokenTilesRef.current.clear();
    shakeRef.current = 0;
    setActiveDialog(null);
    setGoalsScored(0);
    setDestroyedCount(0);
    setDiscoveredZones([]);
    setTalkedNpcs([]);
    setCollectedItems([]);
    discoveredRef.current = new Set();
    talkedRef.current = new Set();
    lastZoneIdRef.current = null;
    setActivePanel('none');
    setGameState('PLAYING');
    sendWs({ type: 'room:restart' });
  }, [blueprint, sendWs, setActivePanel, setGameState]);

  const teleportToZone = useCallback(
    (zone: CampusZone) => {
      const ts = blueprint.tileSize;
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
              cy >= 0 &&
              cy < blueprint.rows &&
              cx >= 0 &&
              cx < blueprint.cols &&
              !blueprint.collision[cy][cx]
            ) {
              bestTx = cx;
              bestTy = cy;
              found = true;
            }
          }
        }
      }

      playerRef.current.x = bestTx * ts + ts / 2;
      playerRef.current.y = bestTy * ts + ts / 2;
      playerRef.current.z = 0;
      playerRef.current.vz = 0;
      playerRef.current.targetX = null;
      playerRef.current.targetY = null;
      playerRef.current.dir = 'down';
      sendWs({ type: 'player:teleport_zone', zoneId: zone.id });
      setActiveDialog(null);
      setActivePanel('none');
      if (gameStateRef.current !== 'PLAYING') {
        setGameState('PLAYING');
      }
      gameAudio.playInteract();
    },
    [blueprint, sendWs, setActivePanel, setGameState]
  );

  const triggerInteract = useCallback(() => {
    if (gameStateRef.current !== 'PLAYING') return;
    if (activeDialog) {
      setActiveDialog(null);
      return;
    }

    const p = playerRef.current;
    const ts = blueprint.tileSize;

    // 1. Check Server Exploration Node (Lockers, Chests, Computers, Library, Kitchen, Workshop)
    const nodes = snapshotRef.current?.explorationNodes ?? [];
    for (const node of nodes) {
      if (!node.ready) continue;
      const nx = node.tx * ts + ts / 2;
      const ny = node.ty * ts + ts / 2;
      if (Math.hypot(p.x - nx, p.y - ny) < ts * 2.2) {
        sendWs({ type: 'player:interact_node' });
        gameAudio.playCollect();
        return;
      }
    }

    let closestNpc: NpcStudent | null = null;
    let minNpcDist = Infinity;
    for (const npc of npcsRef.current) {
      const d = Math.hypot(p.x - npc.x, p.y - npc.y);
      if (d < ts * 1.9 && d < minNpcDist) {
        minNpcDist = d;
        closestNpc = npc;
      }
    }

    if (closestNpc) {
      const dx = p.x - closestNpc.x;
      const dy = p.y - closestNpc.y;
      if (Math.abs(dx) > Math.abs(dy)) {
        closestNpc.dir = dx > 0 ? 'right' : 'left';
      } else {
        closestNpc.dir = dy > 0 ? 'down' : 'up';
      }
      closestNpc.pauseTimer = Math.max(closestNpc.pauseTimer, 2.2);
      closestNpc.moving = false;

      const line =
        closestNpc.dialogues[
          closestNpc.dialogueIndex % closestNpc.dialogues.length
        ];
      closestNpc.dialogueIndex += 1;

      if (!talkedRef.current.has(closestNpc.id)) {
        talkedRef.current.add(closestNpc.id);
        setTalkedNpcs(Array.from(talkedRef.current));
      }

      gameAudio.playTalk();
      setActiveDialog({ title: closestNpc.name, message: line });
      return;
    }

    let closestSpot: InteractiveSpot | null = null;
    let minSpotDist = Infinity;
    for (const spot of blueprint.interactives) {
      const sx = spot.tx * ts + ts / 2;
      const sy = spot.ty * ts + ts / 2;
      const dist = Math.hypot(p.x - sx, p.y - sy);
      if (dist < ts * 2.3 && dist < minSpotDist) {
        minSpotDist = dist;
        closestSpot = spot;
      }
    }

    if (closestSpot) {
      gameAudio.playInteract();
      setActiveDialog({
        title: closestSpot.title,
        message: closestSpot.message,
      });
    }
  }, [activeDialog, blueprint, sendWs]);

  // Keyboard listeners (ignores movement shortcuts when typing in an input field!)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const activeTag = document.activeElement?.tagName.toLowerCase();
      if (activeTag === 'input' || activeTag === 'textarea') {
        return;
      }

      const key = e.key.toLowerCase();
      if (
        [
          'arrowup',
          'arrowdown',
          'arrowleft',
          'arrowright',
          ' ',
          'a',
          's',
          'd',
        ].includes(key)
      ) {
        if (gameStateRef.current === 'PLAYING') {
          e.preventDefault();
        }
      }

      if (key === 'escape') {
        if (activePanel !== 'none') {
          setActivePanel('none');
          return;
        }
        if (activeDialog) {
          setActiveDialog(null);
          return;
        }
        setGameState((prev) =>
          prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev
        );
        return;
      }

      if (key === 'm' && gameStateRef.current === 'PLAYING') {
        setActivePanel((p) => (p === 'map' ? 'none' : 'map'));
        return;
      }

      if (key === 'h' && gameStateRef.current === 'PLAYING') {
        setShowHelpHud((v) => !v);
        return;
      }

      if (key === ' ') {
        if (gameStateRef.current === 'PLAYING') {
          triggerJump();
        }
        return;
      }

      // PC Combat: A = Basic Attack, S = Power Slot 1, D = Power Slot 2
      if (key === 'a' || key === 'q') {
        if (gameStateRef.current === 'PLAYING') {
          triggerBasicAttack();
        }
        return;
      }

      if (key === 's' || key === 'f' || key === 'j') {
        if (gameStateRef.current === 'PLAYING') {
          triggerPowerShoot();
        }
        return;
      }

      if (key === 'd' || key === 'g' || key === 'k') {
        if (gameStateRef.current === 'PLAYING') {
          triggerExpansiveBomb();
        }
        return;
      }

      if (key === '1') {
        if (gameStateRef.current === 'PLAYING') {
          triggerUseItem('medkit');
        }
        return;
      }

      if (key === '2') {
        if (gameStateRef.current === 'PLAYING') {
          triggerUseItem('energy');
        }
        return;
      }

      if (key === '3') {
        if (gameStateRef.current === 'PLAYING') {
          triggerUseItem('shield');
        }
        return;
      }

      if (key === 'e' || key === 'enter') {
        if (gameStateRef.current === 'PLAYING') {
          triggerInteract();
        }
        return;
      }

      keysRef.current.add(key);
      if (
        ['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)
      ) {
        playerRef.current.targetX = null;
        playerRef.current.targetY = null;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.key.toLowerCase());
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    activeDialog,
    activePanel,
    setActivePanel,
    setGameState,
    triggerBasicAttack,
    triggerExpansiveBomb,
    triggerInteract,
    triggerJump,
    triggerPowerShoot,
    triggerUseItem,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (gameState !== 'PLAYING') return;
    if (joystickVecRef.current.active) return;
    if (activePanel !== 'none') {
      setActivePanel('none');
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const worldW = blueprint.cols * blueprint.tileSize;
    const worldH = blueprint.rows * blueprint.tileSize;
    const scale = zoom;
    const viewW = canvas.width / scale;
    const viewH = canvas.height / scale;

    let camX = cameraRef.current.x - viewW / 2;
    let camY = cameraRef.current.y - viewH / 2;

    if (viewW >= worldW) {
      camX = -(viewW - worldW) / 2;
    } else {
      camX = Math.max(0, Math.min(worldW - viewW, camX));
    }
    if (viewH >= worldH) {
      camY = -(viewH - worldH) / 2;
    } else {
      camY = Math.max(0, Math.min(worldH - viewH, camY));
    }

    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const targetWorldX = camX + (clickX * scaleX) / scale;
    const targetWorldY = camY + (clickY * scaleY) / scale;

    if (
      targetWorldX >= 0 &&
      targetWorldX < worldW &&
      targetWorldY >= 0 &&
      targetWorldY < worldH
    ) {
      playerRef.current.targetX = targetWorldX;
      playerRef.current.targetY = targetWorldY;
      setActiveDialog(null);
    }
  };

  // Main 60 FPS Simulation & Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let hudTick = 0;
    let netSyncTick = 0;

    const ts = blueprint.tileSize;
    const worldW = blueprint.cols * ts;
    const worldH = blueprint.rows * ts;

    const isTileBroken = (tx: number, ty: number) =>
      brokenTilesRef.current.has(`${tx},${ty}`);

    const isHardWallAt = (px: number, py: number): boolean => {
      const halfW = 7;
      const halfH = 6;
      const footOffsetY = 7;
      const points = [
        [px - halfW, py + footOffsetY - halfH],
        [px + halfW, py + footOffsetY - halfH],
        [px - halfW, py + footOffsetY + halfH],
        [px + halfW, py + footOffsetY + halfH],
      ];
      for (const [cx, cy] of points) {
        const tx = Math.floor(cx / ts);
        const ty = Math.floor(cy / ts);
        if (tx < 0 || ty < 0 || tx >= blueprint.cols || ty >= blueprint.rows) {
          return true;
        }
        if (isTileBroken(tx, ty)) continue;
        if (blueprint.walls[ty][tx]) return true;
        if (ty === 45 && blueprint.collision[ty][tx]) return true;
      }
      return false;
    };

    const isSolidAt = (px: number, py: number, airborne = false): boolean => {
      if (isHardWallAt(px, py)) return true;
      if (airborne) return false;

      const halfW = 7;
      const halfH = 6;
      const footOffsetY = 7;
      const points = [
        [px - halfW, py + footOffsetY - halfH],
        [px + halfW, py + footOffsetY - halfH],
        [px - halfW, py + footOffsetY + halfH],
        [px + halfW, py + footOffsetY + halfH],
      ];
      for (const [cx, cy] of points) {
        const tx = Math.floor(cx / ts);
        const ty = Math.floor(cy / ts);
        if (isTileBroken(tx, ty)) continue;
        if (blueprint.collision[ty][tx]) return true;
      }
      return false;
    };

    const nudgeIfInsideSolid = (ent: { x: number; y: number }) => {
      if (!isSolidAt(ent.x, ent.y, false)) return;
      for (let r = 4; r <= 44; r += 4) {
        const dirs = [
          [0, r],
          [0, -r],
          [r, 0],
          [-r, 0],
          [r, r],
          [-r, r],
          [r, -r],
          [-r, -r],
        ];
        for (const [ox, oy] of dirs) {
          if (!isSolidAt(ent.x + ox, ent.y + oy, false)) {
            ent.x += ox;
            ent.y += oy;
            return;
          }
        }
      }
    };

    const resizeCanvas = () => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) return;
      const w = Math.max(320, Math.floor(container.clientWidth));
      const h = Math.max(320, Math.floor(container.clientHeight));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };

    resizeCanvas();
    const ro = new ResizeObserver(resizeCanvas);
    if (containerRef.current) ro.observe(containerRef.current);

    const updateNpcs = (dt: number) => {
      const ball = ballRef.current;
      const cr = blueprint.courtRect;
      const courtMinX = cr.x * ts + 22;
      const courtMaxX = (cr.x + cr.w) * ts - 22;
      const courtMinY = cr.y * ts + 26;
      const courtMaxY = (cr.y + cr.h) * ts - 26;
      const courtMidX = (cr.x + cr.w / 2) * ts;

      const soccerNpcs = npcsRef.current.filter((n) => n.role === 'soccer');
      let closestCeleste: NpcStudent | null = null;
      let minCeleste = Infinity;
      let closestRojo: NpcStudent | null = null;
      let minRojo = Infinity;

      for (const sn of soccerNpcs) {
        const d = Math.hypot(sn.x - ball.x, sn.y - ball.y);
        if (sn.team === 'celeste' && d < minCeleste) {
          minCeleste = d;
          closestCeleste = sn;
        } else if (sn.team === 'rojo' && d < minRojo) {
          minRojo = d;
          closestRojo = sn;
        }
      }

      for (const npc of npcsRef.current) {
        if (npc.kickCooldown > 0) npc.kickCooldown -= dt;

        if (npc.z > 0 || npc.vz !== 0) {
          npc.z += npc.vz * dt;
          npc.vz -= GRAVITY * dt;
          if (npc.z <= 0) {
            npc.z = 0;
            npc.vz = 0;
          }
        }

        if (npc.pauseTimer > 0) {
          npc.pauseTimer -= dt;
          npc.moving = false;
          npc.animTime += dt;
          continue;
        }

        if (npc.role === 'soccer') {
          const isChaser = npc === closestCeleste || npc === closestRojo;
          let targetX = npc.waypoints[npc.waypointIndex].x;
          let targetY = npc.waypoints[npc.waypointIndex].y;

          if (isChaser) {
            targetX = ball.x;
            targetY = ball.y;
          } else {
            const basePt = npc.waypoints[0];
            targetX = Math.max(courtMinX, Math.min(courtMaxX, basePt.x));
            targetY = Math.max(
              courtMinY,
              Math.min(courtMaxY, (basePt.y + ball.y) * 0.5)
            );
          }

          const dx = targetX - npc.x;
          const dy = targetY - npc.y;
          const dist = Math.hypot(dx, dy);

          if (dist > 8) {
            const nx = dx / dist;
            const ny = dy / dist;
            const step = npc.speed * dt;
            npc.x = Math.max(courtMinX, Math.min(courtMaxX, npc.x + nx * step));
            npc.y = Math.max(courtMinY, Math.min(courtMaxY, npc.y + ny * step));
            npc.moving = true;
            npc.animTime += dt * 1.25;
            if (Math.abs(nx) > Math.abs(ny)) {
              npc.dir = nx < 0 ? 'left' : 'right';
            } else {
              npc.dir = ny < 0 ? 'up' : 'down';
            }
          } else {
            npc.moving = false;
            npc.animTime += dt;
          }

          const distBall = Math.hypot(npc.x - ball.x, npc.y + 4 - ball.y);
          if (distBall < 18 && npc.kickCooldown <= 0) {
            npc.kickCooldown = 0.65;
            const goalY =
              npc.team === 'celeste' ? cr.y * ts + 8 : (cr.y + cr.h) * ts - 8;
            const aimX = courtMidX + (Math.random() - 0.5) * 90;
            const kdx = aimX - ball.x;
            const kdy = goalY - ball.y;
            const kdist = Math.hypot(kdx, kdy) || 1;
            const power = 165 + Math.random() * 65;
            ball.vx = (kdx / kdist) * power;
            ball.vy = (kdy / kdist) * power;
            if (Math.random() < 0.3) {
              ball.vz = 95;
            }
            if (
              Math.hypot(
                playerRef.current.x - ball.x,
                playerRef.current.y - ball.y
              ) < 420
            ) {
              gameAudio.playKick();
            }
          }
          continue;
        }

        const wp = npc.waypoints[npc.waypointIndex];
        const dx = wp.x - npc.x;
        const dy = wp.y - npc.y;
        const dist = Math.hypot(dx, dy);

        if (dist < 5) {
          npc.waypointIndex = (npc.waypointIndex + 1) % npc.waypoints.length;
          npc.pauseTimer =
            npc.role === 'hangout'
              ? 1.8 + Math.random() * 2.2
              : 0.4 + Math.random() * 1.1;
          npc.moving = false;
          if (
            npc.id.startsWith('npc_courtyard') &&
            Math.random() < 0.35 &&
            npc.z === 0
          ) {
            npc.vz = 155;
          }
        } else {
          const nx = dx / dist;
          const ny = dy / dist;
          const step = npc.speed * dt;
          const tryX = npc.x + nx * step;
          const tryY = npc.y + ny * step;

          let moved = false;
          if (!isSolidAt(tryX, npc.y, false)) {
            npc.x = tryX;
            moved = true;
          }
          if (!isSolidAt(npc.x, tryY, false)) {
            npc.y = tryY;
            moved = true;
          }

          if (!moved) {
            npc.waypointIndex = (npc.waypointIndex + 1) % npc.waypoints.length;
            npc.pauseTimer = 0.6;
          }

          npc.moving = moved;
          npc.animTime += dt;
          if (Math.abs(nx) > Math.abs(ny)) {
            npc.dir = nx < 0 ? 'left' : 'right';
          } else {
            npc.dir = ny < 0 ? 'up' : 'down';
          }
        }
      }
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const p = playerRef.current;
      const ball = ballRef.current;

      if (shakeRef.current > 0) {
        shakeRef.current = Math.max(0, shakeRef.current - dt * 28);
      }
      if (p.castFlash > 0) {
        p.castFlash = Math.max(0, p.castFlash - dt);
      }

      // Smoothly interpolate connected online players!
      remotePlayersRef.current.forEach((rp) => {
        const interp = Math.min(1, dt * 15);
        rp.x += (rp.targetX - rp.x) * interp;
        rp.y += (rp.targetY - rp.y) * interp;
        rp.z += (rp.targetZ - rp.z) * interp;
        rp.animTime += dt * (rp.running ? 1.45 : 1);
        if (rp.castFlash > 0) {
          rp.castFlash = Math.max(0, rp.castFlash - dt);
        }
      });

      if (gameStateRef.current !== 'PAUSED') {
        updateNpcs(dt);
        updateAmbientMotes(ambientMotesRef.current, dt, worldW, worldH);

        // 1. Update Directed Plasma Projectiles
        for (let i = projectilesRef.current.length - 1; i >= 0; i--) {
          const proj = projectilesRef.current[i];
          proj.life -= dt;
          if (proj.life <= 0) {
            projectilesRef.current.splice(i, 1);
            continue;
          }

          const steps = 2;
          let hit = false;
          for (let s = 0; s < steps; s++) {
            proj.x += (proj.vx * dt) / steps;
            proj.y += (proj.vy * dt) / steps;

            const tx = Math.floor(proj.x / ts);
            const ty = Math.floor(proj.y / ts);
            if (tx < 0 || ty < 0 || tx >= blueprint.cols || ty >= blueprint.rows) {
              hit = true;
              break;
            }

            const cellKey = `${tx},${ty}`;
            const hasWall =
              blueprint.walls[ty][tx] && !brokenTilesRef.current.has(cellKey);
            const hasProp =
              propByTileMap.has(cellKey) && !brokenTilesRef.current.has(cellKey);

            if (hasWall || hasProp) {
              destroyTileAt(tx, ty, true);
              destroyTileAt(tx + 1, ty, false);
              destroyTileAt(tx - 1, ty, false);
              destroyTileAt(tx, ty + 1, false);
              destroyTileAt(tx, ty - 1, false);

              spawnBurst(
                proj.x,
                proj.y,
                28,
                ['#38bdf8', '#f43f5e', '#fbbf24', '#ffffff'],
                1.4,
                true
              );
              hit = true;
              break;
            }
          }

          proj.trail.push({ x: proj.x, y: proj.y });
          if (proj.trail.length > 9) {
            proj.trail.shift();
          }

          if (Math.random() < 0.7) {
            particlesRef.current.push({
              x: proj.x + (Math.random() - 0.5) * 6,
              y: proj.y + (Math.random() - 0.5) * 6,
              vx: (Math.random() - 0.5) * 35,
              vy: (Math.random() - 0.5) * 35,
              life: 0.16,
              maxLife: 0.16,
              size: 2,
              color: Math.random() > 0.5 ? '#38bdf8' : '#e0f2fe',
            });
          }

          if (hit) {
            projectilesRef.current.splice(i, 1);
          }
        }

        // 2. Update Expansive Supernova Bomb Shockwaves
        for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
          const wave = shockwavesRef.current[i];
          wave.life -= dt;
          const progress = 1 - Math.max(0, wave.life / wave.maxLife);
          wave.radius = 12 + (wave.maxRadius - 12) * Math.pow(progress, 0.75);

          const minTx = Math.max(1, Math.floor((wave.x - wave.radius) / ts));
          const maxTx = Math.min(
            blueprint.cols - 2,
            Math.floor((wave.x + wave.radius) / ts)
          );
          const minTy = Math.max(1, Math.floor((wave.y - wave.radius) / ts));
          const maxTy = Math.min(
            blueprint.rows - 2,
            Math.floor((wave.y + wave.radius) / ts)
          );

          let brokeInStep = false;
          for (let ty = minTy; ty <= maxTy; ty++) {
            for (let tx = minTx; tx <= maxTx; tx++) {
              const cellKey = `${tx},${ty}`;
              if (wave.hitCells.has(cellKey)) continue;
              const cx = tx * ts + ts / 2;
              const cy = ty * ts + ts / 2;
              if (Math.hypot(cx - wave.x, cy - wave.y) <= wave.radius) {
                wave.hitCells.add(cellKey);
                if (destroyTileAt(tx, ty, false)) {
                  brokeInStep = true;
                }
              }
            }
          }
          if (brokeInStep) {
            gameAudio.playDestroy();
          }

          if (wave.life <= 0) {
            shockwavesRef.current.splice(i, 1);
          }
        }

        // 3. Update Visual Bursts & Floating Combat Texts
        for (let i = visualBurstsRef.current.length - 1; i >= 0; i--) {
          const b = visualBurstsRef.current[i];
          b.life -= dt;
          if (b.life <= 0) {
            visualBurstsRef.current.splice(i, 1);
          }
        }
        for (let i = floatingTextsRef.current.length - 1; i >= 0; i--) {
          const ft = floatingTextsRef.current[i];
          ft.y -= 26 * dt;
          ft.life -= dt;
          if (ft.life <= 0) {
            floatingTextsRef.current.splice(i, 1);
          }
        }

        // 4. Local-only rubble timer fallback when offline
        if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
          let anyRegenerated = false;
          rubbleMapRef.current.forEach((patch, key) => {
            patch.respawnTimer -= dt;
            if (patch.respawnTimer <= 0) {
              rubbleMapRef.current.delete(key);
              for (let dy = 0; dy < patch.h; dy++) {
                for (let dx = 0; dx < patch.w; dx++) {
                  brokenTilesRef.current.delete(
                    `${patch.tx + dx},${patch.ty + dy}`
                  );
                }
              }
              const cx = (patch.tx + patch.w / 2) * ts;
              const cy = (patch.ty + patch.h / 2) * ts;
              spawnBurst(
                cx,
                cy,
                14,
                ['#34d399', '#38bdf8', '#a7f3d0', '#ffffff'],
                0.85,
                true
              );
              anyRegenerated = true;
            }
          });

          if (anyRegenerated) {
            gameAudio.playRegenerate();
            nudgeIfInsideSolid(p);
            for (const npc of npcsRef.current) {
              nudgeIfInsideSolid(npc);
            }
          }
        } else {
          nudgeIfInsideSolid(p);
        }
      }

      if (gameStateRef.current === 'PLAYING') {
        const selfSt = selfStatsRef.current;
        const movementLocked =
          Boolean(selfSt) &&
          (selfSt!.status === 'dead' ||
            selfSt!.stunTimer > 0 ||
            selfSt!.freezeTimer > 0);

        if (p.z > 0 || p.vz !== 0) {
          p.z += p.vz * dt;
          p.vz -= GRAVITY * dt;
          if (p.z <= 0) {
            p.z = 0;
            p.vz = 0;
            nudgeIfInsideSolid(p);
            gameAudio.playLand();
            spawnBurst(p.x, p.y + 8, 5, ['#cbd5e1', '#94a3b8'], 0.4, false);
          }
        }

        const keys = keysRef.current;
        const jv = joystickVecRef.current;
        let dx = 0;
        let dy = 0;
        let analogSpeedScale = 1;

        if (!movementLocked) {
          // PC movement: Arrow keys only (A, S, D are combat attacks!)
          if (keys.has('arrowup')) dy -= 1;
          if (keys.has('arrowdown')) dy += 1;
          if (keys.has('arrowleft')) dx -= 1;
          if (keys.has('arrowright')) dx += 1;

          // Mobile/Tablet direct 360-degree analog touch joystick
          if (dx === 0 && dy === 0 && jv.active && jv.magnitude > 0.12) {
            dx = jv.x;
            dy = jv.y;
            analogSpeedScale = Math.max(0.45, Math.min(1, jv.magnitude / 0.78));
            p.targetX = null;
            p.targetY = null;
          }

          if (dx === 0 && dy === 0 && p.targetX !== null && p.targetY !== null) {
            const toX = p.targetX - p.x;
            const toY = p.targetY - p.y;
            const dist = Math.hypot(toX, toY);
            if (dist < 6) {
              p.targetX = null;
              p.targetY = null;
            } else {
              dx = toX / dist;
              dy = toY / dist;
            }
          }
        }

        const isRunning =
          keys.has('shift') ||
          (jv.active && jv.magnitude >= 0.8) ||
          Boolean(selfSt && selfSt.speedTimer > 0);
        p.running = isRunning;

        if (!movementLocked && (dx !== 0 || dy !== 0)) {
          const mag = Math.hypot(dx, dy);
          dx /= mag;
          dy /= mag;

          if (Math.abs(dx) > Math.abs(dy)) {
            p.dir = dx < 0 ? 'left' : 'right';
          } else {
            p.dir = dy < 0 ? 'up' : 'down';
          }

          const airborne = p.z > 12;
          const speedBoost = selfSt && selfSt.speedTimer > 0 ? 1.65 : 1;
          const speed =
            (isRunning ? 196 : 128) *
            analogSpeedScale *
            (airborne ? 1.12 : 1) *
            speedBoost;
          const moveX = dx * speed * dt;
          const moveY = dy * speed * dt;

          let moved = false;
          if (!isSolidAt(p.x + moveX, p.y, airborne)) {
            p.x += moveX;
            moved = true;
          }
          if (!isSolidAt(p.x, p.y + moveY, airborne)) {
            p.y += moveY;
            moved = true;
          }

          if (!moved && p.targetX !== null) {
            p.targetX = null;
            p.targetY = null;
          }

          p.moving = moved;
          if (moved) {
            p.animTime += dt * (isRunning ? 1.45 : 1);
            if (p.z === 0) {
              p.stepAccum += dt * (isRunning ? 1.45 : 1);
              if (p.stepAccum >= 0.28) {
                p.stepAccum = 0;
                const ftx = Math.max(
                  0,
                  Math.min(blueprint.cols - 1, Math.floor(p.x / ts))
                );
                const fty = Math.max(
                  0,
                  Math.min(blueprint.rows - 1, Math.floor(p.y / ts))
                );
                gameAudio.playFootstep(blueprint.floors[fty][ftx]);
                if (isRunning) {
                  spawnBurst(p.x, p.y + 8, 3, ['#e2d9cc', '#cbd5e1'], 0.28, false);
                }
              }
            }
          }
        } else {
          p.moving = false;
          p.animTime += dt;
        }

        // Throttled 20Hz WebSocket broadcast of player position, jump Z, name & color
        netSyncTick += dt;
        if (netSyncTick >= 0.05) {
          netSyncTick = 0;
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'player:move',
                x: Math.round(p.x),
                y: Math.round(p.y),
                z: Math.round(p.z),
                dir: p.dir,
                moving: p.moving,
                running: p.running,
                name: p.name,
                colorIndex: p.colorIndex,
              })
            );
          }
        }

        // Player kicking soccer ball on contact
        const distToBall = Math.hypot(p.x - ball.x, p.y + 6 - ball.y);
        if (
          distToBall < 18 &&
          distToBall > 0.01 &&
          Math.abs(p.z - ball.z) < 22
        ) {
          const nx = (ball.x - p.x) / distToBall;
          const ny = (ball.y - (p.y + 6)) / distToBall;
          const kickPower = p.z > 4 ? 260 : p.running ? 230 : 160;
          ball.vx = nx * kickPower;
          ball.vy = ny * kickPower;
          if (p.z > 4) {
            ball.vz = 155;
          }
          gameAudio.playKick();
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(
              JSON.stringify({
                type: 'ball:kick',
                x: Math.round(ball.x),
                y: Math.round(ball.y),
                z: Math.round(ball.z),
                vx: Math.round(ball.vx),
                vy: Math.round(ball.vy),
                vz: Math.round(ball.vz),
              })
            );
          }
        }

        // Collectibles (RAM & Pendrives) pickup check
        for (const item of itemsRef.current) {
          if (item.collected) continue;
          const ix = item.tx * ts + ts / 2;
          const iy = item.ty * ts + ts / 2;
          if (Math.hypot(p.x - ix, p.y - iy) < 22) {
            item.collected = true;
            gameAudio.playCollect();
            spawnBurst(
              ix,
              iy,
              16,
              ['#10b981', '#38bdf8', '#fbbf24', '#ffffff'],
              0.9,
              true
            );
            const doneCount = itemsRef.current.filter(
              (i) => i.collected
            ).length;
            setCollectedItems(
              itemsRef.current.filter((i) => i.collected).map((i) => i.id)
            );
            setActiveDialog({
              title: `¡Conseguiste: ${item.name}!`,
              message: `Guardado en tu mochila (${doneCount}/${itemsRef.current.length} Memorias RAM y Pendrives recolectados).`,
            });
          }
        }
      } else {
        p.animTime += dt;
      }

      // Soccer ball & particle physics
      if (gameStateRef.current !== 'PAUSED') {
        if (ball.z > 0 || ball.vz !== 0) {
          ball.z += ball.vz * dt;
          ball.vz -= GRAVITY * 0.85 * dt;
          if (ball.z <= 0) {
            ball.z = 0;
            ball.vz = Math.abs(ball.vz) > 45 ? Math.abs(ball.vz) * 0.45 : 0;
          }
        }

        if (Math.abs(ball.vx) > 1 || Math.abs(ball.vy) > 1) {
          ball.x += ball.vx * dt;
          ball.y += ball.vy * dt;
          const drag = ball.z > 2 ? 0.5 : 0.2;
          ball.vx *= Math.pow(drag, dt);
          ball.vy *= Math.pow(drag, dt);

          const cr = blueprint.courtRect;
          const minX = cr.x * ts + 14;
          const maxX = (cr.x + cr.w) * ts - 14;
          const minY = cr.y * ts + 14;
          const maxY = (cr.y + cr.h) * ts - 14;
          const goalLeft = (cr.x + cr.w / 2) * ts - 36;
          const goalRight = (cr.x + cr.w / 2) * ts + 36;

          if (ball.x < minX) {
            ball.x = minX;
            ball.vx *= -0.72;
          } else if (ball.x > maxX) {
            ball.x = maxX;
            ball.vx *= -0.72;
          }

          if (ball.y < minY || ball.y > maxY) {
            const inGoalMouth = ball.x >= goalLeft && ball.x <= goalRight;
            if (inGoalMouth && now > goalCooldownRef.current) {
              goalCooldownRef.current = now + 1800;
              for (const npc of npcsRef.current) {
                if (npc.role === 'soccer' && npc.z === 0) {
                  npc.vz = 190 + Math.random() * 50;
                }
              }
              spawnBurst(
                ball.x,
                ball.y,
                16,
                ['#fde047', '#38bdf8', '#ffffff'],
                1.1,
                true
              );

              if (
                gameStateRef.current === 'PLAYING' &&
                Math.hypot(p.x - ball.x, p.y - ball.y) < 420
              ) {
                gameAudio.playGoal();
                setGoalsScored((g) => g + 1);
                setActiveDialog({
                  title: '¡GOOOL en la Cancha de la ET7!',
                  message:
                    'Los compañeros festejan saltando. La pelota vuelve al centro.',
                });
              }

              ball.x = (cr.x + cr.w / 2) * ts;
              ball.y = (cr.y + cr.h / 2) * ts;
              ball.z = 0;
              ball.vx = 0;
              ball.vy = 0;
              ball.vz = 0;
            } else {
              ball.y = ball.y < minY ? minY : maxY;
              ball.vy *= -0.72;
            }
          }
        }

        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const pt = particlesRef.current[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          if (pt.z !== undefined && pt.vz !== undefined) {
            pt.z += pt.vz * dt;
            pt.vz -= GRAVITY * 0.7 * dt;
            if (pt.z < 0) {
              pt.z = 0;
              pt.vz *= -0.35;
              pt.vx *= 0.6;
              pt.vy *= 0.6;
            }
          }
          pt.life -= dt;
          if (pt.life <= 0) {
            particlesRef.current.splice(i, 1);
          }
        }
      }

      // Periodic HUD sync
      if (gameStateRef.current === 'PLAYING') {
        hudTick += dt;
        if (hudTick > 0.12) {
          hudTick = 0;
          const curTx = Math.floor(p.x / ts);
          const curTy = Math.floor(p.y / ts);

          const zone =
            blueprint.zones.find(
              (z) =>
                curTx >= z.x &&
                curTx < z.x + z.w &&
                curTy >= z.y &&
                curTy < z.y + z.h
            ) ?? null;

          if (zone && zone.id !== lastZoneIdRef.current) {
            lastZoneIdRef.current = zone.id;
            setCurrentZone(zone);
            if (!discoveredRef.current.has(zone.id)) {
              discoveredRef.current.add(zone.id);
              setDiscoveredZones(Array.from(discoveredRef.current));
              gameAudio.playZoneDiscover();
            }
          } else if (!zone && lastZoneIdRef.current !== null) {
            lastZoneIdRef.current = null;
            setCurrentZone(null);
          }

          let promptText: string | null = null;
          let bestDist = Infinity;

          // Check nearby ready exploration node first
          const expNodes = snapshotRef.current?.explorationNodes ?? [];
          for (const node of expNodes) {
            if (!node.ready) continue;
            const d = Math.hypot(
              p.x - (node.tx * ts + ts / 2),
              p.y - (node.ty * ts + ts / 2)
            );
            if (d < ts * 2.2 && d < bestDist) {
              bestDist = d;
              promptText = `${node.label} (${node.zoneLabel})`;
            }
          }

          if (!promptText) {
            for (const npc of npcsRef.current) {
              const d = Math.hypot(p.x - npc.x, p.y - npc.y);
              if (d < ts * 1.9 && d < bestDist) {
                bestDist = d;
                promptText = `Hablar con ${npc.name}`;
              }
            }
          }

          if (!promptText) {
            for (const spot of blueprint.interactives) {
              const d = Math.hypot(
                p.x - (spot.tx * ts + ts / 2),
                p.y - (spot.ty * ts + ts / 2)
              );
              if (d < ts * 2.2 && d < bestDist) {
                bestDist = d;
                promptText = `Inspeccionar ${spot.title}`;
              }
            }
          }
          setNearbyPrompt(promptText);
        }
      }

      // Smooth camera tracking
      const cam = cameraRef.current;
      const camTargetX =
        gameStateRef.current === 'TITLE_MENU'
          ? (blueprint.courtyardGardenRect.x + 3) * ts
          : p.x;
      const camTargetY =
        gameStateRef.current === 'TITLE_MENU'
          ? (blueprint.courtyardGardenRect.y + 1) * ts
          : p.y;
      const lerp = 1 - Math.pow(0.001, dt);
      cam.x += (camTargetX - cam.x) * lerp;
      cam.y += (camTargetY - cam.y) * lerp;

      // Render Frame
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = '#0e1217';
          ctx.fillRect(0, 0, canvas.width, canvas.height);

          const scale = zoomRef.current;
          const viewW = canvas.width / scale;
          const viewH = canvas.height / scale;

          let camLeft = cam.x - viewW / 2;
          let camTop = cam.y - viewH / 2;

          if (viewW >= worldW) {
            camLeft = -(viewW - worldW) / 2;
          } else {
            camLeft = Math.max(0, Math.min(worldW - viewW, camLeft));
          }
          if (viewH >= worldH) {
            camTop = -(viewH - worldH) / 2;
          } else {
            camTop = Math.max(0, Math.min(worldH - viewH, camTop));
          }

          const shakeX =
            shakeRef.current > 0
              ? (Math.random() - 0.5) * shakeRef.current * 1.6
              : 0;
          const shakeY =
            shakeRef.current > 0
              ? (Math.random() - 0.5) * shakeRef.current * 1.6
              : 0;

          ctx.save();
          ctx.scale(scale, scale);
          ctx.translate(
            -Math.round(camLeft + shakeX),
            -Math.round(camTop + shakeY)
          );

          // 1. Base Pre-rendered HD-2D Map
          ctx.drawImage(mapCanvas, 0, 0);

          const viewRight = camLeft + viewW;
          const viewBottom = camTop + viewH;

          // 1b. Living World Micro-Animations (scrolling PC screens, blinking LEDs, oscilloscope, water glints)
          drawLivingPropMicroAnimations(
            ctx,
            blueprint,
            brokenTilesRef.current,
            now,
            camLeft,
            camTop,
            viewRight,
            viewBottom
          );

          // 2. Dynamic Destroyed Patches (10s auto-regeneration)
          rubbleMapRef.current.forEach((patch) => {
            const px = patch.tx * ts;
            const py = patch.ty * ts;
            const pw = patch.w * ts;
            const ph = patch.h * ts;

            ctx.drawImage(floorCanvas, px, py, pw, ph, px, py, pw, ph);

            ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
            ctx.fillRect(px + 3, py + 3, pw - 6, ph - 6);

            ctx.fillStyle = patch.kind === 'wall' ? '#475569' : '#78350f';
            ctx.fillRect(px + 6, py + 8, 6, 5);
            ctx.fillRect(px + pw - 13, py + ph - 12, 7, 5);
            ctx.fillStyle = patch.kind === 'wall' ? '#94a3b8' : '#b45309';
            ctx.fillRect(px + 12, py + ph - 10, 5, 4);
            ctx.fillRect(px + pw - 10, py + 7, 4, 4);

            if (patch.respawnTimer <= 3.0) {
              const pulse = 0.25 + 0.25 * Math.sin(now * 0.025);
              ctx.strokeStyle = `rgba(56, 189, 248, ${pulse + 0.35})`;
              ctx.lineWidth = 1.5;
              ctx.strokeRect(px + 2, py + 2, pw - 4, ph - 4);
              ctx.fillStyle = `rgba(56, 189, 248, ${pulse * 0.5})`;
              ctx.fillRect(px + 2, py + 2, pw - 4, ph - 4);
            }

            const ratio = Math.max(0, patch.respawnTimer / patch.maxTimer);
            ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
            ctx.fillRect(px + 4, py + ph - 5, pw - 8, 3);
            ctx.fillStyle = patch.respawnTimer <= 2.5 ? '#38bdf8' : '#f59e0b';
            ctx.fillRect(
              px + 4,
              py + ph - 5,
              Math.round((pw - 8) * (1 - ratio)),
              3
            );
          });

          const liveSnap = snapshotRef.current;

          // 2b. Partially Damaged Destructible Cracks, 3v3 Capture Points, Exploration Nodes & Floor Traps
          if (liveSnap) {
            drawDamagedRubbleCracks(ctx, liveSnap.rubble, ts);
            drawCapturePoints(ctx, liveSnap.capturePoints, ts, now);
            drawExplorationNodes(ctx, liveSnap.explorationNodes, ts, now);
            drawElectricTraps(ctx, liveSnap.traps, now);
            drawServerLoot(ctx, liveSnap.loot, now);
          }

          // 3. Animated Argentine flag
          drawArgentineFlag(
            ctx,
            blueprint.flagTile.tx,
            blueprint.flagTile.ty,
            ts,
            now
          );

          // 4. Collectibles: Custom Pixel-Art RAM Modules & USB Pendrives
          for (const item of itemsRef.current) {
            if (item.collected) continue;
            const ix = item.tx * ts + ts / 2;
            const iy = item.ty * ts + ts / 2;
            const bob = Math.sin(now * 0.006 + item.tx) * 3;

            ctx.fillStyle = 'rgba(15, 20, 28, 0.38)';
            ctx.beginPath();
            ctx.ellipse(ix, iy + 9, 8, 3.5, 0, 0, Math.PI * 2);
            ctx.fill();

            const auraGrad = ctx.createRadialGradient(
              ix,
              iy + bob,
              2,
              ix,
              iy + bob,
              14
            );
            auraGrad.addColorStop(
              0,
              item.kind === 'ram'
                ? 'rgba(16, 185, 129, 0.42)'
                : 'rgba(56, 189, 248, 0.42)'
            );
            auraGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.fillStyle = auraGrad;
            ctx.beginPath();
            ctx.arc(ix, iy + bob, 14, 0, Math.PI * 2);
            ctx.fill();

            const rx = Math.round(ix);
            const ry = Math.round(iy + bob);

            if (item.kind === 'ram') {
              ctx.fillStyle = '#0f172a';
              ctx.fillRect(rx - 10, ry - 6, 20, 12);
              ctx.fillStyle = '#10b981';
              ctx.fillRect(rx - 9, ry - 5, 18, 8);
              ctx.fillStyle = '#0f172a';
              ctx.fillRect(rx - 9, ry - 2, 1, 2);
              ctx.fillRect(rx + 8, ry - 2, 1, 2);
              ctx.fillStyle = '#1e293b';
              ctx.fillRect(rx - 7, ry - 4, 3, 6);
              ctx.fillRect(rx - 3, ry - 4, 3, 6);
              ctx.fillRect(rx + 1, ry - 4, 3, 6);
              ctx.fillRect(rx + 5, ry - 4, 3, 6);
              ctx.fillStyle = '#fbbf24';
              for (let gx = -8; gx <= 6; gx += 2) {
                if (gx === 0) continue;
                ctx.fillRect(rx + gx, ry + 3, 1, 2);
              }
            } else {
              ctx.fillStyle = '#0f172a';
              ctx.fillRect(rx - 9, ry - 5, 18, 10);
              ctx.fillStyle = item.color;
              ctx.fillRect(rx - 8, ry - 4, 11, 8);
              ctx.fillStyle = 'rgba(255,255,255,0.35)';
              ctx.fillRect(rx - 7, ry - 3, 9, 2);
              ctx.fillStyle = '#fef08a';
              ctx.fillRect(rx - 6, ry + 1, 2, 2);
              ctx.fillStyle = '#cbd5e1';
              ctx.fillRect(rx + 3, ry - 3, 5, 6);
              ctx.fillStyle = '#334155';
              ctx.fillRect(rx + 5, ry - 2, 2, 1);
              ctx.fillRect(rx + 5, ry + 1, 2, 1);
            }
          }

          // 5. Click-to-walk target marker
          if (p.targetX !== null && p.targetY !== null) {
            const pulse = 5 + Math.sin(now * 0.01) * 2;
            ctx.strokeStyle = 'rgba(245, 158, 11, 0.85)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(p.targetX, p.targetY, pulse, 0, Math.PI * 2);
            ctx.stroke();
          }

          // 6. Expansive Bomb Shockwave Rings & Authoritative Server Bursts
          for (const wave of shockwavesRef.current) {
            const alpha = Math.max(0, wave.life / wave.maxLife);
            ctx.save();
            ctx.strokeStyle = `rgba(244, 63, 94, ${alpha * 0.9})`;
            ctx.lineWidth = 6 * alpha + 2;
            ctx.beginPath();
            ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(56, 189, 248, ${alpha * 0.95})`;
            ctx.lineWidth = 3 * alpha + 1.5;
            ctx.beginPath();
            ctx.arc(wave.x, wave.y, wave.radius * 0.82, 0, Math.PI * 2);
            ctx.stroke();

            ctx.strokeStyle = `rgba(250, 204, 21, ${alpha})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(wave.x, wave.y, wave.radius * 0.55, 0, Math.PI * 2);
            ctx.stroke();

            const grad = ctx.createRadialGradient(
              wave.x,
              wave.y,
              2,
              wave.x,
              wave.y,
              wave.radius
            );
            grad.addColorStop(0, `rgba(251, 191, 36, ${alpha * 0.25})`);
            grad.addColorStop(0.7, `rgba(244, 63, 94, ${alpha * 0.18})`);
            grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(wave.x, wave.y, wave.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }

          drawVisualBursts(ctx, visualBurstsRef.current);

          // 7. Directed Local + Authoritative Server Projectiles
          for (const proj of projectilesRef.current) {
            for (let t = 0; t < proj.trail.length; t++) {
              const pt = proj.trail[t];
              const ratio = (t + 1) / proj.trail.length;
              ctx.fillStyle = `rgba(56, 189, 248, ${ratio * 0.55})`;
              ctx.beginPath();
              ctx.arc(pt.x, pt.y, proj.radius * ratio * 0.9, 0, Math.PI * 2);
              ctx.fill();
            }

            const pGrad = ctx.createRadialGradient(
              proj.x,
              proj.y,
              1,
              proj.x,
              proj.y,
              proj.radius * 1.9
            );
            pGrad.addColorStop(0, '#ffffff');
            pGrad.addColorStop(0.45, '#38bdf8');
            pGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = pGrad;
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, proj.radius * 1.9, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(proj.x, proj.y, 4, 0, Math.PI * 2);
            ctx.fill();
          }

          if (liveSnap) {
            drawServerProjectiles(ctx, liveSnap.projectiles, now);
          }

          // 8. Dust, Sparks & Flying Debris Particles
          for (const pt of particlesRef.current) {
            const alpha = Math.max(0, pt.life / pt.maxLife);
            ctx.globalAlpha = alpha;
            ctx.fillStyle = pt.color;
            const py = pt.y - (pt.z ?? 0);
            ctx.fillRect(Math.round(pt.x), Math.round(py), pt.size, pt.size);
          }
          ctx.globalAlpha = 1;

          // 9. Y-Sorted Renderables: Local Player + Remote Online Players + AI Enemies & Boss + 19 NPC Students + Soccer Ball
          const statsByPlayerId = new Map<string, PlayerSurvivalStats>();
          if (liveSnap) {
            for (const sp of liveSnap.players) {
              statsByPlayerId.set(sp.id, sp);
            }
          }

          type Renderable =
            | { kind: 'player'; y: number }
            | { kind: 'remote'; y: number; rp: RemotePlayer }
            | { kind: 'enemy'; y: number; enemy: ServerEnemyState }
            | { kind: 'npc'; y: number; npc: NpcStudent }
            | { kind: 'ball'; y: number };

          const renderables: Renderable[] = [
            { kind: 'player', y: p.y },
            { kind: 'ball', y: ball.y },
            ...Array.from(remotePlayersRef.current.values()).map((rp) => ({
              kind: 'remote' as const,
              y: rp.y,
              rp,
            })),
            ...(liveSnap?.enemies ?? []).map((enemy) => ({
              kind: 'enemy' as const,
              y: enemy.y,
              enemy,
            })),
            ...npcsRef.current.map((npc) => ({
              kind: 'npc' as const,
              y: npc.y,
              npc,
            })),
          ];
          renderables.sort((a, b) => a.y - b.y);

          const drawCharacter = (
            x: number,
            y: number,
            z: number,
            dir: Direction,
            moving: boolean,
            running: boolean,
            animTime: number,
            paletteIdx: number,
            nameTag: string | null,
            nameColorHex: string,
            castFlash: number,
            isLocalPlayer: boolean,
            survivalStats?: PlayerSurvivalStats
          ) => {
            // Hide invisible enemy players in PvP / 3v3
            if (
              !isLocalPlayer &&
              survivalStats &&
              survivalStats.invisTimer > 0 &&
              (!selfStatsRef.current ||
                selfStatsRef.current.team === 'none' ||
                selfStatsRef.current.team !== survivalStats.team)
            ) {
              return;
            }

            const sheet = spriteSheets[paletteIdx % spriteSheets.length];
            const row = DIRECTION_ROW[dir];
            let col = 0;
            if (z > 2 || castFlash > 0.04) {
              col = 7; // Dynamic HD-2D Jump / Power-Cast pose!
            } else if (moving) {
              if (running) {
                const runCycle = [6, 3, 6, 5];
                col = runCycle[Math.floor(animTime * 9.5) % 4];
              } else {
                col = 2 + (Math.floor(animTime * 8) % 4);
              }
            } else {
              col = Math.floor(animTime * 1.6) % 5 === 4 ? 1 : 0;
            }

            ctx.save();
            if (survivalStats?.status === 'dead') {
              ctx.globalAlpha = 0.35;
            } else if (survivalStats && survivalStats.invisTimer > 0) {
              ctx.globalAlpha = 0.38;
            }

            const shadowScale = Math.max(0.45, 1 - z / 65);
            ctx.fillStyle = `rgba(12, 16, 26, ${0.36 * shadowScale})`;
            ctx.beginPath();
            ctx.ellipse(
              Math.round(x),
              Math.round(y + 9),
              7 * shadowScale,
              3.2 * shadowScale,
              0,
              0,
              Math.PI * 2
            );
            ctx.fill();

            if (castFlash > 0) {
              const auraAlpha = Math.min(1, castFlash * 2.5);
              ctx.strokeStyle = `rgba(56, 189, 248, ${auraAlpha})`;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.arc(x, y - 4 - z, 17, 0, Math.PI * 2);
              ctx.stroke();
            }

            const drawX = Math.round(x - SPRITE_FRAME_SIZE / 2);
            const drawY = Math.round(y - SPRITE_FRAME_SIZE / 2 - 4 - z);
            ctx.drawImage(
              sheet,
              col * SPRITE_FRAME_SIZE,
              row * SPRITE_FRAME_SIZE,
              SPRITE_FRAME_SIZE,
              SPRITE_FRAME_SIZE,
              drawX,
              drawY,
              SPRITE_FRAME_SIZE,
              SPRITE_FRAME_SIZE
            );

            // Unlockable pixel-art accessory
            if (survivalStats && survivalStats.accessory !== 'none') {
              drawCharacterAccessory(ctx, drawX, drawY, survivalStats.accessory, now);
            }

            ctx.restore();

            // Survival status rings, shield bubble, freeze block, stun stars & overhead HP/shield bar
            if (survivalStats) {
              drawPlayerSurvivalEffects(
                ctx,
                x,
                y,
                z,
                survivalStats,
                now,
                isLocalPlayer
              );
            }

            // Render Floating Player Name Tag above local & online players!
            if (nameTag) {
              ctx.save();
              ctx.font = 'bold 9px "Plus Jakarta Sans", sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              const tagLabel = survivalStats
                ? `${nameTag} · Nv.${survivalStats.level}`
                : nameTag;
              const textW = ctx.measureText(tagLabel).width;
              const boxW = Math.ceil(textW + 10);
              const boxH = 13;
              const boxX = Math.round(x - boxW / 2);
              const boxY = Math.round(drawY - (survivalStats ? 20 : 12));

              ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
              ctx.fillRect(boxX, boxY, boxW, boxH);
              ctx.fillStyle =
                survivalStats?.team === 'celeste'
                  ? '#38bdf8'
                  : survivalStats?.team === 'rojo'
                  ? '#f43f5e'
                  : nameColorHex;
              ctx.fillRect(boxX, boxY, boxW, 2);

              ctx.fillStyle = isLocalPlayer ? '#fde68a' : '#f8fafc';
              ctx.fillText(tagLabel, Math.round(x), boxY + 7.5);
              ctx.restore();
            }
          };

          for (const r of renderables) {
            if (r.kind === 'ball') {
              const bShadowScale = Math.max(0.45, 1 - ball.z / 70);
              ctx.fillStyle = `rgba(15, 20, 28, ${0.38 * bShadowScale})`;
              ctx.beginPath();
              ctx.ellipse(
                ball.x,
                ball.y + 4,
                6 * bShadowScale,
                3 * bShadowScale,
                0,
                0,
                Math.PI * 2
              );
              ctx.fill();

              const by = ball.y - ball.z;
              ctx.fillStyle = '#f8fafc';
              ctx.beginPath();
              ctx.arc(ball.x, by, 5.5, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#1e293b';
              ctx.lineWidth = 1.5;
              ctx.stroke();
              ctx.fillStyle = '#1e293b';
              ctx.fillRect(
                Math.round(ball.x - 1.5),
                Math.round(by - 1.5),
                3,
                3
              );
            } else if (r.kind === 'enemy') {
              drawServerEnemy(ctx, r.enemy, now);
            } else if (r.kind === 'player') {
              const opt =
                PLAYABLE_COLOR_OPTIONS[p.colorIndex] ??
                PLAYABLE_COLOR_OPTIONS[0];
              drawCharacter(
                p.x,
                p.y,
                p.z,
                p.dir,
                p.moving,
                p.running,
                p.animTime,
                opt.paletteIndex,
                p.name,
                opt.accent,
                p.castFlash,
                true,
                statsByPlayerId.get(p.id)
              );
            } else if (r.kind === 'remote') {
              const rp = r.rp;
              const opt =
                PLAYABLE_COLOR_OPTIONS[rp.colorIndex] ??
                PLAYABLE_COLOR_OPTIONS[0];
              drawCharacter(
                rp.x,
                rp.y,
                rp.z,
                rp.dir,
                rp.moving,
                rp.running,
                rp.animTime,
                opt.paletteIndex,
                rp.name,
                opt.accent,
                rp.castFlash,
                false,
                statsByPlayerId.get(rp.id)
              );
            } else {
              const n = r.npc;
              drawCharacter(
                n.x,
                n.y,
                n.z,
                n.dir,
                n.moving,
                n.role === 'soccer',
                n.animTime,
                n.variant,
                null,
                '#94a3b8',
                0,
                false
              );
            }
          }

          // Floating damage, loot & level-up numbers above everything
          drawFloatingCombatTexts(ctx, floatingTextsRef.current);

          // 10. Foreground Multi-Layer Depth: Lush Tree Canopies drawn ABOVE characters
          for (const tree of treeCanopyList) {
            if (brokenTilesRef.current.has(`${tree.tx},${tree.ty}`)) continue;
            if (
              tree.cx + 60 < camLeft ||
              tree.cx - 60 > viewRight ||
              tree.cy + 60 < camTop ||
              tree.cy - 60 > viewBottom
            ) {
              continue;
            }
            const distPlayer = Math.hypot(p.x - tree.cx, p.y - (tree.cy - 8));
            const underCanopy = distPlayer < tree.r && p.y < tree.cy + 14;
            const srcX = Math.max(0, Math.round(tree.cx - 56));
            const srcY = Math.max(0, Math.round(tree.cy - 56));
            const srcW = Math.min(worldW - srcX, 112);
            const srcH = Math.min(worldH - srcY, 112);
            if (underCanopy) {
              ctx.save();
              ctx.globalAlpha = 0.56;
              ctx.drawImage(
                foregroundCanvas,
                srcX,
                srcY,
                srcW,
                srcH,
                srcX,
                srcY,
                srcW,
                srcH
              );
              ctx.restore();
            } else {
              ctx.drawImage(
                foregroundCanvas,
                srcX,
                srcY,
                srcW,
                srcH,
                srcX,
                srcY,
                srcW,
                srcH
              );
            }
          }

          const isBlackout = liveSnap?.activeEvent?.kind === 'blackout';
          const activeMood: LightingMood = isBlackout
            ? 'evening'
            : lightingMoodRef.current;

          // 11. Living Atmospheric Particles & Drifting Outdoor Cloud Shadows
          drawAtmosphericParticles(
            ctx,
            ambientMotesRef.current,
            blueprint,
            activeMood,
            now,
            camLeft,
            camTop,
            viewRight,
            viewBottom
          );

          // 12. HD-2D Dynamic 2D Lighting, Window Sunbeams & Emissive Blooms
          drawWorldLightingPass(ctx, {
            blueprint,
            mood: activeMood,
            timeMs: now,
            viewLeft: camLeft,
            viewTop: camTop,
            viewRight,
            viewBottom,
            projectiles: projectilesRef.current,
            shockwaves: shockwavesRef.current,
            items: itemsRef.current,
            rubblePatches: rubbleMapRef.current.values(),
            brokenTiles: brokenTilesRef.current,
          });

          // 12b. Dramatic "Apagón Escolar" Darkness + Player Flashlight Cone
          if (isBlackout) {
            drawBlackoutOverlay(ctx, camLeft, camTop, viewW, viewH, p.x, p.y);
          }

          ctx.restore();

          // 13. Subtle Screen-Space HD-2D Optical Vignette
          drawScreenVignette(ctx, canvas.width, canvas.height, activeMood);
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [
    blueprint,
    destroyTileAt,
    floorCanvas,
    foregroundCanvas,
    mapCanvas,
    propByTileMap,
    spawnBurst,
    spriteSheets,
    treeCanopyList,
  ]);

  const handleJoystickChange = useCallback((vec: JoystickVector) => {
    joystickVecRef.current = vec;
    if (vec.active) {
      playerRef.current.targetX = null;
      playerRef.current.targetY = null;
    }
  }, []);

  const handleJoinCustomRoom = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRoom =
      roomCodeInput
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-') || 'et7-sala-1';
    setRoomCodeInput(cleanRoom);
    setActiveRoomId(cleanRoom);
  };

  const totalCollectibles = itemsRef.current.length;
  const selfStats =
    snapshot?.players.find((pl) => pl.id === playerRef.current.id) ?? null;
  const equippedSlot0 = selfStats
    ? POWER_BY_ID[selfStats.equippedPowers[0]]
    : POWER_BY_ID.electricity;
  const equippedSlot1 = selfStats
    ? POWER_BY_ID[selfStats.equippedPowers[1]]
    : POWER_BY_ID.shockwave;

  return (
    <div className="relative flex-1 min-h-0 flex flex-col bg-[#13171d] overflow-hidden">
      {/* Slim In-Game Status, Multiplayer Indicator & Combat Quick-Trigger Bar */}
      <div className="flex items-center justify-between gap-4 px-4 py-2 bg-[#181e27] border-b border-[#242c37] shrink-0">
        <div className="flex items-center gap-3 min-w-0 text-xs text-slate-300">
          <span className="flex items-center gap-1.5 font-mono text-slate-200 whitespace-nowrap">
            {wsConnected ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span>
              Sala {activeRoomId} ({onlineRoster.length}/6)
            </span>
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span className="font-semibold text-slate-100 truncate">
            {currentZone ? currentZone.name : 'Pasillos y Exteriores — ET7'}
          </span>
          <span className="text-slate-600 hidden sm:inline" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-emerald-400 hidden sm:inline whitespace-nowrap">
            RAM/USB {collectedItems.length}/{totalCollectibles}
          </span>
          <span className="text-slate-600 hidden md:inline" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-sky-400 hidden md:inline whitespace-nowrap">
            Rotos {destroyedCount}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={triggerBasicAttack}
            title="Ataque Básico (Tecla A)"
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-amber-600/20 border border-amber-500/60 text-amber-200 hover:bg-amber-600/35 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Swords className="w-3.5 h-3.5 text-amber-400" />
            Atacar [A]
          </button>

          <button
            type="button"
            onClick={triggerPowerShoot}
            title={`${equippedSlot0.name} (Tecla S)`}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-sky-600/25 border border-sky-500/60 text-sky-200 hover:bg-sky-600/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Zap className="w-3.5 h-3.5 text-sky-400" />
            {equippedSlot0.shortName} [S]
          </button>

          <button
            type="button"
            onClick={triggerExpansiveBomb}
            title={`${equippedSlot1.name} (Tecla D)`}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md bg-rose-600/25 border border-rose-500/60 text-rose-200 hover:bg-rose-600/40 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Flame className="w-3.5 h-3.5 text-rose-400" />
            {equippedSlot1.shortName} [D]
          </button>

          {/* HD-2D Lighting Atmosphere Selector (Día / Atardecer Dorado / Noche) */}
          <div className="hidden lg:flex items-center bg-[#11161d] p-0.5 rounded-md border border-[#26303d]">
            <button
              type="button"
              onClick={() => setLightingMood('day')}
              title="Iluminación: Día Soleado"
              className={`p-1 rounded transition-colors cursor-pointer ${
                lightingMood === 'day'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLightingMood('golden')}
              title="Iluminación: Atardecer Dorado (HD-2D)"
              className={`p-1 rounded transition-colors cursor-pointer ${
                lightingMood === 'golden'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Sunset className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setLightingMood('evening')}
              title="Iluminación: Tarde Nocturna"
              className={`p-1 rounded transition-colors cursor-pointer ${
                lightingMood === 'evening'
                  ? 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="hidden md:flex items-center bg-[#11161d] p-0.5 rounded-md border border-[#26303d]">
            {([1, 1.5, 2] as ZoomMode[]).map((z) => (
              <button
                key={String(z)}
                type="button"
                onClick={() => setZoom(z)}
                className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  zoom === z
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {z}×
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              setActivePanel((p) => (p === 'controls' ? 'none' : 'controls'))
            }
            title="Abrir Guía del Juego, Objetos y Controles"
            className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer ${
              activePanel === 'controls'
                ? 'bg-sky-600 border-sky-400 text-white'
                : 'bg-[#1c232e] border-sky-500/45 text-sky-300 hover:bg-sky-600/20 hover:text-white'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Ayuda</span>
          </button>

          <button
            type="button"
            onClick={toggleMute}
            title={muted ? 'Activar sonido' : 'Silenciar'}
            className="p-1.5 rounded-md bg-[#1c232e] border border-[#2b3544] text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            {muted ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setGameState('TITLE_MENU')}
            title="Cambiar nombre, color de personaje o sala online"
            className="p-1.5 rounded-md bg-[#1c232e] border border-[#2b3544] text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={resetGame}
            title="Reiniciar partida"
            className="p-1.5 rounded-md bg-[#1c232e] border border-[#2b3544] text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Full-Viewport Game Canvas */}
      <div
        ref={containerRef}
        className="relative flex-1 min-h-0 w-full overflow-hidden select-none"
      >
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          className="block w-full h-full pixelated cursor-crosshair"
        />

        {/* Top-Left Live Online Players Roster Pill (Up to 6 Connected Users) */}
        {gameState === 'PLAYING' && (
          <div className="absolute top-3 left-3 bg-[#141a23]/90 border border-[#2d3848] rounded-lg px-3 py-2 shadow-lg max-w-xs">
            <div className="flex items-center justify-between gap-4 text-[11px] font-semibold text-slate-300">
              <span className="flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                Jugadores Online ({onlineRoster.length}/6)
              </span>
              <button
                type="button"
                onClick={() => setGameState('TITLE_MENU')}
                className="text-amber-400 hover:underline cursor-pointer"
              >
                Perfil
              </button>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {onlineRoster.map((pl) => {
                const cOpt =
                  PLAYABLE_COLOR_OPTIONS[pl.colorIndex] ??
                  PLAYABLE_COLOR_OPTIONS[0];
                return (
                  <span
                    key={pl.id}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-200 font-medium"
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0 border border-white/30"
                      style={{ backgroundColor: cOpt.accent }}
                    />
                    <span className="truncate max-w-[96px]">
                      {pl.name}
                      {pl.isSelf ? ' (Vos)' : ''}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Premium Multiplayer Survival HUD, Powers/Accessories Shop, Global Ranking & Match Results */}
        <SurvivalHud
          visible={gameState === 'PLAYING'}
          activePanel={activePanel}
          setActivePanel={setActivePanel}
          snapshot={snapshot}
          selfStats={selfStats}
          profile={profile}
          leaderboard={leaderboard}
          systemNotice={systemNotice}
          profileError={profileError}
          hasActiveDialog={Boolean(activeDialog)}
          isTouchDevice={isTouchDevice}
          onBasicAttack={triggerBasicAttack}
          onCastPower={triggerCastPower}
          onUseItem={triggerUseItem}
          onCraftWorkshop={triggerCraftWorkshop}
          onEquipPowers={handleEquipPowers}
          onUnlockPower={handleUnlockPower}
          onAccessoryAction={handleAccessoryAction}
          onChangeMode={handleChangeMode}
          onSpawnBoss={handleSpawnBoss}
          onRestartMatch={handleRestartMatch}
        />

        {/* Permanent On-Screen Controls Help Box (Bottom-Left Desktop PC) */}
        {gameState === 'PLAYING' && showHelpHud && !isTouchDevice && (
          <div className="hidden xl:block absolute bottom-4 left-4 w-64 bg-[#141a23]/92 border border-[#2d3848] rounded-xl p-3 shadow-xl backdrop-blur-xs z-10">
            <div className="flex items-center justify-between pb-1.5 mb-1.5 border-b border-[#242e3d]">
              <span className="text-xs font-semibold text-slate-100">
                Controles PC
              </span>
              <button
                type="button"
                onClick={() => setShowHelpHud(false)}
                className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer"
              >
                Ocultar [H]
              </button>
            </div>
            <div className="space-y-1 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Moverse</span>
                <span className="font-mono text-amber-400">Flechas ↑↓←→</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Correr / Saltar</span>
                <span className="font-mono text-amber-400">Shift / Espacio</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-amber-300 font-medium">Ataque Básico</span>
                <span className="font-mono text-amber-400">Tecla A</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sky-300 font-medium">
                  {equippedSlot0.name}
                </span>
                <span className="font-mono text-sky-400">Tecla S</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-rose-300 font-medium">
                  {equippedSlot1.name}
                </span>
                <span className="font-mono text-rose-400">Tecla D</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Cofres / Hablar</span>
                <span className="font-mono text-amber-400">Tecla E</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Pociones / Mapa</span>
                <span className="font-mono text-amber-400">1-2-3 / M</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setActivePanel('controls')}
              className="mt-2 w-full py-1 rounded-md bg-sky-600/20 border border-sky-500/45 text-[11px] font-semibold text-sky-200 hover:bg-sky-600/35 transition-colors cursor-pointer"
            >
              Ver Guía de Objetos y Ayuda
            </button>
          </div>
        )}

        {/* Nearby Talk / Exploration Node Prompt */}
        {gameState === 'PLAYING' &&
          nearbyPrompt &&
          !activeDialog &&
          activePanel === 'none' && (
            <div className="absolute bottom-24 lg:bottom-24 left-1/2 -translate-x-1/2 z-10">
              <button
                type="button"
                onClick={triggerInteract}
                className="px-4 py-2 rounded-md bg-[#141920]/95 border border-amber-500/60 text-sm font-medium text-slate-100 shadow-lg hover:bg-[#1c232e] transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="font-mono text-amber-400">E</span> ·{' '}
                {nearbyPrompt}
              </button>
            </div>
          )}

        {/* Classic RPG Dialogue Box */}
        {gameState === 'PLAYING' && activeDialog && (
          <div className="absolute bottom-5 left-1/2 -translate-x-1/2 w-[min(92%,560px)] bg-[#141a23]/95 border border-[#334155] rounded-lg p-4 shadow-2xl z-20">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-amber-400">
                  {activeDialog.title}
                </h3>
                <p className="mt-1 text-sm text-slate-200 leading-relaxed">
                  {activeDialog.message}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveDialog(null)}
                className="px-3 py-1.5 text-xs font-medium rounded bg-[#232d3b] text-slate-200 hover:bg-[#2d394a] transition-colors shrink-0 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}

        {/* Mobile & Tablet Compact Vitals + Analog Touch Joystick Controls (Zero Arrows) */}
        {gameState === 'PLAYING' && (
          <>
            {selfStats && (
              <div
                className={`${
                  isTouchDevice ? 'flex' : 'flex lg:hidden'
                } absolute top-14 left-3 bg-[#131922]/92 border border-[#2d3848] rounded-lg px-2.5 py-1.5 text-[11px] font-mono items-center gap-2 z-10 flex-wrap max-w-[92vw]`}
              >
                <span className="text-emerald-400 font-semibold">
                  HP {Math.ceil(selfStats.hp)}
                </span>
                <span className="text-indigo-300 font-semibold">
                  SH {Math.ceil(selfStats.shield)}
                </span>
                <span className="text-sky-300 font-semibold">
                  EN {Math.floor(selfStats.energy)}
                </span>
                <span className="text-yellow-300 font-semibold">
                  ${selfStats.coins}
                </span>
                <div className="flex items-center gap-1 pl-1 border-l border-[#2a3444]">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      triggerUseItem('medkit');
                    }}
                    disabled={
                      (selfStats.inventory.find((i) => i.kind === 'medkit')
                        ?.qty ?? 0) <= 0
                    }
                    className="px-1.5 py-0.5 rounded bg-emerald-600/25 border border-emerald-500/50 text-emerald-200 disabled:opacity-35 text-[10px] font-bold"
                  >
                    +HP×
                    {selfStats.inventory.find((i) => i.kind === 'medkit')
                      ?.qty ?? 0}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      triggerUseItem('energy');
                    }}
                    disabled={
                      (selfStats.inventory.find((i) => i.kind === 'energy')
                        ?.qty ?? 0) <= 0
                    }
                    className="px-1.5 py-0.5 rounded bg-sky-600/25 border border-sky-500/50 text-sky-200 disabled:opacity-35 text-[10px] font-bold"
                  >
                    +EN×
                    {selfStats.inventory.find((i) => i.kind === 'energy')
                      ?.qty ?? 0}
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      triggerUseItem('shield');
                    }}
                    disabled={
                      (selfStats.inventory.find((i) => i.kind === 'shield')
                        ?.qty ?? 0) <= 0
                    }
                    className="px-1.5 py-0.5 rounded bg-indigo-600/25 border border-indigo-500/50 text-indigo-200 disabled:opacity-35 text-[10px] font-bold"
                  >
                    +SH×
                    {selfStats.inventory.find((i) => i.kind === 'shield')
                      ?.qty ?? 0}
                  </button>
                </div>
              </div>
            )}

            <div
              className={`${
                isTouchDevice ? 'flex' : 'flex lg:hidden'
              } absolute bottom-5 left-4 right-4 items-end justify-between pointer-events-none z-10 touch-none select-none`}
            >
              {/* Left Thumb: Smooth 360-degree Analog Touch Joystick (No Arrow Buttons) */}
              <div className="pointer-events-auto pb-1 pl-1">
                <TouchJoystick onChange={handleJoystickChange} size={140} />
              </div>

              {/* Right Thumb: Ergonomic Action Cluster */}
              <div className="pointer-events-auto flex flex-col items-end gap-2 pb-1 pr-1">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      triggerPowerShoot();
                    }}
                    style={{ borderColor: equippedSlot0.color }}
                    className="w-16 h-16 rounded-full bg-[#131c2a]/90 border-2 text-white flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform touch-none"
                  >
                    <Zap
                      className="w-4 h-4"
                      style={{ color: equippedSlot0.color }}
                    />
                    <span className="text-[10px] font-bold leading-tight mt-0.5 px-1 truncate max-w-[58px]">
                      {equippedSlot0.shortName}
                    </span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      triggerExpansiveBomb();
                    }}
                    style={{ borderColor: equippedSlot1.color }}
                    className="w-16 h-16 rounded-full bg-[#1d1522]/90 border-2 text-white flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform touch-none"
                  >
                    <Flame
                      className="w-4 h-4"
                      style={{ color: equippedSlot1.color }}
                    />
                    <span className="text-[10px] font-bold leading-tight mt-0.5 px-1 truncate max-w-[58px]">
                      {equippedSlot1.shortName}
                    </span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      triggerInteract();
                    }}
                    className="w-14 h-14 rounded-full bg-[#1b2432]/90 border-2 border-slate-400/60 text-slate-100 flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform touch-none"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    <span className="text-[10px] font-bold mt-0.5">Acción</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      triggerJump();
                    }}
                    className="w-14 h-14 rounded-full bg-emerald-600/90 border-2 border-emerald-300/80 text-white flex flex-col items-center justify-center shadow-lg active:scale-95 transition-transform touch-none"
                  >
                    <span className="text-[11px] font-bold">Saltar</span>
                  </button>
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      triggerBasicAttack();
                    }}
                    className="w-18 h-18 rounded-full bg-amber-600/95 border-2 border-amber-200/90 text-white flex flex-col items-center justify-center shadow-[0_0_20px_rgba(245,158,11,0.45)] active:scale-95 transition-transform touch-none"
                  >
                    <Swords className="w-5 h-5" />
                    <span className="text-[11px] font-bold mt-0.5">Atacar</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* In-Game Side Drawer: Mapa / Viaje Rápido */}
        {activePanel === 'map' && (
          <div className="absolute top-3 right-3 bottom-3 w-[min(92vw,340px)] bg-[#171d26]/95 border border-[#2c3645] rounded-xl shadow-2xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#242c37]">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Compass className="w-4 h-4 text-amber-400" />
                Ir a un Sector
              </h2>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Cerrar mapa"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {blueprint.zones.map((zone) => {
                const isCurrent = currentZone?.id === zone.id;
                const isVisited = discoveredZones.includes(zone.id);
                return (
                  <button
                    key={zone.id}
                    type="button"
                    onClick={() => teleportToZone(zone)}
                    className={`w-full text-left px-3 py-2 rounded-md transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      isCurrent
                        ? 'bg-amber-600/20 text-amber-200'
                        : 'hover:bg-[#222b38] text-slate-300'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <MapPin
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isCurrent
                            ? 'text-amber-400'
                            : isVisited
                            ? 'text-emerald-400'
                            : 'text-slate-500'
                        }`}
                      />
                      <span className="text-xs font-medium truncate">
                        {zone.name}
                      </span>
                    </span>
                    <span className="text-[11px] text-slate-500 shrink-0">
                      {isVisited ? 'Visitado' : zone.category}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* In-Game Side Drawer: Misiones Dinámicas + Memorias RAM y Pendrives */}
        {activePanel === 'missions' && (
          <div className="absolute top-3 right-3 bottom-3 w-[min(92vw,370px)] bg-[#171d26]/95 border border-[#2c3645] rounded-xl shadow-2xl flex flex-col overflow-hidden z-20">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[#242c37]">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                <Backpack className="w-4 h-4 text-amber-400" />
                Misiones — Escuela ET7
              </h2>
              <button
                type="button"
                onClick={() => setActivePanel('none')}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
                aria-label="Cerrar misiones"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
              {/* Server Dynamic Timed Missions */}
              {snapshot && snapshot.missions.length > 0 && (
                <div>
                  <div className="flex items-center justify-between text-slate-100 font-semibold mb-2">
                    <span className="flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-amber-400" />
                      Misiones Dinámicas Activas
                    </span>
                    <span className="text-[10px] font-mono text-amber-300">
                      Recompensas XP + Monedas
                    </span>
                  </div>
                  <div className="space-y-2">
                    {snapshot.missions.map((m) => {
                      const pct = Math.min(
                        100,
                        Math.round((m.progress / Math.max(1, m.target)) * 100)
                      );
                      return (
                        <div
                          key={m.id}
                          className="p-2.5 rounded-lg bg-[#10151e] border border-[#242e3c]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-100">
                              {m.title}
                            </span>
                            <span className="font-mono text-[10px] text-amber-400">
                              {Math.ceil(m.timeLeft)}s
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            {m.description}
                          </p>
                          <div className="mt-1.5 h-1.5 w-full rounded bg-[#1b2230] overflow-hidden">
                            <div
                              className="h-full bg-emerald-400 transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[10px] font-mono">
                            <span className="text-slate-300">
                              Progreso: {m.progress}/{m.target}
                            </span>
                            <span className="text-yellow-300">
                              +{m.rewardCoins} mon · +{m.rewardXp} XP
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between text-slate-200 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                    Memorias RAM y Pendrives
                  </span>
                  <span className="font-mono tabular-nums text-emerald-400">
                    {collectedItems.length}/{totalCollectibles}
                  </span>
                </div>
                <div className="mt-2 space-y-2">
                  {itemsRef.current.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between py-1.5 border-b border-[#222a36]"
                    >
                      <span
                        className={
                          item.collected
                            ? 'line-through text-slate-500'
                            : 'text-slate-200'
                        }
                      >
                        {item.name}
                      </span>
                      <span className="text-slate-400 text-[11px]">
                        {item.collected ? 'Listo' : item.hint}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-slate-200 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-amber-400" />
                    Compañeros saludados
                  </span>
                  <span className="font-mono tabular-nums text-slate-300">
                    {talkedNpcs.length}/{npcsRef.current.length}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-200 font-semibold">
                  <span>Objetos/paredes destruidos</span>
                  <span className="font-mono tabular-nums text-sky-400">
                    {destroyedCount}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-200 font-semibold">
                  <span>Goles en la cancha exterior</span>
                  <span className="font-mono tabular-nums text-amber-400">
                    {goalsScored}
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Full Help Modal: Objectives, Items Guide, PC & Touch Controls */}
        {activePanel === 'controls' && (
          <div className="absolute inset-0 bg-[#0d1117]/80 flex items-center justify-center p-4 sm:p-6 z-40">
            <div className="w-full max-w-2xl max-h-[88vh] bg-[#181e27] border border-[#2c3645] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#242c37] shrink-0">
                <div className="flex items-center gap-2.5">
                  <HelpCircle className="w-5 h-5 text-sky-400" />
                  <h2 className="text-base sm:text-lg font-bold text-slate-50">
                    Ayuda — Cómo Jugar, Objetos y Controles
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setActivePanel('none')}
                  className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-[#232b38] cursor-pointer"
                  aria-label="Cerrar ayuda"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs sm:text-sm">
                {/* 1. Objectives */}
                <section className="p-3.5 rounded-xl bg-[#11161f] border border-[#242e3c]">
                  <h3 className="text-sm font-bold text-amber-400 mb-2">
                    1. ¿Qué hay que hacer en el juego?
                  </h3>
                  <ul className="space-y-1.5 text-slate-300 leading-relaxed list-disc pl-4">
                    <li>
                      <strong className="text-slate-100">Explora y sobrevive en la ET7</strong> solo o con hasta 6 amigos online en los modos <strong>Cooperativo</strong>, <strong>Todos vs Todos</strong> o <strong>Equipos 3 vs 3</strong>.
                    </li>
                    <li>
                      <strong className="text-slate-100">Rompe muebles y paredes con tus poderes:</strong> sueltan botín y monedas, y todo vuelve automáticamente a la normalidad a los 10 segundos.
                    </li>
                    <li>
                      <strong className="text-slate-100">Derrota enemigos IA y al Jefe Final Director Cyber-X</strong> (3 fases), completa misiones con tiempo y captura las zonas en 3v3 para sumar puntos y subir en el Ranking.
                    </li>
                    <li>
                      <strong className="text-slate-100">Desbloquea los 10 poderes y skins</strong> en la pestaña <strong>Poderes</strong> usando las monedas y el nivel que ganás jugando.
                    </li>
                  </ul>
                </section>

                {/* 2. Items Explanation */}
                <section>
                  <h3 className="text-sm font-bold text-emerald-400 mb-2.5">
                    2. ¿Para qué sirven los objetos que podés agarrar?
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-2.5 rounded-lg bg-[#11161f] border border-[#242e3c] flex items-start gap-2.5">
                      <Coins className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-yellow-300">Monedas ($)</div>
                        <p className="text-slate-400 mt-0.5">Sirven para desbloquear nuevos poderes y accesorios permanentes.</p>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#11161f] border border-[#242e3c] flex items-start gap-2.5">
                      <Heart className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-emerald-300">Poción de Vida / Comida [1]</div>
                        <p className="text-slate-400 mt-0.5">Recupera tu barra de Vida (HP) durante el combate.</p>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#11161f] border border-[#242e3c] flex items-start gap-2.5">
                      <Zap className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-sky-300">Batería de Energía [2]</div>
                        <p className="text-slate-400 mt-0.5">Recarga Energía al instante para lanzar más poderes seguidos.</p>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#11161f] border border-[#242e3c] flex items-start gap-2.5">
                      <Shield className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-indigo-300">Celda de Escudo [3]</div>
                        <p className="text-slate-400 mt-0.5">Suma Escudo azul protector que absorbe el daño antes de tu Vida.</p>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#11161f] border border-[#242e3c] flex items-start gap-2.5">
                      <KeyRound className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-amber-300">Llaves Doradas y Cofres</div>
                        <p className="text-slate-400 mt-0.5">Abren cofres especiales y lockers con grandes premios y poderes temporales.</p>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#11161f] border border-[#242e3c] flex items-start gap-2.5">
                      <Sparkles className="w-4 h-4 text-fuchsia-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-fuchsia-300">Orbes de XP</div>
                        <p className="text-slate-400 mt-0.5">Suben tu Nivel para desbloquear habilidades avanzadas.</p>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#11161f] border border-[#242e3c] flex items-start gap-2.5">
                      <Wrench className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-orange-300">Piezas del Taller</div>
                        <p className="text-slate-400 mt-0.5">Juntá 2 piezas para fabricar (Craft) Botiquín + Escudo gratis.</p>
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-[#11161f] border border-[#242e3c] flex items-start gap-2.5">
                      <Cpu className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-semibold text-cyan-300">Memorias RAM y Pendrives</div>
                        <p className="text-slate-400 mt-0.5">Coleccionables ocultos por las aulas y laboratorios de la escuela.</p>
                      </div>
                    </div>
                  </div>
                </section>

                {/* 3. Controls (PC + Mobile/Tablet) */}
                <section className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3.5 rounded-xl bg-[#11161f] border border-[#242e3c]">
                    <h3 className="text-sm font-bold text-sky-400 mb-2">
                      Controles en PC (Teclado)
                    </h3>
                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between py-1 border-b border-[#1f2836]">
                        <span className="text-slate-300">Moverse</span>
                        <span className="font-mono font-semibold text-amber-400">
                          Flechas ↑ ↓ ← →
                        </span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-[#1f2836]">
                        <span className="text-amber-300 font-medium">Ataque Básico</span>
                        <span className="font-mono font-semibold text-amber-400">Tecla A</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-[#1f2836]">
                        <span className="text-sky-300 font-medium">
                          Poder 1 ({equippedSlot0.shortName})
                        </span>
                        <span className="font-mono font-semibold text-sky-400">Tecla S</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-[#1f2836]">
                        <span className="text-rose-300 font-medium">
                          Poder 2 ({equippedSlot1.shortName})
                        </span>
                        <span className="font-mono font-semibold text-rose-400">Tecla D</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-[#1f2836]">
                        <span className="text-slate-300">Correr</span>
                        <span className="font-mono font-semibold text-amber-400">Shift</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-[#1f2836]">
                        <span className="text-slate-300">Saltar</span>
                        <span className="font-mono font-semibold text-emerald-400">Espacio</span>
                      </div>
                      <div className="flex items-center justify-between py-1 border-b border-[#1f2836]">
                        <span className="text-slate-300">Abrir Cofres / Hablar</span>
                        <span className="font-mono font-semibold text-amber-400">Tecla E</span>
                      </div>
                      <div className="flex items-center justify-between py-1">
                        <span className="text-slate-300">Usar Vida / Energía / Escudo</span>
                        <span className="font-mono font-semibold text-emerald-400">1 / 2 / 3</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[#11161f] border border-[#242e3c]">
                    <h3 className="text-sm font-bold text-amber-400 mb-2">
                      Controles en Móvil y Tablet
                    </h3>
                    <ul className="space-y-2 text-xs text-slate-300 leading-relaxed list-disc pl-4">
                      <li>
                        <strong className="text-slate-100">Joystick Táctil (izquierda):</strong> apoyá el dedo y deslizalo en cualquier dirección 360° para caminar con suavidad.
                      </li>
                      <li>
                        <strong className="text-amber-300">Correr automático:</strong> empujá el joystick hasta el borde exterior para activar la carrera rápida.
                      </li>
                      <li>
                        <strong className="text-slate-100">Botones de Combate (derecha):</strong> tocá <strong>Atacar</strong>, tus <strong>2 Poderes</strong>, <strong>Saltar</strong> y <strong>Acción</strong> (para cofres y hablar).
                      </li>
                      <li>
                        <strong className="text-emerald-300">Pociones rápidas:</strong> tocá <strong>+HP</strong>, <strong>+EN</strong> o <strong>+SH</strong> arriba a la izquierda para curarte o recargar energía.
                      </li>
                    </ul>
                  </div>
                </section>
              </div>

              <div className="px-5 py-3.5 border-t border-[#242c37] shrink-0">
                <button
                  type="button"
                  onClick={() => setActivePanel('none')}
                  className="w-full py-2.5 text-sm font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-500 transition-colors cursor-pointer"
                >
                  ¡Entendido, volver al juego!
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TITLE_MENU Overlay: Official ET7 Logo, Onboarding Guide, Multiplayer Lobby */}
        {gameState === 'TITLE_MENU' && (
          <div className="absolute inset-0 bg-[#0d1117]/82 flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto z-30">
            <div className="w-full max-w-2xl bg-[#181e27]/96 border border-[#2c3645] rounded-2xl p-5 sm:p-6 shadow-2xl my-auto">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl bg-[#0e131b] border border-amber-500/45 p-1.5 flex items-center justify-center shrink-0 shadow-lg">
                    <img
                      src={SCHOOL_LOGO_URL}
                      alt="Escudo Oficial Escuela Técnica ET7"
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-amber-400">
                      ET7 School Survival · Online hasta 6 Jugadores
                    </p>
                    <h1 className="mt-0.5 text-lg sm:text-2xl font-bold text-slate-50 tracking-tight [text-wrap:balance]">
                      Escuela Técnica ET7 — Survival RPG
                    </h1>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono text-emerald-400 shrink-0">
                  {wsConnected ? 'Conectado' : 'Conectando...'}
                </span>
              </div>

              {/* Start-of-Game Objective & Collectible Items Guide */}
              <div className="mt-3.5 p-3.5 rounded-xl bg-[#101620] border border-sky-500/35 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-sky-300">
                    ¿Qué hay que hacer y para qué sirven los objetos?
                  </span>
                  <button
                    type="button"
                    onClick={() => setActivePanel('controls')}
                    className="text-[11px] font-semibold text-amber-400 hover:text-amber-300 underline cursor-pointer shrink-0"
                  >
                    Ver guía completa
                  </button>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Recorré la escuela ET7, <strong className="text-slate-100">rompé muebles y paredes</strong> (se regeneran a los 10s y sueltan botín), enfrentá enemigos y al <strong className="text-rose-300">Jefe Cyber-X</strong>, cumplí misiones y desbloqueá los 10 poderes.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[11px]">
                  <div className="px-2 py-1.5 rounded-md bg-[#161e2b] border border-[#243044]">
                    <span className="font-semibold text-yellow-300">Monedas:</span>{' '}
                    <span className="text-slate-400">desbloquean poderes y skins.</span>
                  </div>
                  <div className="px-2 py-1.5 rounded-md bg-[#161e2b] border border-[#243044]">
                    <span className="font-semibold text-emerald-300">Vida / Escudo:</span>{' '}
                    <span className="text-slate-400">te curan y protegen [1]/[3].</span>
                  </div>
                  <div className="px-2 py-1.5 rounded-md bg-[#161e2b] border border-[#243044]">
                    <span className="font-semibold text-sky-300">Energía / XP:</span>{' '}
                    <span className="text-slate-400">recargan poderes [2] y nivel.</span>
                  </div>
                  <div className="px-2 py-1.5 rounded-md bg-[#161e2b] border border-[#243044]">
                    <span className="font-semibold text-amber-300">Llaves / RAM:</span>{' '}
                    <span className="text-slate-400">cofres, craft y colección.</span>
                  </div>
                </div>
                <p className="text-[11px] text-slate-400">
                  <strong className="text-slate-200">PC:</strong> Flechas mover · A / S / D atacar y poderes · Shift correr · Espacio saltar.{' '}
                  <strong className="text-slate-200">Móvil/Tablet:</strong> Joystick táctil deslizando el dedo.
                </p>
              </div>

              {/* Game Mode Selector */}
              <div className="mt-3.5 grid grid-cols-3 gap-2">
                {(
                  [
                    {
                      id: 'coop',
                      title: 'Cooperativo',
                      sub: 'Todos vs Jefe Cyber-X',
                    },
                    {
                      id: 'ffa',
                      title: 'Todos vs Todos',
                      sub: 'Duelo libre por puntos',
                    },
                    {
                      id: 'team3v3',
                      title: 'Equipos 3 vs 3',
                      sub: 'Captura de 3 zonas',
                    },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleChangeMode(m.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedMode === m.id
                        ? 'bg-amber-600/20 border-amber-400 text-amber-100'
                        : 'bg-[#12171f] border-[#26303d] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    <div className="text-xs font-bold">{m.title}</div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {m.sub}
                    </div>
                  </button>
                ))}
              </div>

              {/* Character Customization: Avatar Preview + Name Input + 6 Color Pickers */}
              <div className="mt-3.5 p-3.5 rounded-xl bg-[#12171f] border border-[#26303d] flex flex-col sm:flex-row items-center gap-4">
                <div className="flex flex-col items-center shrink-0">
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-lg checkerboard-bg border border-[#2e3a4a] flex items-center justify-center">
                    <canvas
                      ref={avatarPreviewRef}
                      width={88}
                      height={88}
                      className="pixelated"
                    />
                  </div>
                  <span className="mt-1 text-[11px] font-medium text-amber-300">
                    {PLAYABLE_COLOR_OPTIONS[playerColorIdx]?.name}
                  </span>
                </div>

                <div className="flex-1 w-full space-y-3">
                  <div>
                    <label
                      htmlFor="player-name-input"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Tu Nombre (aparece arriba del personaje)
                    </label>
                    <input
                      id="player-name-input"
                      type="text"
                      maxLength={16}
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="Ej. Agus ET7"
                      className="w-full px-3 py-1.5 text-sm rounded-lg bg-[#181f2a] border border-[#2f3b4c] text-slate-100 focus:outline-none focus:border-amber-500"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-slate-300 mb-1.5">
                      Elige el Color de tu Personaje (6 estilos)
                    </span>
                    <div className="grid grid-cols-6 gap-2">
                      {PLAYABLE_COLOR_OPTIONS.map((opt) => {
                        const selected = playerColorIdx === opt.index;
                        return (
                          <button
                            key={opt.index}
                            type="button"
                            onClick={() => setPlayerColorIdx(opt.index)}
                            title={opt.name}
                            className={`h-8 sm:h-9 rounded-lg border-2 transition-transform flex items-center justify-center cursor-pointer ${
                              selected
                                ? 'border-white scale-105 shadow-md'
                                : 'border-transparent opacity-75 hover:opacity-100'
                            }`}
                            style={{ backgroundColor: opt.hex }}
                          >
                            <span
                              className="w-3 h-3 rounded-full"
                              style={{ backgroundColor: opt.accent }}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Room Code Selector (Up to 6 players per room) */}
              <form
                onSubmit={handleJoinCustomRoom}
                className="mt-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-2.5 px-3 rounded-lg bg-[#141922] border border-[#242e3c]"
              >
                <div className="text-xs">
                  <span className="text-slate-400">Sala Online (máx 6): </span>
                  <span className="font-mono font-semibold text-amber-400">
                    {activeRoomId} ({onlineRoster.length}/6 conectados)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={20}
                    value={roomCodeInput}
                    onChange={(e) => setRoomCodeInput(e.target.value)}
                    placeholder="et7-sala-1"
                    className="px-2.5 py-1.5 text-xs font-mono rounded bg-[#1b222d] border border-[#2e3a4b] text-slate-200 w-32 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 text-xs font-medium rounded bg-[#252f3f] text-slate-200 hover:bg-[#303c50] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Cambiar Sala
                  </button>
                </div>
              </form>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <button
                    type="button"
                    onClick={() => setGameState('PLAYING')}
                    className="flex-1 sm:flex-initial px-6 py-2.5 text-sm font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-500 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Entrar a la Batalla ET7
                  </button>
                  <button
                    type="button"
                    onClick={() => setActivePanel('controls')}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#1f2938] border border-sky-500/50 text-sky-300 hover:bg-sky-600/25 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <HelpCircle className="w-4 h-4" />
                    Ayuda
                  </button>
                </div>
                <span className="text-xs text-slate-400">
                  {profile
                    ? `Nivel ${profile.level} · ${profile.coins} monedas`
                    : 'PC (Flechas + A/S/D) · Móvil/Tablet (Joystick)'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* PAUSED Overlay with Official ET7 Logo */}
        {gameState === 'PAUSED' && (
          <div className="absolute inset-0 bg-[#0d1117]/75 flex items-center justify-center p-6 z-30">
            <div className="w-full max-w-sm bg-[#181e27] border border-[#2c3645] rounded-xl p-6 shadow-2xl text-center">
              <img
                src={SCHOOL_LOGO_URL}
                alt="Escudo ET7"
                className="w-14 h-14 object-contain mx-auto mb-2"
              />
              <h2 className="text-xl font-bold text-slate-50">Juego en Pausa</h2>
              <p className="mt-1.5 text-sm text-slate-400">
                Sala {activeRoomId} ({onlineRoster.length}/6) · Nivel{' '}
                {selfStats?.level ?? profile?.level ?? 1}
              </p>
              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => setGameState('PLAYING')}
                  className="w-full px-4 py-2.5 text-sm font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-500 transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <Play className="w-4 h-4" />
                  Continuar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGameState('PLAYING');
                    setActivePanel('powers');
                  }}
                  className="w-full px-4 py-2.5 text-sm font-medium rounded-lg bg-[#232b38] text-sky-300 hover:bg-[#2c3647] transition-colors cursor-pointer"
                >
                  Cambiar Poderes y Accesorios
                </button>
                <button
                  type="button"
                  onClick={() => setGameState('TITLE_MENU')}
                  className="w-full px-4 py-2.5 text-sm font-medium rounded-lg bg-[#232b38] text-slate-200 hover:bg-[#2c3647] transition-colors cursor-pointer"
                >
                  Cambiar Nombre / Color / Modo
                </button>
                <button
                  type="button"
                  onClick={resetGame}
                  className="w-full px-4 py-2.5 text-sm font-medium rounded-lg bg-[#232b38] text-slate-200 hover:bg-[#2c3647] transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <Pause className="w-4 h-4 hidden" />
                  Reiniciar Ronda
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
