import assert from "node:assert/strict";
import test from "node:test";
import { effectiveRank } from "../app/lib/portfolio.ts";

test("independent equal-risk exposures have one effective bet each", () => {
  assert.ok(Math.abs(effectiveRank([[2, 0], [0, 2]]) - 2) < 1e-9);
});

test("perfectly overlapping exposures have one effective bet", () => {
  assert.ok(Math.abs(effectiveRank([[2, 2], [2, 2]]) - 1) < 1e-9);
});

test("unequal diagonal covariance has the expected entropy", () => {
  const expected = Math.exp(-(.8 * Math.log(.8) + .2 * Math.log(.2)));
  assert.ok(Math.abs(effectiveRank([[4, 0], [0, 1]]) - expected) < 1e-9);
});
