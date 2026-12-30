import { expect, it } from "vitest";
import { qualityFor } from "@/m010/island/lite";
it("preserves the previous light effects preference", () => {
  expect(qualityFor("1", false)).toBe("Low");
  expect(qualityFor("0", false)).toBe("Balanced");
});
it("limits high effects under a power or motion constraint", () => {
  expect(qualityFor("High", true)).toBe("Low");
  expect(qualityFor("High", false)).toBe("High");
  expect(qualityFor(null, false)).toBe("Balanced");
});
