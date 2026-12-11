// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from 'react';
import { EditorLayout, RotateDeviceOverlay, Sheet, Toaster } from '@/shared/ui';
import { useIsPhonePortrait } from '@/shared/hooks/useOrientation';
import { useFullscreen } from '@/shared/hooks/useFullscreen';
import { MediaLibrary } from '@/features/media-library';
import { Preview } from '@/features/preview';
import { Timeline } from '@/features/timeline';
import { ActionPanel } from '@/features/toolbox';
import { UpdateBanner, VersionBadge } from '@/features/app-update';
import { EditorRail } from './EditorRail';

type OpenSheet = 'library' | 'settings' | null;

/** "Página" del atomic design: ensambla las features sobre el template. */
export function App() {
  const isPhonePortrait = useIsPhonePortrait();
  const fullscreen = useFullscreen();
  const [sheet, setSheet] = useState<OpenSheet>(null);
  const close = () => setSheet(null);

  return (
    <>
      <EditorLayout
        rail={<EditorRail onOpenSettings={() => setSheet('settings')} />}
        preview={<Preview />}
        panel={<ActionPanel onOpenLibrary={() => setSheet('library')} />}
        timeline={<Timeline />}
      />

      <Sheet title="Medios" open={sheet === 'library'} onClose={close}>
        <MediaLibrary />
      </Sheet>
      <Sheet title="Ajustes" open={sheet === 'settings'} onClose={close}>
        <h3 className="sheet__section">Versión</h3>
        <VersionBadge />
        <h3 className="sheet__section">Proyecto</h3>
        <p className="muted">
          Código abierto bajo licencia GPL-3.0.{' '}
          <a href="https://github.com/JoxesDev/Video-Editor-By-Joxes" target="_blank" rel="noreferrer">
            Ver en GitHub
          </a>
        </p>
      </Sheet>

      <UpdateBanner />
      <Toaster />
      {isPhonePortrait && (
        <RotateDeviceOverlay canFullscreen={fullscreen.supported} onFullscreen={fullscreen.toggle} />
      )}
    </>
  );
}
