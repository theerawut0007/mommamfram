export type ShaderFailureKind = 'context_lost' | 'empty_link_failure' | 'glsl_error';

export interface ShaderErrorDiagnostics {
  contextLost: boolean;
  programLog: string;
  vertexLog: string;
  fragmentLog: string;
}

export interface ComposerDimensions {
  pixelRatio: number;
  width: number;
  height: number;
  rtWidth: number;
  rtHeight: number;
  bloomWidth: number;
  bloomHeight: number;
}

/**
 * Returns true only when the WebGL2 context can safely render into a HalfFloat
 * (RGBA16F) framebuffer as required by Three.js EffectComposer & UnrealBloomPass.
 */
export function supportsHalfFloatRenderTarget(
  gl: WebGLRenderingContext | WebGL2RenderingContext | null | undefined
): boolean {
  if (!gl) return false;
  try {
    if (gl.isContextLost()) return false;
    const isWebGL2 =
      typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
    if (!isWebGL2) return false;
    const extFloat = gl.getExtension('EXT_color_buffer_float');
    const extHalf = gl.getExtension('EXT_color_buffer_half_float');
    return Boolean(extFloat || extHalf);
  } catch {
    return false;
  }
}

/**
 * Classifies a WebGLProgram link failure so genuine GLSL errors are always
 * surfaced verbatim, while context loss and silent driver/validation failures
 * (empty program/vertex/fragment logs) trigger graceful rendering fallback.
 */
export function classifyShaderLinkFailure(info: ShaderErrorDiagnostics): ShaderFailureKind {
  if (info.contextLost) return 'context_lost';
  const hasRealLog =
    info.programLog.trim().length > 0 ||
    info.vertexLog.trim().length > 0 ||
    info.fragmentLog.trim().length > 0;
  return hasRealLog ? 'glsl_error' : 'empty_link_failure';
}

/**
 * Computes capped (<= 1.0x) render target dimensions for EffectComposer so we
 * never over-allocate giant 2x Retina half-float framebuffers before resizing.
 */
export function computeComposerDimensions(
  width: number,
  height: number,
  effectiveDpr: number
): ComposerDimensions {
  const safeW = Math.max(1, Math.floor(Number.isFinite(width) ? width : 1));
  const safeH = Math.max(1, Math.floor(Number.isFinite(height) ? height : 1));
  const safeDpr = Number.isFinite(effectiveDpr) ? Math.max(0.5, Math.min(effectiveDpr, 1.0)) : 1.0;
  return {
    pixelRatio: safeDpr,
    width: safeW,
    height: safeH,
    rtWidth: Math.max(1, Math.floor(safeW * safeDpr)),
    rtHeight: Math.max(1, Math.floor(safeH * safeDpr)),
    bloomWidth: Math.max(1, Math.floor(safeW / 2)),
    bloomHeight: Math.max(1, Math.floor(safeH / 2)),
  };
}
