// SPDX-License-Identifier: GPL-3.0-or-later
import { EditorLayout, RotateDeviceOverlay } from '@/shared/ui';
import { useIsPhonePortrait } from '@/shared/hooks/useOrientation';
import { useFullscreen } from '@/shared/hooks/useFullscreen';
import { MediaLibrary } from '@/features/media-library';
import { Preview } from '@/features/preview';
import { Timeline } from '@/features/timeline';
import { UpdateBanner, VersionBadge } from '@/features/app-update';

/** "Página" del atomic design: ensambla las features sobre el template. */
export function App() {
  const isPhonePortrait = useIsPhonePortrait();
  const fullscreen = useFullscreen();

  return (
    <>
      <EditorLayout
        sidebar={
          <div className="sidebar-stack">
            <MediaLibrary />
            <VersionBadge />
          </div>
        }
        preview={<Preview />}
        timeline={<Timeline />}
      />
      <UpdateBanner />
      {isPhonePortrait && (
        <RotateDeviceOverlay canFullscreen={fullscreen.supported} onFullscreen={fullscreen.toggle} />
      )}
    </>
  );
}
