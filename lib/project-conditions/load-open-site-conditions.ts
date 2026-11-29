import "server-only";

import { cache } from "react";
import {
  openSiteConditions,
  type OpenSiteConditions,
} from "@/lib/project-conditions/open-site-conditions";
import type { AuthOrgContext } from "@/lib/security/auth-org-context";

/** Read-only: saved constraints + included work area types for the open-conditions note. */
export const loadOpenSiteConditions = cache(
  async (auth: AuthOrgContext, projectId: string): Promise<OpenSiteConditions | null> => {
    try {
      const [constraints, workAreas] = await Promise.all([
        auth.supabase
          .from("constraints")
          .select("key, value")
          .eq("project_id", projectId)
          .eq("org_id", auth.orgId),
        auth.supabase
          .from("work_areas")
          .select("type, status")
          .eq("project_id", projectId)
          .eq("org_id", auth.orgId),
      ]);
      if (constraints.error || workAreas.error) return null;
      return openSiteConditions({
        constraints: (constraints.data ?? []) as { key: string; value: unknown }[],
        workAreaTypes: (workAreas.data ?? [])
          .filter((row) => row.status !== "excluded")
          .map((row) => String(row.type)),
      });
    } catch {
      return null;
    }
  }
);
