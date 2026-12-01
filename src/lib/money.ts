const displayFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Parse a decimal price into integer cents.
 *
 * Accepts "." or a single "," as the decimal separator, and comma/space
 * thousands separators. Examples: "125.50", "125,50", "1,250.75", "1.234,56".
 */
export function toCents(input: string): number {
  let normalized = input.trim().replace(/\s/g, "");
  if (!normalized) return Number.NaN;

  const hasDot = normalized.includes(".");
  const hasComma = normalized.includes(",");

  if (hasDot && hasComma) {
    // Treat the last separator as the decimal separator.
    if (normalized.lastIndexOf(".") > normalized.lastIndexOf(",")) {
      normalized = normalized.replace(/,/g, "");
    } else {
      normalized = normalized.replace(/\./g, "").replace(/,/g, ".");
    }
  } else if (hasComma) {
    const parts = normalized.split(",");
    normalized =
      parts.length === 2 && parts[1].length <= 2
        ? `${parts[0]}.${parts[1]}`
        : normalized.replace(/,/g, "");
  }

  if (!/^\d+(\.\d{0,2})?$/.test(normalized)) return Number.NaN;

  const [whole, fraction = ""] = normalized.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

/** Format integer cents for display, e.g. 12550 -> "125.50". */
export function formatCents(cents: number): string {
  return displayFormatter.format(cents / 100);
}

/**
 * Locale-independent value for editable price inputs.
 * Use this instead of `formatCents(...).replace(/,/g, "")`, which corrupts
 * prices in locales where "," is the decimal separator.
 */
export function formatCentsInput(cents: number): string {
  return (cents / 100).toFixed(2);
}
