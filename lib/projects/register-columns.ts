/**
 * One desktop column definition for the Jobs register (UI v5 mock):
 * Job · Stage · Value incl GST · Next step · Updated · menu.
 * The header row and every job row must use this class so the columns
 * cannot drift. Job is the only flexible column. Stage fits "Estimate
 * ready". Value fits "$1,234,567". Next fits "Prepare final pricing".
 * Updated stays on one line. The last column is the overflow control.
 */
export const PROJECT_REGISTER_GRID =
  "grid grid-cols-[minmax(0,1fr)_8.5rem_7.5rem_minmax(11rem,14rem)_6.5rem_2.75rem] items-center gap-x-3";
