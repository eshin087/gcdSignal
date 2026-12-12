"use client";

import { useDeferredValue, useMemo, useRef, useState } from "react";
import { SOURCE_IDS, SOURCE_LABELS } from "@/lib/feeds";
import { cardExcerpt } from "@/lib/card-excerpt";
import { CATEGORIES } from "@/lib/categories";
import {
  exportLibrary, importLibrary, markRead, MAX_IMPORT_BYTES, removeLibrarySearch,
  saveLibrarySearch, searchLibrary, setDismissed, setFollowedTerms, toggleFollowStory,
  toggleLibrarySaved, updateLibraryItem, useArchiveItems, useLibrary,
  type LibraryFilters, type LibraryRecord,
} from "@/lib/use-library";
import type { CategoryId, FeedItem, SourceId } from "@/lib/types";
import { CheckIcon, ChevronDownIcon, SearchIcon, StarIcon, XIcon } from "./icons";
import SourceIcon from "./SourceIcon";
import styles from "./LibraryView.module.css";

const EMPTY_ITEMS: FeedItem[] = [];
const CONTROL = styles.control;
const QUICK_FILTERS = [["saved", "Saved"], ["unread", "Unread"], ["followed", "Following"]] as const;

function NotesEditor({ record }: { record: LibraryRecord }) {
  // Null means untouched: remote saved changes remain visible, while a local
  // unsaved draft survives incoming coverage or cross-tab updates.
  const [note, setNote] = useState<string | null>(null);
  const [collection, setCollection] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  return (
    <details className={styles.notes}>
      <summary><svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M3 2h14v11l-5 5H3zM7 7h6M7 11h3m2 7v-5h5" /></svg><span>{record.collection ? `Collection: ${record.collection}` : "Collection & personal note"}{record.note ? " · Has note" : ""}</span><ChevronDownIcon /></summary>
      <form className="grid gap-3 pb-3" onSubmit={(event) => { event.preventDefault(); updateLibraryItem(record.storyId, { ...(note !== null ? { note } : {}), ...(collection !== null ? { collection } : {}) }); setNote(null); setCollection(null); setSaved(true); }}>
        <label className="grid gap-1 text-sm">Collection<input className={CONTROL} value={collection ?? record.collection} maxLength={100} onChange={(event) => { setCollection(event.target.value); setSaved(false); }} placeholder="e.g. Work ideas" /></label>
        <label className="grid gap-1 text-sm">Personal note<textarea aria-label="Personal note" className={`${CONTROL} min-h-24 py-2`} value={note ?? record.note} maxLength={10000} onChange={(event) => { setNote(event.target.value); setSaved(false); }} placeholder="What you want to remember" /></label>
        <div><button type="submit" className={CONTROL}>Save note & collection</button>{saved && <span className="ml-3 text-sm" role="status">Updated</span>}</div>
      </form>
    </details>
  );
}

