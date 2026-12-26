import { AdditiveBlending, BoxGeometry, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PerspectiveCamera, Points, PointsMaterial, Scene, ShaderMaterial, TubeGeometry, Vector3, WebGLRenderer } from 'three';
import { fit, NOISE, POINTS } from './waves';

export type View = {
  /** Three signals to show as streets, and the wave to find. */
  streets: number[][]; target: number[];
  /** The street the light is held over, or null while it waits above. */
  aim: number | null;
  /** Set once the round is decided. */
  answer: number | null; wrong: number | null;
  noise: number;
};
const WIDE = 17, STEP = WIDE / POINTS, RISE = 2.75, DEEP = 2.2, MID = 1.15, SWING = 0.98;
const X = (i: number) => (i - (POINTS - 1) / 2) * STEP;
const yOf = (row: number) => (1 - row) * RISE - 1.1, zOf = (row: number) => (row - 1) * DEEP;
const NIGHT = 0x0a1120;

/** Three streets of towers whose heights are the signal, and a line of light in the shape of the wave to find. */
export function createSignal(host: HTMLElement, onPick: (row: number) => void) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(NIGHT);
  host.prepend(renderer.domElement);
  const scene = new Scene(), world = new Group(), camera = new PerspectiveCamera(26, 1, 1, 120);
  scene.add(world);

  const count = POINTS * 3, box = new BoxGeometry(1, 1, 1).translate(0, 0.5, 0), seed = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) { seed[i * 2] = Math.random(); seed[i * 2 + 1] = Math.floor(i / POINTS); }
  box.setAttribute('aSeed', new InstancedBufferAttribute(seed, 2));
  const glow = [0, 0, 0], good = [0, 0, 0], dim = [0, 0, 0];
  const tower = (mirror: boolean) => new ShaderMaterial({
    transparent: mirror, depthWrite: !mirror,
    uniforms: { uGlow: { value: glow }, uGood: { value: good }, uDim: { value: dim } },
    vertexShader: `attribute vec2 aSeed; uniform float uGlow[3], uGood[3], uDim[3]; varying vec3 vN, vP; varying float vTop, vSeed, vGlow, vGood, vDim; varying vec2 vFace;
      void main(){ int r = int(aSeed.y+.5); vGlow = uGlow[r]; vGood = uGood[r]; vDim = uDim[r]; vSeed = aSeed.x; vN = normal;
        vec4 p = instanceMatrix*vec4(position,1.); float h = instanceMatrix[1][1]; vTop = position.y; vFace = vec2(abs(normal.x) > .5 ? position.z : position.x, position.y*h); vP = vec3(p.x, position.y*h, p.z);
        ${mirror ? 'p.y -= position.y*h*1.45+.06;' : ''} gl_Position = projectionMatrix*modelViewMatrix*p; }`,
    fragmentShader: `varying vec3 vN, vP; varying float vTop, vSeed, vGlow, vGood, vDim; varying vec2 vFace;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){
        float k = clamp(vP.y/2.2, 0., 1.);
        vec3 wall = mix(vec3(.05,.09,.17), vec3(.16,.27,.44), k);
        vec3 hot = mix(vec3(.62,.24,.08), vec3(1.,.62,.36), k), win = mix(vec3(.12,.46,.34), vec3(.62,1.,.80), k);
        wall = mix(wall, hot, vGlow*.55); wall = mix(wall, win, vGood*.85);
        float side = vN.z > .5 ? 1. : vN.y > .5 ? 1.5 : .55;
        vec2 cell = vec2(vFace.x*2.+.5, vFace.y*7.); vec2 f = fract(cell);
        float pane = step(.2, f.x)*step(f.x, .8)*step(.28, f.y)*step(f.y, .78)*step(vN.y, .5);
        float on = step(.52, hash(floor(cell)+vSeed*91.));
        vec3 c = wall*side+pane*on*vec3(1.,.74,.42)*(.55+.35*k)*(1.-.6*vGood);
        c += smoothstep(.93, 1., vTop)*mix(mix(vec3(.5,.7,1.), vec3(1.,.7,.45), vGlow), vec3(.7,1.,.85), vGood)*.55;
        c *= 1.-.72*vDim;
        gl_FragColor = vec4(${mirror ? 'c*.6, .34*(1.-vTop)' : 'c, 1.'});
        #include <colorspace_fragment>
      }`,
  });
  const solid = tower(false), glass = tower(true), city = new InstancedMesh(box, solid, count), below = new InstancedMesh(box, glass, count);
  below.instanceMatrix = city.instanceMatrix;
  city.frustumCulled = below.frustumCulled = false;
  world.add(below, city);

  // The line of light.
  const light = new Group(), core = new MeshBasicMaterial({ color: 0xffe2cc }), halo = [0.1, 0.2, 0.36].map((_, i) => new MeshBasicMaterial({ color: 0xff7a38, transparent: true, opacity: [0.5, 0.2, 0.09][i], blending: AdditiveBlending, depthWrite: false }));
  world.add(light);
  const orange = new Color(0xff7a38), green = new Color(0x4fe0a0);
  let shape: number[] | null = null;
  function draw(target: number[]) {
    if (shape === target) return;
    shape = target;
    for (const m of [...light.children] as Mesh[]) { m.geometry.dispose(); light.remove(m); }
    const curve = new CatmullRomCurve3(fit(target).map((v, i) => new Vector3(X(i), MID + v * SWING, 0)));
    [0.05, 0.1, 0.19, 0.34].forEach((r, i) => { const m = new Mesh(new TubeGeometry(curve, 220, r, 8), i ? halo[i - 1] : core); m.renderOrder = 3 + i; light.add(m); });
  }

  // Static in the air: the louder the round, the thicker it gets.
  const MOTES = 900, motes = new BufferGeometry(), at = new Float32Array(MOTES * 3);
  for (let i = 0; i < MOTES; i++) at.set([(Math.random() - 0.5) * 24, (Math.random() - 0.5) * 11, (Math.random() - 0.4) * 11], i * 3);
  motes.setAttribute('position', new Float32BufferAttribute(at, 3));
  const dust = new PointsMaterial({ color: 0xa9c4ee, size: 0.055, transparent: true, opacity: 0.6, depthWrite: false });
  world.add(new Points(motes, dust));

  let view: View | null = null, W = 1, H = 1, tall = 1, wide = 1, turn = 0, tilt = 0, drag: { x: number; y: number; moved: boolean } | null = null, seen = false, id = 0, last = 0, t = 0, thick = 0, first = true;
  const now = new Float32Array(count).fill(0.05), goal = new Float32Array(count).fill(0.05), m4 = new Matrix4(), e = m4.elements, v = new Vector3();
  const size = () => {
    W = host.clientWidth || 1; H = host.clientHeight || 1;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    tall = Math.max(1, Math.min(1.75, 1.75 / camera.aspect)); wide = Math.max(1, Math.min(1.4, camera.aspect * 0.56));
  };
  size();
  const watch = new ResizeObserver(size); watch.observe(host);
  const eye = new IntersectionObserver((all) => { seen = all[all.length - 1].isIntersecting; if (seen && !id) { last = performance.now(); id = requestAnimationFrame(frame); } }); eye.observe(host);

  const screenY = (row: number, up: number) => { v.set(0, yOf(row) + up, zOf(row)).applyMatrix4(world.matrixWorld).project(camera); return (0.5 - v.y * 0.5) * H; };
  const down = (p: PointerEvent) => { if (!(p.target as HTMLElement).closest('button')) drag = { x: p.clientX, y: p.clientY, moved: false }; };
  const move = (p: PointerEvent) => {
    if (!drag) return;
    const dx = p.clientX - drag.x, dy = p.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    drag.moved = true; drag.x = p.clientX; drag.y = p.clientY;
    turn = Math.max(-0.4, Math.min(0.5, turn + dx * 0.005)); tilt = Math.max(-0.16, Math.min(0.22, tilt + dy * 0.004));
  };
  const up = (p: PointerEvent) => {
    if (drag && !drag.moved && p.type === 'pointerup') {
      const y = p.clientY - host.getBoundingClientRect().top;
      onPick([0, 1, 2].reduce((a, b) => (Math.abs(screenY(b, MID) - y) < Math.abs(screenY(a, MID) - y) ? b : a)));
    }
    drag = null;
  };
  host.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: true }); addEventListener('pointerup', up); addEventListener('pointercancel', up);

  function frame(ms: number) {
    id = 0;
    if (!seen) return;
    id = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ms - last) / 1000); last = ms;
    if (!view || document.hidden) return;
    if (!calm) t += dt;
    const jump = calm || first, ease = (a: number, b: number, k: number) => a + (b - a) * (jump ? 1 : 1 - Math.exp(-dt * k));
    for (let i = 0; i < count; i++) {
      const row = Math.floor(i / POINTS), col = i % POINTS;
      now[i] = ease(now[i], goal[i], 3.2 + ((col * 7) % 11) * 0.45);
      e[0] = STEP * 0.8; e[5] = Math.max(0.02, now[i]); e[10] = 0.62; e[12] = X(col); e[13] = yOf(row); e[14] = zOf(row);
      city.setMatrixAt(i, m4);
    }
    city.instanceMatrix.needsUpdate = true;
    const done = view.answer !== null;
    for (let r = 0; r < 3; r++) {
      glow[r] = ease(glow[r], done ? (view.wrong === r ? 1 : 0) : view.aim === r ? 1 : 0, 7);
      good[r] = ease(good[r], view.answer === r ? 1 : 0, 5);
      dim[r] = ease(dim[r], done ? (r === view.answer || r === view.wrong ? 0 : 1) : view.aim !== null && view.aim !== r ? 0.55 : 0, 6);
    }
    const over = view.answer ?? view.aim;
    light.position.set(0, ease(light.position.y, over === null ? yOf(0) + 2.15 : yOf(over), 6), ease(light.position.z, over === null ? zOf(0) - 0.6 : zOf(over) + 0.62, 6));
    for (const m of halo) m.color.lerp(done ? green : orange, jump ? 1 : 1 - Math.exp(-dt * 5));
    thick = ease(thick, done ? 0 : view.noise / NOISE[NOISE.length - 1], 2.5);
    motes.setDrawRange(0, Math.round(MOTES * thick)); dust.opacity = 0.25 + 0.4 * thick;
    const p = motes.attributes.position;
    if (!calm) { for (let i = 0; i < MOTES * thick; i++) { let x = p.getX(i) + dt * (0.5 + (i % 7) * 0.16) * (0.4 + thick * 2.4); if (x > 12) x = -12; p.setX(i, x); } p.needsUpdate = true; }
    if (!drag) { turn = ease(turn, 0, 0.5); tilt = ease(tilt, 0, 0.5); }
    world.scale.set(wide, tall, 1);
    world.rotation.set(0.2 + tilt, turn - 0.1 + (calm ? 0 : Math.sin(t * 0.32) * 0.06), 0);
    const half = Math.tan((camera.fov * Math.PI) / 360), far = Math.max(((WIDE + 2.4) * wide) / 2 / (half * camera.aspect), (12 * tall) / 2 / half);
    camera.position.set(0, 0.95 * tall, far + 2);
    world.updateMatrixWorld(); camera.updateMatrixWorld();
    for (const el of host.querySelectorAll<HTMLElement>('[data-row]')) {
      const row = Number(el.dataset.row);
      v.set(X(0), yOf(row) - 0.05, zOf(row) + 0.4).applyMatrix4(world.matrixWorld).project(camera);
      el.style.transform = `translate(${Math.max(8, (v.x * 0.5 + 0.5) * W - 6).toFixed(1)}px,${((0.5 - v.y * 0.5) * H + 3).toFixed(1)}px)`;
    }
    renderer.render(scene, camera);
    first = false;
  }

  return {
    show(next: View) { view = next; draw(next.target); next.streets.forEach((s, r) => fit(s).forEach((x, i) => { goal[r * POINTS + i] = MID + x * SWING; })); },
    stop() {
      cancelAnimationFrame(id); seen = false; watch.disconnect(); eye.disconnect();
      host.removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      for (const m of light.children as Mesh[]) m.geometry.dispose();
      for (const x of [box, motes, solid, glass, core, dust, ...halo]) x.dispose();
      city.dispose(); below.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
