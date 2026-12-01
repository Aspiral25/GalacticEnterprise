import { describe, expect, it } from "vitest";
import { statusLabel, statusTone } from "../documents";

describe("document statuses", () => {
  it("has exactly three labels", () => {
    expect(Object.keys(statusLabel)).toEqual(["created", "converted", "closed"]);
    expect(statusLabel.created).toBe("Created");
    expect(statusLabel.converted).toBe("Converted");
    expect(statusLabel.closed).toBe("Closed");
  });

  it("maps each status to a semantic tone", () => {
    expect(statusTone("created")).toBe("amber");
    expect(statusTone("converted")).toBe("indigo");
    expect(statusTone("closed")).toBe("green");
  });
});
