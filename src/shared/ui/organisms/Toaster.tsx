// SPDX-License-Identifier: GPL-3.0-or-later
import { useToastStore } from '../../lib/toast';

export function Toaster() {
  const message = useToastStore((s) => s.message);
  const id = useToastStore((s) => s.id);
  if (!message) return null;
  return (
    <div key={id} className="toast" role="status">
      {message}
    </div>
  );
}
