import { expect, test } from "vitest";
import { clamp, fitDistance, pose, THICK } from "./physics";
test("range and closed leaf clearance", () => {
	expect(pose(-1)).toEqual(pose(0));
	expect(pose(2)).toEqual(pose(1));
	expect(pose(1).lift).toBeGreaterThan(THICK);
	expect(pose(1).left - pose(1).right).toBeCloseTo(Math.PI);
	expect(clamp(25, -1, 1)).toBe(1);
});
test("narrow viewport widens framing", () => {
	expect(fitDistance(0.5)).toBeGreaterThan(fitDistance(2));
	expect(Number.isFinite(fitDistance(0))).toBe(true);
});
