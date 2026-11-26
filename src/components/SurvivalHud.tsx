import React from 'react';
import {
  Award,
  Clock,
  Coins,
  Crown,
  Flame,
  Heart,
  KeyRound,
  Lock,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trophy,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  ACCESSORY_CATALOG,
  ACHIEVEMENT_CATALOG,
  POWER_BY_ID,
  POWER_CATALOG,
  SCHOOL_LOGO_URL,
  type AccessoryId,
  type GameMode,
  type PersistentProfile,
  type PlayerSurvivalStats,
  type PowerId,
  type RoomSnapshotPayload,
} from '../game/survivalConfig';

export interface LeaderboardEntry {
  profileId: string;
  name: string;
  level: number;
  wins: number;
  kills: number;
  coins: number;
  achievements: number;
}

interface SurvivalHudProps {
  visible: boolean;
  activePanel: 'none' | 'map' | 'missions' | 'powers' | 'ranking' | 'controls';
  setActivePanel: (
    panel: 'none' | 'map' | 'missions' | 'powers' | 'ranking' | 'controls'
  ) => void;
  snapshot: RoomSnapshotPayload | null;
  selfStats: PlayerSurvivalStats | null;
  profile: PersistentProfile | null;
  leaderboard: LeaderboardEntry[];
  systemNotice: string | null;
  profileError: string | null;
  hasActiveDialog: boolean;
  isTouchDevice?: boolean;
  onBasicAttack: () => void;
  onCastPower: (slot: 0 | 1) => void;
  onUseItem: (kind: 'medkit' | 'energy' | 'shield' | 'food') => void;
  onCraftWorkshop: () => void;
  onEquipPowers: (slot0: PowerId, slot1: PowerId) => void;
  onUnlockPower: (powerId: PowerId) => void;
  onAccessoryAction: (accessoryId: AccessoryId) => void;
  onChangeMode: (mode: GameMode) => void;
  onSpawnBoss: () => void;
  onRestartMatch: () => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

function modeLabel(mode: GameMode): string {
  if (mode === 'ffa') return 'Todos contra Todos';
  if (mode === 'team3v3') return 'Equipos 3 vs 3';
  return 'Cooperativo vs Jefe';
}

export const SurvivalHud: React.FC<SurvivalHudProps> = ({
  visible,
  activePanel,
  setActivePanel,
  snapshot,
  selfStats,
  profile,
  leaderboard,
  systemNotice,
  profileError,
  hasActiveDialog,
  isTouchDevice = false,
  onBasicAttack,
  onCastPower,
  onUseItem,
  onCraftWorkshop,
  onEquipPowers,
  onUnlockPower,
  onAccessoryAction,
  onChangeMode,
  onSpawnBoss,
  onRestartMatch,
}) => {
  const boss = snapshot?.enemies.find((e) => e.kind === 'boss') ?? null;
  const activeEvent = snapshot?.activeEvent ?? null;
  const matchResult = snapshot?.matchResult ?? null;

  const medkitQty =
    selfStats?.inventory.find((i) => i.kind === 'medkit')?.qty ?? 0;
  const energyQty =
    selfStats?.inventory.find((i) => i.kind === 'energy')?.qty ?? 0;
  const shieldQty =
    selfStats?.inventory.find((i) => i.kind === 'shield')?.qty ?? 0;
  const componentQty =
    selfStats?.inventory.find((i) => i.kind === 'component')?.qty ?? 0;

  const slot0Power = selfStats ? POWER_BY_ID[selfStats.equippedPowers[0]] : POWER_BY_ID.electricity;
  const slot1Power = selfStats ? POWER_BY_ID[selfStats.equippedPowers[1]] : POWER_BY_ID.shockwave;
  const cd0 = selfStats?.powerCooldowns[0] ?? 0;
  const cd1 = selfStats?.powerCooldowns[1] ?? 0;
  const cdBasic = selfStats?.basicCooldown ?? 0;

  const unlockedPowers = profile?.unlockedPowers ?? [
    'electricity',
    'fireball',
    'freeze',
    'magic_shield',
    'shockwave',
    'heal',
    'super_speed',
  ];
  const unlockedAccessories = profile?.unlockedAccessories ?? ['none'];
  const equippedPowers =
    selfStats?.equippedPowers ?? profile?.equippedPowers ?? ['electricity', 'shockwave'];
  const equippedAccessory =
    selfStats?.accessory ?? profile?.equippedAccessory ?? 'none';

  const statusTag = (() => {
    if (!selfStats) return null;
    if (selfStats.status === 'dead') {
      return {
        label: `Reapareciendo ${Math.max(0.1, selfStats.respawnTimer).toFixed(1)}s`,
        cls: 'text-rose-300 bg-rose-950/80 border-rose-500/60',
      };
    }
    if (selfStats.freezeTimer > 0) {
      return {
        label: `Congelado ${selfStats.freezeTimer.toFixed(1)}s`,
        cls: 'text-cyan-200 bg-cyan-950/80 border-cyan-400/60',
      };
    }
    if (selfStats.stunTimer > 0) {
      return {
        label: `Aturdido ${selfStats.stunTimer.toFixed(1)}s`,
        cls: 'text-amber-200 bg-amber-950/80 border-amber-400/60',
      };
    }
    if (selfStats.invisTimer > 0) {
      return {
        label: `Invisible ${selfStats.invisTimer.toFixed(1)}s`,
        cls: 'text-slate-200 bg-slate-800/90 border-slate-400/60',
      };
    }
    if (selfStats.speedTimer > 0) {
      return {
        label: `Turbo ${selfStats.speedTimer.toFixed(1)}s`,
        cls: 'text-yellow-200 bg-yellow-950/80 border-yellow-400/60',
      };
    }
    if (selfStats.shieldBuffTimer > 0) {
      return {
        label: `Barrera ${selfStats.shieldBuffTimer.toFixed(1)}s`,
        cls: 'text-indigo-200 bg-indigo-950/80 border-indigo-400/60',
      };
    }
    return null;
  })();

  return (
    <>
      {/* TOP-CENTER MATCH TIMER, 3V3 SCORES, BOSS BAR & WORLD EVENT ALERT */}
      {visible && snapshot && (
        <div className="pointer-events-none absolute top-3 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 z-10 w-[min(92vw,460px)]">
          {/* Compact Mode + Timer + Score Strip */}
          <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-1.5 rounded-lg bg-[#141a23]/92 border border-[#2d3848] shadow-lg text-xs">
            <span className="font-semibold text-amber-300 whitespace-nowrap">
              {modeLabel(snapshot.mode)}
            </span>
            <span className="text-slate-600">·</span>
            <span className="flex items-center gap-1 font-mono font-bold text-slate-100 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-sky-400" />
              {formatClock(snapshot.matchTimeLeft)}
            </span>
            {snapshot.mode === 'team3v3' && (
              <>
                <span className="text-slate-600">·</span>
                <span className="font-mono font-bold text-sky-400">
                  CEL {snapshot.teamScores.celeste}
                </span>
                <span className="text-slate-500">vs</span>
                <span className="font-mono font-bold text-rose-400">
                  ROJ {snapshot.teamScores.rojo}
                </span>
              </>
            )}
            {selfStats && (
              <>
                <span className="text-slate-600 hidden sm:inline">·</span>
                <span className="hidden sm:inline-flex items-center gap-1 font-mono text-slate-300">
                  <Skull className="w-3 h-3 text-rose-400" />
                  {selfStats.kills}/{selfStats.deaths}
                </span>
              </>
            )}
          </div>

          {/* 3-Phase Final Boss Health Bar */}
          {boss && (
            <div className="w-full max-w-md px-3.5 py-2 rounded-lg bg-[#19111b]/94 border border-rose-500/60 shadow-xl">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="text-rose-300 flex items-center gap-1.5">
                  <Crown className="w-3.5 h-3.5 text-amber-400" />
                  {boss.name} · FASE {boss.phase}/3
                </span>
                <span className="font-mono tabular-nums text-rose-200">
                  {Math.ceil(boss.hp)} / {boss.maxHp}
                </span>
              </div>
              <div className="mt-1 h-2.5 w-full rounded bg-[#0c0a12] overflow-hidden border border-rose-900/70">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${Math.max(0, Math.min(100, (boss.hp / boss.maxHp) * 100))}%`,
                    backgroundColor:
                      boss.phase === 3
                        ? '#f43f5e'
                        : boss.phase === 2
                        ? '#a855f7'
                        : '#38bdf8',
                  }}
                />
              </div>
            </div>
          )}

          {/* Global Random World Event Alert Banner */}
          {activeEvent && (
            <div className="px-3.5 py-1.5 rounded-lg bg-amber-950/92 border border-amber-400/70 shadow-xl text-center">
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-amber-200">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{activeEvent.title}</span>
                <span className="font-mono text-amber-400">
                  ({Math.ceil(activeEvent.timeLeft)}s)
                </span>
              </div>
              <p className="text-[11px] text-amber-100/90 leading-snug">
                {activeEvent.subtitle}
              </p>
            </div>
          )}

          {/* Live System Notification Toast */}
          {systemNotice && (
            <div className="px-3 py-1 rounded-md bg-[#111824]/94 border border-sky-500/60 text-xs font-medium text-sky-200 shadow-lg">
              {systemNotice}
            </div>
          )}
        </div>
      )}

      {/* BOTTOM-CENTER PREMIUM RPG SURVIVAL HUD (HP / SHIELD / ENERGY / COINS / POWERS / INVENTORY) */}
      {visible && selfStats && !hasActiveDialog && !isTouchDevice && (
        <div className="hidden lg:flex items-center gap-3.5 absolute bottom-3 left-1/2 -translate-x-1/2 z-10 px-3.5 py-2.5 rounded-xl bg-[#131922]/94 border border-[#2d3848] shadow-2xl backdrop-blur-xs">
          {/* School Logo Emblem + Level/XP + Coins/Keys */}
          <div className="flex items-center gap-2.5 pr-3 border-r border-[#242e3d]">
            <div className="relative w-11 h-11 rounded-lg bg-[#0d1219] border border-amber-500/40 flex items-center justify-center p-1 shrink-0">
              <img
                src={SCHOOL_LOGO_URL}
                alt="Escudo ET7"
                className="w-full h-full object-contain"
              />
              <span className="absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 text-[10px] font-bold font-mono rounded bg-amber-600 text-white border border-[#131922]">
                Nv.{selfStats.level}
              </span>
            </div>
            <div className="w-28 space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-100 truncate max-w-[82px]">
                  {selfStats.name}
                </span>
                <span className="font-mono text-[10px] text-amber-400">
                  {selfStats.score}pts
                </span>
              </div>
              {/* XP Bar */}
              <div className="h-1.5 w-full rounded bg-[#0c1017] overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{
                    width: `${Math.min(
                      100,
                      (selfStats.xp / Math.max(1, selfStats.nextLevelXp)) * 100
                    )}%`,
                  }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="flex items-center gap-1 text-yellow-300">
                  <Coins className="w-3 h-3 text-yellow-400" />
                  {selfStats.coins}
                </span>
                <span className="flex items-center gap-1 text-amber-300">
                  <KeyRound className="w-3 h-3 text-amber-400" />
                  {selfStats.keys}
                </span>
              </div>
            </div>
          </div>

          {/* Vital Bars: HP (100), Shield (50), Energy (100) */}
          <div className="w-44 space-y-1.5 pr-3 border-r border-[#242e3d]">
            {statusTag && (
              <div
                className={`px-2 py-0.5 text-[10px] font-bold rounded border text-center ${statusTag.cls}`}
              >
                {statusTag.label}
              </div>
            )}
            {/* HP */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="flex items-center gap-1 text-emerald-300 font-semibold">
                  <Heart className="w-3 h-3 text-emerald-400" />
                  VIDA
                </span>
                <span className="text-slate-200 tabular-nums">
                  {Math.ceil(selfStats.hp)}/{selfStats.maxHp}
                </span>
              </div>
              <div className="h-2 w-full rounded bg-[#0c1017] overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (selfStats.hp / selfStats.maxHp) * 100)
                    )}%`,
                    backgroundColor:
                      selfStats.hp > 45
                        ? '#22c55e'
                        : selfStats.hp > 22
                        ? '#f59e0b'
                        : '#ef4444',
                  }}
                />
              </div>
            </div>

            {/* Shield */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="flex items-center gap-1 text-indigo-300 font-semibold">
                  <Shield className="w-3 h-3 text-indigo-400" />
                  ESCUDO
                </span>
                <span className="text-slate-200 tabular-nums">
                  {Math.ceil(selfStats.shield)}/{selfStats.maxShield}
                </span>
              </div>
              <div className="h-1.5 w-full rounded bg-[#0c1017] overflow-hidden">
                <div
                  className="h-full bg-indigo-400 transition-all duration-100"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (selfStats.shield / selfStats.maxShield) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>

            {/* Energy */}
            <div>
              <div className="flex items-center justify-between text-[10px] font-mono">
                <span className="flex items-center gap-1 text-sky-300 font-semibold">
                  <Zap className="w-3 h-3 text-sky-400" />
                  ENERGÍA
                </span>
                <span className="text-slate-200 tabular-nums">
                  {Math.floor(selfStats.energy)}/{selfStats.maxEnergy}
                </span>
              </div>
              <div className="h-1.5 w-full rounded bg-[#0c1017] overflow-hidden">
                <div
                  className="h-full bg-sky-400 transition-all duration-100"
                  style={{
                    width: `${Math.max(
                      0,
                      Math.min(100, (selfStats.energy / selfStats.maxEnergy) * 100)
                    )}%`,
                  }}
                />
              </div>
            </div>
          </div>

          {/* Combat Action Slots: Basic [A], Power 1 [S], Power 2 [D] */}
          <div className="flex items-center gap-2 pr-3 border-r border-[#242e3d]">
            <button
              type="button"
              onClick={onBasicAttack}
              title="Ataque Básico (Tecla A) - Golpe cercano + rayo"
              className={`relative w-14 h-14 rounded-lg border flex flex-col items-center justify-center transition-all cursor-pointer ${
                cdBasic > 0
                  ? 'bg-[#171d27] border-[#283242] opacity-65'
                  : 'bg-[#1b2432] border-slate-500/70 hover:border-amber-400'
              }`}
            >
              <Swords className="w-4 h-4 text-amber-300" />
              <span className="text-[10px] font-semibold text-slate-200 mt-0.5">
                Básico
              </span>
              <span className="absolute top-1 left-1 text-[9px] font-mono font-bold text-amber-400">
                A
              </span>
              {cdBasic > 0 && (
                <span className="absolute inset-0 bg-slate-950/70 rounded-lg flex items-center justify-center font-mono text-xs font-bold text-white">
                  {cdBasic.toFixed(1)}
                </span>
              )}
            </button>

            {/* Power Slot 1 [S] */}
            <button
              type="button"
              onClick={() => onCastPower(0)}
              title={`${slot0Power.name} [S] · Energía: ${slot0Power.energyCost}`}
              className={`relative w-16 h-14 rounded-lg border flex flex-col items-center justify-center transition-all cursor-pointer ${
                cd0 > 0 || selfStats.energy < slot0Power.energyCost
                  ? 'bg-[#161c26] border-[#283242] opacity-70'
                  : 'bg-[#1a2434] hover:brightness-110'
              }`}
              style={{
                borderColor:
                  cd0 <= 0 && selfStats.energy >= slot0Power.energyCost
                    ? slot0Power.color
                    : undefined,
              }}
            >
              <Zap className="w-4 h-4" style={{ color: slot0Power.color }} />
              <span className="text-[10px] font-semibold text-slate-100 mt-0.5 truncate max-w-[56px]">
                {slot0Power.shortName}
              </span>
              <span className="text-[9px] font-mono text-sky-300">
                {slot0Power.energyCost}E
              </span>
              <span className="absolute top-1 left-1 text-[9px] font-mono font-bold text-sky-300">
                S
              </span>
              {cd0 > 0 && (
                <span className="absolute inset-0 bg-slate-950/75 rounded-lg flex items-center justify-center font-mono text-xs font-bold text-white">
                  {cd0.toFixed(1)}s
                </span>
              )}
            </button>

            {/* Power Slot 2 [D] */}
            <button
              type="button"
              onClick={() => onCastPower(1)}
              title={`${slot1Power.name} [D] · Energía: ${slot1Power.energyCost}`}
              className={`relative w-16 h-14 rounded-lg border flex flex-col items-center justify-center transition-all cursor-pointer ${
                cd1 > 0 || selfStats.energy < slot1Power.energyCost
                  ? 'bg-[#161c26] border-[#283242] opacity-70'
                  : 'bg-[#1a2434] hover:brightness-110'
              }`}
              style={{
                borderColor:
                  cd1 <= 0 && selfStats.energy >= slot1Power.energyCost
                    ? slot1Power.color
                    : undefined,
              }}
            >
              <Flame className="w-4 h-4" style={{ color: slot1Power.color }} />
              <span className="text-[10px] font-semibold text-slate-100 mt-0.5 truncate max-w-[56px]">
                {slot1Power.shortName}
              </span>
              <span className="text-[9px] font-mono text-sky-300">
                {slot1Power.energyCost}E
              </span>
              <span className="absolute top-1 left-1 text-[9px] font-mono font-bold text-rose-300">
                D
              </span>
              {cd1 > 0 && (
                <span className="absolute inset-0 bg-slate-950/75 rounded-lg flex items-center justify-center font-mono text-xs font-bold text-white">
                  {cd1.toFixed(1)}s
                </span>
              )}
            </button>
          </div>

          {/* Quick Inventory Items [1] [2] [3] + Workshop Craft */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onUseItem('medkit')}
              disabled={medkitQty <= 0}
              title="Usar Poción de Vida [1]"
              className="px-2 py-1.5 rounded-md bg-[#1a2330] border border-emerald-500/40 disabled:opacity-35 text-xs font-mono text-emerald-300 hover:bg-emerald-950/50 cursor-pointer flex flex-col items-center"
            >
              <span className="text-[9px] text-slate-400">[1] HP</span>
              <span className="font-bold">×{medkitQty}</span>
            </button>
            <button
              type="button"
              onClick={() => onUseItem('energy')}
              disabled={energyQty <= 0}
              title="Usar Batería de Energía [2]"
              className="px-2 py-1.5 rounded-md bg-[#1a2330] border border-sky-500/40 disabled:opacity-35 text-xs font-mono text-sky-300 hover:bg-sky-950/50 cursor-pointer flex flex-col items-center"
            >
              <span className="text-[9px] text-slate-400">[2] EN</span>
              <span className="font-bold">×{energyQty}</span>
            </button>
            <button
              type="button"
              onClick={() => onUseItem('shield')}
              disabled={shieldQty <= 0}
              title="Usar Celda de Escudo [3]"
              className="px-2 py-1.5 rounded-md bg-[#1a2330] border border-indigo-500/40 disabled:opacity-35 text-xs font-mono text-indigo-300 hover:bg-indigo-950/50 cursor-pointer flex flex-col items-center"
            >
              <span className="text-[9px] text-slate-400">[3] SH</span>
              <span className="font-bold">×{shieldQty}</span>
            </button>
            {componentQty >= 2 && (
              <button
                type="button"
                onClick={onCraftWorkshop}
                title="Fabricar Botiquín + Escudo usando 2 componentes del Taller"
                className="px-2 py-1.5 rounded-md bg-amber-600/25 border border-amber-400 text-xs font-semibold text-amber-200 hover:bg-amber-600/40 cursor-pointer flex flex-col items-center"
              >
                <Wrench className="w-3.5 h-3.5 text-amber-300" />
                <span className="text-[9px]">Craft</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* SIDE DRAWER: PODERES (10 HABILIDADES), ACCESORIOS Y MODOS DE JUEGO */}
      {activePanel === 'powers' && (
        <div className="absolute top-3 right-3 bottom-3 w-[min(94vw,400px)] bg-[#151b24]/96 border border-[#2c3645] rounded-xl shadow-2xl flex flex-col overflow-hidden z-20">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#242c37]">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Zap className="w-4 h-4 text-sky-400" />
              Poderes (10), Accesorios y Modos
            </h2>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Cerrar panel de poderes"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-5 text-xs">
            {profileError && (
              <div className="px-3 py-2 rounded-lg bg-rose-950/70 border border-rose-500/60 text-rose-200">
                {profileError}
              </div>
            )}

            {/* Mode Switcher & Boss Trigger */}
            <div className="p-3 rounded-lg bg-[#10151e] border border-[#242e3c] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200">
                  Modalidad de la Sala
                </span>
                <span className="font-mono text-yellow-300 flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5 text-yellow-400" />
                  {profile?.coins ?? selfStats?.coins ?? 0} monedas · Nv.
                  {profile?.level ?? selfStats?.level ?? 1}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'coop', label: 'Coop Jefe' },
                    { id: 'ffa', label: 'Todos vs Todos' },
                    { id: 'team3v3', label: 'Equipos 3v3' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onChangeMode(m.id)}
                    className={`px-2 py-1.5 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                      snapshot?.mode === m.id
                        ? 'bg-amber-600 text-white border-amber-400'
                        : 'bg-[#1a2230] text-slate-300 border-[#2b3647] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onSpawnBoss}
                  className="flex-1 py-1.5 rounded bg-rose-600/25 border border-rose-500/60 text-rose-200 font-semibold hover:bg-rose-600/40 cursor-pointer"
                >
                  Invocar Jefe Cyber-X
                </button>
                <button
                  type="button"
                  onClick={onCraftWorkshop}
                  className="px-3 py-1.5 rounded bg-amber-600/20 border border-amber-500/50 text-amber-200 font-semibold hover:bg-amber-600/35 cursor-pointer"
                >
                  Craft ({componentQty} pzs)
                </button>
              </div>
            </div>

            {/* 10 Powers Catalog */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="font-semibold text-slate-100">
                  Equipar 2 Poderes Simultáneos ([S] y [D])
                </span>
                <span className="text-[11px] text-slate-400">
                  {unlockedPowers.length}/10 desbloqueados
                </span>
              </div>
              <div className="space-y-2">
                {POWER_CATALOG.map((pw) => {
                  const isUnlocked = unlockedPowers.includes(pw.id);
                  const isSlot0 = equippedPowers[0] === pw.id;
                  const isSlot1 = equippedPowers[1] === pw.id;
                  return (
                    <div
                      key={pw.id}
                      className="p-2.5 rounded-lg bg-[#11161f] border border-[#242e3c]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="font-bold text-xs"
                          style={{ color: pw.color }}
                        >
                          {pw.name}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {pw.energyCost}E · {pw.cooldownSec}s
                          {pw.damage > 0 ? ` · ${pw.damage} DMG` : ''}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-300 leading-snug">
                        {pw.description}
                      </p>
                      <div className="mt-2 flex items-center gap-1.5">
                        {isUnlocked ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                onEquipPowers(
                                  pw.id,
                                  equippedPowers[1] === pw.id
                                    ? equippedPowers[0]
                                    : equippedPowers[1]
                                )
                              }
                              className={`flex-1 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                                isSlot0
                                  ? 'bg-sky-600 text-white border-sky-400'
                                  : 'bg-[#1c2432] text-slate-300 border-[#2e3a4d] hover:text-white'
                              }`}
                            >
                              {isSlot0 ? 'Equipado en [S]' : 'Asignar a [S]'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onEquipPowers(
                                  equippedPowers[0] === pw.id
                                    ? equippedPowers[1]
                                    : equippedPowers[0],
                                  pw.id
                                )
                              }
                              className={`flex-1 py-1 rounded text-[11px] font-semibold border cursor-pointer ${
                                isSlot1
                                  ? 'bg-rose-600 text-white border-rose-400'
                                  : 'bg-[#1c2432] text-slate-300 border-[#2e3a4d] hover:text-white'
                              }`}
                            >
                              {isSlot1 ? 'Equipado en [D]' : 'Asignar a [D]'}
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onUnlockPower(pw.id)}
                            className="w-full py-1.5 rounded bg-amber-600/25 border border-amber-500/60 text-amber-200 font-semibold hover:bg-amber-600/40 cursor-pointer flex items-center justify-center gap-1.5"
                          >
                            <Lock className="w-3 h-3" />
                            Desbloquear · {pw.unlockCoins} monedas (Nv.
                            {pw.unlockLevel})
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Unlockable Pixel-Art Accessories */}
            <div>
              <span className="block font-semibold text-slate-100 mb-2">
                Accesorios Desbloqueables (Skins)
              </span>
              <div className="grid grid-cols-2 gap-2">
                {ACCESSORY_CATALOG.map((acc) => {
                  const owned = unlockedAccessories.includes(acc.id);
                  const equipped = equippedAccessory === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => onAccessoryAction(acc.id)}
                      className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                        equipped
                          ? 'bg-amber-600/25 border-amber-400 text-amber-100'
                          : owned
                          ? 'bg-[#121822] border-[#2c384a] text-slate-200 hover:border-slate-400'
                          : 'bg-[#10151d] border-[#222c3a] text-slate-400 hover:border-amber-500/60'
                      }`}
                    >
                      <div className="font-semibold text-xs flex items-center justify-between">
                        <span>{acc.name}</span>
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: acc.accent }}
                        />
                      </div>
                      <div className="mt-1 text-[10px] font-mono">
                        {equipped
                          ? 'Equipado'
                          : owned
                          ? 'Tocar para equipar'
                          : `${acc.costCoins} mon · Nv.${acc.unlockLevel}`}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SIDE DRAWER: RANKING GLOBAL & LOGROS PERSISTENTES */}
      {activePanel === 'ranking' && (
        <div className="absolute top-3 right-3 bottom-3 w-[min(94vw,380px)] bg-[#151b24]/96 border border-[#2c3645] rounded-xl shadow-2xl flex flex-col overflow-hidden z-20">
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#242c37]">
            <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-400" />
              Ranking Global y Logros
            </h2>
            <button
              type="button"
              onClick={() => setActivePanel('none')}
              className="p-1 text-slate-400 hover:text-white cursor-pointer"
              aria-label="Cerrar ranking"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5 text-xs">
            {/* Persistent Career Summary */}
            {profile && (
              <div className="p-3 rounded-lg bg-[#101620] border border-amber-500/35 flex items-center gap-3">
                <img
                  src={SCHOOL_LOGO_URL}
                  alt="Logo ET7"
                  className="w-11 h-11 object-contain shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-bold text-slate-100 truncate">
                    {profile.name} · Nivel {profile.level}
                  </div>
                  <div className="mt-1 grid grid-cols-3 gap-2 text-[11px] font-mono text-slate-300">
                    <span>Vic: {profile.wins}</span>
                    <span>Bajas: {profile.kills}</span>
                    <span className="text-yellow-300">
                      ${profile.coins}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] text-emerald-400">
                    Progreso guardado automáticamente en el servidor.
                  </p>
                </div>
              </div>
            )}

            {/* Global Leaderboard */}
            <div>
              <h3 className="font-semibold text-slate-200 mb-2 flex items-center gap-1.5">
                <Crown className="w-3.5 h-3.5 text-amber-400" />
                Top Jugadores Escuela ET7
              </h3>
              <div className="space-y-1.5">
                {leaderboard.length === 0 ? (
                  <p className="text-slate-400">Aún no hay jugadores registrados.</p>
                ) : (
                  leaderboard.map((row, idx) => (
                    <div
                      key={row.profileId}
                      className={`flex items-center justify-between px-2.5 py-2 rounded-lg border ${
                        row.profileId === profile?.profileId
                          ? 'bg-amber-600/20 border-amber-500/60'
                          : 'bg-[#111722] border-[#232d3b]'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono font-bold text-amber-400 w-5">
                          #{idx + 1}
                        </span>
                        <span className="font-semibold text-slate-100 truncate">
                          {row.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 font-mono text-[11px] shrink-0">
                        <span className="text-sky-300">Nv.{row.level}</span>
                        <span className="text-emerald-300">{row.wins}V</span>
                        <span className="text-rose-300">{row.kills}K</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Persistent Achievements */}
            <div>
              <h3 className="font-semibold text-slate-200 mb-2 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-sky-400" />
                Logros ({profile?.achievements.length ?? 0}/
                {ACHIEVEMENT_CATALOG.length})
              </h3>
              <div className="space-y-2">
                {ACHIEVEMENT_CATALOG.map((ach) => {
                  const done = profile?.achievements.includes(ach.id) ?? false;
                  return (
                    <div
                      key={ach.id}
                      className={`p-2.5 rounded-lg border ${
                        done
                          ? 'bg-emerald-950/35 border-emerald-500/50'
                          : 'bg-[#10151e] border-[#232d3b] opacity-75'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-semibold ${
                            done ? 'text-emerald-300' : 'text-slate-200'
                          }`}
                        >
                          {ach.name}
                        </span>
                        <span className="font-mono text-[10px] text-yellow-300">
                          {done ? 'Completado' : `+${ach.rewardCoins} mon`}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        {ach.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MATCH RESULTS MODAL */}
      {visible && matchResult && (
        <div className="absolute inset-0 bg-[#0a0e15]/82 flex items-center justify-center p-4 z-30">
          <div className="w-full max-w-lg bg-[#161c26] border border-amber-500/50 rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center gap-4">
              <img
                src={SCHOOL_LOGO_URL}
                alt="Escuela ET7"
                className="w-16 h-16 object-contain shrink-0"
              />
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-amber-400">
                  Resultados de Partida · {modeLabel(matchResult.mode)}
                </p>
                <h2 className="text-xl font-bold text-slate-50">
                  {matchResult.winnerTitle}
                </h2>
                <p className="text-xs text-slate-300 mt-0.5">
                  {matchResult.reason}
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-1.5">
              {matchResult.standings.map((st, idx) => (
                <div
                  key={st.id}
                  className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#10151e] border border-[#242e3d] text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-mono font-bold text-amber-400 w-5">
                      #{idx + 1}
                    </span>
                    <span className="font-semibold text-slate-100 truncate">
                      {st.name}
                    </span>
                    {st.team !== 'none' && (
                      <span
                        className={`text-[10px] font-bold uppercase ${
                          st.team === 'celeste' ? 'text-sky-400' : 'text-rose-400'
                        }`}
                      >
                        {st.team}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px] shrink-0">
                    <span className="text-amber-300">{st.score} pts</span>
                    <span className="text-emerald-300">{st.kills}K</span>
                    <span className="text-rose-300">{st.deaths}D</span>
                    <span className="text-sky-300">Nv.{st.level}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-5 flex items-center justify-between gap-3">
              <span className="text-xs font-mono text-slate-400">
                Nueva ronda automática en {Math.max(0, Math.ceil(matchResult.restartIn))}s
              </span>
              <button
                type="button"
                onClick={onRestartMatch}
                className="px-5 py-2 text-xs font-semibold rounded-lg bg-amber-600 text-white hover:bg-amber-500 transition-colors cursor-pointer"
              >
                Jugar Otra Ronda
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
