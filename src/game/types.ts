export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type StageId = 0 | 1 | 2;

export type SwordId = 'obs_cleaver' | 'mana_drain' | 'null_breaker';

export type OutfitId = 'village_tunic' | 'royal_cloak' | 'emperor_mantle';

export type EnemyArchetype = 'beast' | 'mage' | 'charger' | 'boss';

export type RewardType = 'double_gold' | 'free_revive' | 'shop_coins';

export interface StageConfig {
  id: StageId;
  nameAr: string;
  subtitleAr: string;
  wavesCount: number;
  arenaRadius: number;
  skyColor: number;
  fogColor: number;
  groundColor: number;
  accentColor: number;
  rewardGold: number;
  rewardXp: number;
  bossNameAr: string;
}

export interface SwordDef {
  id: SwordId;
  nameAr: string;
  descAr: string;
  cost: number;
  damageBonus: number;
  arcBonus: number;
  lifestealOnParry: number;
  bladeColor: number;
  edgeColor: number;
}

export interface OutfitDef {
  id: OutfitId;
  nameAr: string;
  descAr: string;
  cost: number;
  hpBonus: number;
  speedBonus: number;
  tunicColor: number;
  cloakColor: number;
  trimColor: number;
}

export interface UpgradeLevels {
  swordPower: number;
  agility: number;
  vitality: number;
}

export interface SaveData {
  gold: number;
  xp: number;
  bestScore: number;
  highestStageReached: StageId;
  unlockedSwords: SwordId[];
  equippedSword: SwordId;
  unlockedOutfits: OutfitId[];
  equippedOutfit: OutfitId;
  upgrades: UpgradeLevels;
  muted: boolean;
}

export interface PlayerStats {
  maxHp: number;
  attackDamage: number;
  heavyDamage: number;
  moveSpeed: number;
  dashSpeed: number;
  parryHeal: number;
  arcRange: number;
}

export interface WaveSpawnPlan {
  waveNumber: number;
  isBossWave: boolean;
  enemies: Array<{
    archetype: EnemyArchetype;
    delay: number;
  }>;
  speedMultiplier: number;
  hpMultiplier: number;
}

export interface HudSnapshot {
  hp: number;
  maxHp: number;
  rage: number; // 0..100
  blackFormActive: boolean;
  blackFormRemaining: number; // seconds
  wave: number;
  totalWaves: number;
  enemiesRemaining: number;
  score: number;
  runGold: number;
  comboCount: number;
  parryCooldown: number;
  dashCooldown: number;
  zoneCooldown: number;
  parryFlashTimer: number;
  bossActive: boolean;
  bossNameAr: string;
  bossHp: number;
  bossMaxHp: number;
  reviveUsed: boolean;
  bannerText: string;
  bannerTimer: number;
}

export interface RunResult {
  victory: boolean;
  stageId: StageId;
  stageNameAr: string;
  score: number;
  bestScore: number;
  waveReached: number;
  totalWaves: number;
  goldEarned: number;
  xpEarned: number;
  clearTimeSeconds: number;
  parriesLanded: number;
  enemiesDefeated: number;
  bossHpRemainingPct: number;
  reviveAvailable: boolean;
  goldDoubled: boolean;
}
