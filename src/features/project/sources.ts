// SPDX-License-Identifier: GPL-3.0-or-later
import { SourcePool } from '@/engine';

/** Archivos abiertos del proyecto (uno por medio importado), compartidos por todas las features. */
export const sourcePool = new SourcePool();
