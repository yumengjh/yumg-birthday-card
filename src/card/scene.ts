import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
	PAGE_W as W,
	PAGE_H as H,
	THICK,
	clamp,
	fitDistance,
	pose,
} from "./physics";
export type State = { x: number; y: number; fold: number };
export type CardScene = { draw: (s: State) => void; dispose: () => void };
function softbox(
	x: number,
	y: number,
	cx: number,
	cy: number,
	w: number,
	h: number,
) {
	const dx = Math.min(Math.abs(x - cx), 1 - Math.abs(x - cx));
	return Math.exp(-Math.pow(dx / w, 6) - Math.pow((y - cy) / h, 6));
}
// Linear HDR studio panorama. The white softboxes, dark flags and warm bounce
// are reflected by the real surface normals, rather than painted onto the edge.
function studioMap() {
	const w = 256,
		h = 128,
		a = new Float32Array(w * h * 4);
	for (let j = 0; j < h; j++)
		for (let i = 0; i < w; i++) {
			const x = i / w,
				y = j / h,
				k = (j * w + i) * 4;
			const cool =
				softbox(x, y, 0.17, 0.57, 0.043, 0.26) * 7 +
				softbox(x, y, 0.69, 0.69, 0.08, 0.15) * 3.6;
			const warm =
				softbox(x, y, 0.938, 0.44, 0.024, 0.28) * 8 +
				softbox(x, y, 0.44, 0.3, 0.06, 0.22) * 2.2;
			const v = 0.085 + 0.22 * (1 - y) + 0.06 * Math.cos(x * 6.28);
			a[k] = v + cool * 0.94 + warm;
			a[k + 1] = v * 0.94 + cool * 0.98 + warm * 0.67;
			a[k + 2] = v * 0.91 + cool + warm * 0.37;
			a[k + 3] = 1;
		}
	const tex = new T.DataTexture(a, w, h, T.RGBAFormat, T.FloatType);
	tex.mapping = T.EquirectangularReflectionMapping;
	tex.needsUpdate = true;
	return tex;
}
// A rolled foil lip is not a flat frame. Each strip has a convex cross-section
// and very shallow lengthwise buckling so the studio strip light travels in patches.
function foilLip() {
	const g = new T.BufferGeometry(),
		xyz: number[] = [],
		uv: number[] = [],
		indices: number[] = [];
	const corners = [
		[-1, -1],
		[1, -1],
		[1, 1],
		[-1, 1],
	];
	for (let e = 0; e < 4; e++) {
		const start = corners[e],
			end = corners[(e + 1) % 4],
			steps = e % 2 ? 72 : 56,
			base = xyz.length / 3,
			lanes = 8;
		for (let i = 0; i <= steps; i++)
			for (let j = 0; j <= lanes; j++) {
				const u = i / steps,
					t = j / lanes,
					wave = Math.sin(Math.PI * u),
					inset = 0.009 + 0.044 * t;
				const x = (start[0] * (1 - u) + end[0] * u) * (W / 2 - inset),
					y = (start[1] * (1 - u) + end[1] * u) * (H / 2 - inset);
				const roll = Math.sin(Math.PI * t),
					wrinkle =
						wave *
						(0.0022 * Math.sin(28 * u + e * 1.7) +
							0.0014 * Math.sin(91 * u + e));
				xyz.push(
					x,
					y,
					THICK / 2 +
						0.0015 +
						roll * (0.014 + wrinkle) +
						wave * 0.0028 * Math.sin(u * 20 + e * 3) * t,
				);
				uv.push((x / W + 0.5) * 1.5, (y / H + 0.5) * 1.5);
				if (i < steps && j < lanes) {
					const a = base + i * (lanes + 1) + j,
						b = a + lanes + 1;
					indices.push(a, b, a + 1, a + 1, b, b + 1);
				}
			}
	}
	g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
	g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
	g.setIndex(indices);
	g.computeVertexNormals();
	return g;
}
function noiseTexture() {
	let seed = 7193;
	const rand = () =>
		(seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
	const d = new Uint8Array(128 * 128 * 4);
	for (let i = 0; i < 128 * 128; i++) {
		const x = i % 128,
			y = Math.floor(i / 128),
			v =
				125 +
				Math.round(
					30 * (rand() - 0.5) + 14 * Math.sin(x * 0.22 + Math.sin(y * 0.11)),
				);
		d.set([v, v, v, 255], i * 4);
	}
	const tex = new T.DataTexture(d, 128, 128);
	tex.wrapS = tex.wrapT = T.RepeatWrapping;
	tex.repeat.set(4, 5);
	tex.magFilter = T.LinearFilter;
	tex.needsUpdate = true;
	return tex;
}
export async function mountScene(
	canvas: HTMLCanvasElement,
	dead: () => boolean,
): Promise<CardScene> {
	const renderer = new T.WebGLRenderer({
		canvas,
		alpha: true,
		antialias: true,
		powerPreference: "low-power",
	});
	const geos: T.BufferGeometry[] = [],
		mats: T.Material[] = [],
		textures: T.Texture[] = [];
	let target: T.WebGLRenderTarget | undefined;
	const dispose = () => {
		geos.forEach((g) => g.dispose());
		mats.forEach((m) => m.dispose());
		textures.forEach((t) => t.dispose());
		target?.dispose();
		renderer.dispose();
	};
	try {
		const scene = new T.Scene(),
			rig = new T.Group();
		scene.add(rig);
		const camera = new T.PerspectiveCamera(30, 1, 0.1, 60);
		const hdr = studioMap();
		textures.push(hdr);
		const pm = new T.PMREMGenerator(renderer);
		try {
			target = pm.fromEquirectangular(hdr);
		} finally {
			pm.dispose();
		}
		scene.environment = target.texture;
		renderer.setClearColor(0x000000, 0);
		const grain = noiseTexture();
		textures.push(grain);
		const paths = [
			"/art/left.webp",
			"/art/right.webp",
			"/art/cover.svg",
			"/art/verso.svg",
		];
		const loader = new T.TextureLoader();
		const loaded = await Promise.allSettled(
			paths.map(async (p) => {
				const t = await loader.loadAsync(p);
				textures.push(t);
				t.colorSpace = T.SRGBColorSpace;
				t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
				return t;
			}),
		);
		if (dead() || loaded.some((r) => r.status === "rejected"))
			throw Error("Surface textures unavailable");
		const [left, right, cover, verso] = loaded.map(
			(r) => (r as PromiseFulfilledResult<T.Texture>).value,
		);
		const material = <M extends T.Material>(m: M) => {
			mats.push(m);
			return m;
		};
		const geom = <G extends T.BufferGeometry>(g: G) => {
			geos.push(g);
			return g;
		};
		const foil = material(
			new T.MeshPhysicalMaterial({
				color: 0xe19a61,
				metalness: 0.97,
				roughness: 0.17,
				clearcoat: 0.68,
				clearcoatRoughness: 0.16,
				envMapIntensity: 1.55,
				bumpMap: grain,
				bumpScale: 0.0018,
			}),
		);
		const edge = material(
			new T.MeshStandardMaterial({
				color: 0xe3d0ad,
				roughness: 0.84,
				metalness: 0.03,
			}),
		);
		const coreGeo = geom(new RoundedBoxGeometry(W, H, THICK, 4, 0.022));
		const lipGeo = geom(foilLip());
		const innerGeo = geom(
			new RoundedBoxGeometry(W - 0.108, H - 0.108, 0.019, 3, 0.009),
		);
		const outerGeo = geom(new T.PlaneGeometry(W - 0.12, H - 0.12));
		function leaf(side: -1 | 1, art: T.Texture, out: T.Texture) {
			const g = new T.Group();
			rig.add(g);
			const mid = side * (W / 2 + 0.007);
			const core = new T.Mesh(coreGeo, foil);
			core.position.x = mid;
			g.add(core);
			const lip = new T.Mesh(lipGeo, foil);
			lip.position.x = mid;
			g.add(lip);
			const board = new T.Mesh(innerGeo, edge);
			board.position.set(mid, 0, 0.025);
			g.add(board);
			const pw = W - 0.128,
				ph = H - 0.128,
				paper = geom(new T.PlaneGeometry(pw, ph, 48, 48));
			const pos = paper.attributes.position,
				colors = [];
			for (let i = 0; i < pos.count; i++) {
				const x = pos.getX(i),
					y = pos.getY(i),
					u = x / pw + 0.5,
					v = y / ph + 0.5,
					fromSpine = side === 1 ? u : 1 - u;
				pos.setZ(
					i,
					0.0042 *
						(Math.sin(u * 15 + Math.sin(v * 11)) * 0.6 +
							Math.sin(v * 19 + u * 6) * 0.34) +
						0.004 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI),
				);
				const gutter = 1 - 0.16 * Math.exp(-fromSpine * 27),
					mottle = 0.996 + 0.004 * Math.sin(x * 21 + y * 13);
				colors.push(gutter * mottle, gutter * mottle, gutter * mottle);
			}
			paper.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
			paper.computeVertexNormals();
			const pm = material(
				new T.MeshStandardMaterial({
					map: art,
					roughness: 0.85,
					metalness: 0,
					envMapIntensity: 0.17,
					bumpMap: grain,
					bumpScale: 0.0009,
					vertexColors: true,
				}),
			);
			const inside = new T.Mesh(paper, pm);
			inside.position.set(mid, 0, 0.0435);
			g.add(inside);
			const back = new T.Mesh(
				outerGeo,
				material(
					new T.MeshStandardMaterial({
						map: out,
						metalness: 0.12,
						roughness: 0.7,
						envMapIntensity: 0.34,
					}),
				),
			);
			back.rotation.y = Math.PI;
			back.position.set(mid, 0, -THICK / 2 - 0.0018);
			g.add(back);
			return g;
		}
		const a = leaf(-1, left, cover),
			b = leaf(1, right, verso);
		const hinge = new T.Mesh(
			geom(new T.CylinderGeometry(0.022, 0.022, H - 0.014, 20)),
			foil,
		);
		rig.add(hinge);
		const hemi = new T.HemisphereLight(0xfff9ef, 0xdddbe0, 1.04);
		scene.add(hemi);
		const key = new T.DirectionalLight(0xfff7ef, 0.92);
		key.position.set(-2.3, 3.5, 5);
		scene.add(key);
		const rim = new T.DirectionalLight(0xffe2bf, 0.48);
		rim.position.set(4.6, -0.4, 2);
		scene.add(rim);
		let lastW = 0,
			lastH = 0,
			lastDpr = 0;
		return {
			draw({ x, y, fold }) {
				const w = canvas.clientWidth,
					h = canvas.clientHeight;
				if (!w || !h) return;
				const dpr = Math.min(2, window.devicePixelRatio || 1);
				if (w !== lastW || h !== lastH || dpr !== lastDpr) {
					renderer.setPixelRatio(dpr);
					renderer.setSize(w, h, false);
					camera.aspect = w / h;
					camera.position.z = fitDistance(w / h);
					camera.updateProjectionMatrix();
					lastW = w;
					lastH = h;
					lastDpr = dpr;
				}
				const p = pose(fold);
				a.rotation.y = p.left;
				b.rotation.y = p.right;
				a.position.z = p.lift;
				rig.rotation.order = "YXZ";
				rig.rotation.set(0.17 + y, -0.16 + x, -0.075 + x * 0.058);
				rig.position.set(p.center, 0.015, 0);
				key.position.x = -2.3 + clamp(x, -1, 1) * 1.7;
				renderer.render(scene, camera);
			},
			dispose,
		};
	} catch (err) {
		dispose();
		throw err;
	}
}
