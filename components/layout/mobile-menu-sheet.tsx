"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  BarChart3,
  BookUser,
  Building2,
  CreditCard,
  LogOut,
  Menu,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { LogoutForm } from "@/components/auth/LogoutForm";
import { FeedbackLink } from "@/components/layout/feedback-link";
import { HelpLink } from "@/components/layout/help-link";
import { NotificationBell } from "@/components/layout/notification-bell";
import { SidebarAccount } from "@/components/layout/sidebar-account";
import { useAppUser } from "@/components/layout/app-user-context";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";

type MobileMenuSheetProps = {
  triggerClassName?: string;
};

const rowClass =
  "flex min-h-11 w-full items-center gap-2.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]";

export function MobileMenuSheet({ triggerClassName }: MobileMenuSheetProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const { setupIncomplete, showTeamNav } = useAppUser();
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const html = document.documentElement;
    const body = document.body;
    const previousHtmlOverflow = html.style.overflow;
    const previousBodyOverflow = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = previousHtmlOverflow;
      body.style.overflow = previousBodyOverflow;
    };
  }, [open]);

  function close() {
    setOpen(false);
  }

  function destination(href: string, label: string, icon: LucideIcon) {
    const isActive = pathname === href || pathname.startsWith(`${href}/`);
    const Icon = icon;
    return (
      <Link
        key={href}
        href={href}
        prefetch
        aria-current={isActive ? "page" : undefined}
        onClick={close}
        className={cn(
          rowClass,
          isActive
            ? "bg-[var(--brand-orange-muted)] text-foreground"
            : "text-foreground hover:bg-muted"
        )}
      >
        <Icon
          className={cn(
            "size-4 shrink-0",
            isActive ? "text-[var(--brand-ink)]" : "text-muted-foreground"
          )}
          aria-hidden
        />
        <span className="min-w-0 flex-1 text-left">{label}</span>
      </Link>
    );
  }

  return (
    <Sheet modal open={open} onOpenChange={setOpen}>
      <SheetTrigger
        ref={triggerRef}
        className={cn(
          triggerClassName,
          open && "text-[var(--brand-ink)]"
        )}
        aria-label="More: analytics, contacts, settings and account"
        aria-expanded={open}
        aria-current={open ? "page" : undefined}
      >
        <Menu className="size-[22px] shrink-0" strokeWidth={open ? 2.25 : 2} aria-hidden />
        <span>More</span>
      </SheetTrigger>
      <SheetContent
        side="right"
        showCloseButton={false}
        finalFocus={triggerRef}
        data-mobile-menu="viewport"
        className="top-0 right-0 bottom-0 flex h-dvh max-h-dvh w-full max-w-sm flex-col gap-0 overflow-hidden p-0 sm:max-w-sm"
        style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          height: "100dvh",
          maxHeight: "100dvh",
        }}
      >
        <SheetHeader className="relative shrink-0 border-b px-4 py-3 pr-16 pt-[max(0.75rem,env(safe-area-inset-top))] text-left">
          <SheetTitle>More</SheetTitle>
        </SheetHeader>
        <SheetClose
          className="absolute top-[max(0.5rem,env(safe-area-inset-top))] right-2 inline-flex size-11 items-center justify-center rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-[var(--brand-orange)]"
          aria-label="Close"
        >
          <X className="size-4" />
        </SheetClose>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-3 py-3">
          {setupIncomplete ? null : (
            <nav className="mb-4 flex flex-col gap-1" aria-label="Work">
              <p className="px-3 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Work
              </p>
              {destination("/app/analytics", "Analytics", BarChart3)}
              {destination("/app/contacts", "Contacts", BookUser)}
            </nav>
          )}
          {setupIncomplete ? null : (
            <nav className="flex flex-col gap-1" aria-label="Organisation">
              <p className="px-3 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
                Business
              </p>
              {destination("/app/settings/company", "Company", Building2)}
              {showTeamNav
                ? destination("/app/settings/team", "Team", Users)
                : null}
            </nav>
          )}
          <div className="mt-4 flex flex-col gap-1">
            <p className="px-3 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              Account
            </p>
            {setupIncomplete
              ? null
              : destination("/app/settings/billing", "Plan & billing", CreditCard)}
            {destination("/app/profile", "Profile", UserRound)}
            <div className="flex min-h-11 items-center justify-between gap-2 rounded-lg px-3">
              <span className="text-sm font-medium">Notifications</span>
              <NotificationBell variant="header" />
            </div>
            <HelpLink variant="menu" onNavigate={close} />
            <FeedbackLink
              variant="menu"
              className="min-h-11 rounded-lg px-3 text-sm font-medium text-foreground hover:bg-muted"
            />
            <LogoutForm>
              {(pending) => (
                <button
                  type="submit"
                  className={cn(rowClass, "text-destructive hover:bg-muted")}
                  disabled={pending}
                >
                  <LogOut className="size-4 shrink-0" aria-hidden />
                  <span>{pending ? "Signing out…" : "Sign out"}</span>
                </button>
              )}
            </LogoutForm>
          </div>
          <div className="mt-auto shrink-0 border-t pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <SidebarAccount />
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
