// SPDX-License-Identifier: GPL-3.0-or-later
export { useProjectStore, type MediaItem } from './store';
export { audioPool, ensureWaveform, getImage, imagePool, loadAudio, loadImage, proxyListeners, releaseAllSources, resolveAudio, sourcePool } from './sources';
export { ASPECTS, DEFAULT_ASPECT, DEFAULT_FIT, aspectRatio, canvasSize, isAspect, isFit, type AspectId, type VideoFit } from './aspect';
export { MAX_FADE, MAX_SPEED, MIN_AUDIO, MIN_SPEED, audioDuration, canSplitAudio, audioEnd, audioLanes, type AudioClip } from './audio';
export {
  MIN_CLIP,
  MAX_VOLUME,
  SPEED_OPTIONS,
  buildComposition,
  clipDuration,
  clipAtTime,
  findSplitTarget,
  layoutClips,
  projectDuration,
  totalDuration,
  type Clip,
  type PlacedClip,
} from './timeline';
export {
  DEFAULT_OVERLAY_DURATION,
  MIN_OVERLAY,
  TEXT_COLORS,
  newTextOverlay,
  newImageOverlay,
  canSplitOverlay,
  overlayEnd,
  overlayKindLabel,
  overlayLabel,
  overlayLanes,
  type EffectOverlay,
  type ImageOverlay,
  type Overlay,
  type TextOverlay,
  type VideoOverlay,
} from './overlays';
