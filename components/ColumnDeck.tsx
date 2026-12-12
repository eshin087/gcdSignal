"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { CategoryId, DeckItem, SortMode } from "@/lib/types";
import FeedColumn from "./FeedColumn";
import { ChevronDownIcon, SortIcon } from "./icons";
import { SORT_OPTIONS } from "@/lib/sort";
import { usePrefs } from "@/lib/use-prefs";
import TopTenColumn from "./TopTenColumn";
import styles from "./Deck.module.css";

const XReadingPanel = dynamic(() => import("./XReadingPanel"));

type DropSide = "before" | "after";

function itemLabel(it: DeckItem): string {
  return it.kind === "feed" ? it.feed.label : it.label;
}

function columnCount() {
  return window.matchMedia("(min-width: 1100px)").matches ? 3
    : window.matchMedia("(min-width: 744px)").matches ? 2 : 1;
}

function PagerIcon({ previous }: { previous?: boolean }) {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d={previous ? "M20 12H4m7-7-7 7 7 7" : "M4 12h16m-7-7 7 7-7 7"} />
  </svg>;
}

export default function ColumnDeck({
  items,
  category,
  refreshKey,
  sortMode,
  query,
  onReorder,
  onFocusChange,
}: {
  items: DeckItem[];
  category: CategoryId;
  refreshKey: number;
  sortMode: SortMode;
  query: string;
  onReorder: (dragId: string, targetId: string, side: DropSide) => void;
  onFocusChange?: (focused: boolean) => void;
}) {
  const deckRef = useRef<HTMLDivElement>(null);
  const { prefs, setPrefs } = usePrefs();
  const positions = useRef(new Map<string, number>());
  const [columns, setColumns] = useState(1);
  const wasFocused = useRef(false);
  const returnFocus = useRef<HTMLElement | null>(null);
  const returnFocusName = useRef("");
  const exitButton = useRef<HTMLButtonElement>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const focused = items.some((it) => it.id === focusId) ? focusId : null;
  const [activeId, setActiveId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ id: string; side: DropSide } | null>(null);

  // The first visible source is a stable ID, so a resize can't jump to a
  // different feed. Keep DOM order for keyboard navigation, even on wrap.
  const start = Math.max(0, items.findIndex((it) => it.id === activeId));
  const count = Math.min(columns, items.length);
  const ordered = [...items.slice(start), ...items.slice(0, start)];
  const active = ordered[0]?.id;

  // Hiding or moving a source can reset its native scroll position. Restore it
  // before paint when paging, resizing or returning from single-source focus.
  useLayoutEffect(() => {
    positions.current.clear();
    deckRef.current?.querySelectorAll<HTMLElement>("[data-feed-id]").forEach((column) => {
      column.scrollTop = 0;
    });
  }, [category, query, sortMode, prefs.contentMode]);
  useLayoutEffect(() => {
    deckRef.current?.querySelectorAll<HTMLElement>("[data-feed-id]:not([hidden])").forEach((column) => {
      const top = positions.current.get(column.dataset.feedId!);
      if (top !== undefined) column.scrollTop = top;
    });
  }, [active, count, focused, items]);

  useEffect(() => {
    const measure = () => setColumns(columnCount());
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  useEffect(() => {
    let frame = 0;
    let observer: MutationObserver | undefined;
    const navigate = (event: Event) => {
      const id = (event as CustomEvent<string>).detail;
      if (focused || !items.some((it) => it.id === id)) return;
      setActiveId(id);
      cancelAnimationFrame(frame);
      observer?.disconnect();
      frame = requestAnimationFrame(() => {
        const target = deckRef.current?.querySelector<HTMLElement>(`[data-feed-id="${CSS.escape(id)}"]`);
        if (!target) return;
        target.focus({ preventScroll: true });
        const focusFirst = () => {
          const card = target.querySelector<HTMLElement>('article[tabindex]');
          if (!card && document.activeElement === target) return;
          observer?.disconnect();
          if (document.activeElement === target) card?.focus();
        };
        observer = new MutationObserver(focusFirst);
        observer.observe(target, { childList: true, subtree: true });
        focusFirst();
      });
    };
    window.addEventListener("deck-source", navigate);
    return () => {
      window.removeEventListener("deck-source", navigate);
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [items, focused]);

  useEffect(() => {
    onFocusChange?.(Boolean(focused));
    const shouldRestore = wasFocused.current || Boolean(focused);
    wasFocused.current = Boolean(focused);
    if (!shouldRestore) return;
    const frame = requestAnimationFrame(() => {
      if (focused) exitButton.current?.focus({ preventScroll: true });
      else {
        const original = returnFocus.current;
        const named = [...document.querySelectorAll<HTMLButtonElement>("button[aria-label]")].find((button) => button.getAttribute("aria-label") === returnFocusName.current && button.getClientRects().length > 0);
        const fallback = [...document.querySelectorAll<HTMLButtonElement>('button[aria-label^="Focus "], .reader-nav[aria-current="page"]')].find((button) => button.getClientRects().length > 0);
        (original?.isConnected && original.getClientRects().length > 0 ? original : named ?? fallback)?.focus({ preventScroll: true });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [focused, onFocusChange]);
  useEffect(() => () => onFocusChange?.(false), [onFocusChange]);
  useEffect(() => {
    if (!focusId || items.some((item) => item.id === focusId)) return;
    const timer = setTimeout(() => setFocusId(null), 0);
    return () => clearTimeout(timer);
  }, [focusId, items]);

  const enterFocus = (id: string, trigger: HTMLElement) => {
    returnFocus.current = trigger;
    returnFocusName.current = `Focus ${itemLabel(items.find((item) => item.id === id)!)}`;
    setFocusId(id);
  };
  const exitFocus = useCallback(() => setFocusId(null), []);

  useEffect(() => {
    if (!focused) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector("dialog[open]")) { e.preventDefault(); exitFocus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [focused, exitFocus]);

  const clearDrag = () => {
    setDragId(null);
    setDropTarget(null);
  };

  const dragHandleProps = (id: string): React.HTMLAttributes<HTMLElement> => ({
    draggable: true,
    onDragStart: (e) => {
      e.dataTransfer.setData("text/plain", id);
      e.dataTransfer.effectAllowed = "move";
      setDragId(id);
    },
    onDragEnd: clearDrag,
  });
  const focusAction = (id: string, label: string) => <button hidden={Boolean(focused)} draggable={false} className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-black/[0.05] hover:text-teal-700 focus-visible:ring-2 focus-visible:ring-teal-500/40 dark:text-zinc-400 dark:hover:bg-white/[0.06] dark:hover:text-teal-300" aria-label={`Focus ${label}`} title={`Focus ${label}`} onClick={(event) => enterFocus(id, event.currentTarget)}><span aria-hidden>↗</span></button>;

  if (!items.length) {
    return (
      <div className="reader-deck flex flex-1 items-center justify-center p-8 text-center text-sm text-zinc-500">
        All feeds are hidden — open Settings to turn some back on.
      </div>
    );
  }

  return (
    <main data-focus-mode={Boolean(focused)} className={`reader-deck ${styles.deck}`}>
      {focused && <div className="flex min-h-11 shrink-0 items-center gap-3 border-b border-zinc-200 px-3 dark:border-zinc-800">
        <span className="min-w-0 flex-1 truncate text-sm text-zinc-600 dark:text-zinc-400">Focus · {itemLabel(items.find((it) => it.id === focused)!)}</span>
        <button ref={exitButton} className="min-h-11 shrink-0 px-3 text-sm font-medium text-teal-700 focus-visible:outline-2 focus-visible:outline-teal-600 dark:text-teal-300" onClick={exitFocus}>Exit focus <span aria-hidden>↙</span></button>
      </div>}
      {!focused && <>
        <div className={styles.heading}>
          <h1>
            <svg width="40" height="38" viewBox="0 0 34 30" aria-hidden="true" fill="currentColor">
              <path d="M2 3h8v24H2zM13 3h8v17h-8zM24 3h8v21h-8z" />
              <path d="M13 23h8v4h-8z" opacity=".48" />
            </svg>
            Deck
          </h1>
          <label className={styles.sort}>
            <SortIcon />
            <select aria-label="Sort Deck" value={sortMode} onChange={(e) => setPrefs((p) => ({ ...p, sortMode: e.target.value as SortMode }))}>
              {SORT_OPTIONS.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
            </select>
            <ChevronDownIcon />
          </label>
        </div>
        <div className={styles.nav}>
          <div className={styles.tabs} role="group" aria-label="Deck sources">
            {items.slice(0, 4).map(it => {
              const label = itemLabel(it);
              const short = it.id === "x-discovery" ? "X" : it.id === "hackernews" ? "HN" : it.id === "rss" ? "News" : label;
              return <button key={it.id} aria-label={label} title={label} onClick={() => setActiveId(it.id)} aria-pressed={active === it.id}>
                <span>{label}</span><span>{short}</span>
              </button>;
            })}
            {items.length > 4 && <label className={styles.chooser}>
              <select aria-label="Choose source" value={active} onChange={(e) => setActiveId(e.target.value)}>
                {items.map(it => <option key={it.id} value={it.id}>{itemLabel(it)}</option>)}
              </select>
              <ChevronDownIcon />
            </label>}
          </div>
          {items.length > count && <div className={styles.pager}>
            <span aria-live="polite">{count} of {items.length} sources</span>
            <button aria-label="Previous source" title="Previous source" onClick={() => setActiveId(ordered.at(-1)!.id)}><PagerIcon previous /></button>
            <button aria-label="Next source" title="Next source" onClick={() => setActiveId(ordered[1].id)}><PagerIcon /></button>
          </div>}
        </div>
      </>}
      <div ref={deckRef} className={`deck-scroll ${styles.grid}`} style={{ gridTemplateColumns: `repeat(${focused ? 1 : count}, minmax(0,1fr))` }}>
          {ordered.map((it, i) => {
            const visible = focused ? focused === it.id : i < count;
            const showDrop = dropTarget?.id === it.id && dragId !== null && dragId !== it.id;
            return (
              <div
                key={it.id}
                data-feed-id={it.id}
                hidden={!visible}
                onScroll={(event) => {
                  if (visible) positions.current.set(it.id, event.currentTarget.scrollTop);
                }}
                role="region"
                aria-label={itemLabel(it) + " feed"}
                tabIndex={0}
                onDragOver={(e) => {
                  if (!dragId || dragId === it.id) return;
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  const rect = e.currentTarget.getBoundingClientRect();
                  const side: DropSide =
                    e.clientX < rect.left + rect.width / 2 ? "before" : "after";
                  setDropTarget((cur) =>
                    cur?.id === it.id && cur.side === side ? cur : { id: it.id, side }
                  );
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (dragId && dropTarget && dragId !== dropTarget.id) {
                    // Keep the reordered group in view even when it wraps past the last source.
                    if (dropTarget.id === active && dropTarget.side === "before") setActiveId(dragId);
                    else if (dragId === active) setActiveId(ordered[1].id);
                    onReorder(dragId, dropTarget.id, dropTarget.side);
                  }
                  clearDrag();
                }}
                className={`${styles.column} ${dragId === it.id ? "opacity-40" : ""}`}
              >
                {showDrop && (
                  <span
                    aria-hidden
                    className={`absolute inset-y-3 z-20 hidden w-[3px] rounded-full bg-teal-400 md:block ${
                      dropTarget!.side === "before" ? "-left-[7.5px]" : "-right-[7.5px]"
                    }`}
                  />
                )}
                <DeferredColumn visible={visible}>
                {it.kind === "panel" ? (
                  it.id === "x-discovery"
                    ? <XReadingPanel refreshKey={refreshKey} dragHandleProps={dragHandleProps(it.id)} headerAction={focusAction(it.id, itemLabel(it))} />
                    : <TopTenColumn refreshKey={refreshKey} dragHandleProps={dragHandleProps(it.id)} headerAction={focusAction(it.id, itemLabel(it))} />
                ) : (
                  <FeedColumn
                    feed={it.feed}
                    category={category}
                    refreshKey={refreshKey}
                    sortMode={sortMode}
                    query={query}
                    dragHandleProps={dragHandleProps(it.id)}
                    headerAction={focusAction(it.id, itemLabel(it))}
                  />
                )}
                </DeferredColumn>
              </div>
            );
          })}
      </div>
    </main>
  );
}

/** Load on first exposure, then preserve filters and expanded stories while paging. */
function DeferredColumn({ visible, children }: { visible: boolean; children: React.ReactNode }) {
  const [visited, setVisited] = useState(visible);
  if (visible && !visited) setVisited(true);
  return visible || visited ? children : null;
}
