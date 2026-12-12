"use client";

import { useEffect, useRef, useState } from "react";
import { useDashboard } from "./DashboardContext";
import BriefView from "./BriefView";

export default function BriefRoute() {
  const { category, refreshKey, onFocusChange } = useDashboard();
  const [focused, setFocused] = useState(false);
  const enterButton = useRef<HTMLElement | null>(null);
  const exitButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!focused) return;
    onFocusChange(true);
    exitButton.current?.focus({ preventScroll: true });
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) setFocused(false);
    };
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("keydown", escape);
      onFocusChange(false);
      const trigger = enterButton.current;
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
  }, [focused, onFocusChange]);

  return <div data-focus-mode={focused} data-feed-id="brief" className="brief-route">
    {focused && <div className="brief-focus">
      <span>Focus · Brief</span>
      <button className="action-button" ref={exitButton} onClick={() => setFocused(false)}>Exit focus <span aria-hidden>↙</span></button>
    </div>}
    <BriefView refreshKey={refreshKey} category={category} focusActive={focused} onFocus={(button) => {
      enterButton.current = button;
      setFocused(true);
    }} />
  </div>;
}
