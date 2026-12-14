// SPDX-License-Identifier: GPL-3.0-or-later
export class ExportCancelledError extends Error {
  constructor() {
    super('Exportación cancelada');
  }
}
