import React from 'react';
import { Lock, ShoppingBag, Volume2, VolumeX } from 'lucide-react';
import { getRankForXp, STAGES } from '../game/progression';
import type { SaveData, StageId } from '../game/types';
import { CoinIcon, TitleCrestSvg } from './SvgAssets';

interface TitleScreenProps {
  save: SaveData;
  selectedStage: StageId;
  onSelectStage: (stageId: StageId) => void;
  onStart: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  save,
  selectedStage,
  onSelectStage,
  onStart,
  onOpenShop,
  onToggleMute,
}) => {
  const rank = getRankForXp(save.xp);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none p-5 sm:p-8">
      {/* Top Bar: Rank, Gold & Mute */}
      <div className="flex items-center justify-between gap-3">
        <div
          className="pointer-events-auto flex items-center gap-4 px-4 py-2 border-2 border-[#c93b4b]/70 shadow-lg"
          style={{ backgroundColor: 'rgba(15, 11, 22, 0.88)' }}
        >
          <div className="flex flex-col">
            <span className="text-[11px] font-bold text-[#fbbf24]">الرتبة الحالية</span>
            <span className="text-sm font-extrabold text-[#f8f5f0]">{rank.titleAr}</span>
          </div>
          <div className="h-7 w-px bg-white/15" />
          <div className="flex items-center gap-1.5">
            <CoinIcon className="w-5 h-5" />
            <span className="text-base font-black text-[#fbbf24] tabular-nums">{save.gold}</span>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          aria-label={save.muted ? 'تشغيل الصوت' : 'كتم الصوت'}
          className="pointer-events-auto w-11 h-11 flex items-center justify-center border-2 border-white/25 text-[#f8f5f0] hover:border-[#fbbf24] transition-colors cursor-pointer"
          style={{ backgroundColor: 'rgba(15, 11, 22, 0.88)' }}
        >
          {save.muted ? <VolumeX className="w-5 h-5 text-[#f43f5e]" /> : <Volume2 className="w-5 h-5 text-[#fbbf24]" />}
        </button>
      </div>

      {/* Main Asymmetric Split: Title & Stage Cards on Right Third, Calm 3D Vista on Left */}
      <div className="flex-1 flex items-center justify-start my-2">
        <div
          className="pointer-events-auto w-full max-w-[430px] p-5 sm:p-6 border-r-4 border-[#e11d48] shadow-2xl flex flex-col gap-4"
          style={{ backgroundColor: 'rgba(13, 10, 19, 0.88)' }}
        >
          <div className="flex items-center gap-3.5">
            <TitleCrestSvg className="w-16 h-18 shrink-0" />
            <div className="flex flex-col min-w-0">
              <h1 className="font-display font-black text-3xl sm:text-4xl text-[#f8f5f0] leading-tight hud-text-stroke">
                فارس العدم
              </h1>
              <div className="h-[2px] w-full bg-[#e11d48] my-1" />
              <p className="text-xs sm:text-sm font-extrabold text-[#fbbf24]">
                صعود بطل الصفر — السيف الأسود
              </p>
            </div>
          </div>

          {/* Stage Selector */}
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold tracking-wide text-[#cbd5e1]">اختر فصل الرحلة</span>
            <div className="flex flex-col gap-2">
              {STAGES.map((stage) => {
                const locked = stage.id > save.highestStageReached;
                const active = selectedStage === stage.id;
                return (
                  <button
                    key={stage.id}
                    type="button"
                    disabled={locked}
                    onClick={() => onSelectStage(stage.id)}
                    className={`w-full text-right px-3.5 py-2.5 border-2 transition-colors flex items-center justify-between gap-2 ${
                      locked
                        ? 'border-white/10 text-white/40 cursor-not-allowed'
                        : active
                        ? 'border-[#fbbf24] text-[#f8f5f0] cursor-pointer'
                        : 'border-white/15 text-[#cbd5e1] hover:border-[#e11d48]/70 cursor-pointer'
                    }`}
                    style={{
                      backgroundColor: active ? 'rgba(225, 29, 72, 0.24)' : 'rgba(22, 18, 30, 0.72)',
                    }}
                  >
                    <div className="flex flex-col">
                      <span className="text-sm font-extrabold">{stage.nameAr}</span>
                      <span className="text-[11px] opacity-80">{stage.subtitleAr}</span>
                    </div>
                    {locked ? (
                      <Lock className="w-4 h-4 shrink-0 text-white/40" />
                    ) : (
                      <span className="text-xs font-bold text-[#fbbf24] tabular-nums shrink-0">
                        {stage.wavesCount} موجات
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Primary & Secondary CTAs (<= 3 menu actions) */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={(e) => {
                e.currentTarget.blur();
                onStart();
              }}
              className="flex-1 py-3.5 px-5 bg-[#e11d48] hover:bg-[#be123c] active:scale-[0.98] text-white font-display font-extrabold text-lg border-2 border-[#fbbf24]/80 shadow-lg transition-all cursor-pointer"
            >
              ابدأ المغامرة
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onOpenShop();
              }}
              className="py-3.5 px-4 border-2 border-[#fbbf24]/70 hover:bg-[#fbbf24]/15 text-[#fbbf24] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              style={{ backgroundColor: 'rgba(24, 18, 34, 0.92)' }}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>المتجر والترقيات</span>
            </button>
          </div>
        </div>
      </div>

      {/* Single Flat Borderless Control Hint Line */}
      <div className="text-center text-xs sm:text-sm font-bold text-[#f8f5f0]/90 hud-text-stroke">
        WASD حركة · Space قفز · Shift اندفاع · LMB/J هجوم السيف · RMB/K صد السحر · Q موجة العدم · E التحول الأسود
      </div>
    </div>
  );
};
