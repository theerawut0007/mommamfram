import React, { useEffect, useState } from 'react';
import { Calendar, Clock, Play, Pause, Plus, Sparkles, Trash2 } from 'lucide-react';
import {
  EVENT_PRESETS,
  type LiveEventPreset,
  type LiveServerEvent,
  createLiveEvent,
  deleteLiveEvent,
  loadLiveEvents,
  subscribeLiveEvents,
  toggleLiveEventActive,
} from '../../shared/liveEvents';
import type { AdminLang } from './adminI18n';

function formatEventRemaining(endMs: number, nowMs: number, en: boolean): string {
  const diff = Math.max(0, Math.floor((endMs - nowMs) / 1000));
  if (diff === 0) return en ? 'Ended' : 'จบแล้ว';
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const AdminEventsTab: React.FC<{
  lang: AdminLang;
  onEventsChanged?: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({ lang, onEventsChanged, onToast }) => {
  const en = lang === 'en';
  const [events, setEvents] = useState<LiveServerEvent[]>(() => loadLiveEvents());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const [preset, setPreset] = useState<LiveEventPreset>('double_exp');
  const [titleTh, setTitleTh] = useState(EVENT_PRESETS[0].titleTh);
  const [titleEn, setTitleEn] = useState(EVENT_PRESETS[0].titleEn);
  const [descTh, setDescTh] = useState(EVENT_PRESETS[0].descriptionTh);
  const [descEn, setDescEn] = useState(EVENT_PRESETS[0].descriptionEn);
  const [expMult, setExpMult] = useState(2);
  const [growthMult, setGrowthMult] = useState(1);
  const [boxQuotaMult, setBoxQuotaMult] = useState(1);
  const [landDiscountPct, setLandDiscountPct] = useState(0);
  const [durationMin, setDurationMin] = useState(60);

  useEffect(() => {
    const sync = () => setEvents(loadLiveEvents());
    const unsub = subscribeLiveEvents(sync);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      unsub();
      window.clearInterval(tick);
    };
  }, []);

  const applyPreset = (p: LiveEventPreset) => {
    setPreset(p);
    const tpl = EVENT_PRESETS.find((t) => t.preset === p);
    if (!tpl) return;
    setTitleTh(tpl.titleTh);
    setTitleEn(tpl.titleEn);
    setDescTh(tpl.descriptionTh);
    setDescEn(tpl.descriptionEn);
    setExpMult(tpl.expMultiplier);
    setGrowthMult(tpl.growthSpeedMultiplier);
    setBoxQuotaMult(tpl.mysteryBoxQuotaMultiplier);
    setLandDiscountPct(tpl.landDiscountPct);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const now = Date.now();
    createLiveEvent({
      preset,
      titleTh,
      titleEn,
      descriptionTh: descTh,
      descriptionEn: descEn,
      expMultiplier: expMult,
      growthSpeedMultiplier: growthMult,
      mysteryBoxQuotaMultiplier: boxQuotaMult,
      landDiscountPct,
      startAtMs: now,
      endAtMs: now + Math.max(1, durationMin) * 60_000,
      active: true,
    });
    setEvents(loadLiveEvents());
    onEventsChanged?.();
    onToast(
      en ? `Live event "${titleEn}" started!` : `เปิดกิจกรรม "${titleTh}" แล้ว!`,
      'gold'
    );
  };

  return (
    <div className="space-y-5">
      {/* Quick Presets & Creator Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white border border-slate-200 rounded-lg p-4 space-y-4"
      >
        <div>
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-600" />
            {en ? 'Create Live Server Event' : 'สร้างและเปิดใช้งานกิจกรรมเซิร์ฟเวอร์สด'}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {en
              ? 'Active events automatically apply real-time gameplay buffs and show a live banner on players’ HUD.'
              : 'กิจกรรมที่เปิดใช้งานจะเพิ่มบัฟให้ผู้เล่นทันทีแบบเรียลไทม์พร้อมแสดงแถบกิจกรรมบนหน้าจอ'}
          </p>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {EVENT_PRESETS.map((tpl) => {
            const active = preset === tpl.preset;
            return (
              <button
                key={tpl.preset}
                type="button"
                onClick={() => applyPreset(tpl.preset)}
                className={`p-2.5 rounded-md border text-left text-xs cursor-pointer transition ${
                  active
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <div className="font-semibold truncate">{en ? tpl.titleEn : tpl.titleTh}</div>
                <div className={`text-[10px] mt-0.5 truncate ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                  {en ? tpl.descriptionEn : tpl.descriptionTh}
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs space-y-1">
            <span className="font-medium text-slate-700">{en ? 'Event Title (TH)' : 'ชื่อกิจกรรม (ภาษาไทย)'}</span>
            <input
              type="text"
              value={titleTh}
              onChange={(e) => setTitleTh(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </label>
          <label className="text-xs space-y-1">
            <span className="font-medium text-slate-700">{en ? 'Event Title (EN)' : 'ชื่อกิจกรรม (English)'}</span>
            <input
              type="text"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 text-xs"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs">
          <label className="space-y-1">
            <span className="font-medium text-slate-600">{en ? 'EXP ×' : 'คูณ EXP'}</span>
            <input
              type="number"
              min={1}
              max={10}
              step={0.5}
              value={expMult}
              onChange={(e) => setExpMult(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-2 py-1.5 rounded-md border border-slate-300 tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-600">{en ? 'Growth ×' : 'โตไว ×'}</span>
            <input
              type="number"
              min={1}
              max={10}
              step={0.5}
              value={growthMult}
              onChange={(e) => setGrowthMult(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-2 py-1.5 rounded-md border border-slate-300 tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-600">{en ? 'Box Quota ×' : 'กล่องแดง ×'}</span>
            <input
              type="number"
              min={1}
              max={5}
              step={1}
              value={boxQuotaMult}
              onChange={(e) => setBoxQuotaMult(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-2 py-1.5 rounded-md border border-slate-300 tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-600">{en ? 'Land Disc %' : 'ลดขยายที่ %'}</span>
            <input
              type="number"
              min={0}
              max={80}
              step={5}
              value={landDiscountPct}
              onChange={(e) => setLandDiscountPct(Math.max(0, Math.min(80, Number(e.target.value) || 0)))}
              className="w-full px-2 py-1.5 rounded-md border border-slate-300 tabular-nums"
            />
          </label>
          <label className="space-y-1">
            <span className="font-medium text-slate-600">{en ? 'Duration (min)' : 'ระยะเวลา (นาที)'}</span>
            <input
              type="number"
              min={5}
              max={10080}
              value={durationMin}
              onChange={(e) => setDurationMin(Math.max(5, Number(e.target.value) || 60))}
              className="w-full px-2 py-1.5 rounded-md border border-slate-300 tabular-nums"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {[15, 60, 360, 1440].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setDurationMin(m)}
                className="px-2 py-1 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium cursor-pointer"
              >
                {m < 60 ? `${m}m` : `${m / 60}h`}
              </button>
            ))}
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {en ? 'Launch Event Now' : 'เปิดกิจกรรมทันที'}
          </button>
        </div>
      </form>

      {/* Active & Scheduled Events List */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-slate-700" />
            {en ? `Scheduled & Live Events (${events.length})` : `รายการกิจกรรมทั้งหมด (${events.length})`}
          </h3>
        </div>

        {events.length === 0 ? (
          <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
            {en ? 'No live events created yet.' : 'ยังไม่มีกิจกรรมที่สร้างไว้'}
          </div>
        ) : (
          <div className="space-y-2">
            {events.map((ev) => {
              const expired = nowMs > ev.endAtMs;
              const live = ev.active && !expired && nowMs >= ev.startAtMs;
              return (
                <div
                  key={ev.id}
                  className={`p-3 rounded-lg border flex flex-wrap items-center justify-between gap-3 ${
                    live ? 'bg-emerald-50/70 border-emerald-300' : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          live
                            ? 'bg-emerald-600 text-white'
                            : expired
                              ? 'bg-slate-300 text-slate-700'
                              : 'bg-amber-200 text-amber-900'
                        }`}
                      >
                        {live ? (en ? 'LIVE' : 'กำลังจัด') : expired ? (en ? 'ENDED' : 'จบแล้ว') : en ? 'PAUSED' : 'พักไว้'}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 truncate">
                        {en ? ev.titleEn : ev.titleTh}
                      </span>
                      <span className="flex items-center gap-1 text-[11px] font-mono text-slate-600 tabular-nums">
                        <Clock className="w-3 h-3" />
                        {formatEventRemaining(ev.endAtMs, nowMs, en)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 flex flex-wrap gap-2">
                      {ev.expMultiplier > 1 ? <span>EXP ×{ev.expMultiplier}</span> : null}
                      {ev.growthSpeedMultiplier > 1 ? <span>{en ? 'Growth' : 'โตไว'} ×{ev.growthSpeedMultiplier}</span> : null}
                      {ev.mysteryBoxQuotaMultiplier > 1 ? <span>{en ? 'Mystery Box' : 'กล่องแดง'} ×{ev.mysteryBoxQuotaMultiplier}</span> : null}
                      {ev.landDiscountPct > 0 ? <span>{en ? 'Land' : 'ขยายพื้นที่'} -{ev.landDiscountPct}%</span> : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {!expired ? (
                      <button
                        type="button"
                        onClick={() => {
                          toggleLiveEventActive(ev.id, !ev.active);
                          setEvents(loadLiveEvents());
                          onEventsChanged?.();
                        }}
                        className={`px-2.5 py-1.5 rounded-md text-xs font-medium flex items-center gap-1 border cursor-pointer ${
                          ev.active
                            ? 'bg-amber-100 border-amber-300 text-amber-900'
                            : 'bg-emerald-600 border-emerald-700 text-white'
                        }`}
                      >
                        {ev.active ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                        {ev.active ? (en ? 'Pause' : 'พัก') : en ? 'Resume' : 'เปิดต่อ'}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        deleteLiveEvent(ev.id);
                        setEvents(loadLiveEvents());
                        onEventsChanged?.();
                      }}
                      className="px-2.5 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-medium flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      {en ? 'Delete' : 'ลบ'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
