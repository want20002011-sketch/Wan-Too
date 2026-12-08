import React, { useEffect, useState } from 'react';
import { Check, Clapperboard, ShoppingBag, ShieldAlert, Sparkles, X } from 'lucide-react';
import { AD_PLACEMENTS } from '../game/monetization';
import {
  getRankForXp,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  OUTFITS,
  STAGES,
  SWORDS,
} from '../game/progression';
import type {
  OutfitId,
  RewardType,
  RunResult,
  SaveData,
  SwordId,
  UpgradeLevels,
} from '../game/types';
import { CoinIcon } from './SvgAssets';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onExitToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({ onResume, onRestart, onExitToTitle }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(8, 6, 14, 0.72)' }}>
    <div
      className="w-full max-w-sm p-6 border-2 border-[#e11d48] shadow-2xl flex flex-col gap-4 text-center"
      style={{ backgroundColor: 'rgba(16, 12, 24, 0.96)' }}
    >
      <h2 className="font-display font-black text-2xl text-[#fbbf24]">استراحة المحارب</h2>
      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onResume}
          className="py-3 px-4 bg-[#e11d48] hover:bg-[#be123c] text-white font-extrabold border border-[#fbbf24] cursor-pointer"
        >
          متابعة القتال
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="py-2.5 px-4 border border-white/25 hover:border-[#fbbf24] text-[#f8f5f0] font-bold cursor-pointer"
          style={{ backgroundColor: 'rgba(28, 22, 40, 0.9)' }}
        >
          إعادة المرحلة
        </button>
        <button
          type="button"
          onClick={onExitToTitle}
          className="py-2.5 px-4 border border-white/15 hover:border-white/40 text-[#cbd5e1] font-bold cursor-pointer"
          style={{ backgroundColor: 'rgba(20, 16, 30, 0.9)' }}
        >
          القائمة الرئيسية
        </button>
      </div>
    </div>
  </div>
);

interface OutcomeModalProps {
  result: RunResult;
  onPlayAgain: () => void;
  onNextStage?: () => void;
  onOpenShop: () => void;
  onExitToTitle: () => void;
  onWatchAd: (type: RewardType) => void;
}

