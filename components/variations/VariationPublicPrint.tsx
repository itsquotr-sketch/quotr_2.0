"use client";

import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";

/** UI v5: the Print button in the client variation header (short label on a phone). */
export function VariationPublicPrint() {
  return (
    <Button type="button" variant="outline" className="h-11 shrink-0" aria-label="Print / Save PDF" onClick={() => window.print()}>
      <Printer className="size-4 sm:mr-2" aria-hidden />
      <span className="sm:hidden">PDF</span>
      <span className="hidden sm:inline">Print / Save PDF</span>
    </Button>
  );
}
