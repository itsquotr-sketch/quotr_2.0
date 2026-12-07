"use client";

import { useEffect, useState } from "react";
import { helpFocusRing } from "@/components/help/help-frame";

/** Opens a question when its section is closed, then scrolls to it. */
function revealSection(id: string): HTMLElement | null {
  const target = document.getElementById(id);
  if (!target) return null;
  if (target instanceof HTMLDetailsElement) target.open = true;
  target.scrollIntoView({ block: "start" });
  return target;
}

/** Hash links scroll the help frame, which is its own scroll container. */
export function HelpHashScroll() {
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!id) return;
    revealSection(id);
  }, []);
  return null;
}

export function HelpOnThisPage({
  items,
}: {
  items: readonly { id: string; heading: string }[];
}) {
  const [active, setActive] = useState(items[0]?.id ?? "");

  useEffect(() => {
    if (items.length === 0 || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((entry) => entry.isIntersecting);
        if (visible[0]) setActive(visible[0].target.id);
      },
      { rootMargin: "0px 0px -70% 0px" }
    );
    for (const item of items) {
      const element = document.getElementById(item.id);
      if (element) observer.observe(element);
    }
    return () => observer.disconnect();
  }, [items]);

  if (items.length === 0) return null;

  return (
    <nav aria-label="On this page">
      <h2 className="mb-1.5 text-xs font-semibold tracking-[0.06em] text-foreground/70 uppercase">
        On this page
      </h2>
      <ul className="space-y-0.5">
        {items.map((item) => {
          const current = item.id === active;
          return (
            <li key={item.id}>
              <a
                href={`#${item.id}`}
                aria-current={current ? "location" : undefined}
                className={`flex min-h-10 items-center rounded-lg px-3 text-sm leading-snug ${helpFocusRing()} ${
                  current
                    ? "bg-white font-semibold shadow-[inset_3px_0_0_var(--brand-orange)]"
                    : "text-foreground/80 hover:bg-white/60"
                }`}
                onClick={(event) => {
                  if (!document.getElementById(item.id)) return;
                  event.preventDefault();
                  revealSection(item.id);
                  setActive(item.id);
                  window.history.replaceState(null, "", `#${item.id}`);
                }}
              >
                {item.heading}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
