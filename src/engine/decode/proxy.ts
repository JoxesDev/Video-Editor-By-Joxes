// SPDX-License-Identifier: GPL-3.0-or-later
import type { VideoInfo } from './VideoSource';

/** Lado corto de la copia liviana (540p: se ve nítida en la vista previa de un teléfono). */
export const PROXY_SHORT_SIDE = 540;
export const PROXY_MAX_FPS = 30;

/**
 * ¿Conviene una copia liviana? Sí si el video es más grande que 720p o de más de 30 fps:
 * decodificarlo en tiempo real le cuesta demasiado a un teléfono.
 *
 * Una capa de video (video sobre video) se decodifica al mismo tiempo que el video principal
 * y se ve más chica: ahí conviene la copia desde más arriba de 540p (por ejemplo, un 720p).
 */
export function needsProxy(info: VideoInfo, forOverlay = false): boolean {
  const maxShortSide = forOverlay ? PROXY_SHORT_SIDE : 720;
  return Math.min(info.width, info.height) > maxShortSide || info.fps > PROXY_MAX_FPS + 5;
}
