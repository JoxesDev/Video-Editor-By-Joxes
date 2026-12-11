// SPDX-License-Identifier: GPL-3.0-or-later
import { EditorLayout, Panel } from '@/shared/ui';
import { MediaLibrary } from '@/features/media-library';
import { Preview } from '@/features/preview';

/** "Página" del atomic design: ensambla las features sobre el template. */
export function App() {
  return (
    <EditorLayout
      sidebar={<MediaLibrary />}
      preview={<Preview />}
      timeline={
        <Panel title="Línea de tiempo">
          <p className="muted">Próximo paso: pistas y clips.</p>
        </Panel>
      }
    />
  );
}
