// SPDX-License-Identifier: GPL-3.0-or-later
export { useProjectStore, type MediaItem } from './store';
export { sourcePool } from './sources';
export {
  MIN_CLIP,
  MAX_VOLUME,
  buildComposition,
  clipDuration,
  clipAtTime,
  findSplitTarget,
  layoutClips,
  totalDuration,
  type Clip,
  type PlacedClip,
} from './timeline';
