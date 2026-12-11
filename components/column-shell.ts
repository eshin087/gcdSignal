/**
 * Shared inner-card look for deck columns (feeds + panels). Sizing, snap and
 * drag-and-drop live on the ColumnDeck wrapper; columns fill it.
 */
export const COLUMN_SHELL =
  "flex h-full min-h-0 w-full flex-col overflow-hidden bg-white md:rounded-md md:border md:border-[var(--rule)] dark:bg-[#191f1d]";

export const COLUMN_HEADER =
  "col-header grid h-11 shrink-0 grid-cols-[6px_16px_minmax(0,1fr)_auto] items-center gap-2 border-b border-black/[0.06] px-3 transition-shadow dark:border-white/[0.06]";
