import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bug,
  Check,
  Code2,
  Copy,
  Search,
  Send,
  Trash2,
} from 'lucide-react';
import {
  BugReport,
  BugStatus,
  DebugErrorLog,
  ErrorLogSeverity,
  buildCompactStateSnapshot,
  getBugCategoryLabel,
  getBugStatusLabel,
  recordDebugLog,
} from '../game/phoneSocial';
import { SaveState } from '../game/types';

export function AdminDebugConsole({
  farmState,
  errorLogs,
  bugReports,
  onClearLogs,
  onUpdateBugStatus,
  onReplyBugReport,
  onToast,
}: {
  farmState?: SaveState;
  errorLogs: DebugErrorLog[];
  bugReports: BugReport[];
  onClearLogs: () => void;
  onUpdateBugStatus: (reportId: string, status: BugStatus) => void;
  onReplyBugReport: (reportId: string, text: string) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}) {
  const [subTab, setSubTab] = useState<'logs' | 'bugs' | 'state'>('logs');
  const [severityFilter, setSeverityFilter] = useState<'all' | ErrorLogSeverity>('all');
  const [logSearch, setLogSearch] = useState('');
  const [bugStatusFilter, setBugStatusFilter] = useState<'all' | BugStatus>('all');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [expandedBugId, setExpandedBugId] = useState<string | null>(null);
  const [replyDraftMap, setReplyDraftMap] = useState<Record<string, string>>({});
  const [copiedState, setCopiedState] = useState(false);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return errorLogs.filter((l) => {
      if (severityFilter !== 'all' && l.severity !== severityFilter) return false;
      if (q && !`${l.message} ${l.source} ${l.stack || ''}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [errorLogs, severityFilter, logSearch]);

  const filteredBugs = useMemo(
    () =>
      bugReports.filter((b) => (bugStatusFilter === 'all' ? true : b.status === bugStatusFilter)),
    [bugReports, bugStatusFilter]
  );

  const liveJson = useMemo(
    () => (farmState ? buildCompactStateSnapshot(farmState) : '{}'),
    [farmState]
  );

  const handleCopyJson = async () => {
    try {
      await navigator.clipboard.writeText(liveJson);
      setCopiedState(true);
      onToast('คัดลอก JSON สถานะเกมแล้ว', 'ok');
      window.setTimeout(() => setCopiedState(false), 1800);
    } catch {
      onToast('ไม่สามารถคัดลอกได้', 'warn');
    }
  };

  return (
    <div className="space-y-3">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSubTab('logs')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 flex items-center gap-1.5 cursor-pointer ${
            subTab === 'logs'
              ? 'bg-[#b91c1c] border-[#7f1d1d] text-white'
              : 'bg-[#f0e2c6] border-[#c4a173] text-[#5c391b]'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Error Logs ({errorLogs.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('bugs')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 flex items-center gap-1.5 cursor-pointer ${
            subTab === 'bugs'
              ? 'bg-[#c2410c] border-[#7c2d12] text-white'
              : 'bg-[#f0e2c6] border-[#c4a173] text-[#5c391b]'
          }`}
        >
          <Bug className="w-3.5 h-3.5" />
          Bug Reports ({bugReports.filter((b) => b.status !== 'resolved').length}/{bugReports.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('state')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold border-2 flex items-center gap-1.5 cursor-pointer ${
            subTab === 'state'
              ? 'bg-[#0369a1] border-[#0c4a6e] text-white'
              : 'bg-[#f0e2c6] border-[#c4a173] text-[#5c391b]'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          Live State JSON
        </button>
      </div>

      {/* ---------- 1. AUTOMATED ERROR LOGGER ---------- */}
      {subTab === 'logs' ? (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="w-3.5 h-3.5 text-[#7a5638] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
                placeholder="ค้นหา error, source, stack..."
                className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-[#fffdf7] border border-[#b58453] text-xs"
              />
            </div>
            <select
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'all' | ErrorLogSeverity)}
              className="px-2.5 py-1.5 rounded-xl bg-[#fffdf7] border border-[#b58453] text-xs font-bold text-[#3d2614]"
            >
              <option value="all">ทุกความรุนแรง</option>
              <option value="error">Error</option>
              <option value="warn">Warn</option>
              <option value="storage">Storage</option>
            </select>
            <button
              type="button"
              onClick={() =>
                recordDebugLog('warn', 'Admin test diagnostic ping', 'DiagnosticStack: AdminDebugConsole.tsx', 'admin.test')
              }
              className="px-2.5 py-1.5 rounded-xl bg-[#fef3c7] border border-[#d97706] text-[#92400e] text-xs font-bold cursor-pointer"
            >
              + Test Log
            </button>
            <button
              type="button"
              onClick={() => {
                onClearLogs();
                onToast('ล้างบันทึก Error ทั้งหมดแล้ว', 'ok');
              }}
              className="px-2.5 py-1.5 rounded-xl bg-[#fee2e2] border border-[#dc2626] text-[#991b1b] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear Logs
            </button>
          </div>

          <div className="space-y-1.5 max-h-[42vh] overflow-y-auto farm-scroll pr-1">
            {filteredLogs.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-[#fff8ea] border border-dashed border-[#c8a372] text-xs font-bold text-[#7a5638]">
                ไม่มี Error Log ที่ตรงกับเงื่อนไข — ระบบทำงานราบรื่น!
              </div>
            ) : (
              filteredLogs.map((log) => {
                const open = expandedLogId === log.id;
                return (
                  <div
                    key={log.id}
                    className="rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] p-2 text-xs space-y-1"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedLogId(open ? null : log.id)}
                      className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase shrink-0 ${
                            log.severity === 'error'
                              ? 'bg-[#dc2626] text-white'
                              : log.severity === 'storage'
                                ? 'bg-[#7c2d12] text-white'
                                : 'bg-[#f59e0b] text-[#3d2614]'
                          }`}
                        >
                          {log.severity}
                        </span>
                        <span className="font-mono font-bold text-[#3d2614] truncate">
                          {log.message}
                        </span>
                      </div>
                      <span className="text-[10px] text-[#7a5638] tabular-nums shrink-0">
                        {new Date(log.createdAtMs).toLocaleTimeString('th-TH')}
                      </span>
                    </button>
                    {open ? (
                      <div className="space-y-1.5 pt-1 border-t border-[#e6d5b8]">
                        <div className="text-[10px] text-[#6e492c]">
                          <strong>Source:</strong> {log.source}
                        </div>
                        {log.stack ? (
                          <pre className="p-2 rounded-lg bg-[#1e293b] text-[#fca5a5] text-[10px] overflow-x-auto max-h-32 whitespace-pre-wrap">
                            {log.stack}
                          </pre>
                        ) : null}
                        {log.stateSnapshot ? (
                          <pre className="p-2 rounded-lg bg-[#0f172a] text-[#bae6fd] text-[10px] overflow-x-auto max-h-40 whitespace-pre-wrap">
                            {log.stateSnapshot}
                          </pre>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : null}

      {/* ---------- 2. PLAYER BUG REPORTS MANAGER ---------- */}
      {subTab === 'bugs' ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'open', 'in_progress', 'resolved'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setBugStatusFilter(st)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer ${
                  bugStatusFilter === st
                    ? 'bg-[#3b2f63] text-[#ffde7a] border-[#1e1638]'
                    : 'bg-[#fff8ea] text-[#5c391b] border-[#c4a173]'
                }`}
              >
                {st === 'all' ? 'ทั้งหมด' : getBugStatusLabel(st, false)}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[42vh] overflow-y-auto farm-scroll pr-1">
            {filteredBugs.length === 0 ? (
              <div className="p-6 text-center rounded-xl bg-[#fff8ea] border border-dashed border-[#c8a372] text-xs font-bold text-[#7a5638]">
                ยังไม่มีรายงานบั๊กจากผู้เล่นในสถานะนี้
              </div>
            ) : (
              filteredBugs.map((bug) => {
                const open = expandedBugId === bug.id;
                const replyVal = replyDraftMap[bug.id] || '';
                return (
                  <div
                    key={bug.id}
                    className="rounded-xl bg-[#fff8ea] border-2 border-[#c8a372] p-2.5 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="px-2 py-0.5 rounded-full bg-[#fee2e2] text-[#991b1b] text-[10px] font-extrabold shrink-0">
                          {getBugCategoryLabel(bug.category, false)}
                        </span>
                        <span className="font-bold text-[#3d2614] truncate">{bug.reporterName}</span>
                        <span className="text-[10px] text-[#7a5638]">
                          {new Date(bug.createdAtMs).toLocaleString('th-TH')}
                        </span>
                      </div>
                      <select
                        value={bug.status}
                        onChange={(e) => {
                          onUpdateBugStatus(bug.id, e.target.value as BugStatus);
                          onToast('อัปเดตสถานะรายงานบั๊กแล้ว', 'ok');
                        }}
                        className="px-2 py-1 rounded-lg bg-white border border-[#b58453] text-[11px] font-bold text-[#3d2614]"
                      >
                        <option value="open">Open (รอดำเนินการ)</option>
                        <option value="in_progress">In Progress (กำลังตรวจสอบ)</option>
                        <option value="resolved">Resolved (แก้ไขแล้ว)</option>
                      </select>
                    </div>

                    <p className="text-[#3d2614] font-semibold leading-snug">{bug.description}</p>

                    {bug.stateSnapshot ? (
                      <button
                        type="button"
                        onClick={() => setExpandedBugId(open ? null : bug.id)}
                        className="text-[11px] font-bold text-[#0369a1] underline cursor-pointer"
                      >
                        {open ? 'ซ่อน State Snapshot' : 'ดู State Snapshot ที่แนบมา'}
                      </button>
                    ) : null}

                    {open && bug.stateSnapshot ? (
                      <pre className="p-2 rounded-lg bg-[#0f172a] text-[#bae6fd] text-[10px] overflow-x-auto max-h-40 whitespace-pre-wrap">
                        {bug.stateSnapshot}
                      </pre>
                    ) : null}

                    {bug.replies.length > 0 ? (
                      <div className="space-y-1">
                        {bug.replies.map((rep) => (
                          <div
                            key={rep.id}
                            className="px-2.5 py-1 rounded-lg bg-[#ede9fe] border border-[#a78bfa] text-[11px] text-[#4c1d95]"
                          >
                            <strong>{rep.author}:</strong> {rep.text}
                          </div>
                        ))}
                      </div>
                    ) : null}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        if (!replyVal.trim()) return;
                        onReplyBugReport(bug.id, replyVal.trim());
                        setReplyDraftMap((prev) => ({ ...prev, [bug.id]: '' }));
                        onToast('ส่งคำตอบกลับไปยังมือถือผู้เล่นแล้ว', 'gold');
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={replyVal}
                        onChange={(e) =>
                          setReplyDraftMap((prev) => ({ ...prev, [bug.id]: e.target.value }))
                        }
                        placeholder="ตอบกลับผู้เล่น..."
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-white border border-[#b58453] text-xs"
                      />
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-[#3b2f63] text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                        ส่ง
                      </button>
                    </form>
                  </div>
                );
              })
            )}
          </div>
        </div>
      ) : null}

      {/* ---------- 3. LIVE STATE JSON INSPECTOR ---------- */}
      {subTab === 'state' ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#3d2614]">
              Real-time Game State Inspector
            </span>
            <button
              type="button"
              onClick={handleCopyJson}
              className="px-2.5 py-1 rounded-xl bg-[#e0f2fe] border border-[#0284c7] text-[#075985] text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              {copiedState ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedState ? 'คัดลอกแล้ว' : 'Copy JSON'}
            </button>
          </div>
          <pre className="p-3 rounded-xl bg-[#0f172a] text-[#a7f3d0] text-[11px] font-mono overflow-auto max-h-[45vh] whitespace-pre-wrap border-2 border-[#334155]">
            {liveJson}
          </pre>
        </div>
      ) : null}
    </div>
  );
}
