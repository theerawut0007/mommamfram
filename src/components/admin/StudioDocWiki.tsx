import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  FileCode2,
  Gauge,
  HelpCircle,
  Layers,
  Ruler,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import {
  computeExternalModelFit,
  FOOTPRINT_SCALE_PRESETS,
  MODEL_ACCEPT_ATTRIBUTE,
  STUDIO_DEFAULT_FIT_MARGIN,
  STUDIO_MAX_MODEL_FILE_MB,
  STUDIO_MODEL_TILE_SIZE,
  STUDIO_TRI_BUDGET,
  STUDIO_WORLD_GRID_H,
  STUDIO_WORLD_GRID_W,
  SUPPORTED_MODEL_FORMATS,
  UNSUPPORTED_NATIVE_FORMATS,
} from '../../shared/studioModelSpecs';
import { AdminLang } from './adminI18n';

type WikiSectionId =
  | 'overview'
  | 'scale'
  | 'formats'
  | 'blender'
  | 'materials'
  | 'faq';

export interface StudioDocWikiProps {
  lang: AdminLang;
  onTriggerModelImport: () => void;
  onCreateNewFromModel?: (files: FileList) => void;
  onCopyText: (key: string, text: string, label: string) => void;
  copiedKey: string | null;
}

const BLENDER_HELPER_SCRIPT = `# Sunnyvale Farm 3D — Blender Prep & Export (.glb)
# Paste into Blender Scripting tab and run with target mesh selected.
import bpy

obj = bpy.context.active_object
if obj is None:
    raise RuntimeError("Select your model first!")

# 1) Apply Rotation & Scale (never distort in game)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

# 2) Move Origin to bottom-center of bounding box (Y=0 floor in game)
bbox = [obj.matrix_world @ v for v in obj.bound_box]
min_z = min(v.z for v in bbox)
cx = (min(v.x for v in bbox) + max(v.x for v in bbox)) * 0.5
cy = (min(v.y for v in bbox) + max(v.y for v in bbox)) * 0.5
bpy.context.scene.cursor.location = (cx, cy, min_z)
bpy.ops.object.origin_set(type='ORIGIN_CURSOR', center='MEDIAN')
obj.location = (0.0, 0.0, 0.0)

# 3) Export single-file GLB with Y-up conversion
bpy.ops.export_scene.gltf(
    filepath=bpy.path.abspath("//farm_model.glb"),
    export_format='GLB',
    use_selection=True,
    export_yup=True,
    export_apply=True,
    export_materials='EXPORT',
    export_image_format='AUTO',
)
print("Exported farm_model.glb ready for Sunnyvale Studio!")`;

const FAQ_ITEMS: Array<{
  id: string;
  qTh: string;
  qEn: string;
  aTh: string;
  aEn: string;
}> = [
  {
    id: 'faq_blend',
    qTh: 'อัปโหลดไฟล์ .blend จาก Blender โดยตรงได้ไหม?',
    qEn: 'Can I upload a native .blend file directly?',
    aTh: 'เบราว์เซอร์ไม่สามารถอ่านไฟล์โปรเจกต์ .blend โดยตรงได้ เพราะมี Modifier และ Shader Node เฉพาะของ Blender ให้ไปที่ File → Export → glTF 2.0 (.glb) (แนะนำอันดับ 1) แล้วค่อยนำเข้า Studio ครับ ระบบจะรักษาสี พื้นผิว สเกล และแกนให้ตรงที่สุด',
    aEn: 'Browsers cannot parse native .blend files directly. Export from Blender using File → Export → glTF 2.0 (.glb) (recommended) and import that file into Studio.',
  },
  {
    id: 'faq_float',
    qTh: 'ทำไมโมเดลลอยเหนือพื้นหรือจมลงใต้หญ้า?',
    qEn: 'Why is my model floating above or sinking into the ground?',
    aTh: 'เกิดจากจุด Origin/Pivot ไม่ได้อยู่ที่กึ่งกลางด้านล่างสุดของโมเดล ใน Studio เปิดตัวเลือก "จัดขนาดและวางพื้นอัตโนมัติ (Auto-Fit & Ground)" ไว้ ระบบจะคำนวณ Box3 และขยับฐานลงแตะ Y = 0 ให้อัตโนมัติ หรือใช้สคริปต์ Blender ด้านบนจัด Origin ก่อนส่งออก',
    aEn: 'The model origin is not at bottom-center. Keep "Auto-Fit & Ground" enabled on import so Studio aligns min-Y directly to Y = 0, or run the Blender helper script before exporting.',
  },
  {
    id: 'faq_zup',
    qTh: 'โมเดลนำเข้ามาแล้วนอนตะแคง แก้ยังไง?',
    qEn: 'My imported model is lying sideways. How do I fix it?',
    aTh: 'โปรแกรมอย่าง Blender (ตอนส่งออก STL/3DS) หรือ CAD ใช้แกน Z ชี้ขึ้น (Z-Up) แต่เกม Three.js ใช้แกน Y ชี้ขึ้น (Y-Up) กดติ๊กตัวเลือก "หมุนแกน Z-Up → Y-Up (-90° X)" ในแผงนำเข้า หรือตั้ง +Y Up ตอน Export จาก Blender ครับ',
    aEn: 'Blender STL/3DS and CAD tools often export Z-up while the game uses Y-up. Toggle "Convert Z-Up → Y-Up (-90° X)" in the importer panel, or export with +Y Up enabled.',
  },
  {
    id: 'faq_scale',
    qTh: 'ขนาดใน Blender ควรตั้งกี่เมตรถึงจะพอดีกับ 1 ช่องในฟาร์ม?',
    qEn: 'How many meters in Blender match 1 farm tile?',
    aTh: `1 ช่องในโลกเกม (TILE_SIZE) มีขนาดจริง ${STUDIO_MODEL_TILE_SIZE} × ${STUDIO_MODEL_TILE_SIZE} เมตร แนะนำทำโมเดลขนาดปลอดภัยที่ 88% คือ 0.90–1.23 เมตรต่อช่อง เพื่อไม่ให้ชนรั้วหรือโมเดลข้างเคียง แต่ถ้าเผลอปั้นเป็นเซนติเมตร/มิลลิเมตร ระบบ Auto-Fit จะย่อ/ขยายสัดส่วนเดิมให้พอดีโดยไม่บิดเบี้ยวครับ`,
    aEn: `One game tile (TILE_SIZE) is ${STUDIO_MODEL_TILE_SIZE} × ${STUDIO_MODEL_TILE_SIZE} meters. Target 88% safe bounds (~0.90–1.23 m for 1×1). Even if exported in cm/mm, Auto-Fit scales uniformly without distortion.`,
  },
  {
    id: 'faq_color',
    qTh: 'นำเข้าไฟล์ .obj / .stl แล้วทำไมเป็นสีขาวเรียบไม่มีลาย?',
    qEn: 'Why is my .obj or .stl model solid white/gray?',
    aTh: 'ไฟล์ .stl เก็บเฉพาะรูปทรงไม่มีสี ส่วน .obj ต้องอัปโหลดคู่กับไฟล์ .mtl ที่ส่งออกมาด้วยกัน (เลือกทั้ง 2 ไฟล์พร้อมกันตอนอัปโหลด) หรือเปิดใช้ตัวเลือก "ย้อมสีทับ (Tint Color)" ในหน้า Studio ถ้าต้องการสีครบทุกพื้นผิว PBR แนะนำใช้ .glb ครับ',
    aEn: '.stl stores geometry only. For .obj, select both the .obj and .mtl files together when uploading, or apply a Custom Tint in Studio. For full PBR textures, use .glb.',
  },
  {
    id: 'faq_lag',
    qTh: 'ทำยังไงให้โมเดลที่วางหลายชิ้นในฟาร์มไม่ทำให้มือถือกระตุก?',
    qEn: 'How do I keep custom models smooth on mobile devices?',
    aTh: `คุมจำนวนโพลีกอนของตกแต่ง 1×1 ไม่เกิน ${STUDIO_TRI_BUDGET.propGood.toLocaleString()} tris อาคาร 2×2 ไม่เกิน ${STUDIO_TRI_BUDGET.buildingGood.toLocaleString()} tris รวมชิ้นส่วนย่อย (Ctrl+J) ใน Blender และใช้รูป Texture ขนาด 512×512 หรือ 1024×1024 px เท่านั้นครับ`,
    aEn: `Target <= ${STUDIO_TRI_BUDGET.propGood.toLocaleString()} tris for 1×1 props and <= ${STUDIO_TRI_BUDGET.buildingGood.toLocaleString()} tris for 2×2 buildings. Join static meshes (Ctrl+J) and cap textures at 512–1024 px.`,
  },
];

