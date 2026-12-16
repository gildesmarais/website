import { describe, expect, it } from "vitest"
import { pickActive } from "./tocSpy"

describe("pickActive", () => {
  it("is -1 before the first heading reaches the line", () => {
    expect(pickActive([300, 900], 100)).toBe(-1)
  })
  it("picks the last heading at or above the line", () => {
    expect(pickActive([-800, -20, 400], 100)).toBe(1)
    expect(pickActive([-800, 100, 400], 100)).toBe(1)
  })
  it("picks the last heading when all are above the line", () => {
    expect(pickActive([-800, -200], 100)).toBe(1)
  })
  it("handles no headings", () => {
    expect(pickActive([], 100)).toBe(-1)
  })
})
