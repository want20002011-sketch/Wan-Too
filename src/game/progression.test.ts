import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWavePlan,
  buyOrEquipOutfit,
  buyOrEquipSword,
  computePlayerStats,
  createDefaultSaveData,
  getRankForXp,
  getUpgradeCost,
  purchaseUpgrade,
} from './progression';

test('rank progression advances with XP thresholds', () => {
  assert.equal(getRankForXp(0).titleAr, 'قروي عديم السحر');
  assert.equal(getRankForXp(140).titleAr, 'فارس مبتدئ');
  assert.equal(getRankForXp(1650).titleAr, 'إمبراطور السحر');
});

test('purchasing upgrades deducts gold and boosts player stats', () => {
  let save = createDefaultSaveData();
  save = { ...save, gold: 500 };

  const baseStats = computePlayerStats(save);
  const cost = getUpgradeCost('swordPower', 0);
  const res = purchaseUpgrade(save, 'swordPower');

  assert.equal(res.ok, true);
  assert.equal(res.save.gold, 500 - cost);
  assert.equal(res.save.upgrades.swordPower, 1);

  const nextStats = computePlayerStats(res.save);
  assert.ok(nextStats.attackDamage > baseStats.attackDamage);
});

test('buying and equipping swords and outfits works and prevents insufficient gold', () => {
  let save = createDefaultSaveData();
  save = { ...save, gold: 100 };

  const failSword = buyOrEquipSword(save, 'null_breaker');
  assert.equal(failSword.ok, false);
  assert.equal(failSword.save.equippedSword, 'obs_cleaver');

  save = { ...save, gold: 700 };
  const okSword = buyOrEquipSword(save, 'null_breaker');
  assert.equal(okSword.ok, true);
  assert.equal(okSword.save.equippedSword, 'null_breaker');
  assert.ok(okSword.save.unlockedSwords.includes('null_breaker'));

  const okOutfit = buyOrEquipOutfit(okSword.save, 'royal_cloak');
  assert.equal(okOutfit.ok, true);
  assert.equal(okOutfit.save.equippedOutfit, 'royal_cloak');
});

test('wave spawn plan scales difficulty and spawns boss on final wave', () => {
  const wave1 = buildWavePlan(0, 1);
  assert.equal(wave1.isBossWave, false);
  assert.ok(wave1.enemies.length >= 4);

  const bossWave = buildWavePlan(0, 3);
  assert.equal(bossWave.isBossWave, true);
  assert.equal(bossWave.enemies[0].archetype, 'boss');

  const stage2Wave = buildWavePlan(2, 2);
  assert.ok(stage2Wave.hpMultiplier > wave1.hpMultiplier);
  assert.ok(stage2Wave.speedMultiplier > wave1.speedMultiplier);
});