export const OutcomeModal: React.FC<OutcomeModalProps> = ({
  result,
  onPlayAgain,
  onNextStage,
  onOpenShop,
  onExitToTitle,
  onWatchAd,
}) => {
  const hasNextStage = result.victory && result.stageId < STAGES.length - 1;

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(8, 6, 14, 0.78)' }}>
      <div
        className={`w-full max-w-md p-6 border-2 shadow-2xl flex flex-col gap-4 ${
          result.victory ? 'border-[#fbbf24]' : 'border-[#e11d48]'
        }`}
        style={{ backgroundColor: 'rgba(15, 11, 22, 0.96)' }}
      >
        <div className="text-center">
          <h2 className={`font-display font-black text-3xl ${result.victory ? 'text-[#fbbf24]' : 'text-[#fb7185]'}`}>
            {result.victory ? 'نصر ساحق!' : 'سقوط الفارس'}
          </h2>
          <p className="text-xs font-bold text-[#cbd5e1] mt-1">{result.stageNameAr}</p>
        </div>

        {/* 3 Stat Tiles */}
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 border border-white/15" style={{ backgroundColor: 'rgba(24, 18, 34, 0.9)' }}>
            <div className="text-[11px] text-[#cbd5e1] font-bold">النقاط</div>
            <div className="text-lg font-black text-white tabular-nums">{result.score}</div>
          </div>
          <div className="p-2.5 border border-white/15" style={{ backgroundColor: 'rgba(24, 18, 34, 0.9)' }}>
            <div className="text-[11px] text-[#cbd5e1] font-bold">
              {result.victory ? 'الزمن' : 'الموجة'}
            </div>
            <div className="text-lg font-black text-[#fbbf24] tabular-nums">
              {result.victory ? `${result.clearTimeSeconds}ث` : `${result.waveReached}/${result.totalWaves}`}
            </div>
          </div>
          <div className="p-2.5 border border-white/15" style={{ backgroundColor: 'rgba(24, 18, 34, 0.9)' }}>
            <div className="text-[11px] text-[#cbd5e1] font-bold">الذهب</div>
            <div className="text-lg font-black text-[#fbbf24] tabular-nums">+{result.goldEarned}</div>
          </div>
        </div>

        {/* Commercial Rewarded Ad CTAs */}
        {!result.victory && result.reviveAvailable && (
          <button
            type="button"
            onClick={() => onWatchAd('free_revive')}
            className="w-full py-3 px-4 bg-[#0f766e] hover:bg-[#0d9488] text-white font-extrabold border-2 border-[#fbbf24] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Clapperboard className="w-4 h-4" />
            <span>إحياء مجاني (شاهد إعلاناً)</span>
          </button>
        )}

        {result.victory && !result.goldDoubled && (
          <button
            type="button"
            onClick={() => onWatchAd('double_gold')}
            className="w-full py-2.5 px-4 bg-[#92400e] hover:bg-[#b45309] text-[#fef3c7] font-extrabold border border-[#fbbf24] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Clapperboard className="w-4 h-4" />
            <span>شاهد إعلاناً لمضاعفة الذهب (×2)</span>
          </button>
        )}

        <div className="flex flex-col sm:flex-row gap-2">
          {hasNextStage && onNextStage ? (
            <button
              type="button"
              data-start="true"
              onClick={onNextStage}
              className="flex-1 py-3 px-4 bg-[#e11d48] hover:bg-[#be123c] text-white font-extrabold border border-[#fbbf24] cursor-pointer"
            >
              المرحلة التالية
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onPlayAgain}
              className="flex-1 py-3 px-4 bg-[#e11d48] hover:bg-[#be123c] text-white font-extrabold border border-[#fbbf24] cursor-pointer"
            >
              {result.victory ? 'العب مجدداً' : 'حاول مجدداً'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenShop}
            className="py-3 px-4 border border-[#fbbf24]/70 text-[#fbbf24] font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            style={{ backgroundColor: 'rgba(26, 20, 36, 0.9)' }}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>المتجر</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onExitToTitle}
          className="text-xs font-bold text-[#cbd5e1] hover:text-white py-1 cursor-pointer"
        >
          العودة للقائمة الرئيسية
        </button>
      </div>
    </div>
  );
};

