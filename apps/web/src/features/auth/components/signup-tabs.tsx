"use client";

import { useRef, type KeyboardEvent } from "react";
import { cn } from "@/lib/utils";

export type SignupRole = "student" | "organizer";

const TABS: ReadonlyArray<{ value: SignupRole; label: string }> = [
  { value: "student", label: "Saya mahasiswa" },
  { value: "organizer", label: "Saya penyelenggara" },
];

export interface SignupTabsProps {
  value: SignupRole;
  onChange: (value: SignupRole) => void;
}

/**
 * Tab peran P-03. Pola tabs WAI-ARIA: roving tabindex, panah kiri/kanan,
 * Home, dan End memindahkan fokus sekaligus memilih tab.
 */
export function SignupTabs({ value, onChange }: SignupTabsProps) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const currentIndex = TABS.findIndex((tab) => tab.value === value);
    let nextIndex = -1;

    if (event.key === "ArrowRight") {
      nextIndex = (currentIndex + 1) % TABS.length;
    } else if (event.key === "ArrowLeft") {
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = TABS.length - 1;
    }

    const nextTab = TABS[nextIndex];
    if (nextIndex < 0 || !nextTab) return;

    event.preventDefault();
    buttonRefs.current[nextIndex]?.focus();
    onChange(nextTab.value);
  }

  return (
    <div
      role="tablist"
      aria-label="Tipe akun"
      onKeyDown={handleKeyDown}
      className="mb-[var(--space-6)] flex gap-[var(--space-1)] rounded-[var(--radius-full)] border border-border bg-canvas p-[var(--space-1)]"
    >
      {TABS.map((tab, index) => {
        const selected = tab.value === value;

        return (
          <button
            key={tab.value}
            ref={(node) => {
              buttonRefs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`signup-tab-${tab.value}`}
            aria-selected={selected}
            aria-controls={`signup-panel-${tab.value}`}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(tab.value)}
            className={cn(
              "min-h-9 flex-1 rounded-[var(--radius-full)] px-[var(--space-4)] py-[var(--space-2)] text-center text-small font-semibold transition-colors max-md:min-h-11",
              selected
                ? "bg-primary text-on-primary shadow-sm"
                : "text-text-muted hover:text-text",
            )}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
