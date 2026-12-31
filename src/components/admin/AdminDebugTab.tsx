import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Factory,
  HardDrive,
  RefreshCw,
  Trees,
  Unlock,
  Upload,
} from 'lucide-react';
import { BugReport, BugStatus, DebugErrorLog } from '../../game/phoneSocial';
import { validateAndNormalizeFullSaveState } from '../../game/rules';
import { SaveState } from '../../game/types';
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
