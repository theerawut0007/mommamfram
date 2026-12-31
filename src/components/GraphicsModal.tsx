import React, { useState } from 'react';
import {
  Activity,
  Gauge,
  LayoutDashboard,
  Monitor,
  RotateCcw,
  Sparkles,
  Sun,
  Waves,
  X,
} from 'lucide-react';
import {
  FPS_OPTIONS,
  GRAPHICS_PRESET_LIST,
  GraphicsSettings,
  LIGHTING_MODE_OPTIONS,
  PerformanceTelemetry,
  RESOLUTION_OPTIONS,
  SHADOW_OPTIONS,
} from '../game/graphics';
import { Lang } from '../game/i18n';
import { UiLayoutConfig, UiLayoutProfile, UiLayoutStoreState } from '../game/uiLayout';
import { UiLayoutSettingsTab } from './UiLayoutEditor';

interface GraphicsModalProps {
  settings: GraphicsSettings;
  telemetry: PerformanceTelemetry;
  lang?: Lang;
  initialTab?: 'graphics' | 'layout';
  uiLayoutState?: UiLayoutStoreState;
  onUpdateUiLayout?: (next: UiLayoutConfig, activeProfileId?: string) => void;
  onSaveUiLayoutProfile?: (name: string) => void;
  onDeleteUiLayoutProfile?: (profileId: string) => void;
  onApplyUiLayoutProfile?: (profile: UiLayoutProfile) => void;
  onResetUiLayout?: () => void;
  onEnterUiLayoutEdit?: (initialMode?: 'panels' | 'buttons') => void;
  onToast?: (msg: string, tone?: 'ok' | 'warn' | 'gold') => void;
  onChange: (patch: Partial<GraphicsSettings>) => void;
  onReset: () => void;
  onClose: () => void;
  showAdminControls?: boolean;
}

