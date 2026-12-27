import * as T from "three";
import {
	PAGE_W as W,
	PAGE_H as H,
	THICK,
	GAP,
	fitDistance,
	pose,
	type State,
} from "./physics";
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
	return Math.exp(-Math.pow(dx / w, 4) - Math.pow((y - cy) / h, 4));
}
function studioMap() {
	const w = 256,
		h = 128,
		a = new Float32Array(w * h * 4);
	for (let j = 0; j < h; j++)
		for (let i = 0; i < w; i++) {
			const x = i / w,
				y = j / h,
				k = (j * w + i) * 4;
			const light =
				softbox(x, y, 0.19, 0.57, 0.075, 0.18) * 5.7 +
				softbox(x, y, 0.74, 0.42, 0.028, 0.25) * 7.5 +
				softbox(x, y, 0.63, 0.78, 0.09, 0.1) * 2.3;
			const warm =
				softbox(x, y, 0.4, 0.4, 0.11, 0.19) * 1.7 +
				softbox(x, y, 0.95, 0.65, 0.065, 0.29) * 5.1;
			const v = 0.12 + 0.22 * (1 - y) + 0.04 * Math.cos(x * 6.28);
			a[k] = v + light + warm;
			a[k + 1] = v * 0.99 + light * 0.97 + warm * 0.67;
			a[k + 2] = v * 0.97 + light * 0.83 + warm * 0.35;
			a[k + 3] = 1;
		}
	const tex = new T.DataTexture(a, w, h, T.RGBAFormat, T.FloatType);
	tex.mapping = T.EquirectangularReflectionMapping;
	tex.needsUpdate = true;
	return tex;
}
function fiberMap() {
	const size = 384,
		data = new Uint8Array(size * size * 4);
	let seed = 72613;
	const rand = () =>
		(seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
	const values = new Float32Array(size * size);
	for (let i = 0; i < values.length; i++) values[i] = 126 + 17 * (rand() - 0.5);
	for (let a = 0; a < 14000; a++) {
		const x0 = rand() * size,
			y0 = rand() * size,
			theta = rand() * 6.283,
			len = 2 + rand() * 10,
			v = (rand() - 0.5) * 35;
		for (let j = 0; j < len; j++) {
			const x = (Math.round(x0 + Math.cos(theta) * j) + size) % size,
				y = (Math.round(y0 + Math.sin(theta) * j) + size) % size;
			values[y * size + x] += v * Math.sin((Math.PI * j) / len);
		}
	}
	for (let i = 0; i < values.length; i++) {
		const c = Math.round(Math.max(0, Math.min(255, values[i])));
		data.set([c, c, c, 255], i * 4);
	}
	const t = new T.DataTexture(data, size, size);
	t.wrapS = t.wrapT = T.RepeatWrapping;
	t.repeat.set(2.5, 3.4);
	t.magFilter = T.LinearFilter;
	t.minFilter = T.LinearMipmapLinearFilter;
	t.generateMipmaps = true;
	t.needsUpdate = true;
	return t;
}
function warp(side: number, x: number, y: number) {
	const u = x / W + 0.5,
		v = y / H + 0.5,
		d = side === 1 ? u : 1 - u;
	return (
		0.009 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v) +
		0.0031 *
			Math.sin(17 * u + 5 * v) *
			Math.sin(9 * v + 3 * u) *
			Math.sin(Math.PI * d) +
		0.0055 *
			(1 - Math.exp(-d * 7)) *
			Math.pow(Math.abs(y / (H / 2)), 3) *
			Math.sin(9 * u + side)
	);
}
function corner(x: number, y: number): [number, number] {
	const r = 0.007,
		mx = W / 2 - r,
		my = H / 2 - r,
		dx = Math.max(0, Math.abs(x) - mx),
		dy = Math.max(0, Math.abs(y) - my);
	const l = Math.hypot(dx, dy);
	if (l <= r) return [x, y];
	return [
		Math.sign(x) * (mx + (dx * r) / l),
		Math.sign(y) * (my + (dy * r) / l),
	];
}
function face(side: number, front: boolean) {
	const g = new T.PlaneGeometry(W, H, 56, 72),
		p = g.attributes.position,
		uv = g.attributes.uv,
		c: number[] = [];
	for (let i = 0; i < p.count; i++) {
		const [x, y] = corner(p.getX(i), p.getY(i)),
			d = side === 1 ? x / W + 0.5 : 0.5 - x / W;
		p.setXYZ(i, x, y, warp(side, x, y) + (front ? 1 : -1) * THICK * 0.5);
		if (!front) uv.setX(i, 1 - uv.getX(i));
		const s =
			1 -
			(front ? 0.23 : 0.1) * Math.exp(-Math.max(0, d) * 85) -
			0.055 * Math.exp(-Math.max(0, d) * 16);
		c.push(s, s, s);
	}
	if (!front && g.index) {
		for (let i = 0; i < g.index.count; i += 3) {
			const b = g.index.getX(i + 1);
			g.index.setX(i + 1, g.index.getX(i + 2));
			g.index.setX(i + 2, b);
		}
	}
	g.setAttribute("color", new T.Float32BufferAttribute(c, 3));
	g.computeVertexNormals();
	return g;
}
function edgeGeometry(side: number) {
	const positions: number[] = [],
		uv: number[] = [],
		idx: number[] = [],
		corners = [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		];
	for (let e = 0; e < 4; e++) {
		const [sx, sy] = corners[e],
			[ex, ey] = corners[(e + 1) % 4],
			base = positions.length / 3,
			steps = e % 2 ? 96 : 76;
		for (let i = 0; i <= steps; i++) {
			const t = i / steps,
				[x, y] = corner(
					((sx + (ex - sx) * t) * W) / 2,
					((sy + (ey - sy) * t) * H) / 2,
				),
				z = warp(side, x, y);
			positions.push(x, y, z - THICK / 2, x, y, z + THICK / 2);
			uv.push(t, 0, t, 1);
			if (i < steps) {
				const a = base + i * 2;
				idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
			}
		}
	}
	const g = new T.BufferGeometry();
	g.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
	g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
	g.setIndex(idx);
	g.computeVertexNormals();
	return g;
}
// Foil tape follows the same surface instead of replacing the paper core. Its
// tiny height variation is a laminated film wrinkle, not a solid metal bevel.
function foilTape(side: number, front: boolean) {
	const pos: number[] = [],
		uv: number[] = [],
		cols: number[] = [],
		idx: number[] = [],
		corners = [
			[-1, -1],
			[1, -1],
			[1, 1],
			[-1, 1],
		];
	for (let e = 0; e < 4; e++) {
		// Keep the scored hinge exposed and flexible.
		if ((side < 0 && e === 1) || (side > 0 && e === 3)) continue;
		const [sx, sy] = corners[e],
			[ex, ey] = corners[(e + 1) % 4],
			base = pos.length / 3,
			steps = e % 2 ? 144 : 120,
			lanes = 7;
		for (let i = 0; i <= steps; i++)
			for (let j = 0; j <= lanes; j++) {
				const u = i / steps,
					t = j / lanes,
					w = Math.sin(Math.PI * u);
				const margin = 0.014 + 0.0015 * Math.sin(23 * u + e) + 0.032 * t;
				const x = (sx + (ex - sx) * u) * (W / 2 - margin),
					y = (sy + (ey - sy) * u) * (H / 2 - margin),
					z = warp(side, x, y);
				const wr =
					0.00027 * Math.sin(Math.PI * t) * Math.sin(73 * u + e * 1.3) +
					0.00074 * w * Math.sin(18 * u + t * 3 + e);
				pos.push(x, y, z + (front ? 1 : -1) * (THICK * 0.5 + 0.0024 + wr));
				uv.push(u * 7, t);
				const c = 0.95 + 0.045 * Math.sin(u * 19 + t * 2 + e);
				cols.push(c, c, c);
				if (i < steps && j < lanes) {
					const a = base + i * (lanes + 1) + j,
						b = a + lanes + 1;
					if (front) idx.push(a, b, a + 1, a + 1, b, b + 1);
					else idx.push(a, a + 1, b, a + 1, b + 1, b);
				}
			}
	}
	const g = new T.BufferGeometry();
	g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
	g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
	g.setAttribute("color", new T.Float32BufferAttribute(cols, 3));
	g.setIndex(idx);
	g.computeVertexNormals();
	return g;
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
	renderer.toneMapping = T.NeutralToneMapping;
	renderer.toneMappingExposure = 0.92;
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
			spin = new T.Group(),
			rig = new T.Group();
		scene.add(spin);
		spin.add(rig);
		const camera = new T.PerspectiveCamera(30, 1, 0.1, 80);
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
		const fiber = fiberMap();
		textures.push(fiber);
		const loader = new T.TextureLoader(),
			paths = ["left", "right", "cover", "verso"];
		const loaded = await Promise.allSettled(
			paths.map(async (name) => {
				const t = await loader.loadAsync("/art/" + name + ".webp");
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
		const mat = <M extends T.Material>(m: M) => {
			mats.push(m);
			return m;
		};
		const geo = <G extends T.BufferGeometry>(g: G) => {
			geos.push(g);
			return g;
		};
		const foil = mat(
			new T.MeshPhysicalMaterial({
				color: 0xffb48c,
				metalness: 0.82,
				roughness: 0.22,
				clearcoat: 0.65,
				clearcoatRoughness: 0.22,
				envMapIntensity: 1.26,
				bumpMap: fiber,
				bumpScale: 0.00045,
				vertexColors: true,
			}),
		);
		const edge = mat(
			new T.MeshStandardMaterial({
				color: 0xd9bfa4,
				roughness: 0.99,
				metalness: 0,
				bumpMap: fiber,
				bumpScale: 0.0008,
				side: T.DoubleSide,
			}),
		);
		function leaf(side: number, inside: T.Texture, outside: T.Texture) {
			const group = new T.Group();
			rig.add(group);
			const mid = side * (W / 2 + GAP);
			const add = (g: T.BufferGeometry, m: T.Material) => {
				const mesh = new T.Mesh(geo(g), m);
				mesh.position.x = mid;
				group.add(mesh);
				return mesh;
			};
			add(edgeGeometry(side), edge);
			for (const front of [true, false]) {
				add(
					face(side, front),
					mat(
						new T.MeshStandardMaterial({
							map: front ? inside : outside,
							roughness: 0.94,
							metalness: 0,
							envMapIntensity: 0.18,
							bumpMap: fiber,
							bumpScale: 0.0007,
							vertexColors: true,
						}),
					),
				);
				add(foilTape(side, front), foil);
			}
			return group;
		}
		const a = leaf(-1, left, cover),
			b = leaf(1, right, verso);
		// Narrow deformable paper spine bridges the actual two leaf endpoints.
		const spineGeo = geo(new T.PlaneGeometry(1, H, 12, 72));
		const spineMaterial = mat(
			new T.MeshStandardMaterial({
				color: 0xd6b995,
				roughness: 0.96,
				bumpMap: fiber,
				bumpScale: 0.0008,
				side: T.DoubleSide,
				envMapIntensity: 0.12,
			}),
		);
		const spine = new T.Mesh(spineGeo, spineMaterial);
		rig.add(spine);
		const hemi = new T.HemisphereLight(0xfff9f1, 0xb4b8ba, 0.87);
		scene.add(hemi);
		const key = new T.DirectionalLight(0xfff7ef, 0.96);
		key.position.set(-3.3, 4.5, 6);
		scene.add(key);
		const fill = new T.DirectionalLight(0xffe4cf, 0.95);
		fill.position.set(2, 1, -5);
		scene.add(fill);
		const rim = new T.DirectionalLight(0xe4efff, 0.32);
		rim.position.set(5, -2, 2);
		scene.add(rim);
		let lastW = 0,
			lastH = 0,
			lastDpr = 0;
		return {
			draw({ orientation, fold }) {
				const w = canvas.clientWidth,
					h = canvas.clientHeight;
				if (!w || !h) return;
				const dpr = Math.min(2, window.devicePixelRatio || 1);
				if (w !== lastW || h !== lastH || dpr !== lastDpr) {
					renderer.setPixelRatio(dpr);
					renderer.setSize(w, h, false);
					camera.aspect = w / h;
					camera.updateProjectionMatrix();
					lastW = w;
					lastH = h;
					lastDpr = dpr;
				}
				const p = pose(fold);
				a.rotation.y = p.left;
				b.rotation.y = p.right;
				a.position.set(
					Math.sin(p.right) * p.lift,
					0,
					Math.cos(p.right) * p.lift,
				);
				spin.quaternion.set(...orientation);
				rig.position.set(p.center, 0, 0);
				const po = spineGeo.attributes.position,
					uv = spineGeo.attributes.uv;
				const l = new T.Vector3(-GAP, 0, 0)
					.applyAxisAngle(T.Object3D.DEFAULT_UP, p.left)
					.add(a.position);
				const r = new T.Vector3(GAP, 0, 0).applyAxisAngle(
					T.Object3D.DEFAULT_UP,
					p.right,
				);
				for (let i = 0; i < po.count; i++) {
					const u = uv.getX(i),
						v = uv.getY(i);
					po.setXYZ(
						i,
						l.x + (r.x - l.x) * u - 0.016 * fold * Math.sin(Math.PI * u),
						(v - 0.5) * H,
						l.z + (r.z - l.z) * u - 0.002 * Math.sin(Math.PI * u),
					);
				}
				po.needsUpdate = true;
				spineGeo.computeVertexNormals();
				spineGeo.computeBoundingSphere();
				camera.position.z = fitDistance(camera.aspect, orientation, fold);
				renderer.render(scene, camera);
			},
			dispose,
		};
	} catch (err) {
		dispose();
		throw err;
	}
}
