/**
 * Zero-DB Lore Echoes paired with each secret Audio Relic.
 * Reveals the silent story of the Horizon Bearer and why Solar & Eclipse split.
 */
export const LORE_ECHOES: Record<string, { title: string; line: string }> = {
  'dawn-sanctum': {
    title: 'Echo I · The First Bell',
    line: 'Before the sky fractured, day and night shared a single breath over the desert temple.',
  },
  'glass-horizon': {
    title: 'Echo II · Glass Horizon',
    line: 'When the sun refused to set, the Horizon Bearer struck their lantern against the dawn.',
  },
  'amber-rain': {
    title: 'Echo III · Amber Rain',
    line: 'Every fallen shard still hums with the warmth of a morning that ended too soon.',
  },
  'tidal-moon': {
    title: 'Echo IV · Tidal Moon',
    line: 'What yields as warm oasis water beneath the sun turns to unyielding glass under the eclipse.',
  },
  'astral-lotus': {
    title: 'Echo V · Astral Lotus',
    line: 'Between both worlds, a small spark lingered—faithful to whoever dared walk the seam.',
  },
  'velvet-drift': {
    title: 'Echo VI · Velvet Drift',
    line: 'The crumbling aqueducts remember pilgrims who crossed only by trusting the unseen stone.',
  },
  'solstice-bloom': {
    title: 'Echo VII · Solstice Bloom',
    line: 'Inside the citadel locks, time stands still—asking you to choose which truth you keep.',
  },
  'starlight-crown': {
    title: 'Echo VIII · Starlight Crown',
    line: 'When Solar and Eclipse finally answer each other, the fractured lantern shines whole again.',
  },
};

export function getLoreEcho(trackId: string): { title: string; line: string } | null {
  return LORE_ECHOES[trackId] ?? null;
}
