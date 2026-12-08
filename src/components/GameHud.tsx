import React, { useEffect, useRef, useState } from 'react';
import { Gamepad2 } from 'lucide-react';
import { getRankForXp } from '../game/progression';
import type { HudSnapshot } from '../game/types';
import {
  CoinIcon,
  DashIcon,
  MuteIcon,
  ParryIcon,
  PauseIcon,
  RestartIcon,
  SwordIcon,
  WingIcon,
  ZoneIcon,
} from './SvgAssets';

interface GameHudProps {
  hud: HudSnapshot;
  xp: number;
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onRestart: () => void;
  onTouchMove: (nx: number, ny: number) => void;
  onTouchAction: (action: 'attack' | 'parry' | 'dash' | 'zone' | 'transform' | 'jump') => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  xp,
  muted,
  onToggleMute,
  onPause,
  onRestart,
  onTouchMove,
  onTouchAction,
}) => {
  const rank = getRankForXp(xp);
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const [ghostHpPct, setGhostHpPct] = useState(hpPct);
  const [showTouchPad, setShowTouchPad] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860;
  });

  // Virtual thumbstick state
  const stickBaseRef = useRef<HTMLDivElement>(null);
  const [stickKnob, setStickKnob] = useState({ x: 0, y: 0 });
  const activeTouchId = useRef<number | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => setGhostHpPct(hpPct), 260);
    return () => window.clearTimeout(t);
  }, [hpPct]);

  useEffect(() => {
    const checkViewport = () => {
      if (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 860) {
        setShowTouchPad(true);
      }
    };
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const handleStickPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activeTouchId.current = e.pointerId;
    updateStickFromEvent(e.clientX, e.clientY);
  };

  const handleStickPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTouchId.current !== e.pointerId) return;
    updateStickFromEvent(e.clientX, e.clientY);
  };

  const handleStickPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTouchId.current !== e.pointerId) return;
    activeTouchId.current = null;
    setStickKnob({ x: 0, y: 0 });
    onTouchMove(0, 0);
  };

  const updateStickFromEvent = (clientX: number, clientY: number) => {
    const el = stickBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setStickKnob({ x: dx, y: dy });
    onTouchMove(dx / maxR, dy / maxR);
  };

  const lowHp = hpPct > 0 && hpPct <= 28;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* Peripheral Low-HP Vignette */}
      {lowHp && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 90px 24px rgba(225, 29, 72, 0.45)',
          }}
        />
      )}

      {/* Center Subtle Reticle & Parry Callout */}
      <div
        style={{ position: 'fixed', left: '50%', top: '50%', transform: 'translate(-50%, -50%)', pointerEvents: 'none' }}
        className="flex flex-col items-center"
      >
        <div className="w-2.5 h-2.5 rounded-full border-2 border-[#fbbf24]/75 bg-[#0f0b14]/50" />
        {hud.parryFlashTimer > 0 && (
          <div className="mt-3 px-3 py-1 bg-[#e11d48] text-white font-display font-black text-sm border border-[#fbbf24] shadow-lg">
            صد سحري مثالي! ×2.6
          </div>
        )}
      </div>

      {/* TOP ROW: Right Status Cluster (HP / Fury), Center Wave / Boss, Left Economy & Utility */}
      <div className="flex items-start justify-between gap-2">
        {/* Top-Right (RTL Start): Hero Vitality & Black Form Gauge */}
        <div
          className="flex flex-col gap-1.5 p-2.5 sm:p-3 border-r-4 border-[#e11d48] min-w-[195px] sm:min-w-[250px] shadow-lg"
          style={{ backgroundColor: 'rgba(13, 10, 19, 0.86)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[#fbbf24]">{rank.titleAr}</span>
            <span className="text-xs font-black text-white tabular-nums">
              {hud.hp} / {hud.maxHp}
            </span>
          </div>

          {/* HP Bar with Delayed Damage Ghost Trail */}
          <div className="relative h-3.5 w-full bg-[#1f192b] border border-white/20 overflow-hidden">
            <div
              className="absolute inset-y-0 right-0 bg-[#fbbf24]/75 transition-all duration-300"
              style={{ width: `${ghostHpPct}%` }}
            />
            <div
              className="absolute inset-y-0 right-0 bg-[#e11d48] transition-all duration-100"
              style={{ width: `${hpPct}%` }}
            />
          </div>

          {/* Black Form Fury Gauge */}
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <span className="text-[11px] font-bold text-[#cbd5e1]">
              {hud.blackFormActive ? 'التحول الأسود نشط' : 'شحن التحول الأسود [E]'}
            </span>
            <span className="text-[11px] font-black text-[#fb7185] tabular-nums">
              {hud.blackFormActive ? `${hud.blackFormRemaining.toFixed(1)}ث` : `${hud.rage}%`}
            </span>
          </div>
          <div className="relative h-2.5 w-full bg-[#1f192b] border border-white/15 overflow-hidden">
            <div
              className="absolute inset-y-0 right-0 transition-all duration-100"
              style={{
                width: `${hud.blackFormActive ? (hud.blackFormRemaining / 15) * 100 : hud.rage}%`,
                backgroundColor: hud.blackFormActive || hud.rage >= 100 ? '#ff1f4b' : '#9333ea',
              }}
            />
          </div>
          <div className="flex sm:hidden items-center justify-between text-[11px] font-bold text-[#cbd5e1] mt-0.5">
            <span>الموجة {hud.wave}/{hud.totalWaves}</span>
            <span>الأعداء: {hud.enemiesRemaining}</span>
          </div>
        </div>

        {/* Top-Center: Wave Counter & Boss Bar */}
        <div className="hidden sm:flex flex-col items-center gap-1.5">
          <div
            className="px-4 py-1.5 border border-[#fbbf24]/50 flex items-center gap-3 shadow-md"
            style={{ backgroundColor: 'rgba(13, 10, 19, 0.86)' }}
          >
            <span className="text-xs font-bold text-[#cbd5e1]">الموجة</span>
            <span className="text-lg font-black text-[#fbbf24] tabular-nums">
              {hud.wave} / {hud.totalWaves}
            </span>
            <span className="text-xs font-bold text-[#cbd5e1]">· الأعداء:</span>
            <span className="text-base font-black text-white tabular-nums">{hud.enemiesRemaining}</span>
          </div>

          {hud.bossActive && (
            <div
              className="w-[300px] p-2 border border-[#e11d48] shadow-lg"
              style={{ backgroundColor: 'rgba(16, 8, 16, 0.9)' }}
            >
              <div className="flex items-center justify-between text-xs font-extrabold mb-1">
                <span className="text-[#fb7185]">{hud.bossNameAr}</span>
                <span className="text-white tabular-nums">{hud.bossHp}</span>
              </div>
              <div className="h-2.5 w-full bg-[#241321] border border-white/20">
                <div
                  className="h-full bg-[#e11d48]"
                  style={{ width: `${Math.max(0, Math.min(100, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100))}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Top-Left: Gold, Score & Compact Square Utility Buttons */}
        <div className="flex flex-col items-end gap-2">
          <div
            className="flex items-center gap-3 px-3 py-1.5 border border-white/20 shadow-lg"
            style={{ backgroundColor: 'rgba(13, 10, 19, 0.86)' }}
          >
            <div className="flex items-center gap-1">
              <CoinIcon className="w-4 h-4" />
              <span className="text-sm font-black text-[#fbbf24] tabular-nums" data-testid="hud-gold">
                {hud.runGold}
              </span>
            </div>
            <div className="h-4 w-px bg-white/15" />
            <div className="flex items-center gap-1">
              <span className="text-[11px] font-bold text-[#cbd5e1]">النقاط</span>
              <span className="text-sm font-black text-white tabular-nums" data-testid="hud-score">
                {hud.score}
              </span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              tabIndex={-1}
              aria-label="أزرار اللمس"
              onClick={(e) => {
                e.currentTarget.blur();
                setShowTouchPad((v) => !v);
              }}
              className={`w-9 h-9 flex items-center justify-center border transition-colors cursor-pointer ${
                showTouchPad ? 'border-[#fbbf24] text-[#fbbf24]' : 'border-white/25 text-white/80'
              }`}
              style={{ backgroundColor: 'rgba(15, 11, 22, 0.88)' }}
            >
              <Gamepad2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label={muted ? 'تشغيل الصوت' : 'كتم الصوت'}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="w-9 h-9 flex items-center justify-center border border-white/25 hover:border-[#fbbf24] cursor-pointer"
              style={{ backgroundColor: 'rgba(15, 11, 22, 0.88)' }}
            >
              <MuteIcon muted={muted} className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="إعادة التشغيل"
              onClick={(e) => {
                e.currentTarget.blur();
                onRestart();
              }}
              className="w-9 h-9 flex items-center justify-center border border-white/25 hover:border-[#fbbf24] cursor-pointer"
              style={{ backgroundColor: 'rgba(15, 11, 22, 0.88)' }}
            >
              <RestartIcon className="w-4 h-4" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              aria-label="إيقاف مؤقت"
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="w-9 h-9 flex items-center justify-center border border-white/25 hover:border-[#e11d48] cursor-pointer"
              style={{ backgroundColor: 'rgba(15, 11, 22, 0.88)' }}
            >
              <PauseIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Wave / Transform Non-Blocking Banner (upper area, never obscuring hero) */}
      {hud.bannerTimer > 0 && (
        <div
          className="fixed top-32 sm:top-22 left-1/2 -translate-x-1/2 px-5 py-1.5 border-y-2 border-[#fbbf24] text-center shadow-xl whitespace-nowrap"
          style={{ backgroundColor: 'rgba(15, 10, 20, 0.88)' }}
        >
          <span className="font-display font-black text-base sm:text-xl text-[#fbbf24]">{hud.bannerText}</span>
        </div>
      )}

      {/* BOTTOM AREA: Desktop Hotbar OR Mobile Touch Controls */}
      <div className="flex items-end justify-between gap-2">
        {showTouchPad ? (
          <>
            {/* Mobile Left Thumbstick */}
            <div
              ref={stickBaseRef}
              onPointerDown={handleStickPointerDown}
              onPointerMove={handleStickPointerMove}
              onPointerUp={handleStickPointerUp}
              onPointerCancel={handleStickPointerUp}
              className="pointer-events-auto relative w-28 h-28 rounded-full border-2 border-white/30 flex items-center justify-center touch-none"
              style={{ backgroundColor: 'rgba(15, 11, 22, 0.65)' }}
            >
              <div
                className="w-11 h-11 rounded-full bg-[#e11d48] border-2 border-[#fbbf24] shadow-md"
                style={{ transform: `translate(${stickKnob.x}px, ${stickKnob.y}px)` }}
              />
            </div>

            {/* Mobile Right Action Cluster */}
            <div className="pointer-events-auto grid grid-cols-3 gap-2">
              <button
                type="button"
                onPointerDown={() => onTouchAction('jump')}
                className="w-13 h-13 rounded-full border-2 border-white/30 text-[11px] font-extrabold text-white flex items-center justify-center"
                style={{ backgroundColor: 'rgba(20, 16, 28, 0.85)' }}
              >
                قفز
              </button>
              <button
                type="button"
                onPointerDown={() => onTouchAction('zone')}
                className="w-13 h-13 rounded-full border-2 border-[#f43f5e] text-white flex flex-col items-center justify-center"
                style={{ backgroundColor: 'rgba(40, 12, 24, 0.88)' }}
              >
                <ZoneIcon className="w-5 h-5" />
                <span className="text-[10px] font-bold">
                  {hud.zoneCooldown > 0 ? hud.zoneCooldown.toFixed(1) : 'موجة'}
                </span>
              </button>
              <button
                type="button"
                onPointerDown={() => onTouchAction('transform')}
                className={`w-13 h-13 rounded-full border-2 flex flex-col items-center justify-center ${
                  hud.rage >= 100 || hud.blackFormActive ? 'border-[#fbbf24] text-[#fbbf24]' : 'border-white/25 text-white/50'
                }`}
                style={{ backgroundColor: 'rgba(26, 12, 28, 0.88)' }}
              >
                <WingIcon className="w-5 h-5" />
                <span className="text-[10px] font-bold">تحول</span>
              </button>

              <button
                type="button"
                onPointerDown={() => onTouchAction('dash')}
                className="w-13 h-13 rounded-full border-2 border-[#38bdf8]/70 text-white flex flex-col items-center justify-center"
                style={{ backgroundColor: 'rgba(15, 22, 34, 0.88)' }}
              >
                <DashIcon className="w-5 h-5" />
                <span className="text-[10px] font-bold">اندفاع</span>
              </button>
              <button
                type="button"
                onPointerDown={() => onTouchAction('parry')}
                className="w-13 h-13 rounded-full border-2 border-[#fbbf24] text-white flex flex-col items-center justify-center"
                style={{ backgroundColor: 'rgba(34, 18, 24, 0.88)' }}
              >
                <ParryIcon className="w-5 h-5" />
                <span className="text-[10px] font-bold">صد</span>
              </button>
              <button
                type="button"
                onPointerDown={() => onTouchAction('attack')}
                className="w-14 h-14 rounded-full border-2 border-[#fbbf24] bg-[#e11d48] text-white flex flex-col items-center justify-center shadow-lg"
              >
                <SwordIcon className="w-6 h-6" />
                <span className="text-[10px] font-black">ضرب</span>
              </button>
            </div>
          </>
        ) : (
          /* Desktop Compact Bottom-Center Ability Hotbar */
          <div className="w-full flex justify-center">
            <div
              className="flex items-center gap-2 px-3 py-2 border-t-2 border-[#e11d48]"
              style={{ backgroundColor: 'rgba(13, 10, 19, 0.86)' }}
            >
              <AbilitySlot icon={<SwordIcon />} label="ضرب السيف" keyLabel="LMB / J" cooldown={0} ready />
              <AbilitySlot
                icon={<ParryIcon />}
                label="صد وقاطع"
                keyLabel="RMB / K"
                cooldown={hud.parryCooldown}
                ready={hud.parryCooldown <= 0}
              />
              <AbilitySlot
                icon={<DashIcon />}
                label="اندفاع"
                keyLabel="Shift"
                cooldown={hud.dashCooldown}
                ready={hud.dashCooldown <= 0}
              />
              <AbilitySlot
                icon={<ZoneIcon />}
                label="موجة العدم"
                keyLabel="Q"
                cooldown={hud.zoneCooldown}
                ready={hud.zoneCooldown <= 0}
              />
              <AbilitySlot
                icon={<WingIcon />}
                label={hud.blackFormActive ? 'نشط!' : 'التحول الأسود'}
                keyLabel="E"
                cooldown={hud.blackFormActive ? hud.blackFormRemaining : 0}
                ready={hud.rage >= 100 || hud.blackFormActive}
                highlight={hud.rage >= 100 || hud.blackFormActive}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface AbilitySlotProps {
  icon: React.ReactNode;
  label: string;
  keyLabel: string;
  cooldown: number;
  ready: boolean;
  highlight?: boolean;
}

const AbilitySlot: React.FC<AbilitySlotProps> = ({ icon, label, keyLabel, cooldown, ready, highlight }) => (
  <div
    className={`relative flex items-center gap-2 px-2.5 py-1.5 border ${
      highlight ? 'border-[#fbbf24]' : ready ? 'border-white/25' : 'border-white/10 opacity-70'
    }`}
    style={{ backgroundColor: highlight ? 'rgba(225, 29, 72, 0.25)' : 'rgba(22, 18, 32, 0.85)' }}
  >
    <div className="relative flex items-center justify-center">{icon}</div>
    <div className="flex flex-col leading-tight">
      <span className="text-[11px] font-extrabold text-[#f8f5f0]">{label}</span>
      <span className="text-[10px] font-bold text-[#fbbf24] tabular-nums">
        {cooldown > 0 ? `${cooldown.toFixed(1)}ث` : keyLabel}
      </span>
    </div>
  </div>
);
