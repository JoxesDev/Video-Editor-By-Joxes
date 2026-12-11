// SPDX-License-Identifier: GPL-3.0-or-later
import {
  FILTER_PRESETS,
  NEUTRAL_FILTER,
  isNeutralFilter,
  type FilterSettings,
} from "@/engine";
import { useProjectStore } from "@/features/project";

const SLIDERS: { key: keyof Omit<FilterSettings, "preset">; label: string }[] =
  [
    { key: "brightness", label: "Brillo" },
    { key: "contrast", label: "Contraste" },
    { key: "saturation", label: "Saturación" },
    { key: "temperature", label: "Temperatura" },
  ];

/** Filtro de color del clip: preajustes y ajustes finos. */
export function FilterControl({
  clipId,
  compact = false,
}: {
  clipId: string;
  compact?: boolean;
}) {
  const filter =
    useProjectStore((s) => s.clips.find((c) => c.id === clipId)?.filter) ??
    NEUTRAL_FILTER;
  const { beginEdit, updateClipLive } = useProjectStore.getState();
  const set = (patch: Partial<FilterSettings>) =>
    updateClipLive(clipId, { filter: { ...filter, ...patch } });

  return (
    <div
      className={`filter-control${compact ? " filter-control--compact" : ""}`}
    >
      <div className="chips">
        {FILTER_PRESETS.map((p) => (
          <button
            key={p.id}
            className={`chip${p.id === filter.preset ? " is-active" : ""}`}
            onClick={() => {
              beginEdit();
              set({ preset: p.id });
            }}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="filter-control__grid">
        {SLIDERS.map(({ key, label }) => (
          <label key={key} className="filter-control__row">
            <span>{label}</span>
            <input
              type="range"
              min={-1}
              max={1}
              step={0.05}
              value={filter[key]}
              onPointerDown={beginEdit}
              onChange={(e) => set({ [key]: Number(e.target.value) })}
              onDoubleClick={() => {
                beginEdit();
                set({ [key]: 0 });
              }}
            />
            <span className="filter-control__value">
              {Math.round(filter[key] * 100)}
            </span>
          </label>
        ))}
      </div>
      {!isNeutralFilter(filter) && (
        <button
          className="link-btn"
          onClick={() => {
            beginEdit();
            updateClipLive(clipId, { filter: undefined });
          }}
        >
          Quitar filtro
        </button>
      )}
    </div>
  );
}
