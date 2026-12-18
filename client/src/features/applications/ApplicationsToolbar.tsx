import { useId, useState } from "react";
import type { RefObject } from "react";
import { Button } from "../../components/ui/Button";
import { Checkbox } from "../../components/ui/Checkbox";
import { ChevronDownIcon } from "../../components/ui/icons";
import { Select } from "../../components/ui/Select";
import { cx } from "../../components/ui/cx";
import { APPLICATION_STATUSES, WORK_ARRANGEMENTS } from "./enums";
import { STATUS_LABELS, WORK_ARRANGEMENT_LABELS } from "./format";
import { hasFilters, SORT_OPTIONS } from "./listParams";
import type { JobListParams } from "./listParams";
import { SearchField } from "./SearchField";

export type ListUpdate = Partial<Omit<JobListParams, "page">>;

interface ApplicationsToolbarProps {
  params: JobListParams;
  /** Applies a change and returns to page 1. `replace` avoids a history entry (typing). */
  onChange: (changes: ListUpdate, options?: { replace?: boolean }) => void;
  onClear: () => void;
  searchRef: RefObject<HTMLInputElement | null>;
}

/** Toggles one value in a filter, keeping the canonical order. */
function toggle<T extends string>(all: readonly T[], selected: readonly T[], value: T): T[] {
  const next = new Set(selected);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return all.filter((candidate) => next.has(candidate));
}

export function ApplicationsToolbar({
  params,
  onChange,
  onClear,
  searchRef,
}: ApplicationsToolbarProps) {
  const panelId = useId();
  const activeFilters = params.status.length + params.workArrangement.length;
  // Open from the start when the link already filters, so the reason for the results is visible.
  const [open, setOpen] = useState(activeFilters > 0);

  return (
    <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-end gap-3">
        <SearchField
          value={params.q}
          inputRef={searchRef}
          onSearch={(q) => {
            onChange({ q }, { replace: true });
          }}
        />
        <Select
          label="Sort by"
          className="w-full sm:w-60"
          options={SORT_OPTIONS}
          value={`${params.sortBy}-${params.sortOrder}`}
          onChange={(event) => {
            const sort = SORT_OPTIONS.find((option) => option.value === event.target.value);
            if (sort) onChange({ sortBy: sort.sortBy, sortOrder: sort.sortOrder });
          }}
        />
        <Button
          variant="secondary"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => {
            setOpen((value) => !value);
          }}
        >
          {activeFilters > 0 ? `Filters (${String(activeFilters)})` : "Filters"}
          <ChevronDownIcon className={cx("size-4", open && "rotate-180")} />
        </Button>
        {hasFilters(params) && (
          <Button variant="ghost" onClick={onClear}>
            Clear filters
          </Button>
        )}
      </div>

      <div
        id={panelId}
        hidden={!open}
        className="grid gap-6 border-t border-slate-200 pt-4 sm:grid-cols-[2fr_1fr]"
      >
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-900">Status</legend>
          <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-3">
            {APPLICATION_STATUSES.map((status) => (
              <Checkbox
                key={status}
                label={STATUS_LABELS[status]}
                checked={params.status.includes(status)}
                onChange={() => {
                  onChange({ status: toggle(APPLICATION_STATUSES, params.status, status) });
                }}
              />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-900">Work arrangement</legend>
          <div className="grid grid-cols-2 gap-x-4 sm:grid-cols-1">
            {WORK_ARRANGEMENTS.map((arrangement) => (
              <Checkbox
                key={arrangement}
                label={WORK_ARRANGEMENT_LABELS[arrangement]}
                checked={params.workArrangement.includes(arrangement)}
                onChange={() => {
                  onChange({
                    workArrangement: toggle(WORK_ARRANGEMENTS, params.workArrangement, arrangement),
                  });
                }}
              />
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
