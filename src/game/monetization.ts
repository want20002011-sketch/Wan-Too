import type { RewardType } from './types';

/**
 * Commercial Monetization Adapter (AdMob / Unity Ads Ready)
 * ---------------------------------------------------------
 * When packaging this web build into Android (APK/AAB) or iOS via Capacitor:
 *   npm install @capacitor-community/admob
 *   npx cap sync
 *
 * Replace the simulated reward callback inside `requestRewardedAd` with:
 *   import { AdMob, RewardAdPluginEvents } from '@capacitor-community/admob';
 *   await AdMob.prepareRewardVideoAd({ adId: 'ca-app-pub-XXXXXXXXXXXXXXXX/YYYYYYYYYY' });
 *   const rewardItem = await AdMob.showRewardVideoAd();
 *   if (rewardItem) onReward();
 */

export interface AdPlacementMeta {
  titleAr: string;
  rewardTextAr: string;
  durationMs: number;
  adUnitHint: string;
}

export const AD_PLACEMENTS: Record<RewardType, AdPlacementMeta> = {
  double_gold: {
    titleAr: 'مضاعفة الذهب (×2)',
    rewardTextAr: 'شاهد إعلان المكافأة لمضاعفة ذهب هذه الجولة فوراً.',
    durationMs: 1400,
    adUnitHint: 'AdMob Rewarded: ca-app-pub-xxxx/double_gold',
  },
  free_revive: {
    titleAr: 'إحياء الفارس مجاناً',
    rewardTextAr: 'انهض فوراً بـ 65% من الصحة وهالة صد مضادة للسحر!',
    durationMs: 1400,
    adUnitHint: 'AdMob Rewarded: ca-app-pub-xxxx/free_revive',
  },
  shop_coins: {
    titleAr: 'منحة التاجر الملكي (+150 عملة)',
    rewardTextAr: 'احصل على 150 عملة ذهبية لتطوير سيفك وملابسك.',
    durationMs: 1400,
    adUnitHint: 'AdMob Rewarded: ca-app-pub-xxxx/shop_coins',
  },
};

export function triggerInterstitialHook(stageCleared: number): void {
  // Production hook for Capacitor AdMob Interstitial between stages:
  // AdMob.prepareInterstitial({ adId: 'ca-app-pub-xxxx/stage_interstitial' }).then(() => AdMob.showInterstitial());
  void stageCleared;
}