export const StudioDocWiki: React.FC<StudioDocWikiProps> = ({
  lang,
  onTriggerModelImport,
  onCreateNewFromModel,
  onCopyText,
  copiedKey,
}) => {
  const en = lang === 'en';
  const [section, setSection] = useState<WikiSectionId>('overview');
  const [search, setSearch] = useState('');
  const [openFaq, setOpenFaq] = useState<string>('faq_blend');
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  // Interactive scale calculator state
  const [calcFpW, setCalcFpW] = useState(1);
  const [calcFpD, setCalcFpD] = useState(1);
  const [calcModelW, setCalcModelW] = useState(2.4);
  const [calcModelD, setCalcModelD] = useState(1.8);
  const [calcModelH, setCalcModelH] = useState(3.2);

  const calcResult = useMemo(
    () =>
      computeExternalModelFit(
        [-calcModelW / 2, 0, -calcModelD / 2],
        [Math.max(0.01, calcModelW), Math.max(0.01, calcModelH), Math.max(0.01, calcModelD)],
        [calcFpW, calcFpD],
        { margin: STUDIO_DEFAULT_FIT_MARGIN, autoFit: true, useTileScale: true }
      ),
    [calcModelW, calcModelD, calcModelH, calcFpW, calcFpD]
  );

  const sections: Array<{
    id: WikiSectionId;
    labelTh: string;
    labelEn: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'overview', labelTh: 'ภาพรวม & ขั้นตอน', labelEn: 'Overview & Flow', icon: BookOpen },
    { id: 'scale', labelTh: 'ขนาด & สเกลเกม', labelEn: 'Scale & Grid Spec', icon: Ruler },
    { id: 'formats', labelTh: 'ฟอร์แมตที่รองรับ', labelEn: 'Supported Formats', icon: Layers },
    { id: 'blender', labelTh: 'คู่มือ Blender', labelEn: 'Blender Guide', icon: FileCode2 },
    { id: 'materials', labelTh: 'วัสดุ & ประสิทธิภาพ', labelEn: 'Materials & Budget', icon: Gauge },
    { id: 'faq', labelTh: 'แก้ปัญหา / FAQ', labelEn: 'Troubleshooting', icon: HelpCircle },
  ];

  const q = search.trim().toLowerCase();
  const filteredFormats = useMemo(() => {
    if (!q) return SUPPORTED_MODEL_FORMATS;
    return SUPPORTED_MODEL_FORMATS.filter(
      (f) =>
        f.ext.toLowerCase().includes(q) ||
        f.label.toLowerCase().includes(q) ||
        f.summaryTh.toLowerCase().includes(q) ||
        f.summaryEn.toLowerCase().includes(q)
    );
  }, [q]);

  const filteredFaqs = useMemo(() => {
    if (!q) return FAQ_ITEMS;
    return FAQ_ITEMS.filter(
      (f) =>
        f.qTh.toLowerCase().includes(q) ||
        f.qEn.toLowerCase().includes(q) ||
        f.aTh.toLowerCase().includes(q) ||
        f.aEn.toLowerCase().includes(q)
    );
  }, [q]);

  const svgViewW = 240;
  const svgViewH = 156;
  const tilePx = Math.min(34, Math.floor(110 / Math.max(calcFpW, calcFpD)));
  const gridPxW = calcFpW * tilePx;
  const gridPxD = calcFpD * tilePx;
  const originX = (svgViewW - gridPxW) / 2;
  const originY = (svgViewH - gridPxD) / 2;
  const modelPxW = (calcResult.fittedSize[0] / STUDIO_MODEL_TILE_SIZE) * tilePx;
  const modelPxD = (calcResult.fittedSize[2] / STUDIO_MODEL_TILE_SIZE) * tilePx;
  const safePxW = gridPxW * STUDIO_DEFAULT_FIT_MARGIN;
  const safePxD = gridPxD * STUDIO_DEFAULT_FIT_MARGIN;

  return (
    <div className="space-y-3" data-testid="studio-doc-wiki">
      {/* Wiki Header Banner */}
      <div className="bg-slate-900 text-white rounded-lg p-3.5 border border-slate-800 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
            <h3 className="text-sm font-bold">
              {en ? 'Sunnyvale Studio Doc Wiki' : 'คู่มือกลาง Studio Doc Wiki'}
            </h3>
            <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[10px] font-semibold">
              {SUPPORTED_MODEL_FORMATS.length} {en ? 'Formats' : 'ฟอร์แมต'}
            </span>
          </div>
          <p className="text-[11px] text-slate-300">
            {en
              ? `Exact 3D specs for the live farm (TILE_SIZE = ${STUDIO_MODEL_TILE_SIZE}m, Y-Up, Bottom-Center pivot, Auto-Fit).`
              : `ข้อกำหนดจริงของเกมฟาร์ม (1 ช่อง = ${STUDIO_MODEL_TILE_SIZE}m · แกน Y-Up · จุดหมุนฐานกลาง · ปรับสเกลอัตโนมัติไม่เพี้ยน)`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={en ? 'Search wiki / format...' : 'ค้นหาคู่มือ / ฟอร์แมต...'}
              className="pl-7 pr-2.5 py-1.5 rounded-md bg-slate-800 border border-slate-700 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-amber-400 w-44 sm:w-52"
            />
          </div>
          <button
            type="button"
            onClick={onTriggerModelImport}
            data-testid="wiki-import-model-btn"
            className="px-3 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            {en ? 'Import 3D Model' : 'นำเข้าโมเดล 3D'}
          </button>
        </div>
      </div>

      {/* Section Tabs + Dropzone */}
      <div className="grid grid-cols-1 lg:grid-cols-[210px_minmax(0,1fr)] gap-3 items-start">
        {/* Left Navigation */}
        <div className="bg-white border border-slate-200 rounded-lg p-2 space-y-1 lg:sticky lg:top-2">
          {sections.map((s) => {
            const Icon = s.icon;
            const active = section === s.id;
            return (
              <button
                key={s.id}
                type="button"
                data-testid={`wiki-section-${s.id}`}
                onClick={() => setSection(s.id)}
                className={`w-full px-2.5 py-2 rounded-md text-xs font-medium flex items-center gap-2 cursor-pointer transition-colors text-left ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{en ? s.labelEn : s.labelTh}</span>
              </button>
            );
          })}

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              if (e.dataTransfer.files?.length && onCreateNewFromModel) {
                onCreateNewFromModel(e.dataTransfer.files);
              }
            }}
            onClick={onTriggerModelImport}
            className={`mt-2 p-2.5 rounded-md border-2 border-dashed text-center cursor-pointer transition-colors ${
              isDraggingFile
                ? 'border-amber-500 bg-amber-50 text-amber-900'
                : 'border-slate-300 bg-slate-50 hover:border-slate-400 text-slate-600'
            }`}
          >
            <Upload className="w-4 h-4 mx-auto mb-1 text-slate-500" />
            <div className="text-[11px] font-semibold">
              {en ? 'Drop 3D File Here' : 'ลากไฟล์โมเดลวางที่นี่'}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5 leading-tight">
              .glb .gltf .fbx .obj .stl .dae .ply .3mf .3ds .usdz
            </div>
          </div>

          <div className="pt-2 mt-1 border-t border-slate-100 text-[10px] text-slate-500 space-y-1 px-1">
            <div className="flex justify-between">
              <span>{en ? 'Map Grid' : 'ขนาดแมป'}</span>
              <span className="font-mono font-semibold text-slate-700">
                {STUDIO_WORLD_GRID_W}×{STUDIO_WORLD_GRID_H}
              </span>
            </div>
            <div className="flex justify-between">
              <span>TILE_SIZE</span>
              <span className="font-mono font-semibold text-slate-700">
                {STUDIO_MODEL_TILE_SIZE} m
              </span>
            </div>
            <div className="flex justify-between">
              <span>{en ? 'Safe Margin' : 'ขอบปลอดภัย'}</span>
              <span className="font-mono font-semibold text-slate-700">
                {Math.round(STUDIO_DEFAULT_FIT_MARGIN * 100)}%
              </span>
            </div>
            <div className="flex justify-between">
              <span>{en ? 'Max File' : 'ขนาดไฟล์สูงสุด'}</span>
              <span className="font-mono font-semibold text-slate-700">
                {STUDIO_MAX_MODEL_FILE_MB} MB
              </span>
            </div>
          </div>
        </div>

        {/* Right Content Area */}
        <div className="space-y-3 min-w-0">
          {/* OVERVIEW */}
          {(section === 'overview' || (q && filteredFormats.length === 0 && filteredFaqs.length === 0)) && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  {en
                    ? 'Quick Start: 5 Steps to Add a New 3D Model'
                    : 'เริ่มต้นใช้งาน: 5 ขั้นตอนเพิ่มโมเดลใหม่เข้าเกม'}
                </h4>
                <p className="text-xs text-slate-600 mt-1">
                  {en
                    ? 'You can either sculpt inside Studio using primitives OR import external models exported from Blender, Maya, 3ds Max, SketchUp, ZBrush, or CAD.'
                    : 'สามารถปั้นด้วยชิ้นส่วนใน Studio โดยตรง หรือนำเข้าไฟล์โมเดล 3D ที่สร้างจาก Blender, Maya, 3ds Max, SketchUp, ZBrush หรือโปรแกรม CAD ได้ทันที'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                {[
                  {
                    step: '1',
                    titleTh: 'ปั้นและเตรียมใน Blender',
                    titleEn: 'Prep in Blender',
                    descTh: 'Apply Scale/Rotation (Ctrl+A) และวางฐานแตะแกน Z=0 / Y=0',
                    descEn: 'Apply Scale/Rotation (Ctrl+A) and place bottom at origin.',
                  },
                  {
                    step: '2',
                    titleTh: 'Export เป็น .glb',
                    titleEn: 'Export .glb',
                    descTh: 'เลือก .glb (แนะนำสุด) หรือ .fbx / .obj+.mtl / .dae / .stl / .ply',
                    descEn: 'Export .glb (best) or .fbx / .obj+.mtl / .dae / .stl.',
                  },
                  {
                    step: '3',
                    titleTh: 'นำเข้าใน Studio',
                    titleEn: 'Import to Studio',
                    descTh: 'กด "นำเข้าโมเดล 3D" ระบบAuto-Fit ลงช่อง + วางพื้น Y=0 ให้',
                    descEn: 'Click Import — auto-centers, grounds Y=0, and fits tile size.',
                  },
                  {
                    step: '4',
                    titleTh: 'ตรวจสุขภาพ & ตั้งราคา',
                    titleEn: 'Check & Price',
                    descTh: 'ดูจำนวน Tris เลือกขนาดช่อง ตั้งชื่อ ราคา หมวดร้านค้า',
                    descEn: 'Verify polycount, footprint, price, currency, and shop tab.',
                  },
                  {
                    step: '5',
                    titleTh: 'วางเทสในฟาร์ม & ขาย',
                    titleEn: 'Test & Publish',
                    descTh: 'กดบันทึกและเผยแพร่ → โผล่ในร้านค้าเกมและวางบนแมปจริงทันที',
                    descEn: 'Save & publish to appear live in the farm shop immediately.',
                  },
                ].map((item) => (
                  <div
                    key={item.step}
                    className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 flex flex-col gap-1"
                  >
                    <div className="w-5 h-5 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center">
                      {item.step}
                    </div>
                    <div className="text-xs font-bold text-slate-900 leading-tight">
                      {en ? item.titleEn : item.titleTh}
                    </div>
                    <div className="text-[11px] text-slate-600 leading-snug">
                      {en ? item.descEn : item.descTh}
                    </div>
                  </div>
                ))}
              </div>

              {/* Core Engine Rules Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <div className="p-2.5 rounded-lg border border-blue-200 bg-blue-50">
                  <div className="text-[10px] font-semibold text-blue-700 uppercase">
                    {en ? 'Coordinate Axis' : 'ระบบแกนพิกัด'}
                  </div>
                  <div className="text-sm font-bold text-blue-950 mt-0.5">Y-Up · +Z Front</div>
                  <div className="text-[10px] text-blue-800 mt-0.5">
                    {en ? 'Right-Handed (Three.js)' : 'มือขวา (Blender STL แปลงให้)'}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg border border-emerald-200 bg-emerald-50">
                  <div className="text-[10px] font-semibold text-emerald-700 uppercase">
                    {en ? '1 Tile World Size' : 'ขนาด 1 ช่องเกมจริง'}
                  </div>
                  <div className="text-sm font-bold text-emerald-950 mt-0.5">
                    {STUDIO_MODEL_TILE_SIZE} × {STUDIO_MODEL_TILE_SIZE} m
                  </div>
                  <div className="text-[10px] text-emerald-800 mt-0.5">
                    {en ? 'Safe fit: 0.90–1.23 m' : 'พื้นที่วางพอดี: 0.90–1.23 m'}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg border border-amber-200 bg-amber-50">
                  <div className="text-[10px] font-semibold text-amber-700 uppercase">
                    {en ? 'Pivot / Origin' : 'จุดหมุน / จุดอ้างอิง'}
                  </div>
                  <div className="text-sm font-bold text-amber-950 mt-0.5">(0, 0, 0) Bottom</div>
                  <div className="text-[10px] text-amber-800 mt-0.5">
                    {en ? 'Center XZ, Min-Y = 0' : 'กึ่งกลาง XZ · ฐานแตะพื้น Y=0'}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg border border-violet-200 bg-violet-50">
                  <div className="text-[10px] font-semibold text-violet-700 uppercase">
                    {en ? 'Best Format' : 'ฟอร์แมตแนะนำอันดับ 1'}
                  </div>
                  <div className="text-sm font-bold text-violet-950 mt-0.5">glTF Binary (.glb)</div>
                  <div className="text-[10px] text-violet-800 mt-0.5">
                    {en ? 'Single file · PBR · Light' : 'ไฟล์เดียวครบ · PBR · โหลดไว'}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 flex items-start gap-2.5">
                <Box className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-slate-900">
                    {en
                      ? 'Note about Primitive Studio vs External Models'
                      : 'ข้อแตกต่างระหว่างการปั้นใน Studio กับการนำเข้าไฟล์โมเดล'}
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600">
                    {en
                      ? 'Primitive models are stored directly as lightweight JSON so every piece is editable in the Outliner. Imported files (.glb/.fbx/.obj/.stl/etc.) are saved in browser IndexedDB (supports up to 25 MB per model) so they persist cleanly across refreshes without hitting localStorage limits.'
                      : 'โมเดลที่ปั้นจากชิ้นส่วนใน Studio จะเก็บเป็น JSON ขนาดเล็กเพื่อแก้ไขทีละชิ้นได้ ส่วนไฟล์โมเดลที่นำเข้า (.glb/.fbx/.obj/.stl ฯลฯ) จะถูกเก็บในฐานข้อมูล IndexedDB ของเบราว์เซอร์ (รองรับสูงสุด 25 MB/ไฟล์) เพื่อให้ไม่เต็มพื้นที่ localStorage และแสดงในฟาร์มจริงได้ต่อเนื่อง'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SCALE & COORDINATES */}
          {(section === 'scale' || (q && /scale|size|tile|สเกล|ขนาด|ช่อง/.test(q))) && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Ruler className="w-4 h-4 text-emerald-600" />
                  {en
                    ? 'Game Footprint & Scale Reference (No Distortion)'
                    : 'ตารางขนาดช่องและสเกลเกมจริง (วางพอดีไม่เพี้ยน)'}
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  {en
                    ? `1 Grid Tile = ${STUDIO_MODEL_TILE_SIZE} m in the 3D farm. Keep models within ${Math.round(STUDIO_DEFAULT_FIT_MARGIN * 100)}% of the tile width/depth for natural spacing.`
                    : `ในโลกเกม 3D จริง 1 ช่องกริด = ${STUDIO_MODEL_TILE_SIZE} × ${STUDIO_MODEL_TILE_SIZE} เมตร แนะนำออกแบบขนาดภายใน ${Math.round(STUDIO_DEFAULT_FIT_MARGIN * 100)}% เพื่อไม่ให้ล้ำเส้นหรือเบียดโมเดลข้างเคียง`}
                </p>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">{en ? 'Footprint' : 'ขนาดช่อง'}</th>
                      <th className="px-3 py-2 text-left font-semibold">{en ? 'World Size (1.4m/tile)' : 'พื้นที่จริงในเกม'}</th>
                      <th className="px-3 py-2 text-left font-semibold">{en ? 'Safe Model XZ (88%)' : 'ขนาดโมเดลพอดี (88%)'}</th>
                      <th className="px-3 py-2 text-left font-semibold">{en ? 'Rec. Height (Y)' : 'ความสูงแนะนำ'}</th>
                      <th className="px-3 py-2 text-left font-semibold">{en ? 'In-Game Examples' : 'ตัวอย่างในเกม'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {FOOTPRINT_SCALE_PRESETS.map((row) => (
                      <tr key={row.label} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-bold text-slate-900 whitespace-nowrap">{row.label}</td>
                        <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">{row.worldMeters}</td>
                        <td className="px-3 py-2 font-mono text-emerald-700 font-semibold whitespace-nowrap">
                          {row.safeModelMeters}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                          {row.recommendedHeight}
                        </td>
                        <td className="px-3 py-2 text-slate-600">{en ? row.examplesEn : row.examplesTh}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Interactive Scale Calculator */}
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5 grid grid-cols-1 md:grid-cols-[1fr_240px] gap-4 items-center">
                <div className="space-y-2.5">
                  <div className="text-xs font-bold text-emerald-950">
                    {en
                      ? 'Interactive Blender → Game Scale Calculator'
                      : 'เครื่องคำนวณสเกลจาก Blender → เกมจริง'}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <label className="text-[10px] font-semibold text-slate-700 space-y-1">
                      <span>{en ? 'Tile W' : 'ช่องกว้าง (X)'}</span>
                      <select
                        value={calcFpW}
                        onChange={(e) => setCalcFpW(Number(e.target.value))}
                        className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                      >
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[10px] font-semibold text-slate-700 space-y-1">
                      <span>{en ? 'Tile D' : 'ช่องลึก (Z)'}</span>
                      <select
                        value={calcFpD}
                        onChange={(e) => setCalcFpD(Number(e.target.value))}
                        className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                      >
                        {[1, 2, 3, 4, 5, 6].map((n) => (
                          <option key={n} value={n}>{n}</option>
                        ))}
                      </select>
                    </label>
                    <label className="text-[10px] font-semibold text-slate-700 space-y-1">
                      <span>{en ? 'Model W (m)' : 'กว้างเดิม (m)'}</span>
                      <input
                        type="number"
                        min={0.01}
                        step={0.1}
                        value={calcModelW}
                        onChange={(e) => setCalcModelW(Math.max(0.01, Number(e.target.value) || 0.1))}
                        className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs font-mono"
                      />
                    </label>
                    <label className="text-[10px] font-semibold text-slate-700 space-y-1">
                      <span>{en ? 'Model D (m)' : 'ลึกเดิม (m)'}</span>
                      <input
                        type="number"
                        min={0.01}
                        step={0.1}
                        value={calcModelD}
                        onChange={(e) => setCalcModelD(Math.max(0.01, Number(e.target.value) || 0.1))}
                        className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs font-mono"
                      />
                    </label>
                    <label className="text-[10px] font-semibold text-slate-700 space-y-1">
                      <span>{en ? 'Model H (m)' : 'สูงเดิม (m)'}</span>
                      <input
                        type="number"
                        min={0.01}
                        step={0.1}
                        value={calcModelH}
                        onChange={(e) => setCalcModelH(Math.max(0.01, Number(e.target.value) || 0.1))}
                        className="w-full px-2 py-1 rounded border border-slate-300 bg-white text-xs font-mono"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="bg-white border border-slate-200 rounded p-2">
                      <div className="text-[10px] text-slate-500">{en ? 'Uniform Scale' : 'ตัวคูณสเกล (เท่ากันทุกแกน)'}</div>
                      <div className="text-sm font-mono font-bold text-emerald-700">
                        ×{calcResult.scaleFactor.toFixed(3)}
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded p-2">
                      <div className="text-[10px] text-slate-500">{en ? 'Fitted W × D' : 'ขนาดฐานในเกม'}</div>
                      <div className="text-xs font-mono font-bold text-slate-900">
                        {calcResult.fittedSize[0].toFixed(2)} × {calcResult.fittedSize[2].toFixed(2)} m
                      </div>
                    </div>
                    <div className="bg-white border border-slate-200 rounded p-2">
                      <div className="text-[10px] text-slate-500">{en ? 'Fitted Height' : 'ความสูงสุทธิ'}</div>
                      <div className="text-xs font-mono font-bold text-slate-900">
                        {calcResult.fittedSize[1].toFixed(2)} m
                      </div>
                    </div>
                  </div>
                </div>

                {/* Live Top-Down Blueprint Preview SVG */}
                <div className="bg-slate-900 rounded-lg p-2 border border-slate-700 flex flex-col items-center">
                  <svg viewBox={`0 0 ${svgViewW} ${svgViewH}`} className="w-full h-auto">
                    {/* Tile Grid */}
                    {Array.from({ length: calcFpW }).map((_, ix) =>
                      Array.from({ length: calcFpD }).map((__, iz) => (
                        <rect
                          key={`${ix}_${iz}`}
                          x={originX + ix * tilePx}
                          y={originY + iz * tilePx}
                          width={tilePx}
                          height={tilePx}
                          fill="#1e293b"
                          stroke="#475569"
                          strokeWidth="1"
                        />
                      ))
                    )}
                    {/* Safe 88% Inner Box */}
                    <rect
                      x={(svgViewW - safePxW) / 2}
                      y={(svgViewH - safePxD) / 2}
                      width={safePxW}
                      height={safePxD}
                      fill="none"
                      stroke="#fbbf24"
                      strokeWidth="1.2"
                      strokeDasharray="3 2"
                    />
                    {/* Fitted Model Footprint */}
                    <rect
                      x={(svgViewW - modelPxW) / 2}
                      y={(svgViewH - modelPxD) / 2}
                      width={modelPxW}
                      height={modelPxD}
                      rx="2"
                      fill="#10b981"
                      fillOpacity="0.45"
                      stroke="#34d399"
                      strokeWidth="1.5"
                    />
                    {/* Center Pivot Dot */}
                    <circle cx={svgViewW / 2} cy={svgViewH / 2} r="2.5" fill="#f8fafc" />
                  </svg>
                  <div className="text-[10px] text-slate-300 mt-1 flex items-center gap-2">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 bg-slate-600 inline-block" /> Tile
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-0.5 bg-amber-400 inline-block" /> 88%
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2 h-2 bg-emerald-400 inline-block" /> Model
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* SUPPORTED FORMATS MATRIX */}
          {(section === 'formats' || (q && filteredFormats.length > 0)) && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <Layers className="w-4 h-4 text-blue-600" />
                    {en
                      ? `All Supported 3D Model Formats (${filteredFormats.length})`
                      : `ตารางไฟล์โมเดล 3D ที่ Studio รองรับ (${filteredFormats.length} ฟอร์แมต)`}
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {en
                      ? `Accepted extensions: ${MODEL_ACCEPT_ATTRIBUTE}`
                      : 'นำเข้าและทดสอบได้ทันทีบนเบราว์เซอร์ (รองรับ .glb, .gltf, .fbx, .obj+.mtl, .dae, .stl, .ply, .3mf, .3ds, .amf, .wrl, .usdz)'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onTriggerModelImport}
                  className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {en ? 'Test Upload' : 'ทดลองนำเข้าไฟล์'}
                </button>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold">{en ? 'Format' : 'นามสกุลไฟล์'}</th>
                      <th className="px-3 py-2 text-left font-semibold">{en ? 'Support' : 'ระดับการรองรับ'}</th>
                      <th className="px-3 py-2 text-left font-semibold">{en ? 'Textures' : 'สี / ลาย'}</th>
                      <th className="px-3 py-2 text-left font-semibold">{en ? 'PBR' : 'PBR'}</th>
                      <th className="px-3 py-2 text-left font-semibold">{en ? 'Notes & Blender Tip' : 'คำอธิบาย & เคล็ดลับ Blender'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredFormats.map((fmt) => (
                      <tr key={fmt.ext} className="hover:bg-slate-50">
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="font-mono font-bold text-slate-900">.{fmt.ext}</div>
                          <div className="text-[10px] text-slate-500">{fmt.label}</div>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {fmt.tier === 'primary' ? (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                              {en ? '★ Recommended' : '★ แนะนำหลัก'}
                            </span>
                          ) : fmt.tier === 'full' ? (
                            <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                              {en ? 'Full Mesh+Mat' : 'รองรับเต็ม'}
                            </span>
                          ) : (
                            <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              {en ? 'Geometry Only' : 'รูปทรงล้วน'}
                            </span>
                          )}
                          {fmt.defaultZUp ? (
                            <div className="text-[9px] text-slate-500 mt-0.5">Auto Z→Y Up</div>
                          ) : null}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-slate-700 whitespace-nowrap">
                          {fmt.textures === 'embedded'
                            ? en ? 'Embedded' : 'ฝังในไฟล์'
                            : fmt.textures === 'companion'
                              ? en ? '+ .mtl / file' : 'แนบไฟล์คู่ (.mtl)'
                              : fmt.textures === 'vertex_color'
                                ? en ? 'Vertex Color' : 'สีจุดยอด'
                                : en ? 'None (Tintable)' : 'ไม่มี (ย้อมสีได้)'}
                        </td>
                        <td className="px-3 py-2 text-center">
                          {fmt.pbrMaterials ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 inline-block" />
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2 space-y-0.5">
                          <div className="text-slate-800">{en ? fmt.summaryEn : fmt.summaryTh}</div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {en ? fmt.blenderNoteEn : fmt.blenderNoteTh}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Native Project Files Conversion Table */}
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2">
                <div className="text-xs font-bold text-amber-950 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  {en
                    ? 'Native Software Project Files (Export First Before Uploading)'
                    : 'ไฟล์โปรเจกต์ต้นฉบับของโปรแกรม (ต้อง Export ก่อนนำเข้า)'}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {UNSUPPORTED_NATIVE_FORMATS.map((u) => (
                    <div key={u.ext} className="bg-white rounded border border-amber-200 p-2 text-[11px] space-y-0.5">
                      <div className="font-bold text-slate-900">
                        <span className="font-mono text-amber-700">{u.ext}</span> · {u.software}
                      </div>
                      <div className="text-slate-600">{en ? u.reasonEn : u.reasonTh}</div>
                      <div className="text-emerald-700 font-semibold">
                        → {en ? u.exportTipEn : u.exportTipTh}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* BLENDER EXPORT GUIDE */}
          {section === 'blender' && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-orange-600" />
                  {en
                    ? 'Blender → Sunnyvale Farm 3D Export Checklist'
                    : 'คู่มือส่งออกโมเดลจาก Blender ให้พอดีกับเกม 100%'}
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  {en
                    ? 'Follow these exact steps in Blender 3.x / 4.x so scale, lighting, shadows, and pivot never break.'
                    : 'ทำตาม 6 ขั้นตอนนี้ใน Blender 3.x / 4.x รับรองว่าสเกล ทิศทาง แสงเงา และจุดสัมผัสพื้นตรงเป๊ะ'}
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {[
                  {
                    title: en ? '1. Apply Scale & Rotation' : '1. Apply Scale และ Rotation เสมอ',
                    body: en
                      ? 'Select all meshes → press Ctrl + A → "Rotation & Scale". Scale MUST be (1, 1, 1) before exporting.'
                      : 'เลือกโมเดลทั้งหมด → กด Ctrl + A → เลือก Rotation & Scale ให้ค่า Scale เป็น (1, 1, 1) ก่อนส่งออกทุกครั้ง',
                  },
                  {
                    title: en ? '2. Place Origin at Bottom-Center' : '2. ตั้งจุด Origin ที่กึ่งกลางฐานล่าง',
                    body: en
                      ? 'Set Scene Unit to Metric (1.0). Align bottom face to Z = 0 in Blender (becomes Y = 0 grass floor in game).'
                      : 'ตั้งหน่วยเป็น Metric (1.0) และจัดให้ใต้ฐานโมเดลแตะระดับ Z = 0 (เมื่อเข้าเกมจะแปลงเป็นพื้น Y = 0 พอดี)',
                  },
                  {
                    title: en ? '3. Check Face Normals' : '3. เช็กทิศผิวโมเดล (Normals)',
                    body: en
                      ? 'Overlays → Face Orientation. Outside faces must be BLUE. If red, Edit Mode → A → Shift + N.'
                      : 'เปิด Overlays → Face Orientation ด้านนอกต้องเป็นสีน้ำเงิน ถ้าเป็นสีแดงให้เข้า Edit Mode กด A แล้ว Shift + N',
                  },
                  {
                    title: en ? '4. PBR Materials & Textures' : '4. วัสดุ Principled BSDF & Texture',
                    body: en
                      ? 'Connect textures directly to Principled BSDF (Base Color, Roughness, Metallic, Normal). Size: 512–1024px PNG/JPG.'
                      : 'ต่อรูปเข้า Principled BSDF ตรงๆ (Base Color, Roughness, Metallic) ใช้ขนาดรูป 512–1024px เพื่อไม่ให้ไฟล์หนักเกิน',
                  },
                  {
                    title: en ? '5. Optimize & Join Meshes' : '5. ลดโพลีกอน & รวมชิ้นส่วน',
                    body: en
                      ? 'Use Decimate modifier if tris > 4,000 for buildings or > 1,500 for props. Join static meshes with Ctrl + J.'
                      : 'ใช้ Decimate หากสามเหลี่ยมเกิน 1,500 (ของเล็ก) หรือ 4,000 (อาคาร) และรวมชิ้นที่ไม่ขยับด้วย Ctrl + J',
                  },
                  {
                    title: en ? '6. GLB Export Settings' : '6. ตั้งค่าตอน Export glTF 2.0 (.glb)',
                    body: en
                      ? 'Format: glTF Binary (.glb) · Include: Selected Objects · Transform: +Y Up ✓ · Data: Apply Modifiers ✓'
                      : 'Format: glTF Binary (.glb) · ติ๊ก Selected Objects · Transform: +Y Up ✓ · ติ๊ก Apply Modifiers ✓',
                  },
                ].map((card) => (
                  <div key={card.title} className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-1">
                    <div className="text-xs font-bold text-slate-900">{card.title}</div>
                    <p className="text-[11px] text-slate-600 leading-relaxed">{card.body}</p>
                  </div>
                ))}
              </div>

              {/* Copyable Blender Python Script */}
              <div className="rounded-lg border border-slate-800 overflow-hidden">
                <div className="bg-slate-800 px-3 py-2 flex items-center justify-between text-xs text-slate-200">
                  <span className="font-mono font-semibold">blender_export_sunnyvale.py</span>
                  <button
                    type="button"
                    onClick={() => onCopyText('blender_py', BLENDER_HELPER_SCRIPT, 'Blender Script')}
                    className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-white text-[11px] flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === 'blender_py' ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedKey === 'blender_py' ? (en ? 'Copied!' : 'คัดลอกแล้ว') : en ? 'Copy Script' : 'คัดลอกสคริปต์'}
                  </button>
                </div>
                <pre className="p-3 bg-slate-950 text-emerald-300 text-[11px] overflow-x-auto leading-relaxed font-mono">
                  {BLENDER_HELPER_SCRIPT}
                </pre>
              </div>
            </div>
          )}

          {/* MATERIALS & PERFORMANCE BUDGET */}
          {section === 'materials' && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Gauge className="w-4 h-4 text-violet-600" />
                  {en
                    ? 'Performance Budget & Stylized Material Guide'
                    : 'เกณฑ์ประสิทธิภาพ & แนวทางสี/วัสดุให้เข้ากับสไตล์ฟาร์ม'}
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  {en
                    ? 'Sunnyvale uses bright stylized PBR lighting (day/night + weather) designed to stay smooth on mobile browsers.'
                    : 'เกมใช้สไตล์ PBR สดใสอบอุ่น รองรับกลางวัน/กลางคืนและสภาพอากาศ โดยออกแบบให้ลื่นบนทั้งคอมพิวเตอร์และมือถือ'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 space-y-1">
                  <div className="text-[11px] font-bold text-emerald-900">
                    {en ? 'Props / Crops / Decor (1×1)' : 'ของตกแต่ง / พืช / ต้นไม้ (1×1)'}
                  </div>
                  <div className="text-lg font-mono font-bold text-emerald-700">
                    ≤ {STUDIO_TRI_BUDGET.propGood.toLocaleString()} tris
                  </div>
                  <div className="text-[10px] text-emerald-800">
                    {en ? `Warn > ${STUDIO_TRI_BUDGET.propWarn.toLocaleString()} · 1–3 meshes` : `เตือนเมื่อเกิน ${STUDIO_TRI_BUDGET.propWarn.toLocaleString()} · 1–3 ชิ้น`}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-blue-200 bg-blue-50 space-y-1">
                  <div className="text-[11px] font-bold text-blue-900">
                    {en ? 'Buildings / Machines (2×2+)' : 'อาคาร / โรงงาน / คอกสัตว์ (2×2+)'}
                  </div>
                  <div className="text-lg font-mono font-bold text-blue-700">
                    ≤ {STUDIO_TRI_BUDGET.buildingGood.toLocaleString()} tris
                  </div>
                  <div className="text-[10px] text-blue-800">
                    {en ? `Warn > ${STUDIO_TRI_BUDGET.buildingWarn.toLocaleString()} · ≤ 10 meshes` : `เตือนเมื่อเกิน ${STUDIO_TRI_BUDGET.buildingWarn.toLocaleString()} · ≤ 10 ชิ้น`}
                  </div>
                </div>
                <div className="p-3 rounded-lg border border-rose-200 bg-rose-50 space-y-1">
                  <div className="text-[11px] font-bold text-rose-900">
                    {en ? 'Hard Limit / Max Upload' : 'เพดานสูงสุด / ขนาดไฟล์'}
                  </div>
                  <div className="text-lg font-mono font-bold text-rose-700">
                    {STUDIO_TRI_BUDGET.hardError.toLocaleString()} tris
                  </div>
                  <div className="text-[10px] text-rose-800">
                    {en ? `Max file: ${STUDIO_MAX_MODEL_FILE_MB} MB · Texture 512–1024px` : `ไฟล์ไม่เกิน ${STUDIO_MAX_MODEL_FILE_MB} MB · Texture 512–1024px`}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                  <div className="font-bold text-slate-900">
                    {en ? 'Recommended Roughness / Metalness' : 'ค่าวัสดุแนะนำให้เข้ากับโลกฟาร์ม'}
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-700">
                    <li>• <strong>{en ? 'Wood / Soil / Stone' : 'ไม้ / ดิน / หิน'}:</strong> Roughness 0.72–0.92, Metalness 0.00</li>
                    <li>• <strong>{en ? 'Painted Roof / Ceramic' : 'หลังคาสี / เซรามิก'}:</strong> Roughness 0.35–0.55, Metalness 0.05</li>
                    <li>• <strong>{en ? 'Gold / Iron / Chrome' : 'ทอง / เหล็ก / โครเมียม'}:</strong> Roughness 0.18–0.38, Metalness 0.80–1.00</li>
                    <li>• <strong>{en ? 'Glass / Water' : 'กระจก / น้ำ'}:</strong> Roughness 0.05–0.15, Opacity 0.35–0.65</li>
                    <li>• <strong>{en ? 'Lantern Glow (Night)' : 'โคมไฟเรืองแสงกลางคืน'}:</strong> Emissive #ffd27a, Intensity 0.8–1.5</li>
                  </ul>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                  <div className="font-bold text-slate-900">
                    {en ? 'Naming & Shop Rules' : 'มาตรฐานการตั้งชื่อ & ข้อมูลร้านค้า'}
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-700">
                    <li>• <strong>Slug ID:</strong> <code>a-z, 0-9, _</code> {en ? 'lowercase only' : 'ตัวพิมพ์เล็กเท่านั้น เช่น'} <code>gold_fountain</code></li>
                    <li>• <strong>{en ? 'Names' : 'ชื่อสินค้า'}:</strong> {en ? 'Provide both Thai & English names' : 'ใส่ชื่อทั้งภาษาไทยและอังกฤษ'}</li>
                    <li>• <strong>{en ? 'Shop Visibility' : 'แสดงในร้านค้า'}:</strong> {en ? 'Turn on "Publish to Shop" to sell live' : 'เปิด "แสดงในร้านค้า" เพื่อให้ผู้เล่นซื้อได้ทันที'}</li>
                    <li>• <strong>{en ? 'Economy Safety' : 'กันบั๊กเงินเฟ้อ'}:</strong> {en ? 'Sell price should stay <= Buy price' : 'ราคาขายคืนควรน้อยกว่าหรือเท่ากับราคาซื้อ'}</li>
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* FAQ / TROUBLESHOOTING */}
          {(section === 'faq' || (q && filteredFaqs.length > 0)) && (
            <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-2.5">
              <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2 mb-2">
                <HelpCircle className="w-4 h-4 text-sky-600" />
                {en ? 'Troubleshooting & FAQ' : 'ปัญหาที่พบบ่อย & วิธีแก้ไข (FAQ)'}
              </h4>
              {filteredFaqs.map((item) => {
                const open = openFaq === item.id;
                return (
                  <div key={item.id} className="border border-slate-200 rounded-lg overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(open ? '' : item.id)}
                      className="w-full px-3 py-2.5 bg-slate-50 hover:bg-slate-100 flex items-center justify-between gap-2 text-left text-xs font-bold text-slate-900 cursor-pointer"
                    >
                      <span>{en ? item.qEn : item.qTh}</span>
                      {open ? (
                        <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                      ) : (
                        <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                      )}
                    </button>
                    {open ? (
                      <div className="px-3 py-2.5 text-xs text-slate-700 leading-relaxed bg-white border-t border-slate-200">
                        {en ? item.aEn : item.aTh}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
