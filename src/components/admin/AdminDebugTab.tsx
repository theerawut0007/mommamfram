import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Factory,
  HardDrive,
  Lock,
  MapPin,
  RefreshCw,
  ScrollText,
  Trees,
  Unlock,
  Upload,
} from 'lucide-react';
import { ZONES } from '../../game/data';
import { ZONE_EN } from '../../game/i18n';
import { BugReport, BugStatus, DebugErrorLog } from '../../game/phoneSocial';
import { validateAndNormalizeFullSaveState } from '../../game/rules';
import { MaterialId, SaveState, ZoneId } from '../../game/types';
import { AdminDebugConsole } from '../AdminDebugConsole';
import { AdminLang, adminCopy } from './adminI18n';

interface StorageEntry {
  key: string;
  bytes: number;
}

function measureLocalStorage(): { totalBytes: number; entries: StorageEntry[] } {
  if (typeof window === 'undefined') return { totalBytes: 0, entries: [] };
  const entries: StorageEntry[] = [];
  let totalBytes = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (!key) continue;
      const val = window.localStorage.getItem(key) || '';
      const bytes = (key.length + val.length) * 2;
      entries.push({ key, bytes });
      totalBytes += bytes;
    }
  } catch {
    // ignore storage access issues
  }
  entries.sort((a, b) => b.bytes - a.bytes);
  return { totalBytes, entries };
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AdminDebugTab: React.FC<{
  lang: AdminLang;
  farmState?: SaveState;
  errorLogs: DebugErrorLog[];
  bugReports: BugReport[];
  onClearLogs: () => void;
  onUpdateBugStatus: (reportId: string, status: BugStatus) => void;
  onReplyBugReport: (reportId: string, text: string) => void;
  onUnlockAllAreas: () => void;
  onToggleZone?: (zoneId: ZoneId, unlock: boolean) => void;
  onGrantExpansionMaterial?: (id: MaterialId, qty: number) => void;
  onClearAllDebris: () => void;
  onFillAllMachines: () => void;
  onRefreshAllOrders: () => void;
  onImportFullState: (nextState: SaveState) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({
  lang,
  farmState,
  errorLogs,
  bugReports,
  onClearLogs,
  onUpdateBugStatus,
  onReplyBugReport,
  onUnlockAllAreas,
  onToggleZone,
  onGrantExpansionMaterial,
  onClearAllDebris,
  onFillAllMachines,
  onRefreshAllOrders,
  onImportFullState,
  onToast,
}) => {
  const t = adminCopy(lang);
  const en = lang === 'en';
  const [refreshTick, setRefreshTick] = useState(0);
  const [importText, setImportText] = useState('');
  const [copiedFull, setCopiedFull] = useState(false);

  const storageInfo = useMemo(() => measureLocalStorage(), [refreshTick, farmState?.savedAtMs]);
  const quotaBytes = 5 * 1024 * 1024;
  const pct = Math.min(100, (storageInfo.totalBytes / quotaBytes) * 100);

  const handleDownloadJson = () => {
    if (!farmState) return;
    const blob = new Blob([JSON.stringify(farmState, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sunnyvale-backup-lv${farmState.level}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(en ? 'Downloaded full JSON backup' : 'ดาวน์โหลดไฟล์สำรอง JSON แล้ว', 'gold');
  };

  const handleCopyFullJson = async () => {
    if (!farmState) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(farmState, null, 2));
      setCopiedFull(true);
      onToast(en ? 'Copied full state JSON' : 'คัดลอก JSON สถานะเกมทั้งหมดแล้ว', 'ok');
      window.setTimeout(() => setCopiedFull(false), 1800);
    } catch {
      onToast(en ? 'Copy failed' : 'ไม่สามารถคัดลอกได้', 'warn');
    }
  };

  const handleRestore = () => {
    try {
      const parsed = JSON.parse(importText);
      const validated = validateAndNormalizeFullSaveState(parsed);
      if (!validated.ok) {
        onToast(validated.error, 'warn');
        return;
      }
      onImportFullState(validated.state);
      setImportText('');
      onToast(en ? 'Full game state restored!' : 'กู้คืนสถานะเกมจาก JSON เรียบร้อย!', 'gold');
    } catch {
      onToast(en ? 'Invalid JSON syntax' : 'รูปแบบ JSON ไม่ถูกต้อง', 'warn');
    }
  };

  return (
    <div className="space-y-6">
      {/* One-Click Testing Cheats */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">{t.oneClickCheats}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <button
            type="button"
            data-testid="gm-unlock-all-zones"
            onClick={onUnlockAllAreas}
            className="px-3 py-2.5 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Unlock className="w-4 h-4 shrink-0" />
            <span>{t.unlockAllZones}</span>
          </button>
          <button
            type="button"
            data-testid="gm-clear-all-debris"
            onClick={onClearAllDebris}
            className="px-3 py-2.5 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Trees className="w-4 h-4 shrink-0" />
            <span>{t.clearAllDebris}</span>
          </button>
          <button
            type="button"
            data-testid="gm-fill-all-machines"
            onClick={onFillAllMachines}
            className="px-3 py-2.5 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <Factory className="w-4 h-4 shrink-0" />
            <span>{t.fillAllMachines}</span>
          </button>
          <button
            type="button"
            onClick={onRefreshAllOrders}
            className="px-3 py-2.5 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-900 hover:text-white hover:border-slate-900 text-slate-800 text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-4 h-4 shrink-0" />
            <span>{t.refreshOrders}</span>
          </button>
        </div>
      </section>

      {/* Land Expansion Testing Controls */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <MapPin className="w-4 h-4 text-emerald-700" />
            <h3 className="text-sm font-semibold text-slate-900">
              {en ? 'Land Expansion Testing' : 'ทดสอบขยายพื้นที่ & อีกฝั่งถนน'}
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-500">
            {farmState
              ? `${farmState.unlockedZones.length} / ${ZONES.length} ${en ? 'unlocked' : 'โซน'}`
              : ''}
          </span>
        </div>

        {/* Quick grant expansion materials */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              { id: 'land_deed' as MaterialId, labelTh: '+10 โฉนดที่ดิน', labelEn: '+10 Land Deeds' },
              { id: 'mallet' as MaterialId, labelTh: '+10 ค้อนไม้', labelEn: '+10 Mallets' },
              { id: 'marker_stake' as MaterialId, labelTh: '+10 หลักเขต', labelEn: '+10 Marker Stakes' },
              {
                id: 'expansion_permit' as MaterialId,
                labelTh: '+10 ใบอนุญาตขยาย',
                labelEn: '+10 Expansion Permits',
              },
            ] as const
          ).map((mat) => (
            <button
              key={mat.id}
              type="button"
              disabled={!onGrantExpansionMaterial}
              onClick={() => onGrantExpansionMaterial?.(mat.id, 10)}
              className={`px-2.5 py-2 rounded-md border text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-40 ${
                mat.id === 'expansion_permit'
                  ? 'border-amber-300 bg-amber-50 hover:bg-amber-500 hover:text-white hover:border-amber-500 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-600 hover:text-white hover:border-emerald-600 text-emerald-900'
              }`}
            >
              <ScrollText className="w-3.5 h-3.5 shrink-0" />
              <span>{en ? mat.labelEn : mat.labelTh}</span>
            </button>
          ))}
        </div>

        {/* Per-zone unlock / lock toggles */}
        {farmState && onToggleZone ? (
          <div className="space-y-2.5 pt-1">
            {(['main', 'across_road'] as const).map((side) => {
              const sideZones = ZONES.filter((z) => z.id !== 'starter' && (z.side ?? 'main') === side);
              return (
                <div key={side} className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    {side === 'main'
                      ? en
                        ? 'Main Farm Zones'
                        : 'โซนฟาร์มหลัก'
                      : en
                        ? 'Across-the-Road Zones'
                        : 'โซนอีกฝั่งถนน'}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                    {sideZones.map((z) => {
                      const unlocked = farmState.unlockedZones.includes(z.id);
                      const zLabel = en ? ZONE_EN[z.id] || z.nameEn : z.name;
                      return (
                        <button
                          key={z.id}
                          type="button"
                          onClick={() => onToggleZone(z.id, !unlocked)}
                          className={`px-2.5 py-2 rounded-md border text-left text-[11px] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                            unlocked
                              ? 'border-emerald-300 bg-emerald-50/80 hover:bg-red-50 hover:border-red-300 text-emerald-900 hover:text-red-800'
                              : 'border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-slate-700 hover:text-emerald-900'
                          }`}
                        >
                          <span className="truncate font-medium">
                            {zLabel}
                            {z.requiresPermit ? ' ★' : ''}
                          </span>
                          <span className="inline-flex items-center gap-1 shrink-0 font-semibold">
                            {unlocked ? (
                              <>
                                <Lock className="w-3 h-3" />
                                {en ? 'Lock' : 'ล็อก'}
                              </>
                            ) : (
                              <>
                                <Unlock className="w-3 h-3" />
                                {en ? 'Unlock' : 'เปิด'}
                              </>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </section>

      {/* localStorage Memory Usage */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-slate-700" />
            <h3 className="text-sm font-semibold text-slate-900">{t.localStorageUsage}</h3>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-slate-700">
            <span>
              {formatBytes(storageInfo.totalBytes)} / 5.00 MB ({pct.toFixed(1)}%)
            </span>
            <button
              type="button"
              onClick={() => setRefreshTick((n) => n + 1)}
              className="p-1 rounded border border-slate-200 hover:bg-slate-100 cursor-pointer"
              aria-label="Refresh memory usage"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
          <div
            className={`h-full transition-all ${pct > 80 ? 'bg-red-600' : pct > 50 ? 'bg-amber-500' : 'bg-slate-900'}`}
            style={{ width: `${Math.max(1, pct)}%` }}
          />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-36 overflow-y-auto farm-scroll pr-1">
          {storageInfo.entries.slice(0, 12).map((e) => (
            <div
              key={e.key}
              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-50 border border-slate-200 text-[11px] font-mono"
            >
              <span className="truncate text-slate-700">{e.key}</span>
              <span className="text-slate-900 tabular-nums shrink-0">{formatBytes(e.bytes)}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Full Game State JSON Backup / Restore */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">{t.backupTitle}</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleCopyFullJson}
              className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              {copiedFull ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {t.copyJson}
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="px-3 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t.exportJson}
            </button>
          </div>
        </div>
        <textarea
          rows={4}
          value={importText}
          onChange={(e) => setImportText(e.target.value)}
          placeholder={en ? 'Paste full SaveState JSON here to restore...' : 'วางโค้ด JSON สถานะเกมที่นี่เพื่อกู้คืน...'}
          className="w-full px-3 py-2 rounded-md border border-slate-300 bg-slate-50 font-mono text-[11px] text-slate-900"
        />
        <div className="flex justify-end">
          <button
            type="button"
            disabled={!importText.trim()}
            onClick={handleRestore}
            className="px-4 py-1.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
          >
            <Upload className="w-3.5 h-3.5" />
            {t.importJson}
          </button>
        </div>
      </section>

      {/* Embedded Live Error Logs & Bug Report Console */}
      <section className="bg-white border border-slate-200 rounded-lg p-4">
        <AdminDebugConsole
          farmState={farmState}
          errorLogs={errorLogs}
          bugReports={bugReports}
          onClearLogs={onClearLogs}
          onUpdateBugStatus={onUpdateBugStatus}
          onReplyBugReport={onReplyBugReport}
          onToast={onToast}
        />
      </section>
    </div>
  );
};
