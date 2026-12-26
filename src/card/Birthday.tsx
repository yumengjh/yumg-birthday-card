import { useEffect, useRef, useState } from "react";
import { clamp, pose } from "./physics";
import type { CardScene, State } from "./scene";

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
export function Birthday() {
	const host = useRef<HTMLDivElement>(null),
		canvas = useRef<HTMLCanvasElement>(null);
	const renderRef = useRef<(() => void) | null>(null),
		target = useRef<State>({ x: 0, y: 0, fold: 0 });
	const [closed, setClosed] = useState(false),
		[ready, setReady] = useState(false);
	const drag = useRef<{
		id: number;
		x: number;
		y: number;
		ox: number;
		oy: number;
	} | null>(null);
	const wake = () => renderRef.current?.();
	function changeFold() {
		const next = !closed;
		setClosed(next);
		target.current.fold = next ? 1 : 0;
		wake();
	}
	function reset() {
		target.current.x = 0;
		target.current.y = 0;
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
			const dt = clamp((now - (last || now - 16)) / 1000, 1 / 120, 0.4);
			last = now;
			const rate = motion.matches ? 1 : 1 - Math.exp(-dt * 10);
			let moving = false;
			for (const k of ["x", "y", "fold"] as const) {
				const delta = target.current[k] - current[k];
				if (Math.abs(delta) > 0.0006) {
					current[k] += delta * rate;
					moving = true;
				} else current[k] = target.current[k];
			}
			const p = pose(current.fold);
			const style = node.style;
			style.setProperty("--ry", current.x - 0.07 + "rad");
			style.setProperty("--rx", 0.105 + current.y + "rad");
			style.setProperty("--la", p.left + "rad");
			style.setProperty("--ra", p.right + "rad");
			style.setProperty("--cx", p.center / 2.06 + "");
			style.setProperty(
				"--shine",
				45 + Math.sin(current.x * 3 + current.fold) * 37 + "%",
			);
			style.setProperty("--shadow-scale", String(1 - 0.45 * current.fold));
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
		const restore = () => {
			scene?.dispose();
			scene = undefined;
			setReady(false);
			schedule();
		};
		el.addEventListener("webglcontextlost", restore);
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
			el.removeEventListener("webglcontextlost", restore);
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
						YUMG <i>Paper Studio</i>
					</span>
				</div>
				<span className="edition">
					PAPER OBJECT <b>001</b>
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
					aria-label="生日贺卡。使用方向键旋转，回车开合，Esc 回正。"
					onPointerDown={(e) => {
						if (e.button !== 0 || drag.current) return;
						e.currentTarget.setPointerCapture(e.pointerId);
						drag.current = {
							id: e.pointerId,
							x: e.clientX,
							y: e.clientY,
							ox: target.current.x,
							oy: target.current.y,
						};
						e.currentTarget.dataset.dragging = "true";
					}}
					onPointerMove={(e) => {
						const d = drag.current;
						if (d && d.id === e.pointerId) {
							target.current.x = clamp(
								d.ox + (e.clientX - d.x) * 0.005,
								-1.12,
								1.12,
							);
							target.current.y = clamp(
								d.oy + (e.clientY - d.y) * 0.003,
								-0.48,
								0.48,
							);
							wake();
						} else if (!d && e.pointerType === "mouse" && e.buttons === 0) {
							const r = e.currentTarget.getBoundingClientRect();
							target.current.x = clamp(
								((e.clientX - r.left) / r.width - 0.5) * 0.43,
								-0.22,
								0.22,
							);
							target.current.y = clamp(
								-((e.clientY - r.top) / r.height - 0.5) * 0.21,
								-0.11,
								0.11,
							);
							wake();
						}
					}}
					onLostPointerCapture={(e) => {
						if (drag.current?.id === e.pointerId) {
							drag.current = null;
							delete e.currentTarget.dataset.dragging;
						}
					}}
					onKeyDown={(e) => {
						const t = target.current;
						if (e.key === "ArrowLeft") t.x = clamp(t.x - 0.18, -1.12, 1.12);
						else if (e.key === "ArrowRight")
							t.x = clamp(t.x + 0.18, -1.12, 1.12);
						else if (e.key === "ArrowUp") t.y = clamp(t.y - 0.13, -0.48, 0.48);
						else if (e.key === "ArrowDown")
							t.y = clamp(t.y + 0.13, -0.48, 0.48);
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
					<canvas
						ref={canvas}
						aria-hidden="true"
						className={ready ? "visible" : ""}
					/>
				</div>
				<section className="caption">
					<p className="eyebrow">
						<span /> BIRTHDAY EDITION <span />
					</p>
					<h1>
						A little wish<span>.</span>
					</h1>
					<p className="dedication">生日快乐，愿好事与你不期而遇。</p>
					<button type="button" onClick={changeFold} aria-pressed={closed}>
						<Book shut={closed} />
						{closed ? "打开贺卡" : "合上贺卡"}
						<span aria-hidden="true">↗</span>
					</button>
				</section>
			</div>
			<footer>
				<span>
					铜箔装帧 <em> / </em> COPPER FOIL
				</span>
				<span className="instruction">
					拖动贺卡，看看光落在哪里 <i>↔</i>
				</span>
			</footer>
		</main>
	);
}
