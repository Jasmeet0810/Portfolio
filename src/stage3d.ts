import { BoxGeometry, CanvasTexture, Color, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, Quaternion, Euler, Scene, Vector3, WebGLRenderer } from 'three';

type Ease = (from: number, to: number, speed: number) => number;
type Play = {
  /** World width and height to keep in view, the camera's tilt, and what it looks at. */
  view: (aspect: number) => { w: number; h: number; pitch: number; yaw: number; at: [number, number, number] };
  frame: (dt: number, ease: Ease, aspect: number) => void;
  /** Where each data-spot label sits. */
  spot: (i: number) => [number, number, number];
};
const NIGHT = 0x0a1120, ORANGE = new Color(0xff8a4c), GREEN = new Color(0x57e3a6), BLUE = new Color(0x5f8fd0), GREY = new Color(0x33415a);

/** A small night scene: one light, a floor, labels that follow, and drag to turn. It only draws while on screen. */
function createStage(host: HTMLElement, build: (world: Group) => Play) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new WebGLRenderer({ antialias: true });
  renderer.setClearColor(NIGHT); renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap;
  host.prepend(renderer.domElement);
  const scene = new Scene(), world = new Group(), camera = new PerspectiveCamera(28, 1, 1, 160), sun = new DirectionalLight(0xe9efff, 2.4), fog = new Fog(NIGHT, 1, 2);
  sun.position.set(-7, 14, 9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 40 });
  const floor = new Mesh(new PlaneGeometry(120, 120).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: 0x0d182c, roughness: 1 }));
  floor.receiveShadow = true;
  world.add(floor, sun); scene.fog = fog; scene.add(world, new HemisphereLight(0x9dbcf0, 0x1a2236, 1.5));
  const play = build(world);

  let W = 1, H = 1, seen = false, id = 0, last = 0, first = true, turn = 0, tilt = 0, t = 0, drag: { x: number; y: number } | null = null;
  const v = new Vector3();
  const size = () => { W = host.clientWidth || 1; H = host.clientHeight || 1; renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); };
  size();
  const down = (p: PointerEvent) => { if (!(p.target as HTMLElement).closest('button')) drag = { x: p.clientX, y: p.clientY }; };
  const move = (p: PointerEvent) => { if (!drag) return; turn = Math.max(-0.6, Math.min(0.6, turn + (p.clientX - drag.x) * 0.005)); tilt = Math.max(-0.15, Math.min(0.35, tilt + (p.clientY - drag.y) * 0.004)); drag = { x: p.clientX, y: p.clientY }; };
  const up = () => { drag = null; };
  host.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);

  function frame(ms: number) {
    id = 0;
    if (!seen) return;
    id = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
    if (document.hidden) return;
    if (!calm) t += dt;
    const ease: Ease = (a, b, k) => a + (b - a) * (calm || first ? 1 : 1 - Math.exp(-dt * k));
    play.frame(dt, ease, camera.aspect);
    if (!drag) { turn = ease(turn, 0, 0.6); tilt = ease(tilt, 0, 0.6); }
    const { w, h, pitch, yaw, at } = play.view(camera.aspect), half = Math.tan((camera.fov * Math.PI) / 360), far = Math.max(w / 2 / (half * camera.aspect), h / 2 / half);
    world.rotation.y = yaw + turn + (calm ? 0 : Math.sin(t * 0.3) * 0.04);
    camera.position.set(at[0], at[1] + Math.sin(pitch + tilt) * far, at[2] + Math.cos(pitch + tilt) * far);
    fog.near = far - 1; fog.far = far + 17;
    camera.lookAt(...at); camera.updateMatrixWorld(); world.updateMatrixWorld();
    for (const el of host.querySelectorAll<HTMLElement>('[data-spot]')) {
      v.set(...play.spot(Number(el.dataset.spot))).applyMatrix4(world.matrixWorld).project(camera);
      const x = Math.max(8, Math.min(W - el.offsetWidth - 8, (v.x * 0.5 + 0.5) * W - (el.dataset.from === 'start' ? 0 : el.offsetWidth / 2)));
      el.style.transform = `translate(${x.toFixed(1)}px,${((0.5 - v.y * 0.5) * H - el.offsetHeight).toFixed(1)}px)`;
    }
    renderer.render(scene, camera);
    first = false;
  }
  const watch = new ResizeObserver(size); watch.observe(host);
  const eye = new IntersectionObserver((all) => { seen = all[all.length - 1].isIntersecting; if (seen && !id) { last = performance.now(); id = requestAnimationFrame(frame); } }); eye.observe(host);

  return () => {
    cancelAnimationFrame(id); seen = false; watch.disconnect(); eye.disconnect();
    host.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    scene.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); const m = o.material as MeshStandardMaterial; m.emissiveMap?.dispose(); m.dispose(); if (o instanceof InstancedMesh) o.dispose(); } });
    renderer.dispose(); renderer.domElement.remove();
  };
}
/** Lit windows, `across` by `up` on each wall. */
function windows(across: number, up: number, lit: number) {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = 128; c.height = 128;
  g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128);
  const w = 128 / across, h = 128 / up;
  for (let x = 0; x < across; x++) for (let y = 0; y < up; y++) if (Math.random() < lit) { g.fillStyle = `rgb(255 ${185 + Math.random() * 40} ${110 + Math.random() * 60})`; g.fillRect((x + 0.28) * w, (y + 0.24) * h, w * 0.44, h * 0.5); }
  return new CanvasTexture(c);
}
/** Boxes that share one material. With windows, a wall lights up only while its colour is brighter than `dark`. */
const boxes = (n: number, rough = 0.55, glass?: CanvasTexture, dark = 0) => {
  const material = new MeshStandardMaterial({ roughness: rough, ...(glass && { emissive: 0xffffff, emissiveMap: glass, emissiveIntensity: 0.85 }) });
  if (glass) material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = 1.-abs(normal.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWall;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vWall*smoothstep(${dark.toFixed(2)}, ${(dark + 0.2).toFixed(2)}, max(vColor.r, vColor.b)+${dark ? '0.' : '.2'});`);
  };
  const m = new InstancedMesh(new BoxGeometry(1, 1, 1), material, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, BLUE); return m; };

export type Towers = { right: boolean[][]; state: ('idle' | 'live' | 'safe' | 'fell')[] };
/** Three towers of 100 blocks. A block is one recording, and it drops out when the machine gets that recording wrong. */
export function createTowers(host: HTMLElement) {
  const EACH = 100, WIDE = 5, DEEP = 2, B = 0.62, GAP = 5.2;
  let show: ((next: Towers) => void) | undefined;
  const stop = createStage(host, (world) => {
    const mesh = boxes(EACH * 3, 0.55, windows(2, 2, 0.75), 0.15); world.add(mesh);
    // The line a tower must stay above: seven rows of ten blocks.
    const line = new Mesh(new BoxGeometry(4.1, 0.07, 2), new MeshStandardMaterial({ color: 0xff8a4c, emissive: 0xff7a38, emissiveIntensity: 1.6, transparent: true, opacity: 0.85 }));
    line.position.set(0, 7 * B * 1.04, -0.6); world.add(line);
    const place = new Float32Array(EACH * 3 * 6), goal = new Float32Array(EACH * 3 * 6), slot = new Int16Array(EACH * 3).fill(-1), tint = Array.from({ length: EACH * 3 }, () => BLUE.clone()), mood: Towers['state'] = ['live', 'idle', 'idle'];
    const x0 = (m: number) => (m - 1) * GAP;
    const rest = Float32Array.from({ length: EACH * 3 * 4 }, (_, i) => (i % 4 === 0 ? (Math.random() - 0.5) * 3.9 : i % 4 === 1 ? 1.5 + Math.random() * 2.9 : (Math.random() - 0.5) * 3));
    const aim = (i: number) => {
      const m = Math.floor(i / EACH), s = slot[i];
      if (s < 0) goal.set([x0(m) + rest[i * 4], B / 2, rest[i * 4 + 1], 0, rest[i * 4 + 2], 0], i * 6);
      else goal.set([x0(m) + ((s % WIDE) - (WIDE - 1) / 2) * B * 1.04, B / 2 + Math.floor(s / (WIDE * DEEP)) * B * 1.04, (Math.floor(s / WIDE) % DEEP - 0.5) * B * 1.04 - 0.6, 0, 0, 0], i * 6);
    };
    for (let i = 0; i < EACH * 3; i++) { slot[i] = i % EACH; aim(i); }
    place.set(goal);
    show = ({ right, state }) => right.forEach((list, m) => {
      mood[m] = state[m];
      const at = Array<number>(EACH).fill(-1);
      list.forEach((ok, k) => { const i = m * EACH + k; if (!ok) slot[i] = -1; else if (slot[i] >= 0) at[slot[i]] = i; });
      list.forEach((ok, k) => { const i = m * EACH + k; if (ok && slot[i] < 0) { slot[i] = at.indexOf(-1); at[slot[i]] = i; } });
      // The top block drops into a hole, so a tower is always as tall as its score.
      for (let hole = at.indexOf(-1), top = at.findLastIndex((i) => i >= 0); hole >= 0 && hole < top; hole = at.indexOf(-1), top = at.findLastIndex((i) => i >= 0)) { at[hole] = at[top]; slot[at[hole]] = hole; at[top] = -1; }
      list.forEach((_, k) => aim(m * EACH + k));
    });
    const m4 = new Matrix4(), q = new Quaternion(), e = new Euler(), p = new Vector3(), s = new Vector3(B, B, B);
    return {
      view: (a) => (a < 1.2 ? { w: 15.6, h: 13, pitch: 0.34, yaw: -0.12, at: [0, 4.75, 0.6] } : { w: 17, h: 10.6, pitch: 0.24, yaw: -0.2, at: [0, 3.75, 0.6] }),
      spot: (m) => [x0(m), 6.9, -0.6],
      frame: (_, ease) => {
        const on = mood.indexOf('live'), at = on < 0 ? Math.max(0, mood.findLastIndex((x) => x !== 'idle')) : on;
        line.position.x = ease(line.position.x, x0(at), 6);
        for (let i = 0; i < EACH * 3; i++) {
          const o = i * 6, m = Math.floor(i / EACH), pace = 5 + (i % 7) * 0.5;
          for (let k = 0; k < 6; k++) place[o + k] = ease(place[o + k], goal[o + k], k === 1 ? pace * 1.3 : pace);
          // Blocks on the move arc through the air instead of sliding through each other.
          const away = Math.hypot(goal[o] - place[o], goal[o + 2] - place[o + 2]);
          m4.compose(p.set(place[o], place[o + 1] + Math.min(0.9, away * 0.35), place[o + 2]), q.setFromEuler(e.set(place[o + 3] + away * 0.9, place[o + 4], place[o + 5])), s);
          mesh.setMatrixAt(i, m4);
          tint[i].lerp(slot[i] < 0 || mood[m] === 'idle' ? GREY : mood[m] === 'safe' ? GREEN : BLUE, ease(0, 1, 6)); mesh.setColorAt(i, tint[i]);
        }
        mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true;
      },
    };
  });
  return { show: show!, stop };
}

export type Race = {
  /** Distance after each step, 0 to 100, per car. */
  runs: number[][]; going: boolean; back: number | null; winners: boolean[] | null;
};
/** Three cars on a night road. A car moves one step for every recording its machine gets right. */
export function createRace(host: HTMLElement, onDone: () => void) {
  const TIME = 5, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let show: ((next: Race) => void) | undefined;
  const stop = createStage(host, (world) => {
    let state: Race | null = null, at = 0, told = false;
    const x = [0, 0, 0], tint = [0, 1, 2].map(() => BLUE.clone()), z = (i: number, tall: number) => (i - 1) * 2.5 * tall;
    let tall = 1, LONG = 13;
    // Each car: body, cabin, two head lamps, two tail lamps.
    const cars = boxes(6, 0.35), glow = boxes(12, 1); (glow.material as MeshStandardMaterial).emissive.set(0xffffff); (glow.material as MeshStandardMaterial).emissiveIntensity = 0.35; glow.castShadow = false;
    const road = boxes(3, 1), marks = boxes(33, 1), city = boxes(26, 0.8, windows(4, 7, 0.45)), white = new Color(0xdfe9f7), red = new Color(0xff4433), lamp = new Color(0xfff0cc), tar = new Color(0x1d2a46), wall = new Color(0x2b3d5e), glass = new Color(0x0e1626);
    marks.castShadow = false;
    world.add(cars, glow, road, marks, city);
    const m4 = new Matrix4(), e = m4.elements;
    const put = (mesh: InstancedMesh, i: number, px: number, py: number, pz: number, w: number, h: number, d: number, c?: Color) => { m4.identity(); e[0] = w; e[5] = h; e[10] = d; e[12] = px; e[13] = py; e[14] = pz; mesh.setMatrixAt(i, m4); if (c) mesh.setColorAt(i, c); };
    const tallness = Array.from({ length: 26 }, () => 0.8 + Math.random() * 2.2);
    show = (next) => { if (next.runs !== state?.runs) { at = 0; told = false; } state = next; };
    return {
      view: (a) => (a < 1.2 ? { w: 11.4, h: 10, pitch: 0.72, yaw: -0.06, at: [0.1, 0.3, -0.5] } : { w: 17, h: 9.6, pitch: 0.52, yaw: -0.14, at: [0, 0.5, -0.1] }),
      spot: (i) => [-LONG / 2 - 1.2, 0.1, z(i, tall) + 1.45 * tall],
      frame: (dt, ease, aspect) => {
        tall = aspect < 1.2 ? 1.08 : 1; LONG = aspect < 1.2 ? 7.6 : 13;
        if (state?.going) at = calm ? 1 : Math.min(1, at + dt / TIME);
        for (let i = 0; i < 3; i++) {
          const run = state?.runs[i] ?? [0], f = at * (run.length - 1), k = Math.floor(f), far = run[k] + ((run[k + 1] ?? run[k]) - run[k]) * (f - k);
          const stuck = !!state?.going && at < 1 && (run[k + 1] ?? run[k]) === run[k];
          x[i] = ease(x[i], (far / 100) * LONG, 14);
          const px = -LONG / 2 + x[i], pz = z(i, tall);
          tint[i].lerp(state?.winners ? (state.winners[i] ? GREEN : state.back === i ? ORANGE : BLUE) : state?.back === i ? ORANGE : BLUE, ease(0, 1, 6));
          put(cars, i * 2, px, 0.33, pz, 1.7, 0.36, 0.84, tint[i]); put(cars, i * 2 + 1, px - 0.12, 0.64, pz, 0.86, 0.3, 0.7, glass);
          for (const s of [0, 1]) { put(glow, i * 4 + s, px + 0.86, 0.36, pz + (s - 0.5) * 0.56, 0.05, 0.1, 0.18, lamp); put(glow, i * 4 + 2 + s, px - 0.86, 0.36, pz + (s - 0.5) * 0.56, 0.05, stuck ? 0.2 : 0.09, stuck ? 0.26 : 0.18, red); }
          put(road, i, 0.3, 0.02, pz, LONG + 3.2, 0.04, 1.24 * Math.min(tall, 1.15), tar);
          for (let n = 0; n < 11; n++) put(marks, i * 11 + n, -LONG / 2 + 0.86 + (n / 10) * LONG, 0.045, pz, n % 10 ? 0.04 : 0.12, 0.02, 1.16, n % 10 ? wall : white);
        }
        for (let i = 0; i < 26; i++) put(city, i, -11 + (i % 13) * 1.8, tallness[i] / 2, z(0, tall) - 2.4 - Math.floor(i / 13) * 1.6, 1.1, tallness[i], 1.1, wall);
        for (const m of [cars, glow, road, marks, city]) { m.instanceMatrix.needsUpdate = true; m.instanceColor!.needsUpdate = true; }
        if (at === 1 && !told) { told = true; onDone(); }
      },
    };
  });
  return { show: show!, stop };
}
