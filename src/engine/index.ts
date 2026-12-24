// SPDX-License-Identifier: GPL-3.0-or-later
// API pública del motor. Las features importan solo desde aquí.
export { VideoSource, UnsupportedMediaError, WAVEFORM_RATE, type VideoInfo } from './decode/VideoSource';
export { SourcePool } from './decode/SourcePool';
export { Renderer2D, type VideoFit } from './render/Renderer2D';
export {
  TimelinePlayer,
  type Composition,
  type CompositionClip,
  type PlayerListener,
  type SourceResolver,
} from './playback/TimelinePlayer';
export { ExportCancelledError } from './export/cancel';
export type { ExportOptions, ExportResult } from './export/exportComposition';
/**
 * La exportación y la copia liviana usan la parte de Mediabunny que codifica: se descargan
 * aparte la primera vez que hacen falta, así el editor abre antes (sobre todo en el celular).
 */
export const loadExporter = () => lazyChunk(() => import('./export/exportComposition')).then((m) => m.exportComposition);
export const loadProxyMaker = () => lazyChunk(() => import('./decode/createProxy')).then((m) => m.createProxy);

/** Si se publicó una versión nueva mientras el editor estaba abierto, el archivo viejo ya no está. */
function lazyChunk<T>(load: () => Promise<T>): Promise<T> {
  return load().catch(() => {
    throw new Error('Se publicó una versión nueva del editor: recarga la página para continuar.');
  });
}

/** Descarga por adelantado (sin apuro) la exportación y la copia liviana, ya abierto el editor. */
export function prefetchEncoders(): void {
  const run = () => void Promise.allSettled([loadExporter(), loadProxyMaker()]);
  // Safari no tiene requestIdleCallback: ahí se espera un poco más.
  const idle = (window as { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
  setTimeout(() => (idle ? idle(run, { timeout: 5000 }) : run()), 4000);
}
export {
  BLEND_MODES,
  drawOverlay,
  isAnimated,
  measureOverlay,
  containScale,
  coverScale,
  overlaysAt,
  videoOverlayOut,
  videoOverlayTime,
  type BlendMode,
  type CompositionOverlay,
  type TextBackground,
  type TextGlow,
  type TextShadow,
  type TextStroke,
  type ImageOverlay,
  type EffectOverlay,
  type ImageResolver,
  type OverlayBox,
  type TextOverlay,
  type VideoOverlay,
} from './render/overlays';
export {
  FONTS,
  FONT_CATEGORIES,
  fontCss,
  isFontReady,
  loadFont,
  onFontLoaded,
  type FontCategory,
  type FontId,
} from './render/fonts';
export {
  ANIM_CATEGORIES,
  ANIM_IN_OUT,
  ANIM_LOOP,
  animCatalog,
  isTextOnlyAnim,
  type AnimCategory,
  DEFAULT_IN_OUT_DURATION,
  DEFAULT_LOOP_DURATION,
  inOutDurations,
  type AnimInOutType,
  type AnimLoopType,
  type OverlayAnim,
  type OverlayAnimations,
} from './render/animations';
export { needsProxy, PROXY_SHORT_SIDE } from './decode/proxy';
export {
  FILTER_PRESETS,
  FILTER_CATEGORIES,
  FILTER_ADJUST_KEYS,
  adjustValue,
  type FilterAdjustKey,
  filterPreview,
  sampleFilterImage,
  type FilterCategory,
  NEUTRAL_FILTER,
  isNeutralFilter,
  type FilterPresetId,
  type FilterSettings,
} from './render/filters';
export { DEFAULT_CHROMA, detectKeyColor, hasChroma, sampleColor, type ChromaKey } from './render/chroma';
export { clipLength, toSourceTime } from './playback/TimelinePlayer';
export {
  TRANSITIONS,
  TRANSITION_CARDS,
  TRANSITION_CATEGORIES,
  TRANSITION_GROUPS,
  transitionGroup,
  TRANSITION_TYPES,
  transitionDef,
  MIN_TRANSITION,
  MAX_TRANSITION,
  DEFAULT_TRANSITION,
  type Transition,
  type TransitionCategory,
  type TransitionType,
} from './render/transitions';
export { drawTransitionPreview, transitionThumbnail } from './render/transitionPaint';
export { mixAudio } from './export/mixAudio';
export { hasAudioFx, MAX_PITCH, type AudioFx } from './audio/AudioFxReader';
export { EQ_BANDS, EQ_PRESETS, EQ_RANGE, eqPreset, isFlatEq, type EqGains } from './audio/equalizer';
export { VOICES, voiceDef, type VoiceEffect, type VoiceId } from './audio/voices';
export { AudioSource, type AudioInfo } from './decode/AudioSource';
export type { CompositionAudio, AudioProvider, AudioResolver } from './playback/TimelinePlayer';
export {
  EFFECTS,
  EFFECT_CATEGORIES,
  effectDef,
  effectThumbnail,
  drawEffectPreview,
  type EffectCategory,
  type EffectDef,
  type EffectId,
} from './render/effects';
