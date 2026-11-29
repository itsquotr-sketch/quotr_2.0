/**
 * Question contract E: a failed save must not look selected.
 * Dropping the local value makes the control fall back to the saved answer.
 */
export function withoutLocalValue<T>(
  values: Readonly<Record<string, T>>,
  candidateId: string
): Record<string, T> {
  if (!Object.prototype.hasOwnProperty.call(values, candidateId)) {
    return values as Record<string, T>;
  }
  const next = { ...values };
  delete next[candidateId];
  return next;
}
