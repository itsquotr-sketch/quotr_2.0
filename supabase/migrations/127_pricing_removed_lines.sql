-- 127 — lines the builder deleted from a pricing sheet.
-- Owner decision 2026-12-02: a deleted generated line stays deleted.
-- "Update pricing" used to add every estimate line with no matching sheet row
-- back as new, so a deleted line returned after the estimate changed.
-- Each entry: { key, label, work_area_id, removed_at }. The key is the line's
-- requirement scope (or work area + component + label) and survives the
-- estimate being rebuilt.
-- Additive. Existing documents get an empty list. No existing data changes.

alter table public.pricing_documents
  add column if not exists removed_lines jsonb not null default '[]'::jsonb;

comment on column public.pricing_documents.removed_lines is
  'Generated lines the builder deleted from this pricing sheet. Update pricing does not add them back; Add it back removes an entry.';
