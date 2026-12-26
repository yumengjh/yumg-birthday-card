export const PAGE_W = 2.06,
	PAGE_H = 2.78,
	THICK = 0.045;
export const clamp = (x: number, lo: number, hi: number) =>
	Math.min(hi, Math.max(lo, x));
/** t=0: inner artwork visible; t=1: front cover visible. Rotation is about the spine. */
export function pose(t: number) {
	const u = clamp(t, 0, 1);
	return {
		left: 0.21 + u * (Math.PI - 0.21 - 0.035),
		right: -0.19 + u * 0.155,
		lift: 0.008 + u * (THICK + 0.045),
		center:
			-PAGE_W * 0.5 * Math.max(0, -Math.cos(0.21 + u * (Math.PI - 0.245))),
	};
}
export function fitDistance(aspect: number) {
	const k = Math.tan((30 * Math.PI) / 360);
	return (
		Math.max(3.5 / (2 * k), 4.78 / (2 * k * Math.max(0.12, aspect))) + 0.18
	);
}
