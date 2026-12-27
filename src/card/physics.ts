export const PAGE_W = 2.06,
	PAGE_H = 2.78,
	THICK = 0.014,
	GAP = 0.006;
export type Quaternion = [number, number, number, number];
export type State = { orientation: Quaternion; fold: number };
export const clamp = (x: number, lo: number, hi: number) =>
	Math.min(hi, Math.max(lo, x));
export function normalize(q: Quaternion): Quaternion {
	const l = Math.hypot(...q) || 1;
	return q.map((v) => v / l) as Quaternion;
}
export function axis(
	x: number,
	y: number,
	z: number,
	angle: number,
): Quaternion {
	const l = Math.hypot(x, y, z);
	if (l < 1e-10) return [0, 0, 0, 1];
	const s = Math.sin(angle / 2) / l;
	return [x * s, y * s, z * s, Math.cos(angle / 2)];
}
export function multiply(a: Quaternion, b: Quaternion): Quaternion {
	const [x, y, z, w] = a,
		[i, j, k, l] = b;
	return normalize([
		w * i + x * l + y * k - z * j,
		w * j - x * k + y * l + z * i,
		w * k + x * j - y * i + z * l,
		w * l - x * i - y * j - z * k,
	]);
}
export const HOME = multiply(
	axis(0, 1, 0, -0.22),
	multiply(axis(1, 0, 0, 0.2), axis(0, 0, 1, -0.045)),
);
export function dragRotation(
	q: Quaternion,
	dx: number,
	dy: number,
	scale: number,
) {
	const l = Math.hypot(dx, dy);
	if (!l) return q;
	// Rotations are about screen-space axes; no limits, no Euler singularities.
	return multiply(axis(dy, dx, 0, l * scale), q);
}
export function distance(a: Quaternion, b: Quaternion) {
	return (
		2 * Math.acos(clamp(Math.abs(a.reduce((n, x, i) => n + x * b[i], 0)), 0, 1))
	);
}
export function slerp(a: Quaternion, b: Quaternion, t: number): Quaternion {
	let dot = a.reduce((n, x, i) => n + x * b[i], 0),
		target = b;
	if (dot < 0) {
		dot = -dot;
		target = b.map((x) => -x) as Quaternion;
	}
	if (dot > 0.9995)
		return normalize(a.map((x, i) => x + (target[i] - x) * t) as Quaternion);
	const th = Math.acos(clamp(dot, -1, 1)),
		s = Math.sin(th);
	return normalize(
		a.map(
			(x, i) => (Math.sin((1 - t) * th) * x + Math.sin(t * th) * target[i]) / s,
		) as Quaternion,
	);
}
export function rotate(
	q: Quaternion,
	v: [number, number, number],
): [number, number, number] {
	const [x, y, z, w] = q,
		[a, b, c] = v;
	const i = 2 * (y * c - z * b),
		j = 2 * (z * a - x * c),
		k = 2 * (x * b - y * a);
	return [
		a + w * i + y * k - z * j,
		b + w * j + z * i - x * k,
		c + w * k + x * j - y * i,
	];
}
export function cssRotation(q: Quaternion) {
	// CSS uses y-down; conjugate the rotation by diag(1,-1,1).
	const a = rotate(q, [1, 0, 0]),
		b = rotate(q, [0, -1, 0]),
		c = rotate(q, [0, 0, 1]);
	return (
		"matrix3d(" +
		[
			a[0],
			-a[1],
			a[2],
			0,
			b[0],
			-b[1],
			b[2],
			0,
			c[0],
			-c[1],
			c[2],
			0,
			0,
			0,
			0,
			1,
		].join(",") +
		")"
	);
}
export function pose(t: number) {
	const u = clamp(t, 0, 1),
		left = 0.27 + u * (Math.PI - 0.27 - 0.035),
		right = -0.175 + u * 0.14;
	const lift = 0.001 + u * 0.05;
	const min = Math.min(0, -PAGE_W * Math.cos(left)),
		max = Math.max(PAGE_W * Math.cos(right), -PAGE_W * Math.cos(left));
	return { left, right, lift, center: -(min + max) / 2 };
}
export function fitDistance(aspect: number, q: Quaternion = HOME, fold = 0) {
	const k = Math.tan((30 * Math.PI) / 360),
		a = Math.max(0.2, aspect),
		p = pose(fold);
	// Retain the object scale unless a rotated corner needs additional breathing room.
	let d = Math.max(3.15 / (2 * k), 4.6 / (2 * k * a));
	for (const side of [-1, 1]) {
		const angle = side < 0 ? p.left : p.right;
		for (const x of [0, side * (PAGE_W + GAP)])
			for (const y of [-PAGE_H / 2, PAGE_H / 2]) {
				const z = -x * Math.sin(angle) + (side < 0 ? p.lift : 0);
				const v = rotate(q, [x * Math.cos(angle) + p.center, y, z]);
				d = Math.max(
					d,
					v[2] +
						Math.max(
							Math.abs(v[0]) / (k * a * 0.89),
							Math.abs(v[1]) / (k * 0.89),
						) +
						0.11,
				);
			}
	}
	return d;
}