export const GraphicsModal: React.FC<GraphicsModalProps> = ({
  settings,
  telemetry,
  lang = 'th',
  initialTab = 'graphics',
  uiLayoutState,
  onUpdateUiLayout,
  onSaveUiLayoutProfile,
  onDeleteUiLayoutProfile,
  onApplyUiLayoutProfile,
  onResetUiLayout,
  onEnterUiLayoutEdit,
  onToast,
  onChange,
  onReset,
  onClose,
  showAdminControls = false,
}) => {
  const [tab, setTab] = useState<'graphics' | 'layout'>(initialTab);
  const isEn = lang === 'en';
  const fpsPct = Math.min(100, Math.round((telemetry.fps / Math.max(30, settings.fpsCap || 120)) * 100));
  const fpsTone =
    telemetry.fps >= 52
      ? { bar: '#4eab2a', text: 'text-[#245912]', badge: 'bg-[#d9f5c9] border-[#6ca853]' }
      : telemetry.fps >= 28
        ? { bar: '#e8a829', text: 'text-[#7a4b00]', badge: 'bg-[#fff3bf] border-[#d99b1e]' }
        : { bar: '#d9534f', text: 'text-[#7a211d]', badge: 'bg-[#ffe3e3] border-[#d97e79]' };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-2 sm:p-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-[#261609]/55 pointer-events-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="ตั้งค่ากราฟิกและ FPS"
        onClick={(e) => e.stopPropagation()}
        className="wood-panel rounded-2xl w-full max-w-2xl max-h-[86dvh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3 bg-[#ead5ae] border-b-2 border-[#b58453] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#f5b638] border-2 border-[#6b4226] flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-[#3d2614]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#3d2614] leading-tight truncate">
                {tab === 'layout'
                  ? isEn
                    ? 'Custom UI Layout'
                    : 'ตั้งค่า & จัดการเลเอาต์ UI'
                  : isEn
                    ? 'Graphics & FPS Settings'
                    : 'ตั้งค่ากราฟิก & เฟรมเรต (FPS)'}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#6e492c] leading-snug truncate">
                {tab === 'layout'
                  ? isEn
                    ? 'Freely arrange, resize, hide, and save your HUD layout profiles'
                    : 'จัดวาง ปรับขนาด ความโปร่งแสง และบันทึกโปรไฟล์ UI ได้อย่างอิสระ'
                  : isEn
                    ? 'Tune sharpness, realistic lighting, and smoothness for your device'
                    : 'ปรับความคมชัด แสงเงาสมจริง และความลื่นไหลตามอุปกรณ์ของคุณ'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="w-9 h-9 sm:w-8 sm:h-8 shrink-0 rounded-xl bg-[#d9534f] border-2 border-[#6e1f1c] text-white flex items-center justify-center hover:brightness-110 active:translate-y-0.5 cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[3]" />
          </button>
        </div>

        {/* Settings Tab Bar */}
        {uiLayoutState ? (
          <div className="grid grid-cols-2 gap-2 px-3.5 sm:px-4 pt-3 bg-[#f7ebd4] shrink-0">
            <button
              type="button"
              data-testid="settings-tab-graphics"
              onClick={() => setTab('graphics')}
              className={`py-2 px-3 rounded-xl border-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'graphics'
                  ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                  : 'bg-[#fff8ea] border-[#c8a372] text-[#6b472a] hover:bg-[#fae8c3]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
              <span>{isEn ? 'Graphics & FPS' : 'กราฟิก & FPS'}</span>
            </button>
            <button
              type="button"
              data-testid="settings-tab-layout"
              onClick={() => setTab('layout')}
              className={`py-2 px-3 rounded-xl border-2 text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'layout'
                  ? 'bg-[#6bc94a] border-[#2b5c19] text-white'
                  : 'bg-[#fff8ea] border-[#c8a372] text-[#6b472a] hover:bg-[#eef9e6]'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>{isEn ? 'UI Layout' : 'เลเอาต์ UI อิสระ'}</span>
            </button>
          </div>
        ) : null}

        {/* Body */}
        <div className="p-3.5 sm:p-4 overflow-y-auto farm-scroll flex-1 space-y-4 overscroll-contain">
          {tab === 'layout' &&
          uiLayoutState &&
          onUpdateUiLayout &&
          onSaveUiLayoutProfile &&
          onDeleteUiLayoutProfile &&
          onApplyUiLayoutProfile &&
          onResetUiLayout &&
          onEnterUiLayoutEdit ? (
            <UiLayoutSettingsTab
              lang={lang}
              layoutState={uiLayoutState}
              onUpdateConfig={onUpdateUiLayout}
              onSaveProfile={onSaveUiLayoutProfile}
              onDeleteProfile={onDeleteUiLayoutProfile}
              onApplyProfile={onApplyUiLayoutProfile}
              onResetAll={onResetUiLayout}
              onEnterEditMode={onEnterUiLayoutEdit}
              onToast={onToast}
              showAdminControls={showAdminControls}
            />
          ) : (
            <>
          {/* Live Telemetry Readout */}
          <div className="p-3 rounded-xl bg-[#f0e2c6] border-2 border-[#b58955] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5">
              <div className={`px-3 py-1.5 rounded-xl border-2 font-display font-bold tabular-nums text-lg leading-none ${fpsTone.badge} ${fpsTone.text}`}>
                {telemetry.fps} <span className="text-xs font-sans">FPS</span>
              </div>
              <div className="text-xs text-[#5c391b] leading-tight space-y-0.5">
                <div className="font-bold tabular-nums">
                  เวลาต่อเฟรม: {telemetry.frameMs.toFixed(1)} ms
                </div>
                <div className="text-[11px] opacity-85 tabular-nums">
                  ความละเอียดจริง: {telemetry.renderWidth}×{telemetry.renderHeight} ({telemetry.effectiveDpr.toFixed(2)}×)
                </div>
              </div>
            </div>
            <div className="w-full sm:w-36 space-y-1">
              <div className="flex justify-between text-[10px] font-bold text-[#6e492c]">
                <span>ความลื่นไหล</span>
                <span className="tabular-nums">{telemetry.drawCalls} calls</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-[#dfd0b4] border border-[#9e7448] overflow-hidden">
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${fpsPct}%`, backgroundColor: fpsTone.bar }}
                />
              </div>
            </div>
          </div>

          {/* Graphics Presets */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#3d2614]">
              <Monitor className="w-4 h-4 text-[#8c5a2b]" />
              <span>ระดับกราฟิกสำเร็จรูป</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {GRAPHICS_PRESET_LIST.map((preset) => {
                const active = settings.quality === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`gfx-preset-${preset.id}`}
                    onClick={() => onChange({ quality: preset.id })}
                    className={`p-2.5 rounded-xl border-2 text-left cursor-pointer transition-colors flex flex-col gap-1 ${
                      active
                        ? 'bg-[#ffde7a] border-[#6b4226] text-[#3d2614] shadow-inner'
                        : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b] hover:bg-[#fae8c3]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-bold text-xs sm:text-sm leading-none">{preset.label}</span>
                      <span className="text-[9px] font-bold uppercase opacity-70">{preset.enLabel}</span>
                    </div>
                    <p className="text-[10px] leading-snug opacity-85">{preset.desc}</p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* FPS Target */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#3d2614]">
              <Gauge className="w-4 h-4 text-[#2d7a22]" />
              <span>เป้าหมายเฟรมเรต (FPS Limit)</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {FPS_OPTIONS.map((opt) => {
                const active = settings.fpsCap === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    data-testid={`gfx-fps-${opt.value}`}
                    onClick={() => onChange({ fpsCap: opt.value })}
                    className={`py-2 px-1 rounded-xl border-2 text-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#6bc94a] border-[#2b5c19] text-white'
                        : 'bg-[#fff8ea] border-[#c8a372] text-[#4a2e16] hover:bg-[#eef9e6]'
                    }`}
                  >
                    <div className="text-xs sm:text-sm font-display font-bold leading-none tabular-nums">
                      {opt.label}
                    </div>
                    <div className={`text-[9px] font-bold mt-0.5 ${active ? 'text-[#eefce6]' : 'text-[#7a5638]'}`}>
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Resolution Sharpness & Shadows */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <section className="space-y-2">
              <div className="text-xs font-bold text-[#3d2614]">ความคมชัด (Resolution Scale)</div>
              <div className="grid grid-cols-5 gap-1">
                {RESOLUTION_OPTIONS.map((opt) => {
                  const active = settings.resolutionScale === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ resolutionScale: opt.value })}
                      className={`py-1.5 px-1 rounded-xl border-2 text-center cursor-pointer ${
                        active
                          ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                          : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b] hover:bg-[#fae8c3]'
                      }`}
                    >
                      <div className="text-[11px] font-bold tabular-nums leading-none">{opt.label}</div>
                      <div className="text-[9px] opacity-80 mt-0.5 truncate">{opt.tag}</div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-2">
              <div className="text-xs font-bold text-[#3d2614]">คุณภาพเงา (Shadows)</div>
              <div className="grid grid-cols-4 gap-1.5">
                {SHADOW_OPTIONS.map((opt) => {
                  const active = settings.shadowQuality === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onChange({ shadowQuality: opt.value })}
                      className={`py-2 px-1 rounded-xl border-2 text-[11px] font-bold cursor-pointer ${
                        active
                          ? 'bg-[#f5b638] border-[#6b4226] text-[#3d2614]'
                          : 'bg-[#fff8ea] border-[#c8a372] text-[#5c391b] hover:bg-[#fae8c3]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* HDRI Sky & Lighting Mood */}
          <section className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#3d2614]">
              <Sun className="w-4 h-4 text-[#d97706]" />
              <span>บรรยากาศท้องฟ้า &amp; แสง HDRI</span>
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {LIGHTING_MODE_OPTIONS.map((opt) => {
                const active = settings.lightingMode === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    data-testid={`gfx-light-${opt.value}`}
                    onClick={() => onChange({ lightingMode: opt.value })}
                    className={`py-2 px-1 rounded-xl border-2 text-center cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#0284c7] border-[#0c4a6e] text-white'
                        : 'bg-[#fff8ea] border-[#c8a372] text-[#4a2e16] hover:bg-[#e0f2fe]'
                    }`}
                  >
                    <div className="text-[11px] sm:text-xs font-bold leading-tight truncate">
                      {opt.label}
                    </div>
                    <div className={`text-[9px] font-bold mt-0.5 ${active ? 'text-[#e0f2fe]' : 'text-[#7a5638]'}`}>
                      {opt.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Fine-tune Realism Toggles */}
          <section className="space-y-2">
            <div className="text-xs font-bold text-[#3d2614]">เอฟเฟกต์ความสมจริง &amp; ตัวช่วยความลื่นไหล</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <ToggleRow
                icon={<Sparkles className="w-4 h-4 text-[#d97706]" />}
                title="แสงฟุ้งนุ่ม (Bloom Glow)"
                desc="โคมไฟ หน้าต่าง และแสงอาทิตย์เย็นเรืองรอง"
                checked={settings.bloomEnabled}
                onToggle={() => onChange({ bloomEnabled: !settings.bloomEnabled })}
              />
              <ToggleRow
                icon={<Sun className="w-4 h-4 text-[#0284c7]" />}
                title="ท้องฟ้าไล่เฉดและรัศมีแดด"
                desc="Sky Dome สมจริงตามช่วงเวลาและอากาศ"
                checked={settings.atmosphereEnabled}
                onToggle={() => onChange({ atmosphereEnabled: !settings.atmosphereEnabled })}
              />
              <ToggleRow
                icon={<Waves className="w-4 h-4 text-[#0891b2]" />}
                title="ผิวน้ำสะท้อนและระลอกคลื่น"
                desc="คลื่นน้ำไหลและแสงสะท้อนบนบ่อปลา"
                checked={settings.waterReflections}
                onToggle={() => onChange({ waterReflections: !settings.waterReflections })}
              />
              <ToggleRow
                icon={<Activity className="w-4 h-4 text-[#16a34a]" />}
                title="แสดงตัวนับ FPS บนหน้าจอ"
                desc="ดูค่า FPS และ ms แบบเรียลไทม์มุมซ้ายล่าง"
                checked={settings.showFpsCounter}
                onToggle={() => onChange({ showFpsCounter: !settings.showFpsCounter })}
              />
              <ToggleRow
                icon={<Gauge className="w-4 h-4 text-[#9333ea]" />}
                title="ปรับลื่นอัตโนมัติ (Auto Smooth)"
                desc="ลดภาระเอฟเฟกต์อัตโนมัติเมื่อเฟรมตกต่อเนื่อง"
                checked={settings.autoSmoothFps}
                onToggle={() => onChange({ autoSmoothFps: !settings.autoSmoothFps })}
              />
            </div>
          </section>

          {telemetry.isSoftwareGl ? (
            <div className="p-2.5 rounded-xl bg-[#fff3bf] border border-[#d99b1e] text-[11px] font-medium text-[#5c3c00]">
              หมายเหตุ: เบราว์เซอร์นี้กำลังใช้โหมดเรนเดอร์ซอฟต์แวร์ (Software WebGL) จึงปิดเงาและ Bloom อัตโนมัติเพื่อความเสถียร
            </div>
          ) : null}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-[#ead5ae] border-t-2 border-[#b58453] flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={tab === 'layout' && onResetUiLayout ? onResetUiLayout : onReset}
            className="px-3 py-1.5 rounded-xl bg-[#f5e7cb] hover:bg-[#fff8ea] border-2 border-[#b58955] text-xs font-bold text-[#5c391b] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {tab === 'layout'
                ? isEn
                  ? 'Reset Layout'
                  : 'คืนค่าเลเอาต์'
                : isEn
                  ? 'Reset Graphics'
                  : 'คืนค่าเริ่มต้น'}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="green-btn px-5 py-2 rounded-xl text-xs sm:text-sm font-bold text-white cursor-pointer"
          >
            เสร็จสิ้น
          </button>
        </div>
      </div>
    </div>
  );
};

function ToggleRow({
  icon,
  title,
  desc,
  checked,
  onToggle,
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      className={`p-2.5 rounded-xl border-2 flex items-center gap-2.5 text-left cursor-pointer transition-colors ${
        checked
          ? 'bg-[#eef9e6] border-[#6ca853]'
          : 'bg-[#fff8ea] border-[#c8a372] hover:bg-[#fae8c3]'
      }`}
    >
      <div className="w-8 h-8 rounded-lg bg-[#fffdf7] border border-[#d6b990] flex items-center justify-center shrink-0">
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-xs font-bold text-[#3d2614] truncate">{title}</div>
        <div className="text-[10px] text-[#755032] leading-tight truncate">{desc}</div>
      </div>
      <div
        className={`w-10 h-6 rounded-full p-0.5 transition-colors shrink-0 border ${
          checked ? 'bg-[#4eab2a] border-[#2b5c19]' : 'bg-[#d9cbb3] border-[#9c8463]'
        }`}
      >
        <div
          className={`w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </div>
    </button>
  );
}
