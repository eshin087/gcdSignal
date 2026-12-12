/** The enclosing Deck column owns scrolling, including over its pinned header. */
export const COLUMN_SHELL = "min-w-0 w-full";

export function columnViewport(element: HTMLElement | null) {
  return element?.closest<HTMLElement>("[data-feed-id]");
}

export const COLUMN_HEADER =
  "col-header grid h-14 grid-cols-[6px_16px_minmax(0,1fr)_auto] items-center gap-2 border-b border-[var(--rule)]";
