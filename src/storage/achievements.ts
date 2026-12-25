import type { LevelData, LevelRecord } from '../engine/types';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  accent: string;
  progress: number;
  target: number;
  unlocked: boolean;
}

/**
 * Zero-DB Achievements computed directly from existing local/cloud progress.
 * Consumes 0 extra bytes in MongoDB Atlas!
 */
export function computeAchievements(
  records: Record<string, LevelRecord>,
  unlockedTracks: string[],
  customLevels: LevelData[],
  totalCampaignLevels: number
): AchievementDef[] {
  const recList = Object.values(records);
  const completedCount = recList.filter((r) => r.completed).length;
  const flawlessCount = recList.filter((r) => r.completed && r.flawless).length;
  const solarMedalCount = recList.filter((r) => r.medal === 'solar').length;
  const totalShards = recList.reduce((sum, r) => sum + (r.maxShardsCollected ?? 0), 0);

  return [
    {
      id: 'first-steps',
      title: 'Dawn Walker',
      description: 'Complete your first level',
      accent: '#86EFAC',
      progress: Math.min(1, completedCount),
      target: 1,
      unlocked: completedCount >= 1,
    },
    {
      id: 'flawless',
      title: 'Flawless Pilgrim',
      description: 'Clear any world with 0 deaths',
      accent: '#38F2E6',
      progress: Math.min(1, flawlessCount),
      target: 1,
      unlocked: flawlessCount >= 1,
    },
    {
      id: 'solar-champion',
      title: 'Solar Champion',
      description: 'Earn a Solar Medal on any level',
      accent: '#FFD166',
      progress: Math.min(1, solarMedalCount),
      target: 1,
      unlocked: solarMedalCount >= 1,
    },
    {
      id: 'shard-collector',
      title: 'Prism Hoarder',
      description: 'Gather 15 shards across the realms',
      accent: '#F59E0B',
      progress: Math.min(15, totalShards),
      target: 15,
      unlocked: totalShards >= 15,
    },
    {
      id: 'relic-hunter',
      title: 'Relic Hunter',
      description: 'Unlock 4 Soundscape tracks',
      accent: '#C4B5FD',
      progress: Math.min(4, unlockedTracks.length),
      target: 4,
      unlocked: unlockedTracks.length >= 4,
    },
    {
      id: 'cartographer',
      title: 'World Shaper',
      description: 'Save a custom level in the Editor',
      accent: '#5EEAD4',
      progress: Math.min(1, customLevels.length),
      target: 1,
      unlocked: customLevels.length >= 1,
    },
    {
      id: 'grand-master',
      title: 'Horizon Bearer',
      description: `Clear all ${totalCampaignLevels} campaign worlds`,
      accent: '#FDE047',
      progress: Math.min(totalCampaignLevels, completedCount),
      target: totalCampaignLevels,
      unlocked: completedCount >= totalCampaignLevels,
    },
  ];
}
