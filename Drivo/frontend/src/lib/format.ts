/**
 * Formats integer paise to whole Indian Rupees (safe for Server and Client Components).
 */
export function formatRupeesFromPaise(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) {
    return '₹0';
  }
  const rupees = Math.round(paise / 100);
  return `₹${rupees.toLocaleString('en-IN')}`;
}
