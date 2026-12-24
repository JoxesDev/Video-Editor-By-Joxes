// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from 'react';
import { Download, Package, PackageOpen } from 'lucide-react';
import { Button } from '@/shared/ui';
import { toast } from '@/shared/lib/toast';
import { deliverFile, exportProject } from '../lib/archive';
import { formatBytes } from '../lib/labels';

interface ExportProjectButtonsProps {
  projectId: string;
  /** Peso de los archivos del proyecto, en bytes. */
  size: number;
  /** Antes de exportar (en el editor: guardar lo pendiente). */
  beforeExport?: () => Promise<void>;
}

/**
 * Exporta el proyecto como `.proyect`. Se hace en dos pasos (preparar y guardar) porque el
 * iPhone solo deja abrir el menú de compartir justo después de un toque.
 */
export function ExportProjectButtons({ projectId, size, beforeExport }: ExportProjectButtonsProps) {
  const [progress, setProgress] = useState<number | null>(null);
  const [file, setFile] = useState<File | null>(null);

  const run = async (withMedia: boolean) => {
    setFile(null);
    setProgress(0);
    try {
      await beforeExport?.();
      setFile(await exportProject(projectId, withMedia, setProgress));
    } catch (err) {
      toast(err instanceof Error ? err.message : 'No se pudo exportar el proyecto', 4000);
    } finally {
      setProgress(null);
    }
  };

  if (file) {
    return (
      <div className="export-project">
        <p className="muted">
          Listo: {file.name} ({formatBytes(file.size)})
        </p>
        <div className="chips">
          <Button variant="primary" onClick={() => void deliverFile(file)}>
            <Download size={16} /> Guardar archivo
          </Button>
          <Button onClick={() => setFile(null)}>Listo</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="export-project">
      <div className="export-project__options">
        <button className="export-option" disabled={progress !== null} onClick={() => void run(true)}>
          <Package size={20} />
          <strong>Completo</strong>
          <span className="muted">Con los videos dentro (~{formatBytes(size)}). Se abre igual en cualquier equipo.</span>
        </button>
        <button className="export-option" disabled={progress !== null} onClick={() => void run(false)}>
          <PackageOpen size={20} />
          <strong>Ligero</strong>
          <span className="muted">Solo la edición (pocos KB). Al abrirlo pide buscar los videos.</span>
        </button>
      </div>
      {progress !== null && <p className="muted">Preparando… {Math.round(progress * 100)} %</p>}
    </div>
  );
}
