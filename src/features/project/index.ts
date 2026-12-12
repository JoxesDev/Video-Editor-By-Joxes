// SPDX-License-Identifier: GPL-3.0-or-later
export { useProjectStore, type MediaItem } from './store';
export { ensureWaveform, getImage, imagePool, loadImage, sourcePool } from './sources';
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
  overlayEnd,
  overlayLabel,
  overlayLanes,
  type ImageOverlay,
  type Overlay,
  type TextOverlay,
} from './overlays';
