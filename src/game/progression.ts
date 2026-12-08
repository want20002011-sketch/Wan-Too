import type {
  EnemyArchetype,
  OutfitDef,
  OutfitId,
  PlayerStats,
  SaveData,
  StageConfig,
  StageId,
  SwordDef,
  SwordId,
  UpgradeLevels,
  WaveSpawnPlan,
} from './types';

export const SAVE_STORAGE_KEY = 'null_knight_rpg_save_v1';

export const STAGES: StageConfig[] = [
  {
    id: 0,
    nameAr: 'غابة القرية والكنيسة القديمة',
    subtitleAr: 'البداية — استيقاظ الكتاب الأسود',
    wavesCount: 3,
    arenaRadius: 28,
    skyColor: 0x6ca6d9,
    fogColor: 0x8bb9d9,
    groundColor: 0x426b38,
    accentColor: 0xc93b3b,
    rewardGold: 120,
    rewardXp: 150,
    bossNameAr: 'المغير المظلم — ذئب المانا الأعظم',
  },
  {
    id: 1,
    nameAr: 'ساحة اختبار فرسان المملكة',
    subtitleAr: 'المواجهة الملكية — إثبات الجدارة',
    wavesCount: 4,
    arenaRadius: 31,
    skyColor: 0xd99b66,
    fogColor: 0xd9a87e,
    groundColor: 0x7c7469,
    accentColor: 0xe6a12e,
    rewardGold: 220,
    rewardXp: 280,
    bossNameAr: 'قائد الفرسان المتغطرس — لورد فالين',
  },
  {
    id: 2,
    nameAr: 'قلعة الظلال المحرمة',
    subtitleAr: 'الذروة — عرش إمبراطور السحر',
    wavesCount: 5,
    arenaRadius: 34,
    skyColor: 0x26172d,
    fogColor: 0x351c3d,
    groundColor: 0x28232d,
    accentColor: 0xe02849,
    rewardGold: 400,
    rewardXp: 500,
    bossNameAr: 'سيد الهاوية — ماليكور',
  },
];

export const SWORDS: Record<SwordId, SwordDef> = {
  obs_cleaver: {
    id: 'obs_cleaver',
    nameAr: 'سيف القاطع الأسود',
    descAr: 'نصل ثقيل عريض يقطع التعويذات ويسحق الدروع.',
    cost: 0,
    damageBonus: 0,
    arcBonus: 0,
    lifestealOnParry: 0,
    bladeColor: 0x1d1d24,
    edgeColor: 0xd92638,
  },
  mana_drain: {
    id: 'mana_drain',
    nameAr: 'سيف امتصاص السحر',
    descAr: 'نصل رشيق يمتص طاقة الخصم ويعالج 18 نقطة عند الصد.',
    cost: 180,
    damageBonus: 10,
    arcBonus: 0.4,
    lifestealOnParry: 18,
    bladeColor: 0x181c2e,
    edgeColor: 0x38bdf8,
  },
  null_breaker: {
    id: 'null_breaker',
    nameAr: 'سيف تدمير السحر',
    descAr: 'السيف الأسطوري بمدى واسع ونواة قرمزية مضاعفة للضرر.',
    cost: 420,
    damageBonus: 24,
    arcBonus: 1.1,
    lifestealOnParry: 12,
    bladeColor: 0x120d14,
    edgeColor: 0xff1f4b,
  },
};

export const OUTFITS: Record<OutfitId, OutfitDef> = {
  village_tunic: {
    id: 'village_tunic',
    nameAr: 'رداء القرية المتدرب',
    descAr: 'ملابس قروية خفيفة للقتال والتدريب الحر.',
    cost: 0,
    hpBonus: 0,
    speedBonus: 0,
    tunicColor: 0x2f3542,
    cloakColor: 0x57606f,
    trimColor: 0xc93b3b,
  },
  royal_cloak: {
    id: 'royal_cloak',
    nameAr: 'عباءة فرسان المملكة',
    descAr: 'عباءة السرب الأسود تزيد الصحة (+35) والسرعة.',
    cost: 160,
    hpBonus: 35,
    speedBonus: 1.0,
    tunicColor: 0x1c1e26,
    cloakColor: 0x14151a,
    trimColor: 0xe6a12e,
  },
  emperor_mantle: {
    id: 'emperor_mantle',
    nameAr: 'درع الإمبراطور الأسود',
    descAr: 'زي النخبة الملكي (+75 صحة وسرعة فائقة).',
    cost: 380,
    hpBonus: 75,
    speedBonus: 2.0,
    tunicColor: 0x16121e,
    cloakColor: 0x4c1020,
    trimColor: 0xffcf40,
  },
};

