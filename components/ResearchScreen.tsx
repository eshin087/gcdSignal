"use client";

import { useMemo } from "react";
import { useForYou } from "@/lib/use-foryou";
import type { CategoryId, VisibleFeed } from "@/lib/types";
import LibraryView from "./LibraryView";
import styles from "./LibraryView.module.css";

export default function ResearchScreen({ feeds, category, refreshKey, query, onQueryChange }: {
  feeds: VisibleFeed[]; category: CategoryId; refreshKey: number; query: string; onQueryChange: (q: string) => void;
}) {
  const { perSource, failures, status } = useForYou(feeds, category, refreshKey);
  const items = useMemo(() => perSource.flatMap((s) => [...s.unseen, ...s.seenTail]), [perSource]);
  return <main className="min-w-0 flex-1">
    <div className="mx-auto w-full max-w-[1360px] px-4 sm:px-6">
      {status === "loading" && <p role="status" className={styles.message}>Updating your collection. Saved items are available below.</p>}
      {!!failures.length && <p role="status" className={styles.warning}>Updates unavailable for {failures.map((f) => f.label).join(", ")}. Your existing collection remains searchable.</p>}
    </div>
    <LibraryView query={query} onQueryChange={onQueryChange} items={items} />
  </main>;
}
