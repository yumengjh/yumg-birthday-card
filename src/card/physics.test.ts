import { expect, test } from "vitest";
import {
	axis,
	cssRotation,
	distance,
	dragRotation,
	fitDistance,
	HOME,
	multiply,
	pose,
	rotate,
	slerp,
	THICK,
} from "./physics";
test("fold range and closed leaf clearance", () => {
	expect(pose(-1)).toEqual(pose(0));
	expect(pose(2)).toEqual(pose(1));
	expect(pose(1).left - pose(1).right).toBeCloseTo(Math.PI);
	expect(pose(1).lift).toBeGreaterThan(THICK * 2);
});
test("both horizontal and vertical rotations can complete full turns", () => {
	const unit: [number, number, number, number] = [0, 0, 0, 1];
	for (const [x, y] of [
		[1, 0],
		[0, 1],
	]) {
		let q = unit;
		for (let i = 0; i < 24; i++) {
			q = dragRotation(q, x, y, Math.PI / 12);
			if (i === 11) expect(rotate(q, [0, 0, 1])[2]).toBeCloseTo(-1);
		}
		expect(distance(unit, q)).toBeLessThan(1e-6);
	}
});
test("combined axes produce roll, no singularity", () => {
	const a = multiply(axis(0, 1, 0, Math.PI / 2), axis(1, 0, 0, Math.PI / 2));
	expect(Math.hypot(...a)).toBeCloseTo(1);
	expect(cssRotation(a)).toMatch(/^matrix3d\(/);
	expect(distance(slerp(HOME, a, 1), a)).toBeLessThan(1e-5);
});
test("camera frames arbitrary angles and phone", () => {
	expect(fitDistance(0.5)).toBeGreaterThan(fitDistance(2));
	expect(Number.isFinite(fitDistance(0))).toBe(true);
	expect(fitDistance(1, axis(0, 0, 1, Math.PI * 0.45))).toBeGreaterThan(0);
});
