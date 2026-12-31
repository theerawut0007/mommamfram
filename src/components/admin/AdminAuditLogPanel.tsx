import React, { useMemo, useState } from 'react';
import { History, Search } from 'lucide-react';
import type { AdminAuditEntry } from '../../game/api';
import type { AdminLang } from './adminI18n';

const ACTION_FILTERS = ['all', 'ban', 'unban', 'grant', 'revoke', 'edit', 'other'] as const;
type ActionFilter = (typeof ACTION_FILTERS)[number];

function getActionBadge(action: string): { label: string; className: string } {
  const a = String(action || '').toLowerCase();
  if (a.includes('unban')) {
    return { label: 'UNBAN', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  }
  if (a.includes('ban')) {
    return { label: 'BAN', className: 'bg-red-100 text-red-800 border-red-200' };
  }
  if (a.includes('revoke') || a.includes('clawback')) {
    return { label: 'REVOKE', className: 'bg-orange-100 text-orange-800 border-orange-200' };
  }
  if (a.includes('grant') || a.includes('gift')) {
    return { label: 'GRANT', className: 'bg-amber-100 text-amber-800 border-amber-200' };
  }
  if (a.includes('wipe')) {
    return { label: 'WIPE', className: 'bg-rose-100 text-rose-800 border-rose-200' };
  }
  if (a.includes('edit') || a.includes('role') || a.includes('credit')) {
    return { label: 'EDIT', className: 'bg-blue-100 text-blue-800 border-blue-200' };
  }
  if (a.includes('mute')) {
    return { label: 'MUTE', className: 'bg-purple-100 text-purple-800 border-purple-200' };
  }
  if (a.includes('kick')) {
    return { label: 'KICK', className: 'bg-slate-200 text-slate-800 border-slate-300' };
  }
  return {
    label: (action || 'EVENT').toUpperCase().slice(0, 14),
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

function matchesFilter(action: string, filter: ActionFilter): boolean {
  if (filter === 'all') return true;
  const a = String(action || '').toLowerCase();
  if (filter === 'unban') return a.includes('unban');
  if (filter === 'ban') return a.includes('ban') && !a.includes('unban');
  if (filter === 'grant') return a.includes('grant') || a.includes('gift');
  if (filter === 'revoke') return a.includes('revoke') || a.includes('clawback');
  if (filter === 'edit') return a.includes('edit') || a.includes('role') || a.includes('credit');
  return !(
    a.includes('ban') ||
    a.includes('grant') ||
    a.includes('gift') ||
    a.includes('revoke') ||
    a.includes('clawback') ||
    a.includes('edit') ||
    a.includes('role') ||
    a.includes('credit')
  );
}

export const AdminAuditLogPanel: React.FC<{
  lang: AdminLang;
  logs: AdminAuditEntry[];
}> = ({ lang, logs }) => {
  const en = lang === 'en';
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<ActionFilter>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (Array.isArray(logs) ? logs : []).filter((entry) => {
      if (!entry || !matchesFilter(entry.action, filter)) return false;
      if (!q) return true;
      return (
        String(entry.actorUsername || '').toLowerCase().includes(q) ||
        String(entry.action || '').toLowerCase().includes(q) ||
        String(entry.target || '').toLowerCase().includes(q) ||
        String(entry.detail || '').toLowerCase().includes(q)
      );
    });
  }, [logs, query, filter]);

  return (
    <section className="space-y-4" data-testid="admin-audit-log-panel">
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-700" />
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                {en ? 'Admin Audit Log' : 'บันทึกประวัติการดำเนินการของแอดมิน (Audit Log)'}
              </h3>
              <p className="text-xs text-slate-500">
                {en
                  ? 'Tracks Ban, Unban, Grant, Revoke, and account edits with timestamps.'
                  : 'บันทึกทุกการแบน ปลดแบน เสกของ ดึงของคืน และแก้ไขบัญชี พร้อมเวลาที่ดำเนินการ'}
              </p>
            </div>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {filtered.length}/{logs.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={en ? 'Search actor, target, or detail...' : 'ค้นหาแอดมิน, ผู้เล่น, หรือรายละเอียด...'}
              className="w-full pl-9 pr-3 py-1.5 rounded-md border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {ACTION_FILTERS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium border cursor-pointer uppercase ${
                  filter === key
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-xs text-slate-500">
          {en ? 'No audit log entries match your filter.' : 'ยังไม่มีบันทึกที่ตรงกับเงื่อนไข'}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-100">
          {filtered.map((entry) => {
            const badge = getActionBadge(entry.action);
            return (
              <div
                key={entry.id}
                className="px-3.5 py-2.5 flex flex-wrap items-start justify-between gap-2 text-xs hover:bg-slate-50"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-bold tracking-wide ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    <span className="font-mono font-semibold text-slate-800">
                      {entry.actorUsername || 'admin'}
                    </span>
                    {entry.target ? (
                      <>
                        <span className="text-slate-400">→</span>
                        <span className="font-mono text-slate-900">@{entry.target}</span>
                      </>
                    ) : null}
                  </div>
                  {entry.detail ? (
                    <div className="text-[11px] text-slate-600 break-words">{entry.detail}</div>
                  ) : null}
                </div>
                <div className="text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                  {new Date(entry.createdAtMs).toLocaleString(en ? 'en-US' : 'th-TH')}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
