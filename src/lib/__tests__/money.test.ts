import { describe, expect, it } from "vitest";
import { formatCents, formatCentsInput, toCents } from "../money";

describe("money", () => {
  it("converts decimal strings to integer cents", () => {
    expect(toCents("125.50")).toBe(12550);
    expect(toCents("0.05")).toBe(5);
    expect(toCents("1")).toBe(100);
    expect(toCents("1,250.75")).toBe(125075);
  });

  it("accepts comma decimals and mixed thousands separators", () => {
    expect(toCents("125,50")).toBe(12550);
    expect(toCents("1.250,75")).toBe(125075);
    expect(toCents("1 250,75")).toBe(125075);
  });

  it("rejects invalid input", () => {
    expect(Number.isNaN(toCents("12.345"))).toBe(true);
    expect(Number.isNaN(toCents("abc"))).toBe(true);
    expect(Number.isNaN(toCents(""))).toBe(true);
  });

  it("formats cents for display with a stable locale", () => {
    expect(formatCents(12550)).toBe("125.50");
    expect(formatCents(5)).toBe("0.05");
    expect(formatCents(125075)).toBe("1,250.75");
  });

  it("formats editable input values without locale separators", () => {
    expect(formatCentsInput(12550)).toBe("125.50");
    expect(formatCentsInput(5)).toBe("0.05");
    expect(formatCentsInput(125075)).toBe("1250.75");
  });

  it("round-trips values through the input formatter", () => {
    for (const cents of [0, 5, 12550, 125075, 999999]) {
      expect(toCents(formatCentsInput(cents))).toBe(cents);
    }
  });
});