export default function LibraryView({ query, onQueryChange, items = EMPTY_ITEMS }: { query: string; onQueryChange: (query: string) => void; items?: readonly FeedItem[] }) {
  useArchiveItems(items);
  const library = useLibrary();
  const [filters, setFilters] = useState<LibraryFilters>({});
  const [limit, setLimit] = useState(40);
  const [order, setOrder] = useState("latest");
  const [searchName, setSearchName] = useState("");
  const [followTerm, setFollowTerm] = useState("");
  const [message, setMessage] = useState("");
  const [importing, setImporting] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const deferredQuery = useDeferredValue(query);
  const filterSummary = [
    filters.source && SOURCE_LABELS[filters.source as SourceId],
    filters.topic && CATEGORIES[filters.topic as CategoryId]?.label, filters.kind, filters.after,
  ].filter(Boolean).join(" / ");
  const activeFilters = useMemo(() => ({ ...filters, query: deferredQuery }), [filters, deferredQuery]);
  const matching = useMemo(() => {
    const results = searchLibrary(library.records, activeFilters);
    if (order === "oldest") return results.reverse();
    if (order === "collected") return results.sort((a, b) => b.firstSeenAt - a.firstSeenAt);
    return results;
  }, [library.records, activeFilters, order]);
  const counts = useMemo(() => {
    const total = { saved: 0, unread: 0, followed: 0 };
    for (const record of library.records) {
      if (record.dismissedAt && !filters.includeDismissed) continue;
      if (record.savedAt) total.saved++;
      if (record.followedAt) total.followed++;
      if (!record.readAt) total.unread++;
    }
    return total;
  }, [library.records, filters.includeDismissed]);
  const collections = useMemo(() => [...new Set(library.records.map((record) => record.collection).filter(Boolean))].sort(), [library.records]);
  const updateFilter = (patch: Partial<LibraryFilters>) => { setFilters((current) => ({ ...current, ...patch })); setLimit(40); };
  const download = () => {
    const blob = new Blob([exportLibrary()], { type: "application/json" });
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = `signal-library-${new Date().toISOString().slice(0, 10)}.json`; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage("Backup downloaded. Store it somewhere safe.");
  };
  const importFile = async (file: File) => {
    setImporting(true); setMessage("");
    try {
      if (file.size > MAX_IMPORT_BYTES) throw new Error("Backup is too large. Maximum file size is 25 MB.");
      const count = await importLibrary(await file.text());
      setMessage(`Merged ${count} stories. Existing notes and saved items were preserved. Check for storage warnings before closing this tab.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "The backup could not be imported."); }
    finally { setImporting(false); if (inputRef.current) inputRef.current.value = ""; }
  };

  const clear = () => { setFilters({}); onQueryChange(""); setLimit(40); };
  const filtering = Boolean(query || Object.entries(filters).some(([key, value]) => key !== "query" && value));

  return (
    <section aria-label="Research library" className={styles.library}>
      <div className={styles.head}>
        <h1>
          <svg viewBox="0 0 30 25" fill="currentColor" aria-hidden shapeRendering="crispEdges">
            <path d="M0 4h6v19H0zm8-3h6v22H8zm9 3 6-2 7 19-6 2z"/>
            <path fill="var(--paper)" d="M0 7h6v2H0zm8-2h6v2H8zm0 13h6v2H8zm10-11 6-2 .7 2-6 2zm4 11 6-2 .7 2-6 2z"/>
          </svg>
          Your research library
        </h1>
        <details className={styles.backup}>
          <summary>Backups<ChevronDownIcon /></summary>
          <div>
            <p>Saved stories and notes stay in this browser. Export a copy to keep them when you switch browsers.</p>
            <button className={CONTROL} onClick={download} disabled={!library.ready}>Export backup</button>
            <button className={CONTROL} onClick={() => inputRef.current?.click()} disabled={!library.ready || importing}>{importing ? "Importing…" : "Import backup"}</button>
            <input ref={inputRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-label="Choose Signal backup" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); }} />
          </div>
        </details>
      </div>
      {library.storageWarning && <p role="alert" className={styles.warning}>{library.storageWarning}</p>}
      {message && <p role="status" className={styles.message}>{message}</p>}
      <div className={styles.workspace}>
        <label className={styles.search}>
          <SearchIcon className="size-5" />
          <input id="library-search" type="search" aria-label="Search your collection" value={query}
            placeholder="Search titles, sources and notes"
            onChange={(event) => { onQueryChange(event.target.value); setLimit(40); }} />
        </label>
        <aside className={styles.sidebar} aria-label="Library filters">
          <div className={styles.filtersTitle}>
            <span>Filter stories</span>
            {filtering && <button onClick={clear}>Clear filters</button>}
          </div>
          <div className={styles.quick}>
            {QUICK_FILTERS.map(([key, label]) => <label key={key}>
              <input type="checkbox" checked={!!filters[key]} aria-label={label} onChange={(event) => updateFilter({ [key]: event.target.checked })} />
              <span>{label}</span>
              <span aria-hidden="true">{counts[key]}</span>
            </label>)}
          </div>
          {collections.length > 0 && <select aria-label="Collection" className={CONTROL} value={filters.collection ?? ""} onChange={(event) => updateFilter({ collection: event.target.value })}>
            <option value="">All collections</option>
            {collections.map((collection) => <option key={collection}>{collection}</option>)}
          </select>}
          <details className={styles.disclosure}>
            <summary>More filters{filterSummary && " · " + filterSummary}</summary>
            <div className={styles.inputs}>
              <label className="grid gap-1 text-xs">Source<select className={CONTROL} value={filters.source ?? ""} onChange={(event) => updateFilter({ source: event.target.value })}><option value="">All sources</option>{SOURCE_IDS.map((id) => <option key={id} value={id}>{SOURCE_LABELS[id]}</option>)}</select></label>
              <label className="grid gap-1 text-xs">Topic<select className={CONTROL} value={filters.topic ?? ""} onChange={(event) => updateFilter({ topic: event.target.value })}><option value="">All topics</option>{Object.entries(CATEGORIES).filter(([id]) => id !== "trending").map(([id, category]) => <option key={id} value={id}>{category.label}</option>)}</select></label>
              <label className="grid gap-1 text-xs">Content type<select className={CONTROL} value={filters.kind ?? ""} onChange={(event) => updateFilter({ kind: event.target.value })}><option value="">All types</option>{["News", "Release", "Tool", "Tutorial", "Research", "Security", "Discussion", "Commentary"].map((kind) => <option key={kind}>{kind}</option>)}</select></label>
              <label className="grid gap-1 text-xs">Published since<input type="date" className={`${CONTROL} min-w-0`} value={filters.after ?? ""} onChange={(event) => updateFilter({ after: event.target.value })} /></label>
            </div>
            <label className={styles.dismissed}>
              <input type="checkbox" checked={!!filters.includeDismissed} onChange={(event) => updateFilter({ includeDismissed: event.target.checked })} />
              Include dismissed
            </label>
          </details>
          <details className={styles.disclosure}>
            <summary>Saved searches</summary>
            <form className="mb-3 flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); saveLibrarySearch(searchName || query || "My search", { ...filters, query }); setSearchName(""); }}><input className={`${CONTROL} min-w-0 grow basis-40`} aria-label="Name this search" value={searchName} maxLength={100} onChange={(event) => setSearchName(event.target.value)} placeholder="Name this search" /><button className={CONTROL} type="submit">Save current search</button></form>
            <ul className="mb-3">{library.savedSearches.map((search) => <li key={search.id} className="flex items-center justify-between gap-2"><button className={`${styles.textAction} text-left`} onClick={() => { setFilters(search.filters); onQueryChange(search.filters.query ?? ""); setLimit(40); }}>{search.name}</button><button className={styles.textAction} aria-label={`Remove saved search ${search.name}`} onClick={() => removeLibrarySearch(search.id)}>Remove</button></li>)}</ul>
          </details>
          <details className={styles.disclosure}>
            <summary>Followed topics</summary>
            <form className="mb-3 flex flex-wrap gap-2" onSubmit={(event) => { event.preventDefault(); setFollowedTerms([...library.followedTerms, followTerm]); setFollowTerm(""); }}><input className={`${CONTROL} min-w-0 grow basis-40`} aria-label="Company or topic to follow" value={followTerm} maxLength={100} onChange={(event) => setFollowTerm(event.target.value)} placeholder="Company or topic" /><button className={CONTROL} type="submit">Follow</button></form>
            <p className="mb-2 text-xs">Follow a company or topic to see matching stories in the Brief’s Following section.</p>
            <div className="mb-3 flex flex-wrap gap-2">{library.followedTerms.map((term) => <button key={term} className={CONTROL} onClick={() => setFollowedTerms(library.followedTerms.filter((entry) => entry !== term))} aria-label={`Unfollow ${term}`}>{term} ×</button>)}</div>
          </details>

          <p className={styles.local}>Stored in this browser. Recent stories stay for 30 days, up to 5,000. Saved stories and notes stay until removed.</p>
        </aside>
        <div className={styles.results}>
          <div className={styles.resultSummary}>
            <p role="status">{library.ready
              ? <><strong>{matching.length.toLocaleString()}</strong> {filtering ? "matching " : ""}{matching.length === 1 ? "story" : "stories"}</>
              : "Opening your library…"}</p>
            <select value={order} aria-label="Sort library" onChange={(event) => { setOrder(event.target.value); setLimit(40); }}>
              <option value="latest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="collected">Recently collected</option>
            </select>
          </div>
          {matching.slice(0, limit).map((record) => {
            const { item } = record;
            const excerpt = cardExcerpt(item);
            const published = new Date(item.timestamp);
            const origin = item.sourceMeta || SOURCE_LABELS[item.source];
            return <article key={record.storyId} className={styles.entry}>
              <div className={styles.byline}>
                <SourceIcon source={item.source} />
                <strong>{origin}</strong>
                {item.author && item.author !== origin && <span className={styles.author}>{item.author}</span>}
                <time dateTime={item.timestamp} title={published.toLocaleString()}>{published.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</time>
                {item.curation?.kind && <span className={styles.kind} data-kind={item.curation.kind}>{item.curation.kind}</span>}
                {record.readAt && <span>Read</span>}
                {record.dismissedAt && <span>Dismissed</span>}
              </div>
              <h2><a href={item.externalUrl ?? item.url} target="_blank" rel="noopener noreferrer">{item.title}</a></h2>
              {excerpt && <p className="line-clamp-2">{excerpt}</p>}
              <div className={styles.actions}>
                <button aria-pressed={!!record.readAt} onClick={() => markRead(item, !record.readAt)}>
                  <CheckIcon className="size-4" />{record.readAt ? "Mark unread" : "Mark read"}
                </button>
                <button aria-pressed={!!record.savedAt} onClick={() => toggleLibrarySaved(item)}>
                  <StarIcon filled={!!record.savedAt} />{record.savedAt ? "Unsave" : "Save"}
                </button>
                <button aria-pressed={!!record.followedAt} onClick={() => toggleFollowStory(item)}>
                  <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M3 14h14l-2-3V8A5 5 0 0 0 5 8v3zM8 17h4"/></svg>
                  {record.followedAt ? "Unfollow story" : "Follow story"}
                </button>
                <button onClick={() => setDismissed(item, !record.dismissedAt)}>
                  {!record.dismissedAt && <XIcon />}{record.dismissedAt ? "Restore" : "Dismiss"}
                </button>
                <NotesEditor record={record} />
              </div>
            </article>;
          })}
          {library.ready && matching.length === 0 && <div className={styles.empty}>
            <h2>{filtering ? "No matches" : "Your library is empty"}</h2>
            <p>{filtering ? "Try a shorter search or clear the filters." : "Browse the Brief or Deck to collect stories, or import a backup."}</p>
            {filtering && <button className={CONTROL} onClick={clear}>Show all stories</button>}
          </div>}
          {matching.length > limit && <button className={`${CONTROL} mx-auto my-5 block`} onClick={() => setLimit((value) => value + 40)}>Show {Math.min(40, matching.length - limit)} more</button>}
        </div>
      </div>
    </section>
  );
}
