// SPDX-License-Identifier: GPL-3.0-or-later
// API pública del motor. Las features importan solo desde aquí.
export { VideoSource, UnsupportedMediaError, WAVEFORM_RATE, type VideoInfo } from './decode/VideoSource';
export { SourcePool } from './decode/SourcePool';
export { Renderer2D } from './render/Renderer2D';
export {
  TimelinePlayer,
  type Composition,
  type CompositionClip,
  type PlayerListener,
  type SourceResolver,
} from './playback/TimelinePlayer';
export {
  exportComposition,
  ExportCancelledError,
  type ExportOptions,
  type ExportResult,
} from './export/exportComposition';
export {
  BLEND_MODES,
  drawOverlay,
  isAnimated,
  measureOverlay,
  overlaysAt,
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
export { createProxy, needsProxy, PROXY_SHORT_SIDE } from './decode/proxy';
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
export { clipLength, toSourceTime } from './playback/TimelinePlayer';
export {
  TRANSITIONS,
  TRANSITION_CATEGORIES,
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
export { mixAudio } from './export/exportComposition';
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
