// SPDX-License-Identifier: GPL-3.0-or-later
import { useRef } from 'react';
import { Button } from '../atoms/Button';

interface FilePickerProps {
  label: string;
  accept?: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
}

/** Botón que abre el selector de archivos y también acepta arrastrar y soltar. */
export function FilePicker({ label, accept, multiple, onFiles }: FilePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className="file-picker"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        onFiles(Array.from(e.dataTransfer.files));
      }}
    >
      <Button variant="primary" onClick={() => inputRef.current?.click()}>
        {label}
      </Button>
      <span className="file-picker__hint">o arrastra archivos aquí</span>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={accept}
        multiple={multiple}
        onChange={(e) => {
          onFiles(Array.from(e.target.files ?? []));
          e.target.value = '';
        }}
      />
    </div>
  );
}
