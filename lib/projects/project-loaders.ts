import "server-only";

import { cache } from "react";
import { notFound } from "next/navigation";
import type { AuthOrgContext } from "@/lib/security/auth-org-context";
import {
  getAuthOrgContext,
  requireAuthOrgContext,
} from "@/lib/security/auth-org-context";
import {
  getProjectSelect,
  isMissingBusinessStatusColumnsError,
  isMissingClientEmailColumnError,
  isMissingCustomerIdColumnError,
  isMissingLifecycleColumnsError,
  markBusinessStatusColumnsUnavailable,
  markClientEmailColumnUnavailable,
  markCustomerIdColumnUnavailable,
  markLifecycleColumnsUnavailable,
  probeProjectSchemaColumns,
  withLifecycleDefaults,
} from "@/lib/projects/query-utils";
import type { Project } from "@/lib/projects/types";

/**
 * UI v5 speed: request-scoped React cache so a shared job layout and its page can
 * both ask for this without a second database round trip. React cache is not kept
 * inside server actions here (see auth-org-context), so mutations never read stale data.
 */
const getProjectWithContextCached = cache(
  (context: AuthOrgContext, projectId: string): Promise<Project> =>
    getProjectWithContextUncached(context, projectId, false)
);

export function getProjectWithContext(
  context: AuthOrgContext,
  projectId: string,
  retried = false
): Promise<Project> {
  return retried
    ? getProjectWithContextUncached(context, projectId, true)
    : getProjectWithContextCached(context, projectId);
}

async function getProjectWithContextUncached(
  context: AuthOrgContext,
  projectId: string,
  retried: boolean
): Promise<Project> {
  const {
    lifecycleAvailable,
    businessStatusAvailable,
    clientEmailAvailable,
    customerIdAvailable,
  } = await probeProjectSchemaColumns(context.supabase);

  let query = context.supabase
    .from("projects")
    .select(
      getProjectSelect(
        lifecycleAvailable,
        businessStatusAvailable,
        clientEmailAvailable,
        customerIdAvailable
      )
    )
    .eq("id", projectId)
    .eq("org_id", context.orgId);

  if (lifecycleAvailable) {
    query = query.is("deleted_at", null);
  }

  const { data: project, error } = await query.maybeSingle();

  if (error) {
    if (isMissingLifecycleColumnsError(error) && !retried) {
      markLifecycleColumnsUnavailable();
      return getProjectWithContext(context, projectId, true);
    }

    if (isMissingBusinessStatusColumnsError(error) && !retried) {
      markBusinessStatusColumnsUnavailable();
      return getProjectWithContext(context, projectId, true);
    }

    if (isMissingClientEmailColumnError(error) && !retried) {
      markClientEmailColumnUnavailable();
      return getProjectWithContext(context, projectId, true);
    }

    if (isMissingCustomerIdColumnError(error) && !retried) {
      markCustomerIdColumnUnavailable();
      return getProjectWithContext(context, projectId, true);
    }

    console.error("[getProject] query failed:", error.message);
    notFound();
  }

  if (!project) {
    notFound();
  }

  const mapped = withLifecycleDefaults(
    project as unknown as Record<string, unknown>
  );

  if (lifecycleAvailable && mapped.deleted_at) {
    notFound();
  }

  return mapped;
}

export async function getProjectForRequest(projectId: string): Promise<Project> {
  const context = await getAuthOrgContext();
  if (!context) {
    notFound();
  }
  return getProjectWithContext(context, projectId);
}

export async function requireProjectPageAuth() {
  const auth = await requireAuthOrgContext();
  if (!auth.ok) {
    notFound();
  }
  return auth;
}
