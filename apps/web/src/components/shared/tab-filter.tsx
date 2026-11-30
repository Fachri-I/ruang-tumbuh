"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export interface TabFilterItem {
  value: string;
  label: string;
  count?: number;
}

export interface TabFilterProps {
  tabs: TabFilterItem[];
  value: string;
  onChange: (value: string) => void;
  /** Label grup tab untuk pembaca layar. */
  ariaLabel?: string;
  className?: string;
}

/**
 * Tab filter UIUX 4: pill yang dapat digulir horizontal di mobile, tab aktif
 * `aria-selected`, dan jumlah opsional. Panah kiri/kanan, Home, dan End
 * memindahkan fokus sekaligus memilih tab (pola tabs WAI-ARIA).
 */
export function TabFilter({
  tabs,
  value,
  onChange,
  ariaLabel = "Filter status",
  className,
}: TabFilterProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const currentIndex = tabs.findIndex((tab) => tab.value === value);
    let nextIndex = -1;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = tabs.length - 1;
    }

    const nextTab = tabs[nextIndex];
    if (nextIndex < 0 || !nextTab) return;

    event.preventDefault();
    buttonRefs.current[nextIndex]?.focus();
    onChange(nextTab.value);
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      className={cn(
        "flex items-center gap-[var(--space-2)] overflow-x-auto pb-1",
        className,
      )}
    >
      {tabs.map((tab, index) => {
        const selected = tab.value === value;

        return (
          <button
            key={tab.value}
            ref={(node) => {
              buttonRefs.current[index] = node;
            }}
            type="button"
            role="tab"
            aria-selected={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.value)}
            className={cn(
              "inline-flex min-h-9 shrink-0 items-center gap-[var(--space-2)] rounded-[var(--radius-full)] px-[var(--space-4)] py-[var(--space-2)] text-label md:text-small font-semibold shadow-sm transition-colors max-md:min-h-11",
              selected
                ? "bg-primary text-on-primary"
                : "bg-surface text-text-muted hover:bg-canvas hover:text-text",
            )}
          >
            <span>{tab.label}</span>
            {typeof tab.count === "number" ? (
              <span
                className={cn(
                  "rounded-[var(--radius-full)] px-1.5 py-0.5 text-micro font-bold",
                  selected
                    ? "bg-on-primary/20 text-on-primary"
                    : "bg-canvas text-text-muted",
                )}
              >
                {tab.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
