export function isoDate(value: string | number | null | undefined): string | null {
  const date = new Date(value || NaN);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
