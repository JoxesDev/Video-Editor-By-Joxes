// SPDX-License-Identifier: GPL-3.0-or-later
import { useCallback, useEffect, useState } from 'react';
import { Clapperboard, FolderInput, MoreVertical, Plus, Settings } from 'lucide-react';
import { Button, ChannelBadge, IconButton, Sheet } from '@/shared/ui';
import { useFilePicker } from '@/shared/hooks/useFilePicker';
import { toast } from '@/shared/lib/toast';
import { currentBuild } from '@/shared/lib/version';
import { listProjects, storageEstimate } from '../storage/repo';
import { importProject } from '../lib/archive';
import { NewerFormatError, PROJECT_FORMAT, type ProjectMeta } from '../lib/format';
import { formatBytes, formatDuration, formatWhen } from '../lib/labels';
import { newProject, openProject, useProjectsStore } from '../session';
import { ProjectActions } from './ProjectActions';

interface ProjectsHomeProps {
  onOpenSettings: () => void;
}

/** Pantalla de inicio: los proyectos guardados en este dispositivo. */
export function ProjectsHome({ onOpenSettings }: ProjectsHomeProps) {
  const [projects, setProjects] = useState<ProjectMeta[] | null>(null);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);
  const [menuFor, setMenuFor] = useState<ProjectMeta | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const opening = useProjectsStore((s) => s.opening);

  const refresh = useCallback(async () => {
    try {
      setProjects(await listProjects());
    } catch (err) {
      console.error(err);
      setProjects([]);
      toast('No se pudo leer el almacenamiento del navegador');
    }
    setStorage(await storageEstimate());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const open = async (id: string) => {
    try {
      await openProject(id);
    } catch (err) {
      toast(err instanceof NewerFormatError || err instanceof Error ? err.message : 'No se pudo abrir el proyecto');
    }
  };

  const create = async () => {
    try {
      await newProject();
    } catch (err) {
      console.error(err);
      toast('No se pudo crear el proyecto');
    }
  };

  const importFile = useFilePicker(
    useCallback(
      async (files: File[]) => {
        const file = files[0];
        if (!file) return;
        setBusy('Importando proyecto… 0 %');
        try {
          const { id, missing } = await importProject(file, (p) => setBusy(`Importando proyecto… ${Math.round(p * 100)} %`));
          await refresh();
          if (missing) toast(`Proyecto importado. Faltan ${missing} archivo${missing > 1 ? 's' : ''}: búscalos al abrirlo.`, 4000);
          else toast('Proyecto importado');
          setBusy(null);
          await open(id);
        } catch (err) {
          toast(err instanceof Error ? err.message : 'No se pudo importar el proyecto', 4000);
        } finally {
          setBusy(null);
        }
      },
      [refresh],
    ),
    // Sin filtro: el iPhone no conoce la extensión .proyect y la mostraría desactivada.
    '',
  );

  return (
    <main className="projects-home">
      <header className="projects-home__header">
        <h1 className="projects-home__title">
          Mis proyectos <ChannelBadge />
        </h1>
        <span className="projects-home__spacer" />
        <Button onClick={importFile} disabled={!!busy}>
          <FolderInput size={16} /> Importar
        </Button>
        <Button variant="primary" onClick={() => void create()} disabled={opening}>
          <Plus size={16} /> Nuevo proyecto
        </Button>
        <IconButton label="Ajustes" icon={<Settings size={20} />} onClick={onOpenSettings} />
      </header>

      <div className="projects-home__body">
        {projects === null ? null : projects.length === 0 ? (
          <div className="projects-home__empty">
            <Clapperboard size={40} />
            <p>Todavía no tienes proyectos.</p>
            <p className="muted">Se guardan solos en este dispositivo mientras editas.</p>
            <Button variant="primary" onClick={() => void create()}>
              <Plus size={16} /> Crear mi primer proyecto
            </Button>
          </div>
        ) : (
          <ul className="project-grid">
            {projects.map((p) => {
              const newer = p.format > PROJECT_FORMAT;
              return (
                <li key={p.id} className={`project-card${newer ? ' is-newer' : ''}`}>
                  <button
                    className="project-card__open"
                    onClick={() => void open(p.id)}
                    disabled={opening}
                    aria-label={`Abrir ${p.name}`}
                  >
                    <span className="project-card__thumb">
                      {p.thumbnail ? <img src={p.thumbnail} alt="" /> : <Clapperboard size={28} />}
                      {p.duration > 0 && <span className="project-card__duration">{formatDuration(p.duration)}</span>}
                    </span>
                    <span className="project-card__name">{p.name}</span>
                    <span className="project-card__meta">
                      {newer ? 'Versión más nueva del editor' : `${formatWhen(p.updatedAt)} · ${formatBytes(p.size)}`}
                    </span>
                  </button>
                  <IconButton
                    className="project-card__menu"
                    label={`Opciones de ${p.name}`}
                    icon={<MoreVertical size={18} />}
                    onClick={() => setMenuFor(p)}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <footer className="projects-home__footer muted">
        {storage ? `Espacio usado: ${formatBytes(storage.usage)} de ${formatBytes(storage.quota)}` : ''}
        <span>v{currentBuild.version}</span>
      </footer>

      {(busy || opening) && (
        <div className="busy-overlay" role="status">
          <span className="busy-overlay__spinner" />
          {busy ?? 'Abriendo proyecto…'}
        </div>
      )}

      <Sheet title={menuFor?.name ?? 'Proyecto'} open={!!menuFor} onClose={() => setMenuFor(null)}>
        {menuFor && (
          <ProjectActions
            project={menuFor}
            onChanged={() => void refresh()}
            onClose={() => {
              setMenuFor(null);
              void refresh();
            }}
          />
        )}
      </Sheet>
    </main>
  );
}
