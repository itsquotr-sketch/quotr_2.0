"use client";

import Link from "next/link";
import { CircleHelp } from "lucide-react";
import { useHelpPanel } from "@/components/help/help-panel";
import { cn } from "@/lib/utils";

type HelpLinkProps = {
  className?: string;
  variant?: "menu" | "sidebar-footer" | "text";
  onNavigate?: () => void;
};

/**
 * Inside the app, Help opens the help panel beside the current page.
 * Anywhere else it is a link to the public help centre.
 */
export function HelpLink({
  className,
  variant = "sidebar-footer",
  onNavigate,
}: HelpLinkProps) {
  const panel = useHelpPanel();
  const classes = cn(
    variant === "sidebar-footer" &&
      "flex min-h-11 w-full items-center gap-1.5 rounded-md px-2.5 text-left text-[13px] text-sidebar-foreground outline-none transition-colors hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar print:hidden",
    variant === "menu" &&
      "flex min-h-11 w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 text-left text-sm font-medium text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]",
    variant === "text" &&
      "inline-flex min-h-11 items-center text-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)] focus-visible:ring-offset-2",
    className
  );
  const icon =
    variant === "text" ? null : (
      <CircleHelp
        className={
          variant === "sidebar-footer" ? "size-3.5 opacity-70" : "size-4 shrink-0 text-muted-foreground"
        }
        aria-hidden
      />
    );
  const label = variant === "text" ? "Help" : "Help and support";

  if (panel) {
    return (
      <button
        type="button"
        className={classes}
        aria-haspopup="dialog"
        data-help-open
        onClick={() => {
          onNavigate?.();
          panel.openHelp();
        }}
      >
        {icon}
        {label}
      </button>
    );
  }

  return (
    <Link href="/help" onClick={onNavigate} className={classes}>
      {icon}
      {label}
    </Link>
  );
}
