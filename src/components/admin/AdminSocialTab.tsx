import React, { useState } from 'react';
import { Megaphone, Pin, PinOff, Send, Trash2 } from 'lucide-react';
import { ChatMessage, MarketListing, ServerAnnouncement } from '../../game/api';
import { PRODUCTS } from '../../game/data';
import {
  BugReport,
  BugStatus,
  SocialPost,
  formatRelativeTime,
  getBugCategoryLabel,
} from '../../game/phoneSocial';
import { AdminLang, adminCopy } from './adminI18n';

export const AdminSocialTab: React.FC<{
  lang: AdminLang;
  serverUnlocked: boolean;
  busy: boolean;
  currentAnnouncement: ServerAnnouncement | null;
  serverChat: ChatMessage[];
  serverMarket: MarketListing[];
  socialPosts: SocialPost[];
  bugReports: BugReport[];
  onBroadcastAnnouncement: (payload: {
    message: string;
    tone: 'info' | 'gold' | 'warn';
    displayMode: 'banner' | 'popup';
    expiresAtMs: number | null;
    clear?: boolean;
  }) => Promise<void>;
  onDeleteSocialPost: (postId: string) => void;
  onTogglePinSocialPost: (postId: string) => void;
  onCreateOfficialPost: (caption: string) => void;
  onDeleteServerChat: (msgId: string) => Promise<void>;
  onDeleteServerMarket: (listingId: string) => Promise<void>;
  onUpdateBugStatus: (reportId: string, status: BugStatus) => void;
  onReplyBugReport: (reportId: string, text: string) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
}> = ({
  lang,
  serverUnlocked,
  busy,
  currentAnnouncement,
  serverChat,
  serverMarket,
  socialPosts,
  bugReports,
  onBroadcastAnnouncement,
  onDeleteSocialPost,
  onTogglePinSocialPost,
  onCreateOfficialPost,
  onDeleteServerChat,
  onDeleteServerMarket,
  onUpdateBugStatus,
  onReplyBugReport,
  onToast,
}) => {
  const t = adminCopy(lang);
  const en = lang === 'en';
  const [annMsg, setAnnMsg] = useState(currentAnnouncement?.message || '');
  const [annTone, setAnnTone] = useState<'info' | 'gold' | 'warn'>(currentAnnouncement?.tone || 'gold');
  const [annMode, setAnnMode] = useState<'banner' | 'popup'>(currentAnnouncement?.displayMode || 'banner');
  const [expirePreset, setExpirePreset] = useState<'never' | '15m' | '1h' | '6h' | '24h'>('1h');
  const [officialDraft, setOfficialDraft] = useState('');
  const [replyDraftMap, setReplyDraftMap] = useState<Record<string, string>>({});

  const computeExpireMs = (): number | null => {
    const now = Date.now();
    if (expirePreset === '15m') return now + 15 * 60_000;
    if (expirePreset === '1h') return now + 60 * 60_000;
    if (expirePreset === '6h') return now + 6 * 60 * 60_000;
    if (expirePreset === '24h') return now + 24 * 60 * 60_000;
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Live Announcement Broadcast */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-slate-700" />
          <h3 className="text-sm font-semibold text-slate-900">{t.announceTitle}</h3>
        </div>
        <textarea
          rows={2}
          maxLength={220}
          data-testid="gm-announcement-input"
          value={annMsg}
          onChange={(e) => setAnnMsg(e.target.value)}
          placeholder={t.announcePlaceholder}
          className="w-full px-3 py-2 rounded-md border border-slate-300 bg-slate-50 focus:bg-white text-xs text-slate-900 resize-none"
        />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={annTone}
            onChange={(e) => setAnnTone(e.target.value as typeof annTone)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium"
          >
            <option value="gold">{en ? 'Event (Gold)' : 'กิจกรรม (ทอง)'}</option>
            <option value="info">{en ? 'Info (Blue)' : 'ข่าวทั่วไป (ฟ้า)'}</option>
            <option value="warn">{en ? 'Urgent (Red)' : 'แจ้งเตือนด่วน (แดง)'}</option>
          </select>
          <select
            value={annMode}
            onChange={(e) => setAnnMode(e.target.value as typeof annMode)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium"
          >
            <option value="banner">{t.displayBanner}</option>
            <option value="popup">{t.displayPopup}</option>
          </select>
          <select
            value={expirePreset}
            onChange={(e) => setExpirePreset(e.target.value as typeof expirePreset)}
            className="px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-xs font-medium"
          >
            <option value="15m">{t.expireLabel}: 15 {en ? 'min' : 'นาที'}</option>
            <option value="1h">{t.expireLabel}: 1 {en ? 'hour' : 'ชม.'}</option>
            <option value="6h">{t.expireLabel}: 6 {en ? 'hours' : 'ชม.'}</option>
            <option value="24h">{t.expireLabel}: 24 {en ? 'hours' : 'ชม.'}</option>
            <option value="never">{t.expireLabel}: {en ? 'Until cleared' : 'จนกว่าจะล้าง'}</option>
          </select>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="gm-announcement-send"
            disabled={busy || !annMsg.trim()}
            onClick={() =>
              onBroadcastAnnouncement({
                message: annMsg.trim(),
                tone: annTone,
                displayMode: annMode,
                expiresAtMs: computeExpireMs(),
              })
            }
            className="px-4 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer disabled:opacity-40"
          >
            {t.broadcastBtn}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setAnnMsg('');
              onBroadcastAnnouncement({
                message: '',
                tone: 'info',
                displayMode: 'banner',
                expiresAtMs: null,
                clear: true,
              });
            }}
            className="px-3 py-1.5 rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium cursor-pointer"
          >
            {t.clearAnnBtn}
          </button>
        </div>
      </section>

      {/* Smartphone Social Feed Moderation */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">{t.socialFeedTitle}</h3>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!officialDraft.trim()) return;
            onCreateOfficialPost(officialDraft.trim());
            setOfficialDraft('');
            onToast(en ? 'Published & pinned official notice' : 'โพสต์และปักหมุดประกาศทางการแล้ว', 'gold');
          }}
          className="flex gap-2"
        >
          <input
            type="text"
            value={officialDraft}
            onChange={(e) => setOfficialDraft(e.target.value)}
            placeholder={t.newOfficialPost}
            className="flex-1 min-w-0 px-3 py-1.5 rounded-md border border-slate-300 bg-slate-50 focus:bg-white text-xs"
          />
          <button
            type="submit"
            disabled={!officialDraft.trim()}
            className="px-3.5 py-1.5 rounded-md bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-40 shrink-0 whitespace-nowrap"
          >
            <Pin className="w-3.5 h-3.5" />
            {en ? 'Post & Pin' : 'โพสต์และปักหมุด'}
          </button>
        </form>

        <div className="divide-y divide-slate-100 border border-slate-200 rounded-md max-h-64 overflow-y-auto farm-scroll">
          {socialPosts.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500">{t.empty}</div>
          ) : (
            socialPosts.map((post) => (
              <div key={post.id} className="p-3 flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="font-semibold text-slate-900">{post.authorName}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">{post.kind}</span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-400">{formatRelativeTime(post.createdAtMs, en)}</span>
                    {post.pinned ? (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="font-medium text-amber-700">{en ? 'Pinned' : 'ปักหมุดแล้ว'}</span>
                      </>
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-700 break-words">
                    {post.caption || post.poll?.question || '-'}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onTogglePinSocialPost(post.id)}
                    aria-label={post.pinned ? t.unpinPost : t.pinPost}
                    className={`px-2 py-1 rounded border text-xs flex items-center gap-1 cursor-pointer ${
                      post.pinned
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {post.pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSocialPost(post.id)}
                    aria-label={t.deletePost}
                    className="px-2 py-1 rounded border border-red-200 bg-white hover:bg-red-50 text-red-700 text-xs cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Bug Report Replies */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
        <h3 className="text-sm font-semibold text-slate-900">
          {t.bugReports} ({bugReports.filter((b) => b.status !== 'resolved').length}/{bugReports.length})
        </h3>
        {bugReports.length === 0 ? (
          <div className="p-4 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
            {en ? 'No player bug reports submitted yet.' : 'ยังไม่มีรายงานบั๊กจากผู้เล่น'}
          </div>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto farm-scroll pr-1">
            {bugReports.map((bug) => (
              <div key={bug.id} className="p-3 rounded-md border border-slate-200 space-y-2 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-slate-700">
                    <span className="font-semibold text-slate-900">{bug.reporterName}</span> ·{' '}
                    <span>{getBugCategoryLabel(bug.category, en)}</span>
                  </div>
                  <select
                    value={bug.status}
                    onChange={(e) => onUpdateBugStatus(bug.id, e.target.value as BugStatus)}
                    className="px-2 py-1 rounded border border-slate-300 bg-white text-[11px]"
                  >
                    <option value="open">Open</option>
                    <option value="in_progress">In Progress</option>
                    <option value="resolved">Resolved</option>
                  </select>
                </div>
                <p className="text-slate-800">{bug.description}</p>
                {bug.replies.map((rep) => (
                  <div key={rep.id} className="px-2.5 py-1 rounded bg-slate-100 text-slate-700 text-[11px]">
                    <strong>{rep.author}:</strong> {rep.text}
                  </div>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const text = (replyDraftMap[bug.id] || '').trim();
                    if (!text) return;
                    onReplyBugReport(bug.id, text);
                    setReplyDraftMap((p) => ({ ...p, [bug.id]: '' }));
                    onToast(en ? 'Reply sent to player' : 'ส่งคำตอบกลับผู้เล่นแล้ว', 'ok');
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    type="text"
                    value={replyDraftMap[bug.id] || ''}
                    onChange={(e) => setReplyDraftMap((p) => ({ ...p, [bug.id]: e.target.value }))}
                    placeholder={en ? 'Reply as Admin...' : 'ตอบกลับในนามผู้ดูแล...'}
                    className="flex-1 min-w-0 px-2.5 py-1 rounded border border-slate-300 text-xs"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1 rounded bg-slate-900 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                    {en ? 'Send' : 'ส่ง'}
                  </button>
                </form>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Server Chat & Market Moderation */}
      {serverUnlocked ? (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-900">{en ? 'Recent Server Chat' : 'แชทเซิร์ฟเวอร์ล่าสุด'}</h3>
            <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto farm-scroll">
              {serverChat.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-500">{t.empty}</div>
              ) : (
                serverChat.map((m) => (
                  <div key={m.id} className="py-2 flex items-start justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-900">{m.displayName}: </span>
                      <span className="text-slate-700 break-words">{m.text}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteServerChat(m.id)}
                      className="text-slate-400 hover:text-red-600 p-0.5 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-900">{en ? 'Global Market Listings' : 'รายการตลาดโลก'}</h3>
            <div className="divide-y divide-slate-100 max-h-52 overflow-y-auto farm-scroll">
              {serverMarket.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-500">{t.empty}</div>
              ) : (
                serverMarket.map((mk) => (
                  <div key={mk.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 truncate text-slate-700">
                      <strong className="text-slate-900">{PRODUCTS[mk.productId]?.name || mk.productId}</strong> ×{mk.qty} · {mk.price} · @{mk.sellerUsername}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteServerMarket(mk.id)}
                      className="text-slate-400 hover:text-red-600 p-0.5 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
};
