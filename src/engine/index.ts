// SPDX-License-Identifier: GPL-3.0-or-later
// API pública del motor. Las features importan solo desde aquí.
export { VideoSource, UnsupportedMediaError, type VideoInfo } from './decode/VideoSource';
export { Renderer2D } from './render/Renderer2D';
export { Player, type PlayerListener } from './playback/Player';
