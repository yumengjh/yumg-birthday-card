import { useEffect, useRef, useState, type ReactNode } from "react";
import {
	axis,
	clamp,
	cssRotation,
	distance,
	dragRotation,
	HOME,
	multiply,
	pose,
	rotate,
	slerp,
	type State,
} from "./physics";
import type { CardScene } from "./scene";
function Star() {
	return (
		<svg aria-hidden="true" viewBox="0 0 32 32" fill="none">
			<path
				d="M16 1c1.5 9 4 12.2 14 15-10 1.6-13 5.1-14 15C14 21.4 11 18 2 16 11.9 13.7 14.7 10.4 16 1Z"
				fill="currentColor"
			/>
			<path
				d="m25 3 .9 2.9L29 7l-3.1.8L25 11l-.9-3.2L21 7l3.1-1.1Z"
				fill="currentColor"
			/>
		</svg>
	);
}
function Book({ shut }: { shut: boolean }) {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.45"
			strokeLinejoin="round"
		>
			{shut ? (
				<>
					<path d="m5 4 12-1 2 2v15l-13 1-1-1z" />
					<path d="m5 4 2 2 12-1M7 6v15" />
				</>
			) : (
				<>
					<path d="M3 5q5-1 9 2 5-3 9-2v14q-4-1-9 2-4-3-9-2z" />
					<path d="M12 7v14" />
				</>
			)}
		</svg>
	);
}
function Reset() {
	return (
		<svg
			aria-hidden="true"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.7"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path d="M3.5 9A9 9 0 1 1 4 16m-.5-12v5.5H9" />
		</svg>
	);
}
// Touch dragging can suppress the next compatibility click in mobile engines.
// Accept a genuine short touch on release, while retaining native keyboard and
// mouse activation and dropping a follow-up synthetic click (not double firing).
function ActionButton({
	className,
	action,
	pressed,
	children,
}: {
	className: string;
	action: () => void;
	pressed?: boolean;
	children: ReactNode;
}) {
	const start = useRef<{ id: number; x: number; y: number } | null>(null);
	const lastTap = useRef(-Infinity);
	return (
		<button
			type="button"
			className={className}
			aria-pressed={pressed}
			onPointerDown={(e) => {
				if (e.pointerType === "mouse") {
					lastTap.current = -Infinity;
					return;
				}
				if (e.isPrimary)
					start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
			}}
			onPointerMove={(e) => {
				const s = start.current;
				if (
					s?.id === e.pointerId &&
					Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10
				)
					start.current = null;
			}}
			onPointerCancel={() => {
				start.current = null;
			}}
			onPointerUp={(e) => {
				const s = start.current;
				start.current = null;
				if (s?.id !== e.pointerId) return;
				const r = e.currentTarget.getBoundingClientRect();
				if (
					Math.hypot(e.clientX - s.x, e.clientY - s.y) > 10 ||
					e.clientX < r.left ||
					e.clientX > r.right ||
					e.clientY < r.top ||
					e.clientY > r.bottom
				)
					return;
				lastTap.current = performance.now();
				action();
			}}
			onClick={(e) => {
				const recent = performance.now() - lastTap.current < 800;
				const native = e.nativeEvent;
				const touch = "pointerType" in native && native.pointerType === "touch";
				if (recent && (e.detail > 0 || touch)) {
					lastTap.current = -Infinity;
					return;
				}
				action();
			}}
		>
			{children}
		</button>
	);
}
export function Birthday() {
	const host = useRef<HTMLDivElement>(null),
		canvas = useRef<HTMLCanvasElement>(null);
	const renderRef = useRef<(() => void) | null>(null),
		target = useRef<State>({ orientation: HOME, fold: 0 });
	const [closed, setClosed] = useState(false),
		[ready, setReady] = useState(false);
	const drag = useRef<{
		id: number;
		x: number;
		y: number;
		scale: number;
	} | null>(null);
	const wake = () => renderRef.current?.();
	function changeFold() {
		const next = !closed;
		setClosed(next);
		target.current.fold = next ? 1 : 0;
		wake();
	}
	function reset() {
		target.current.orientation = HOME;
		wake();
	}
	useEffect(() => {
		const node = host.current,
			el = canvas.current;
		if (!node || !el) return;
		let dead = false,
			frame = 0,
			last = 0,
			scene: CardScene | undefined;
		const current: State = { ...target.current };
		const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
		function draw(now: number) {
			if (dead || !node) return;
			frame = 0;
			const dt = clamp((now - (last || now - 16)) / 1000, 1 / 120, 0.35);
			last = now;
			const rate = motion.matches ? 1 : 1 - Math.exp(-dt * 14),
				angle = distance(current.orientation, target.current.orientation),
				foldDelta = target.current.fold - current.fold;
			const moving = angle > 0.0008 || Math.abs(foldDelta) > 0.0004;
			current.orientation =
				angle > 0.0008
					? slerp(current.orientation, target.current.orientation, rate)
					: target.current.orientation;
			current.fold =
				Math.abs(foldDelta) > 0.0004
					? current.fold + foldDelta * rate
					: target.current.fold;
			const p = pose(current.fold),
				normal = rotate(current.orientation, [0, 0, 1]),
				up = rotate(current.orientation, [0, 1, 0]),
				style = node.style;
			node.dataset.facing =
				normal[2] < -0.15 ? "back" : normal[2] > 0.15 ? "front" : "edge";
			node.dataset.normal = normal.map((v) => v.toFixed(4)).join(",");
			node.dataset.up = up.map((v) => v.toFixed(4)).join(",");
			node.dataset.pose = current.orientation
				.map((v) => v.toFixed(5))
				.join(",");
			style.setProperty("--orient", cssRotation(current.orientation));
			style.setProperty("--la", p.left + "rad");
			style.setProperty("--ra", p.right + "rad");
			style.setProperty("--cx", String(p.center / 2.06));
			style.setProperty("--lift", String(p.lift / 2.06));
			style.setProperty("--shine", 50 + normal[0] * 42 + "%");
			style.setProperty(
				"--shadow-scale",
				String((1 - 0.41 * current.fold) * (0.34 + 0.66 * Math.abs(normal[2]))),
			);
			style.setProperty("--shadow-offset", normal[0] * 6 + "%");
			style.setProperty(
				"--shadow-opacity",
				String(0.34 + 0.24 * Math.abs(up[1])),
			);
			scene?.draw(current);
			if (moving) frame = requestAnimationFrame(draw);
			else last = 0;
		}
		function schedule() {
			if (!dead && !frame) frame = requestAnimationFrame(draw);
		}
		renderRef.current = schedule;
		const obs = new ResizeObserver(schedule);
		obs.observe(node);
		const lost = () => {
			scene?.dispose();
			scene = undefined;
			setReady(false);
			schedule();
		};
		el.addEventListener("webglcontextlost", lost);
		import("./scene")
			.then((m) => (dead ? undefined : m.mountScene(el, () => dead)))
			.then((s) => {
				if (!s) return;
				if (dead) {
					s.dispose();
					return;
				}
				scene = s;
				s.draw(current);
				setReady(true);
				schedule();
			})
			.catch(() => {
				if (!dead) {
					setReady(false);
					schedule();
				}
			});
		schedule();
		return () => {
			dead = true;
			renderRef.current = null;
			obs.disconnect();
			el.removeEventListener("webglcontextlost", lost);
			cancelAnimationFrame(frame);
			scene?.dispose();
		};
	}, []);
	return (
		<main className="studio">
			<header className="mast">
				<div className="imprint">
					<Star />
					<span>
						鱼梦 <i>纸间</i>
					</span>
				</div>
				<span className="edition">
					手作贺卡 <b>· 001</b>
				</span>
			</header>
			<div className="gallery">
				<div
					className="scene-wrap"
					ref={host}
					data-renderer={ready ? "webgl" : "paper"}
					data-fold={closed ? "closed" : "open"}
					tabIndex={0}
					role="group"
					aria-label="生日贺卡。拖动可自由翻面。方向键转动，回车开合，Esc 回正。"
					onPointerDown={(e) => {
						if (e.button !== 0 || drag.current) return;
						e.currentTarget.setPointerCapture(e.pointerId);
						drag.current = {
							id: e.pointerId,
							x: e.clientX,
							y: e.clientY,
							scale:
								(Math.PI * 2) /
								Math.max(
									270,
									Math.min(
										600,
										Math.min(
											e.currentTarget.clientWidth,
											e.currentTarget.clientHeight,
										) * 1.35,
									),
								),
						};
						e.currentTarget.dataset.dragging = "true";
					}}
					onPointerMove={(e) => {
						const d = drag.current;
						if (d?.id !== e.pointerId) return;
						target.current.orientation = dragRotation(
							target.current.orientation,
							e.clientX - d.x,
							e.clientY - d.y,
							d.scale,
						);
						d.x = e.clientX;
						d.y = e.clientY;
						wake();
					}}
					onPointerUp={(e) => {
						if (drag.current?.id === e.pointerId) {
							drag.current = null;
							delete e.currentTarget.dataset.dragging;
							if (e.currentTarget.hasPointerCapture(e.pointerId))
								e.currentTarget.releasePointerCapture(e.pointerId);
						}
					}}
					onPointerCancel={(e) => {
						if (drag.current?.id === e.pointerId) {
							drag.current = null;
							delete e.currentTarget.dataset.dragging;
						}
					}}
					onLostPointerCapture={(e) => {
						if (drag.current?.id === e.pointerId) {
							drag.current = null;
							delete e.currentTarget.dataset.dragging;
						}
					}}
					onKeyDown={(e) => {
						const t = target.current,
							step = Math.PI / 12;
						if (e.key === "ArrowLeft")
							t.orientation = e.shiftKey
								? multiply(axis(0, 0, 1, step), t.orientation)
								: dragRotation(t.orientation, -1, 0, step);
						else if (e.key === "ArrowRight")
							t.orientation = e.shiftKey
								? multiply(axis(0, 0, 1, -step), t.orientation)
								: dragRotation(t.orientation, 1, 0, step);
						else if (e.key === "ArrowUp")
							t.orientation = dragRotation(t.orientation, 0, -1, step);
						else if (e.key === "ArrowDown")
							t.orientation = dragRotation(t.orientation, 0, 1, step);
						else if (e.key === "Enter" || e.key === " ") {
							changeFold();
						} else if (e.key === "Escape") {
							reset();
						} else return;
						e.preventDefault();
						wake();
					}}
				>
					<div className="object-shadow" aria-hidden="true" />
					<div
						className="fallback"
						aria-hidden="true"
						style={ready ? { visibility: "hidden" } : {}}
					>
						<div className="spin">
							<div className="rig">
								<div className="leaf left">
									<i className="front" />
									<i className="back" />
								</div>
								<div className="leaf right">
									<i className="front" />
									<i className="back" />
								</div>
							</div>
						</div>
					</div>
					<canvas
						ref={canvas}
						aria-hidden="true"
						className={ready ? "visible" : ""}
					/>
				</div>
				<section className="caption">
					<div className="eyebrow">
						<span /> 生 日 纪 念 <span />
					</div>
					<h1>
						把心愿，交给今天<span>。</span>
					</h1>
					<p className="dedication">岁岁欢愉，万事胜意。</p>
					<div className="actions">
						<ActionButton
							className="primary"
							action={changeFold}
							pressed={closed}
						>
							<Book shut={closed} />
							{closed ? "展开贺卡" : "合上贺卡"}
						</ActionButton>
						<ActionButton className="secondary" action={reset}>
							<Reset />
							回正
						</ActionButton>
					</div>
				</section>
			</div>
			<footer>
				<span>手绘 · 棉纸 · 烫箔</span>
				<span className="instruction">
					拖动贺卡，可任意转动 <i>↔</i>
				</span>
			</footer>
		</main>
	);
}
