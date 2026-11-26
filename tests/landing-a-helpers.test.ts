import { describe, expect, it } from "vitest";
import { moveSplit, nearestDivider, signalMinute, SPLIT_GAP, SPLIT_MAX, SPLIT_MIN } from "@/components/landing/fx";

describe("fractured Meridian dividers", () => {
  it("clamps inside the stage", () => {
    expect(moveSplit([33, 67], 0, -20)[0]).toBe(SPLIT_MIN);
    expect(moveSplit([33, 67], 1, 140)[1]).toBe(SPLIT_MAX);
  });
  it("never lets the dividers cross or crowd each other", () => {
    expect(moveSplit([33, 67], 0, 90)).toEqual([67 - SPLIT_GAP, 67]);
    expect(moveSplit([33, 67], 1, 10)).toEqual([33, 33 + SPLIT_GAP]);
  });
  it("grabs the nearest divider", () => {
    expect(nearestDivider([33, 67], 40)).toBe(0);
    expect(nearestDivider([33, 67], 60)).toBe(1);
  });
});

describe("03:17 readout", () => {
  it("runs 03:14 → 03:17 and holds", () => {
    expect(signalMinute(0)).toBe(14);
    expect(signalMinute(0.5)).toBe(16);
    expect(signalMinute(0.82)).toBe(17);
    expect(signalMinute(1)).toBe(17);
  });
});
