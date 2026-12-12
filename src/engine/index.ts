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
  FONTS,
  drawOverlay,
  measureOverlay,
  overlaysAt,
  type CompositionOverlay,
  type FontId,
  type ImageOverlay,
  type ImageResolver,
  type OverlayBox,
  type TextOverlay,
} from './render/overlays';
export { createProxy, needsProxy, PROXY_SHORT_SIDE } from './decode/proxy';
export {
  FILTER_PRESETS,
  NEUTRAL_FILTER,
  isNeutralFilter,
  type FilterPresetId,
  type FilterSettings,
} from './render/filters';
export { clipLength, toSourceTime } from './playback/TimelinePlayer';
export {
  TRANSITION_TYPES,
  MIN_TRANSITION,
  MAX_TRANSITION,
  DEFAULT_TRANSITION,
  type Transition,
  type TransitionType,
} from './render/transitions';
export { mixAudio } from './export/exportComposition';
export { AudioSource, type AudioInfo } from './decode/AudioSource';
export type { CompositionAudio, AudioProvider, AudioResolver } from './playback/TimelinePlayer';
