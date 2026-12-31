import { CropDef } from '../game/types';

export const CROP_HARVEST_YIELD_PER_PLOT = 2;

export type CropSortKey = 'unlockLevel' | 'growSeconds' | 'profitPerPlot' | 'coinsPerMin' | 'expPerMin';

export interface CropEncyclopediaRow {
  crop: CropDef;
  yieldPerPlot: number;
  revenuePerPlot: number;
  profitPerPlot: number;
  profitMarginPct: number | null; // null when seedCost === 0 (free starter crop)
  coinsPerMin: number;
  expPerMin: number;
}

export function formatGrowDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return rem === 0 ? `${m}m` : `${m}m ${rem}s`;
}

export function computeCropEncyclopediaRow(
  crop: CropDef,
  yieldPerPlot: number = CROP_HARVEST_YIELD_PER_PLOT
): CropEncyclopediaRow {
  const revenuePerPlot = crop.sellPrice * yieldPerPlot;
  const profitPerPlot = revenuePerPlot - crop.seedCost;
  const profitMarginPct =
    crop.seedCost > 0 ? Math.round((profitPerPlot / crop.seedCost) * 100) : null;
  const minutes = Math.max(1 / 60, crop.growSeconds / 60);
  const coinsPerMin = Math.round((profitPerPlot / minutes) * 10) / 10;
  const expPerMin = Math.round((crop.exp / minutes) * 10) / 10;
  return {
    crop,
    yieldPerPlot,
    revenuePerPlot,
    profitPerPlot,
    profitMarginPct,
    coinsPerMin,
    expPerMin,
  };
}

export function buildCropEncyclopedia(
  crops: CropDef[],
  opts?: { query?: string; sortBy?: CropSortKey; sortDir?: 'asc' | 'desc' }
): CropEncyclopediaRow[] {
  const query = (opts?.query || '').trim().toLowerCase();
  const sortBy = opts?.sortBy || 'unlockLevel';
  const sortDir = opts?.sortDir || (sortBy === 'unlockLevel' || sortBy === 'growSeconds' ? 'asc' : 'desc');

  const rows = crops
    .filter((c) => {
      if (!query) return true;
      return (
        c.name.toLowerCase().includes(query) ||
        c.enName.toLowerCase().includes(query) ||
        c.id.toLowerCase().includes(query)
      );
    })
    .map((c) => computeCropEncyclopediaRow(c));

  const dir = sortDir === 'asc' ? 1 : -1;
  rows.sort((a, b) => {
    let diff = 0;
    switch (sortBy) {
      case 'unlockLevel':
        diff = a.crop.unlockLevel - b.crop.unlockLevel || a.crop.growSeconds - b.crop.growSeconds;
        break;
      case 'growSeconds':
        diff = a.crop.growSeconds - b.crop.growSeconds;
        break;
      case 'profitPerPlot':
        diff = a.profitPerPlot - b.profitPerPlot;
        break;
      case 'coinsPerMin':
        diff = a.coinsPerMin - b.coinsPerMin;
        break;
      case 'expPerMin':
        diff = a.expPerMin - b.expPerMin;
        break;
    }
    return diff * dir || a.crop.enName.localeCompare(b.crop.enName);
  });

  return rows;
}