interface ShopModalProps {
  save: SaveData;
  onClose: () => void;
  onUpgrade: (kind: keyof UpgradeLevels) => void;
  onBuyOrEquipSword: (swordId: SwordId) => void;
  onBuyOrEquipOutfit: (outfitId: OutfitId) => void;
  onWatchCoinsAd: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  save,
  onClose,
  onUpgrade,
  onBuyOrEquipSword,
  onBuyOrEquipOutfit,
  onWatchCoinsAd,
}) => {
  const [tab, setTab] = useState<'upgrades' | 'swords' | 'outfits'>('upgrades');
  const rank = getRankForXp(save.xp);

  const upgradeItems: Array<{ key: keyof UpgradeLevels; title: string; desc: string }> = [
    { key: 'swordPower', title: 'قوة السيف الأسود', desc: '+7 ضرر أساسي لكل مستوى' },
    { key: 'agility', title: 'الرشاقة والاندفاع', desc: 'زيادة سرعة الجري والاندفاع' },
    { key: 'vitality', title: 'حيوية الجسد', desc: '+22 نقطة صحة قصوى' },
  ];

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6" style={{ backgroundColor: 'rgba(8, 6, 14, 0.84)' }}>
      <div
        className="w-full max-w-2xl max-h-[90vh] flex flex-col border-2 border-[#fbbf24]/80 shadow-2xl overflow-hidden"
        style={{ backgroundColor: 'rgba(15, 11, 22, 0.98)' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/15">
          <div className="flex items-center gap-3">
            <h2 className="font-display font-black text-xl text-[#fbbf24]">المتجر وترقيات الفارس</h2>
            <span className="text-xs font-bold text-[#cbd5e1]">({rank.titleAr})</span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-3 py-1 border border-[#fbbf24]/50" style={{ backgroundColor: 'rgba(30, 22, 42, 0.9)' }}>
              <CoinIcon className="w-4 h-4" />
              <span className="font-black text-[#fbbf24] tabular-nums" data-testid="shop-gold">
                {save.gold}
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المتجر"
              className="w-9 h-9 flex items-center justify-center border border-white/25 hover:border-[#e11d48] text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Rewarded Ad Free Gold Banner */}
        <div className="px-5 py-2.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2" style={{ backgroundColor: 'rgba(42, 16, 28, 0.65)' }}>
          <div className="flex items-center gap-2 text-xs font-bold text-[#fde68a]">
            <Sparkles className="w-4 h-4 text-[#fbbf24]" />
            <span>هل تحتاج ذهباً لتطوير سيفك؟</span>
          </div>
          <button
            type="button"
            onClick={onWatchCoinsAd}
            className="px-3.5 py-1.5 bg-[#b45309] hover:bg-[#d97706] text-white text-xs font-extrabold border border-[#fbbf24] flex items-center gap-1.5 cursor-pointer"
          >
            <Clapperboard className="w-3.5 h-3.5" />
            <span>شاهد إعلاناً (+150 عملة)</span>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/15">
          {[
            { id: 'upgrades' as const, label: 'تطوير القدرات' },
            { id: 'swords' as const, label: 'السيوف السوداء' },
            { id: 'outfits' as const, label: 'أزياء الفرسان' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex-1 py-2.5 text-sm font-extrabold border-b-2 cursor-pointer transition-colors ${
                tab === t.id
                  ? 'border-[#e11d48] text-[#fbbf24] bg-white/5'
                  : 'border-transparent text-[#cbd5e1] hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto flex flex-col gap-3">
          {tab === 'upgrades' &&
            upgradeItems.map((u) => {
              const lvl = save.upgrades[u.key];
              const maxed = lvl >= MAX_UPGRADE_LEVEL;
              const cost = getUpgradeCost(u.key, lvl);
              const canAfford = save.gold >= cost;

              return (
                <div
                  key={u.key}
                  className="p-3.5 border border-white/15 flex items-center justify-between gap-3"
                  style={{ backgroundColor: 'rgba(24, 19, 34, 0.9)' }}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-white">{u.title}</span>
                      <span className="text-xs font-black text-[#fbbf24] tabular-nums">
                        مستوى {lvl}/{MAX_UPGRADE_LEVEL}
                      </span>
                    </div>
                    <p className="text-xs text-[#cbd5e1] mt-0.5">{u.desc}</p>
                  </div>

                  <button
                    type="button"
                    disabled={maxed || !canAfford}
                    onClick={() => onUpgrade(u.key)}
                    className={`px-4 py-2 text-xs font-extrabold border tabular-nums shrink-0 ${
                      maxed
                        ? 'border-white/10 text-white/40 cursor-not-allowed'
                        : canAfford
                        ? 'bg-[#e11d48] hover:bg-[#be123c] border-[#fbbf24] text-white cursor-pointer'
                        : 'border-white/15 text-white/45 cursor-not-allowed'
                    }`}
                  >
                    {maxed ? 'الحد الأقصى' : `تطوير (${cost})`}
                  </button>
                </div>
              );
            })}

          {tab === 'swords' &&
            (Object.keys(SWORDS) as SwordId[]).map((sid) => {
              const s = SWORDS[sid];
              const unlocked = save.unlockedSwords.includes(sid);
              const equipped = save.equippedSword === sid;
              const canAfford = save.gold >= s.cost;

              return (
                <div
                  key={sid}
                  className={`p-3.5 border flex items-center justify-between gap-3 ${
                    equipped ? 'border-[#fbbf24]' : 'border-white/15'
                  }`}
                  style={{ backgroundColor: 'rgba(24, 19, 34, 0.9)' }}
                >
                  <div>
                    <div className="font-extrabold text-sm text-white">{s.nameAr}</div>
                    <p className="text-xs text-[#cbd5e1] mt-0.5">{s.descAr}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onBuyOrEquipSword(sid)}
                    className={`px-4 py-2 text-xs font-extrabold border shrink-0 flex items-center gap-1.5 ${
                      equipped
                        ? 'border-[#fbbf24] text-[#fbbf24] cursor-default'
                        : unlocked
                        ? 'bg-white/10 hover:bg-white/20 border-white/30 text-white cursor-pointer'
                        : canAfford
                        ? 'bg-[#e11d48] hover:bg-[#be123c] border-[#fbbf24] text-white cursor-pointer'
                        : 'border-white/15 text-white/45 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>مجهز</span>
                      </>
                    ) : unlocked ? (
                      'تجهيز'
                    ) : (
                      `شراء (${s.cost})`
                    )}
                  </button>
                </div>
              );
            })}

          {tab === 'outfits' &&
            (Object.keys(OUTFITS) as OutfitId[]).map((oid) => {
              const o = OUTFITS[oid];
              const unlocked = save.unlockedOutfits.includes(oid);
              const equipped = save.equippedOutfit === oid;
              const canAfford = save.gold >= o.cost;

              return (
                <div
                  key={oid}
                  className={`p-3.5 border flex items-center justify-between gap-3 ${
                    equipped ? 'border-[#fbbf24]' : 'border-white/15'
                  }`}
                  style={{ backgroundColor: 'rgba(24, 19, 34, 0.9)' }}
                >
                  <div>
                    <div className="font-extrabold text-sm text-white">{o.nameAr}</div>
                    <p className="text-xs text-[#cbd5e1] mt-0.5">{o.descAr}</p>
                  </div>
                  <button
                    type="button"
                    disabled={!unlocked && !canAfford}
                    onClick={() => onBuyOrEquipOutfit(oid)}
                    className={`px-4 py-2 text-xs font-extrabold border shrink-0 flex items-center gap-1.5 ${
                      equipped
                        ? 'border-[#fbbf24] text-[#fbbf24] cursor-default'
                        : unlocked
                        ? 'bg-white/10 hover:bg-white/20 border-white/30 text-white cursor-pointer'
                        : canAfford
                        ? 'bg-[#e11d48] hover:bg-[#be123c] border-[#fbbf24] text-white cursor-pointer'
                        : 'border-white/15 text-white/45 cursor-not-allowed'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>مرتدى</span>
                      </>
                    ) : unlocked ? (
                      'ارتداء'
                    ) : (
                      `شراء (${o.cost})`
                    )}
                  </button>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};

interface RewardedAdModalProps {
  rewardType: RewardType;
  onComplete: () => void;
  onCancel: () => void;
}

export const RewardedAdModal: React.FC<RewardedAdModalProps> = ({ rewardType, onComplete, onCancel }) => {
  const meta = AD_PLACEMENTS[rewardType];
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      const pct = Math.min(100, ((performance.now() - start) / meta.durationMs) * 100);
      setProgress(pct);
      if (pct >= 100) {
        window.clearInterval(timer);
        onComplete();
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [meta.durationMs, onComplete]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(6, 4, 12, 0.92)' }}>
      <div
        className="w-full max-w-sm p-6 border-2 border-[#fbbf24] flex flex-col gap-4 text-center"
        style={{ backgroundColor: 'rgba(18, 14, 28, 0.98)' }}
      >
        <div className="flex items-center justify-center gap-2 text-[#fbbf24]">
          <ShieldAlert className="w-5 h-5" />
          <span className="font-display font-black text-lg">{meta.titleAr}</span>
        </div>
        <p className="text-xs text-[#cbd5e1]">{meta.rewardTextAr}</p>
        <div className="h-3 w-full bg-[#1f192b] border border-white/20 overflow-hidden">
          <div className="h-full bg-[#fbbf24] transition-all duration-75" style={{ width: `${progress}%` }} />
        </div>
        <span className="text-[11px] font-mono text-white/50">{meta.adUnitHint}</span>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs text-[#cbd5e1] hover:text-white cursor-pointer"
        >
          إلغاء الإعلان
        </button>
      </div>
    </div>
  );
};
