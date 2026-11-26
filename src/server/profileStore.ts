import fs from 'fs';
import path from 'path';
import {
  ACCESSORY_CATALOG,
  ACHIEVEMENT_CATALOG,
  getDefaultUnlockedPowers,
  POWER_BY_ID,
  xpNeededForLevel,
  type AccessoryId,
  type PersistentProfile,
  type PowerId,
} from '../game/survivalConfig';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'et7-profiles.json');

export class ProfileStore {
  private profiles = new Map<string, PersistentProfile>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.loadFromDisk();
  }

  private sanitizeId(raw: string): string {
    const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 36);
    return clean || `et7_${Math.random().toString(36).slice(2, 10)}`;
  }

  private loadFromDisk() {
    try {
      // Verify file path remains strictly confined within DATA_DIR
      if (!STORE_FILE.startsWith(DATA_DIR + path.sep)) return;
      if (!fs.existsSync(STORE_FILE)) return;
      const raw = fs.readFileSync(STORE_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        for (const [key, val] of Object.entries(parsed)) {
          if (val && typeof val === 'object') {
            this.profiles.set(key, val as PersistentProfile);
          }
        }
      }
    } catch {
      // Start fresh if file does not exist or is unreadable
    }
  }

  private scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushToDisk();
    }, 800);
  }

  private flushToDisk() {
    try {
      if (!STORE_FILE.startsWith(DATA_DIR + path.sep)) return;
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const obj: Record<string, PersistentProfile> = {};
      this.profiles.forEach((v, k) => {
        obj[k] = v;
      });
      const tmp = path.resolve(DATA_DIR, 'et7-profiles.tmp.json');
      if (!tmp.startsWith(DATA_DIR + path.sep)) return;
      fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf-8');
      fs.renameSync(tmp, STORE_FILE);
    } catch {
      // Ignore disk write failure in read-only environments
    }
  }

  public getOrCreate(rawProfileId: string, name: string): PersistentProfile {
    const id = this.sanitizeId(rawProfileId);
    const safeName = (name || 'Alumno ET7').trim().slice(0, 16) || 'Alumno ET7';
    let profile = this.profiles.get(id);
    if (!profile) {
      profile = {
        profileId: id,
        name: safeName,
        level: 1,
        xp: 0,
        coins: 50,
        kills: 0,
        wins: 0,
        matchesPlayed: 0,
        enemiesDefeated: 0,
        objectsDestroyed: 0,
        chestsOpened: 0,
        unlockedPowers: getDefaultUnlockedPowers(),
        unlockedAccessories: ['none'],
        equippedPowers: ['electricity', 'shockwave'],
        equippedAccessory: 'none',
        achievements: [],
        updatedAt: Date.now(),
      };
      this.profiles.set(id, profile);
      this.scheduleSave();
    } else if (safeName && profile.name !== safeName) {
      profile.name = safeName;
      profile.updatedAt = Date.now();
      this.scheduleSave();
    }
    return profile;
  }

  public addXpAndCoins(
    profileId: string,
    xpDelta: number,
    coinsDelta: number
  ): { profile: PersistentProfile; leveledUp: boolean } {
    const profile = this.getOrCreate(profileId, 'Alumno ET7');
    let leveledUp = false;
    profile.coins = Math.max(0, profile.coins + Math.floor(coinsDelta));
    profile.xp = Math.max(0, profile.xp + Math.floor(xpDelta));

    while (profile.xp >= xpNeededForLevel(profile.level)) {
      profile.xp -= xpNeededForLevel(profile.level);
      profile.level += 1;
      leveledUp = true;
    }

    if (profile.level >= 4) {
      this.unlockAchievement(profile, 'veteran');
    }

    profile.updatedAt = Date.now();
    this.scheduleSave();
    return { profile, leveledUp };
  }

  public unlockAchievement(profile: PersistentProfile, achId: string): boolean {
    if (profile.achievements.includes(achId)) return false;
    const def = ACHIEVEMENT_CATALOG.find((a) => a.id === achId);
    if (!def) return false;
    profile.achievements.push(achId);
    profile.coins += def.rewardCoins;
    profile.updatedAt = Date.now();
    this.scheduleSave();
    return true;
  }

  public recordStat(
    profileId: string,
    delta: Partial<{
      kills: number;
      wins: number;
      matchesPlayed: number;
      enemiesDefeated: number;
      objectsDestroyed: number;
      chestsOpened: number;
    }>,
    bossSlayed = false
  ): PersistentProfile {
    const profile = this.getOrCreate(profileId, 'Alumno ET7');
    if (delta.kills) profile.kills += delta.kills;
    if (delta.wins) profile.wins += delta.wins;
    if (delta.matchesPlayed) profile.matchesPlayed += delta.matchesPlayed;
    if (delta.enemiesDefeated) profile.enemiesDefeated += delta.enemiesDefeated;
    if (delta.objectsDestroyed) profile.objectsDestroyed += delta.objectsDestroyed;
    if (delta.chestsOpened) profile.chestsOpened += delta.chestsOpened;

    if (profile.kills + profile.enemiesDefeated >= 1) {
      this.unlockAchievement(profile, 'first_blood');
    }
    if (profile.objectsDestroyed >= 15) {
      this.unlockAchievement(profile, 'demolition');
    }
    if (profile.chestsOpened >= 10) {
      this.unlockAchievement(profile, 'treasure_hunter');
    }
    if (profile.wins >= 1) {
      this.unlockAchievement(profile, 'champion');
    }
    if (bossSlayed) {
      this.unlockAchievement(profile, 'boss_slayer');
    }

    profile.updatedAt = Date.now();
    this.scheduleSave();
    return profile;
  }

  public unlockPower(
    profileId: string,
    powerId: PowerId
  ): { ok: boolean; reason?: string; profile: PersistentProfile } {
    const profile = this.getOrCreate(profileId, 'Alumno ET7');
    const def = POWER_BY_ID[powerId];
    if (!def) return { ok: false, reason: 'Poder inválido', profile };
    if (profile.unlockedPowers.includes(powerId)) {
      return { ok: true, profile };
    }
    if (profile.level < def.unlockLevel) {
      return {
        ok: false,
        reason: `Requiere Nivel ${def.unlockLevel}`,
        profile,
      };
    }
    if (profile.coins < def.unlockCoins) {
      return {
        ok: false,
        reason: `Necesitás ${def.unlockCoins} monedas`,
        profile,
      };
    }
    profile.coins -= def.unlockCoins;
    profile.unlockedPowers.push(powerId);
    profile.updatedAt = Date.now();
    this.scheduleSave();
    return { ok: true, profile };
  }

  public equipPowers(
    profileId: string,
    slot0: PowerId,
    slot1: PowerId
  ): PersistentProfile {
    const profile = this.getOrCreate(profileId, 'Alumno ET7');
    const p0 = profile.unlockedPowers.includes(slot0)
      ? slot0
      : profile.equippedPowers[0];
    const p1 = profile.unlockedPowers.includes(slot1)
      ? slot1
      : profile.equippedPowers[1];
    profile.equippedPowers = [p0, p1];
    profile.updatedAt = Date.now();
    this.scheduleSave();
    return profile;
  }

  public unlockOrEquipAccessory(
    profileId: string,
    accessoryId: AccessoryId
  ): { ok: boolean; reason?: string; profile: PersistentProfile } {
    const profile = this.getOrCreate(profileId, 'Alumno ET7');
    const def = ACCESSORY_CATALOG.find((a) => a.id === accessoryId);
    if (!def) return { ok: false, reason: 'Accesorio inválido', profile };

    if (!profile.unlockedAccessories.includes(accessoryId)) {
      if (profile.level < def.unlockLevel) {
        return { ok: false, reason: `Requiere Nivel ${def.unlockLevel}`, profile };
      }
      if (profile.coins < def.costCoins) {
        return { ok: false, reason: `Necesitás ${def.costCoins} monedas`, profile };
      }
      profile.coins -= def.costCoins;
      profile.unlockedAccessories.push(accessoryId);
    }

    profile.equippedAccessory = accessoryId;
    profile.updatedAt = Date.now();
    this.scheduleSave();
    return { ok: true, profile };
  }

  public getLeaderboard(limit = 15) {
    return Array.from(this.profiles.values())
      .sort((a, b) => {
        if (b.level !== a.level) return b.level - a.level;
        if (b.wins !== a.wins) return b.wins - a.wins;
        return b.kills + b.enemiesDefeated - (a.kills + a.enemiesDefeated);
      })
      .slice(0, limit)
      .map((p) => ({
        profileId: p.profileId,
        name: p.name,
        level: p.level,
        xp: p.xp,
        coins: p.coins,
        wins: p.wins,
        kills: p.kills,
        enemiesDefeated: p.enemiesDefeated,
        achievementsCount: p.achievements.length,
        accessory: p.equippedAccessory,
      }));
  }
}
