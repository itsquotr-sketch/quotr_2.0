import { AuthShell } from "@/components/auth/AuthShell";
import { KeyboardInsetWatcher } from "@/components/layout/keyboard-inset-watcher";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      data-auth-scroll
      className="fixed inset-0 overflow-y-auto print:static print:h-auto print:overflow-visible"
    >
      {/* Phones: shrink this panel to the space above the keyboard so the
          email and password boxes scroll into view while typing. */}
      <KeyboardInsetWatcher />
      <AuthShell>{children}</AuthShell>
    </div>
  );
}