export interface RankInfo {
  titleAr: string;
  minXp: number;
  level: number;
}

export const RANKS: RankInfo[] = [
  { level: 1, titleAr: 'قروي عديم السحر', minXp: 0 },
  { level: 2, titleAr: 'فارس مبتدئ', minXp: 140 },
  { level: 3, titleAr: 'فارس ساحة متمرس', minXp: 360 },
  { level: 4, titleAr: 'فارس النخبة', minXp: 680 },
  { level: 5, titleAr: 'قائد فرقة', minXp: 1100 },
  { level: 6, titleAr: 'إمبراطور السحر', minXp: 1650 },
];

export function createDefaultSaveData(): SaveData {
  return {
    gold: 60,
    xp: 0,
    bestScore: 0,
    highestStageReached: 0,
    unlockedSwords: ['obs_cleaver'],
    equippedSword: 'obs_cleaver',
    unlockedOutfits: ['village_tunic'],
    equippedOutfit: 'village_tunic',
    upgrades: {
      swordPower: 0,
      agility: 0,
      vitality: 0,
    },
    muted: false,
  };
}

export function getRankForXp(xp: number): RankInfo {
  let current = RANKS[0];
  for (const rank of RANKS) {
    if (xp >= rank.minXp) {
      current = rank;
    }
  }
  return current;
}

export function getUpgradeCost(kind: keyof UpgradeLevels, currentLevel: number): number {
  const base = kind === 'swordPower' ? 50 : kind === 'agility' ? 45 : 45;
  return Math.round(base * Math.pow(1.48, currentLevel));
}

export const MAX_UPGRADE_LEVEL = 8;

export function computePlayerStats(save: SaveData): PlayerStats {
  const sword = SWORDS[save.equippedSword] ?? SWORDS.obs_cleaver;
  const outfit = OUTFITS[save.equippedOutfit] ?? OUTFITS.village_tunic;

  const maxHp = 120 + save.upgrades.vitality * 22 + outfit.hpBonus;
  const attackDamage = 26 + save.upgrades.swordPower * 7 + sword.damageBonus;
  const heavyDamage = Math.round(attackDamage * 1.85);
  const moveSpeed = 10.5 + save.upgrades.agility * 0.65 + outfit.speedBonus;
  const dashSpeed = 26 + save.upgrades.agility * 1.2 + outfit.speedBonus;
  const parryHeal = sword.lifestealOnParry;
  const arcRange = 3.8 + sword.arcBonus;

  return {
    maxHp,
    attackDamage,
    heavyDamage,
    moveSpeed,
    dashSpeed,
    parryHeal,
    arcRange,
  };
}

export function purchaseUpgrade(
  save: SaveData,
  kind: keyof UpgradeLevels,
): { save: SaveData; ok: boolean } {
  const lvl = save.upgrades[kind];
  if (lvl >= MAX_UPGRADE_LEVEL) {
    return { save, ok: false };
  }
  const cost = getUpgradeCost(kind, lvl);
  if (save.gold < cost) {
    return { save, ok: false };
  }
  return {
    ok: true,
    save: {
      ...save,
      gold: save.gold - cost,
      upgrades: {
        ...save.upgrades,
        [kind]: lvl + 1,
      },
    },
  };
}

export function buyOrEquipSword(
  save: SaveData,
  swordId: SwordId,
): { save: SaveData; ok: boolean } {
  if (save.unlockedSwords.includes(swordId)) {
    return {
      ok: true,
      save: { ...save, equippedSword: swordId },
    };
  }
  const def = SWORDS[swordId];
  if (!def || save.gold < def.cost) {
    return { save, ok: false };
  }
  return {
    ok: true,
    save: {
      ...save,
      gold: save.gold - def.cost,
      unlockedSwords: [...save.unlockedSwords, swordId],
      equippedSword: swordId,
    },
  };
}

