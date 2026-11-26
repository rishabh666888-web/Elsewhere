import { describe, expect, it } from "vitest";
import { parseCoordinates, sameCoordinates } from "@/lib/coords";

describe("coordinates", () => {
  it("parses hemispheres into signed decimals", () => {
    expect(parseCoordinates("03.170° S, 71.317° W")).toEqual({ lat: -3.17, lon: -71.317 });
    expect(parseCoordinates("17.317 N 03.170 W")).toEqual({ lat: 17.317, lon: -3.17 });
  });
  it("rejects garbage and out-of-range values", () => {
    expect(parseCoordinates("hello")).toBeNull();
    expect(parseCoordinates("95.0 N, 10 E")).toBeNull();
    expect(parseCoordinates("")).toBeNull();
  });
  it("compares with tolerance", () => {
    expect(sameCoordinates(parseCoordinates("3.17 S, 71.317 W"), parseCoordinates("03.170° S, 71.317° W"))).toBe(true);
    expect(sameCoordinates(parseCoordinates("3.18 S, 71.317 W"), parseCoordinates("03.170° S, 71.317° W"))).toBe(false);
  });
});