export function buyOrEquipOutfit(
  save: SaveData,
  outfitId: OutfitId,
): { save: SaveData; ok: boolean } {
  if (save.unlockedOutfits.includes(outfitId)) {
    return {
      ok: true,
      save: { ...save, equippedOutfit: outfitId },
    };
  }
  const def = OUTFITS[outfitId];
  if (!def || save.gold < def.cost) {
    return { save, ok: false };
  }
  return {
    ok: true,
    save: {
      ...save,
      gold: save.gold - def.cost,
      unlockedOutfits: [...save.unlockedOutfits, outfitId],
      equippedOutfit: outfitId,
    },
  };
}

export function buildWavePlan(stageId: StageId, waveNumber: number): WaveSpawnPlan {
  const stage = STAGES[stageId];
  const isBossWave = waveNumber >= stage.wavesCount;

  // 3+ knob difficulty scaling: count, speed, HP, archetype mix
  const speedMultiplier = 1 + stageId * 0.14 + (waveNumber - 1) * 0.05;
  const hpMultiplier = 1 + stageId * 0.35 + (waveNumber - 1) * 0.16;

  const enemies: Array<{ archetype: EnemyArchetype; delay: number }> = [];

  if (isBossWave) {
    enemies.push({ archetype: 'boss', delay: 0.2 });
    const escortCount = 2 + stageId;
    for (let i = 0; i < escortCount; i++) {
      enemies.push({
        archetype: i % 2 === 0 ? 'mage' : 'beast',
        delay: 1.5 + i * 1.1,
      });
    }
  } else {
    const baseCount = 3 + stageId * 2 + waveNumber;
    for (let i = 0; i < baseCount; i++) {
      let archetype: EnemyArchetype = 'beast';
      if (i % 3 === 1) archetype = 'mage';
      else if (i % 4 === 2 && (stageId > 0 || waveNumber >= 2)) archetype = 'charger';
      enemies.push({
        archetype,
        delay: i * 0.65,
      });
    }
  }

  return {
    waveNumber,
    isBossWave,
    enemies,
    speedMultiplier,
    hpMultiplier,
  };
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return createDefaultSaveData();
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const defaults = createDefaultSaveData();
    return {
      gold: typeof parsed.gold === 'number' && parsed.gold >= 0 ? Math.floor(parsed.gold) : defaults.gold,
      xp: typeof parsed.xp === 'number' && parsed.xp >= 0 ? Math.floor(parsed.xp) : defaults.xp,
      bestScore: typeof parsed.bestScore === 'number' && parsed.bestScore >= 0 ? Math.floor(parsed.bestScore) : 0,
      highestStageReached:
        parsed.highestStageReached === 0 || parsed.highestStageReached === 1 || parsed.highestStageReached === 2
          ? parsed.highestStageReached
          : 0,
      unlockedSwords: Array.isArray(parsed.unlockedSwords) && parsed.unlockedSwords.length > 0
        ? parsed.unlockedSwords
        : defaults.unlockedSwords,
      equippedSword: parsed.equippedSword && SWORDS[parsed.equippedSword] ? parsed.equippedSword : defaults.equippedSword,
      unlockedOutfits: Array.isArray(parsed.unlockedOutfits) && parsed.unlockedOutfits.length > 0
        ? parsed.unlockedOutfits
        : defaults.unlockedOutfits,
      equippedOutfit: parsed.equippedOutfit && OUTFITS[parsed.equippedOutfit] ? parsed.equippedOutfit : defaults.equippedOutfit,
      upgrades: {
        swordPower: clampInt(parsed.upgrades?.swordPower ?? 0, 0, MAX_UPGRADE_LEVEL),
        agility: clampInt(parsed.upgrades?.agility ?? 0, 0, MAX_UPGRADE_LEVEL),
        vitality: clampInt(parsed.upgrades?.vitality ?? 0, 0, MAX_UPGRADE_LEVEL),
      },
      muted: Boolean(parsed.muted),
    };
  } catch {
    return createDefaultSaveData();
  }
}

export function persistSaveData(save: SaveData): void {
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

function clampInt(val: number, min: number, max: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return min;
  return Math.max(min, Math.min(max, Math.floor(val)));
}
