import { BackSide, CustomToneMapping, HalfFloatType, OrthographicCamera, ShaderChunk, WebGLRenderTarget, BufferGeometry, Color, DirectionalLight, Group, Float32BufferAttribute, IcosahedronGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, RGBADepthPacking, Scene, ShaderMaterial, SphereGeometry, Vector2, type Texture, Vector3, WebGLRenderer, BoxGeometry } from 'three';
import { cover } from '../map';
import { stageFx, type Fx } from '../effects';
import { createBloom } from './passes';
import { places, type PlaceName } from './places';
import { METRES, buildReal, type Real } from './real';
import { hourNow, phase, sunHeight, type Phase } from './sky';
import { LOT, STRIDE, type Build, type Formation, type Vec3 } from './formations';

export type StageState = {
  el: HTMLElement;
  key: string;
  build: Build;
  /** Brightness 0..1 per node. null means nothing is singled out. */
  hot: ArrayLike<number> | null;
  onHover?: (node: number | null) => void;
  /** Takes over the camera. Called once per frame. */
  shot?: (dt: number, tall: boolean) => { from: Vec3; look: Vec3; fov: number };
};
const FOV = 24, MORPH = 1.7;
const smooth = (m: number) => m * m * (3 - 2 * m);


/** A unit tower: 24 sides that can morph from square to round, with enough rows to taper and twist. */
function towerGeometry(sides: number, rows: number) {
  const pos: number[] = [], nor: number[] = [], run: number[] = [], idx: number[] = [];
  const edge = (s: number): [number, number] => {
    const q = (s * 4) % 4, f = q % 1 - 0.5;
    return q < 1 ? [f, 0.5] : q < 2 ? [0.5, -f] : q < 3 ? [-f, -0.5] : [-0.5, f];
  };
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) {
    const [x, z] = edge(i / sides), l = Math.hypot(x, z);
    pos.push(x, j / rows, z); nor.push(x / l, 0, z / l); run.push(i / sides, 0);
    if (j < rows && i < sides) { const a = j * (sides + 1) + i, b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const top = pos.length / 3;
  for (let i = 0; i <= sides; i++) { const [x, z] = edge(i / sides); pos.push(x, 1, z); nor.push(0, 1, 0); run.push(i / sides, 1); }
  pos.push(0, 1, 0); nor.push(0, 1, 0); run.push(0, 1);
  for (let i = 0; i < sides; i++) idx.push(top + i, top + i + 1, top + sides + 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('aRun', new Float32BufferAttribute(run, 2));
  g.setIndex(idx);
  return g;
}
const BEND = /* glsl */ `
  vec2 flatP = position.xz, disc = length(flatP) > .001 ? normalize(flatP)*.5 : flatP;
  flatP = mix(flatP, disc, aForm.x)*mix(1., aForm.y, pow(position.y, 1.35));
  float tw = aForm.z*position.y, cs = cos(tw), sn = sin(tw);
  transformed = vec3(cs*flatP.x-sn*flatP.y, position.y, sn*flatP.x+cs*flatP.y);`;
const HASH = 'float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx+33.33); return fract((q.x+q.y)*q.z); }';

// ACES film curve, with a dial back to plain clipping for the comparison on the film page.
ShaderChunk.tonemapping_pars_fragment = `uniform float uTone;\n${ShaderChunk.tonemapping_pars_fragment.replace(/vec3 CustomToneMapping\([^}]*\}/, 'vec3 CustomToneMapping( vec3 color ) { return mix(clamp(color*toneMappingExposure, 0., 1.), ACESFilmicToneMapping(color), uTone); }')}`;

type Sky = { cool: Vec3; warm: Vec3; top: Vec3; land: Vec3; sun: number };
const SKIES: Record<Phase, Sky> = {
  day: { cool: [0.5, 0.62, 0.74], warm: [1.15, 0.92, 0.7], top: [0.2, 0.4, 0.7], land: [0.33, 0.31, 0.29], sun: 1 },
  gold: { cool: [0.52, 0.5, 0.56], warm: [1.9, 0.86, 0.34], top: [0.24, 0.32, 0.5], land: [0.3, 0.24, 0.2], sun: 1.1 },
  dusk: { cool: [0.2, 0.19, 0.36], warm: [1.25, 0.42, 0.24], top: [0.07, 0.09, 0.24], land: [0.09, 0.08, 0.11], sun: 0 },
  night: { cool: [0.05, 0.075, 0.13], warm: [0.16, 0.12, 0.1], top: [0.012, 0.022, 0.055], land: [0.05, 0.04, 0.03], sun: 0 },
};
/** A Gulf sky for each part of the day, used only for reflections and soft light. */
function skyLight(renderer: WebGLRenderer, k: Sky) {
  const c3 = (c: Vec3) => `vec3(${c.map((x) => x.toFixed(3)).join()})`;
  const s = new Scene(), pm = new PMREMGenerator(renderer);
  s.add(new Mesh(new SphereGeometry(50, 32, 24), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){ vec3 n = normalize(d); float y = n.y;
      vec3 c = mix(mix(${c3(k.cool)}, ${c3(k.warm)}, smoothstep(.1,.95,dot(normalize(vec3(n.x,0.,n.z)),vec3(-.68,0.,.73)))), ${c3(k.top)}, smoothstep(-.02,.5,y));
      c += c*.45*smoothstep(.55,.9, sin(n.x*7.+sin(n.z*5.)*1.6+y*9.))*smoothstep(.08,.3,y)*(1.-smoothstep(.4,.7,y));
      c = mix(c, ${c3(k.land)}, smoothstep(.0,-.12,y));
      c += ${k.sun.toFixed(1)}*vec3(9.,6.8,4.6)*smoothstep(.985,.998,dot(n,normalize(vec3(-.62,.42,.66))));
      gl_FragColor = vec4(c,1.); }`,
  })));
  const map = pm.fromScene(s, 0.01).texture;
  pm.dispose();
  return map;
}

export function createScene(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = import.meta.env.DEV && new URLSearchParams(location.search).has('gl');
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.toneMapping = CustomToneMapping;
  renderer.toneMappingExposure = 0.92;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = innerWidth < 760;
  const N = 360, TREES = small ? 320 : 900;
  const css = getComputedStyle(document.documentElement);
  const token = (n: string) => new Color(css.getPropertyValue(n).trim());
  const accent = token('--glow'), haze = new Color(), skyTop = new Color(), skyMid = new Color();
  const readSky = () => { haze.copy(token('--paper')).convertLinearToSRGB(); skyTop.copy(token('--sky')).convertLinearToSRGB(); skyMid.copy(token('--mid')).convertLinearToSRGB(); };
  readSky();

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 1, 400);
  const skies: Partial<Record<Phase, Texture>> = {};
  let shown: Phase = phase(), coming = shown, changed = performance.now(), high = sunHeight();
  const applySky = (p: Phase) => { scene.environment = skies[p] ??= skyLight(renderer, SKIES[p]); };
  applySky(shown);
  const sun = new DirectionalLight(0xffe0b8, 3.9);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  const sc = sun.shadow.camera;
  sc.left = -23; sc.right = 23; sc.top = 17; sc.bottom = -15; sc.near = 1; sc.far = 80;
  scene.add(sun, sun.target);

  const uni = { uHaze: { value: haze }, uSky: { value: skyTop }, uMid: { value: skyMid }, uRes: { value: 1 }, uNight: { value: 0 }, uGlow: { value: accent }, uEdge: { value: new Vector2(10, 10) }, uFocus: { value: 0 }, uTime: { value: 0 }, uShore: { value: 99 }, uStreets: { value: 0 }, uDist: { value: 40 },
    uWide: { value: 1 }, uPass: { value: 0 }, uTone: { value: 1 }, uSpan: { value: new Vector2(24, 18) }, uDeep: { value: 1 }, uMirror: { value: 0 }, uWater: { value: null as Texture | null }, uTop: { value: null as Texture | null }, uGaps: { value: 0 }, uFog: { value: 0 }, uRim: { value: 0 },
    uDune: { value: 0 }, uGrain: { value: 0 }, uBrick: { value: 0 }, uRiver: { value: 0 }, uCaustic: { value: 0 }, uScatter: { value: 0 }, uSun: { value: new Vector3() }, uSunlight: { value: new Color() } };
  const water = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 2 }), above = new WebGLRenderTarget(1024, 768, { type: HalfFloatType });
  uni.uWater.value = water.texture; uni.uTop.value = above.texture;
  const bloom = createBloom(renderer);
  // The haze is applied after tone mapping and repeats the gradient behind the canvas (.city in index.css), so the city melts into the page exactly.
  const HAZE = `#include <dithering_fragment>
    float far = smoothstep(.6, 1., length(vAt.xz/uEdge)), air = clamp((length(vViewPosition)-uDist)/60., 0., .4);
    float down = 1.-gl_FragCoord.y/uRes;
    vec3 behind = down < .54 ? mix(uSky, uMid, down/.54) : mix(uMid, uHaze, clamp((down-.54)/.24, 0., 1.));
    float fade = max(max(far, air), hazeMore);
    if (uFog > .01 && uPass < .5) gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(uMid, vec3(.97,.96,.94), .12+.5*(1.-uNight)), (1.-exp(-mist(vAt)))*uFog);
    if (uPass > 1.5) gl_FragColor = vec4(totalEmissiveRadiance*(1.-fade), 1.);
    else if (uPass > .5) gl_FragColor = vec4(gl_FragColor.rgb*(1.-fade), 1.-fade);
    else gl_FragColor.rgb = mix(gl_FragColor.rgb, behind, fade);`;
  const COMMON = `#include <common>
    uniform vec3 uHaze, uSky, uMid, uGlow; uniform float uRes, uNight; uniform vec2 uEdge; uniform float uFocus, uTime, uShore, uStreets, uDist; varying vec3 vAt; float hazeMore = 0.;
    uniform float uWide, uPass, uMirror, uGaps, uFog, uRim, uDeep, uDune, uGrain, uBrick, uRiver, uCaustic, uScatter; uniform sampler2D uWater, uTop; uniform vec2 uSpan; uniform vec3 uSun, uSunlight;
    ${HASH}
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
    // Volumetric fog: walk from the top of the fog layer to the surface and add up what lies between.
    float mist(vec3 at){
      vec3 ray = at-cameraPosition; float len = length(ray); ray /= len;
      float from = cameraPosition.y > 4. ? (ray.y < 0. ? min(len, (4.-cameraPosition.y)/ray.y) : len) : 0., hop = (len-from)/12., sum = 0., t = from+hop*hash(gl_FragCoord.xy);
      for (int i = 0; i < 12; i++) {
        vec3 p = cameraPosition+ray*t; t += hop;
        float cloud = noise(p.xz*.5+vec2(uTime*.16, p.y*.7))*.65+noise(p.xz*1.4-vec2(uTime*.1, p.y*1.3))*.35;
        sum += exp(-max(p.y, 0.)*.85)*smoothstep(.22, .75, cloud)*(1.-smoothstep(.6, .95, length(p.xz/uEdge)));
      }
      return sum*hop*.85;
    }
    // Water caustics: the bright web that ripples focus on whatever lies below.
    float web(vec2 p){
      vec2 a = mod(p*5.2, 6.28318)-250., i = a; float c = 1.;
      for (int n = 0; n < 5; n++) { float t = uTime*.6*(1.-3.5/float(n+1)); i = a+vec2(cos(t-i.x)+sin(t+i.y), sin(t-i.y)+cos(t+i.x)); c += 1./length(vec2(a.x/(sin(i.x+t)/.005), a.y/(cos(i.y+t)/.005))); }
      return min(2.4, pow(abs(1.17-pow(c/5., 1.4)), 11.)*1.7);
    }
    // Ambient occlusion: how much sky the neighbours hide, read from a height map drawn from above.
    float openSky(vec3 p, vec3 n){
      float hid = 0., all = 0.;
      for (int i = 0; i < 10; i++) {
        float a = float(i)*.62832+.3, w = 0.; vec2 d = vec2(cos(a), sin(a));
        w = max(0., dot(n, normalize(vec3(d.x, .55, d.y)))); if (w <= 0.) continue;
        float s = 0.;
        for (int k = 1; k < 4; k++) { float r = .11*float(k*k); vec2 q = p.xz+n.xz*.05+d*r; float h = texture2D(uTop, vec2(.5+.5*q.x/uSpan.x, .5-.5*q.y/uSpan.y)).r-p.y; s = max(s, h > .01 ? h/sqrt(h*h+r*r) : 0.); }
        hid += s*w; all += w;
      }
      return pow(1.-hid/max(all, .01), 2.8);
    }`;
  /** Runs before tone mapping. */
  const SHADE = `#include <opaque_fragment>
    if (uGaps > .01) gl_FragColor.rgb *= mix(1., openSky(vAt, normalize((vec4(normal, 0.)*viewMatrix).xyz)), uGaps);`;

  /** `real` draws whole outlines in one mesh. Otherwise every tower is an instance of one shape. */
  const facade = (real: boolean) => {
  const glass = new MeshStandardMaterial({ color: 0xffffff, flatShading: true });
  glass.customProgramCacheKey = () => `facade-${real}`;
  glass.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    if (real) s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aRun, aWall; varying vec2 vRun; varying vec3 vAt; varying float vHot, vStyle, vAround;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = aRun; vHot = 0.; vStyle = aWall.y; vAt = position; vAround = aWall.x;');
    else s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aRun, aHot; attribute vec3 aForm; varying vec2 vRun; varying vec3 vAt; varying float vHot, vStyle, vAround;')
      .replace('#include <begin_vertex>', `vec3 transformed; ${BEND}
        vRun = aRun; vHot = aHot.x; vStyle = aHot.y; vAt = (instanceMatrix*vec4(transformed,1.)).xyz;
        vAround = (length(instanceMatrix[0].xyz)+length(instanceMatrix[2].xyz))*mix(2., 1.57, aForm.x);`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `${COMMON}
        varying vec2 vRun; varying float vHot, vStyle, vAround;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        float wall = 1.-step(.5, vRun.y), kind = vStyle;
        bool real = kind > 2.5, stone = kind > .6 && kind < .8, white = kind >= .8 && !real, plain = kind > 1.1 && !real, blank = false;
        vec2 cell = stone ? vec2(.12,.12) : white ? vec2(.3,.115) : vec2(.062,.098);
        vec2 lo = stone ? vec2(.24,.26) : white ? vec2(.03,.40) : vec2(.07,.17), hi = stone ? vec2(.76,.80) : white ? vec2(.97,.97) : vec2(.99,.99);
        vec3 tint = kind < .2 ? vec3(.34,.52,.66) : kind < .4 ? vec3(.50,.60,.66) : vec3(.40,.50,.53);
        vec3 frame = stone ? vec3(.70,.61,.50) : white ? vec3(.84,.82,.78) : kind < .3 ? vec3(.30,.34,.38) : vec3(.44,.44,.43);
        // Materials of the real buildings, numbered as K in real.ts.
        if (real) {
          int k = int(kind+.5);
          if (k == 3) { cell = vec2(.05,.098); lo = vec2(.03,.04); hi = vec2(.98,.98); tint = vec3(.045,.17,.52); frame = vec3(.05,.12,.30); }
          else if (k == 4) { cell = vec2(.045,.098); lo = vec2(.04,.06); hi = vec2(.97,.98); tint = vec3(.055,.21,.31); frame = vec3(.05,.14,.19); }
          else if (k == 6) { cell = vec2(.10,.098); lo = vec2(.22,.26); hi = vec2(.80,.76); tint = vec3(.20,.25,.29); frame = vec3(.33,.095,.058); }
          else if (k == 7) { cell = vec2(.075,.098); lo = vec2(.16,.22); hi = vec2(.86,.82); tint = vec3(.15,.16,.16); frame = vec3(.60,.53,.41); }
          else if (k == 8) { cell = vec2(.3,.112); lo = vec2(-1.,.46); hi = vec2(2.,.99); tint = vec3(.055,.10,.17); frame = vec3(.88,.88,.87); }
          else if (k == 9) { cell = vec2(.06,.098); lo = vec2(.04,.05); hi = vec2(.97,.98); tint = vec3(.09,.15,.22); frame = vec3(.16,.2,.26); }
          else if (k == 12) { cell = vec2(.36,.098); lo = vec2(.14,.40); hi = vec2(.86,.62); tint = vec3(.14,.18,.24); frame = vec3(.88,.88,.87); }
          else if (k == 13) { cell = vec2(.03,9.); lo = vec2(.42,-1.); hi = vec2(.94,2.); tint = vec3(.16,.18,.20); frame = vec3(.80,.79,.75); }
          else { blank = true; frame = k == 10 ? vec3(.64,.57,.44) : vec3(.88,.88,.87); }
        }
        float cols = vAround < 0. ? 1. : ${real ? 'max(1., floor(vAround/cell.x+.5))' : 'max(4., floor(vAround/cell.x/4.+.5)*4.)'};
        vec2 q = vec2(vRun.x*cols, vAt.y/cell.y), px = fwidth(q); vec2 f = fract(q);
        px.x = min(px.x, .5);
        vec2 band = smoothstep(lo-px, lo+px, f)*(1.-smoothstep(hi-px, hi+px, f));
        float near = 1.-smoothstep(.55, 1.5, max(px.x, px.y));
        float open = (hi.x-lo.x)*(hi.y-lo.y);
        float pane = mix(open, band.x*band.y, near)*wall;
        float rnd = mix(.5, hash(floor(q)+floor(kind*97.)), near);
        vec3 roof = vec3(.50,.48,.45)*${real ? '(.94+.1*hash(floor(vAt.xz*8.)))' : '(.85+.3*hash(floor(vAt.xz*24.)))'};
        if (plain) { pane = 0.; frame = roof = kind > 1.9 ? mix(vec3(.17,.25,.11), vec3(.30,.36,.17), hash(floor(vAt.xz*9.))) : kind > 1.4 ? vec3(.58,.27,.17) : vec3(.76,.60,.42); if (kind < 1.9) frame *= .9+.1*step(.12, fract(vAt.y*14.)); }
        if (blank) { pane = 0.; roof = frame*.94; vec2 seam = abs(fract(vec2(vRun.x*vAround/.05, vAt.y/.06))-.5); frame *= 1.-.10*near*step(.46, max(seam.x, seam.y)); }
        frame = mix(roof, frame, wall)*mix(.62, 1., smoothstep(0., .55, vAt.y));
        diffuseColor.rgb = mix(frame, tint*${real ? '(.88+.2*rnd)' : '(.72+.5*rnd)'}, pane);
        roughnessFactor = mix(.78, .07+.10*rnd, pane);
        metalnessFactor = mix(.0, stone || white ? .7 : .92, pane);
        diffuseColor.rgb = mix(diffuseColor.rgb, uGlow, vHot*(1.-pane*.45)*.8);
        metalnessFactor *= 1.-vHot*.45;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal = normalize(normal + pane*.022*(vec3(hash(floor(q)+7.), hash(floor(q)+19.), hash(floor(q)+31.))-.5));
        if (uBrick > .01) {
          // Normal map for every facade: windows sit back from the wall, so their edges catch the light.
          vec2 l = max(lo, vec2(-.5)), h = min(hi, vec2(1.5)), w = vec2(.07), dip = smoothstep(l-w, l, f)-smoothstep(l, l+w, f)-smoothstep(h-w, h, f)+smoothstep(h, h+w, f);
          vec3 up = (viewMatrix*vec4(0.,1.,0.,0.)).xyz;
          normal = normalize(normal+(normalize(cross(up, normal))*dip.x+up*dip.y)*.6*uBrick*wall*near*(blank || plain ? 0. : 1.));
          if (plain || blank) normal = normalize(normal+(noise(vec2(vRun.x*vAround*9., vAt.y*9.)+vAt.xz*3.)-.5)*.5*up*uBrick);
        }
        ${real ? `if (uBrick > .01 && kind > 5.5 && kind < 6.5) {
          // Normal map for brickwork: every edge leans, and no two bricks sit quite the same.
          vec2 b = vec2(vRun.x*vAround/.024, vAt.y/.0098); b.x += .5*mod(floor(b.y), 2.);
          vec2 w = fwidth(b), e = fract(b), slope = (1.-smoothstep(vec2(0.), vec2(.13,.30), e))-smoothstep(vec2(.87,.70), vec2(1.), e);
          slope += (vec2(hash(floor(b)), hash(floor(b)+50.))-.5)*.75;
          vec3 up = (viewMatrix*vec4(0.,1.,0.,0.)).xyz;
          normal = normalize(normal-(normalize(cross(up, normal))*slope.x+up*slope.y)*.75*uBrick*wall*(1.-pane)*(1.-smoothstep(.4, 1.1, max(w.x, w.y))));
        }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float on = mix(.045+.26*uNight, step(1.-(.045+.26*uNight), rnd), near);
        vec3 lamp = mix(vec3(1.,.62,.28), vec3(.86,.90,1.), step(.9, fract(rnd*41.)));
        totalEmissiveRadiance += lamp*pane*on*(${real ? '0.' : '.25*near*(1.-uNight)'}+uNight*(.45+.75*fract(rnd*17.)));
        totalEmissiveRadiance += (kind > 1.9 ? 0. : 1.)*vec3(1.,.55,.25)*frame*wall*uNight*(.5*exp(-vAt.y*2.6)+.035);
        totalEmissiveRadiance += uGlow*pane*vHot*(.25+.75*step(.4, rnd))*.8;
        if (uPass < 1.5) totalEmissiveRadiance += uGlow*vec3(1.,.8,.3)*(1.-.6*uNight)*uRim*9.*pow(1.-abs(dot(normal, normalize(vViewPosition))), 8.)*mix(.1, 1., wall);
        hazeMore = uFocus*(1.-vHot)*.26;`)
      .replace('#include <opaque_fragment>', SHADE)
      .replace('#include <dithering_fragment>', HAZE);
  };
  return glass;
  };
  const glass = facade(false), solid = facade(true);
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  depth.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aForm;').replace('#include <begin_vertex>', `vec3 transformed; ${BEND}`);
  };
  const geo = towerGeometry(small ? 16 : 24, small ? 8 : 14);
  const hot = new InstancedBufferAttribute(new Float32Array(N * 2), 2), shape = new InstancedBufferAttribute(new Float32Array(N * 3), 3);
  geo.setAttribute('aHot', hot);
  geo.setAttribute('aForm', shape);
  const mesh = new InstancedMesh(geo, glass, N);
  mesh.customDepthMaterial = depth;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  scene.add(mesh);

  const land = new MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  land.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix*vec4(position,1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `${COMMON}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        vec2 g = vAt.xz/${LOT.toFixed(2)}, lot = floor(g+.5), c = abs(g-lot)*${LOT.toFixed(2)};
        vec2 aw = fwidth(vAt.xz)+.004; float a1 = max(aw.x, aw.y), m = max(c.x, c.y);
        float road = smoothstep(.655-a1, .655+a1, m), kerb = smoothstep(.61-a1, .61+a1, m)*(1.-road);
        float park = step(.55, hash(lot+3.));
        vec3 grass = mix(vec3(.20,.27,.12), vec3(.31,.36,.17), noise(vAt.xz*9.)), pave = vec3(.60,.56,.50)*(.9+.2*noise(vAt.xz*14.));
        vec3 col = mix(mix(pave, grass, park), vec3(.68,.66,.62), kerb);
        vec3 tar = vec3(.17,.17,.18)*(.88+.24*noise(vAt.xz*22.));
        float alongX = step(c.x, c.y), mid = abs(max(c.x,c.y)-${(LOT / 2).toFixed(3)}), run = alongX > .5 ? vAt.x : vAt.z;
        float cross = step(.655, min(c.x, c.y));
        tar = mix(tar, vec3(.72), (1.-smoothstep(.006, .006+a1, mid))*step(.5, fract(run*5.))*(1.-cross)*.8);
        col = mix(col, tar, road);
        col = mix(mix(vec3(.90,.91,.92), vec3(.13,.15,.18), uNight), col, uStreets);
        float quay = smoothstep(uShore-.36, uShore-.34, vAt.z), sea = smoothstep(uShore-.01, uShore+.01, vAt.z);
        col = mix(col, mix(vec3(.74,.45,.22), mix(vec3(.52,.36,.21), vec3(.82,.66,.45), noise(vAt.xz*5.)*.6+noise(vAt.xz*21.)*.4)*(.82+.36*noise(vAt.xz*70.)), uGrain), quay);
        diffuseColor.rgb = mix(col, mix(vec3(.10,.24,.28), vec3(.03,.06,.10), uNight), sea);
        roughnessFactor = mix(.95, .09, sea); float shallow = sea*uRiver*exp(-max(0., vAt.z-uShore)*uDeep); metalnessFactor = sea*.55*(1.-shallow);
        if (uRiver > .01 && sea > 0.) {
          // A shallow, clear river: rounded stones, and sunlight focused by the ripples above them.
          vec2 p = vAt.xz+(vec2(noise(vAt.xz*3.+uTime*.6), noise(vAt.xz*3.-uTime*.5+7.))-.5)*.07, cellAt = p*(uDeep > .5 ? 6.5 : 3.4); float best = 9.; vec2 id = vec2(0.);
          for (int i = -1; i < 2; i++) for (int j = -1; j < 2; j++) { vec2 n = floor(cellAt)+vec2(i, j), o = n+.5+(vec2(hash(n), hash(n+31.))-.5)*.6-cellAt; o.x *= .8; float d = length(o)/(.34+.26*hash(n+11.)); if (d < best) { best = d; id = n; } }
          float dome = sqrt(max(0., 1.-best*best)), rock = 1.-smoothstep(.93, 1.02, best);
          vec3 bed = mix(vec3(.50,.44,.32)*(.8+.4*noise(p*30.)), mix(vec3(.30,.29,.27), vec3(.62,.52,.40), hash(id+5.))*(.35+.75*dome)*(.85+.3*noise(p*26.)), rock);
          bed *= .5; bed *= 1.+web(p)*3.4*uCaustic*(1.-uNight);
          diffuseColor.rgb = mix(diffuseColor.rgb, bed*vec3(.72,.95,.92), shallow);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 wv = vec2(noise(vAt.xz*vec2(1.6,7.)+uTime*.35)-.5, noise(vAt.xz*vec2(2.2,9.)-uTime*.3+9.)-.5);
        normal = normalize(normal + (viewMatrix*vec4(wv.x, 0., wv.y, 0.)).xyz*.16*sea*(1.-shallow*.6));
        vec2 rough2 = vec2(noise(vAt.xz*26.)-noise(vAt.xz*26.+vec2(.35,0.)), noise(vAt.xz*26.)-noise(vAt.xz*26.+vec2(0.,.35)));
        normal = normalize(normal + (viewMatrix*vec4(rough2.x, 0., rough2.y, 0.)).xyz*.9*uBrick*(1.-sea)*(1.-road*.7)*uStreets*(1.-smoothstep(.02, .09, a1)));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float post = length(vec2(fract(run/.85)-.5, 0.)*.85), kerbside = abs(m-.62);
        float pool = exp(-(post*post+kerbside*kerbside)*190.)*(1.-quay)*uStreets, off = vAt.z-uShore;
        float edgeLamp = exp(-(pow(fract(vAt.x/.6)-.5, 2.)*.36+pow(off+.18, 2.))*40.);
        float wob = (noise(vec2(vAt.x*3., vAt.z*9.)+uTime*.5)-.5)*.5, sx = vAt.x+wob;
        float streak = pow(noise(vec2(sx*2.6, 3.)), 4.)*1.6+pow(.5+.5*cos((sx/.6)*6.2832), 6.)*.28;
        totalEmissiveRadiance += uNight*vec3(1.,.58,.26)*(pool*1.1+road*uStreets*(1.-quay)*.035+edgeLamp*.9*uStreets*(1.-sea)+sea*streak*exp(-off*.32)*(.55+.9*noise(vec2(vAt.x*2., vAt.z*14.-uTime*.6))));`)
      .replace('#include <opaque_fragment>', `${SHADE}
        if (uMirror > .01 && sea > 0.) {
          // Planar reflection: the city drawn from under the water, bent a little by the waves.
          vec4 m = texture2D(uWater, vec2(gl_FragCoord.x/uWide+wv.x*.012, 1.-gl_FragCoord.y/uRes+wv.y*.035));
          float k = uMirror*sea*mix(.62, .95, pow(1.-abs(dot(normalize(vViewPosition), (viewMatrix*vec4(0.,1.,0.,0.)).xyz)), 3.));
          gl_FragColor.rgb = gl_FragColor.rgb*(1.-m.a*k)+m.rgb*k*.92;
        }`)
      .replace('#include <dithering_fragment>', `hazeMore = uFocus*.2;\n${HAZE}`);
  };
  const ground = new Mesh(new PlaneGeometry(120, 120), land);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  /** Ground of the real places: 0 sand, 1 lawn, 2 water, 3 road, 5 pavement, 6 dry earth. */
  const flat = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, depthWrite: false, depthTest: false });
  flat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aFlat; varying vec4 vFlat; varying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vFlat = aFlat;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `${COMMON}
        varying vec4 vFlat;`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        int k = int(vFlat.x+.5);
        float n1 = noise(vAt.xz*1.3), n2 = noise(vAt.xz*14.), sea = k == 2 ? 1. : 0., road = k == 3 ? 1. : 0.;
        vec3 col = k == 1 ? mix(vec3(.19,.27,.11), vec3(.30,.36,.17), noise(vAt.xz*9.)) : k == 5 ? vec3(.66,.63,.57)*(.93+.12*n2) : k == 6 ? mix(vec3(.47,.44,.35), vec3(.36,.39,.24), n1)*(.9+.2*n2) : mix(vec3(.70,.63,.51), vec3(.62,.58,.51), n1)*(.92+.14*n2);
        if (k == 2) col = mix(vec3(.07,.27,.32), vec3(.03,.06,.10), uNight);
        if (k == 3) {
          float lanes = max(1., floor(vFlat.w/3.4+.3)), x = (vFlat.y*.5+.5)*lanes, aw = fwidth(x)+.001, line = abs(fract(x+.5)-.5), edge = min(x, lanes-x);
          col = vec3(.17,.17,.18)*(.9+.2*noise(vAt.xz*22.));
          col = mix(col, vec3(.72), (1.-smoothstep(.035, .035+aw, line))*step(.5, x)*step(x, lanes-.5)*step(.6, fract(vFlat.z/9.))*.75*(1.-smoothstep(.12,.5,aw)));
          col = mix(col, vec3(.72), (1.-smoothstep(.03, .03+aw, abs(edge-.1)))*.5*(1.-smoothstep(.12,.5,aw)));
        }
        vec2 dune = vec2(0.);
        if (uDune > .01 && k == 0) {
          // Digital noise, large to small: drifts, wind ripples, then single grains.
          vec2 p = vAt.xz; float drift = noise(p*.45)*.5+noise(p*1.3)*.3+noise(p*4.1)*.2, wind = dot(p, vec2(.86,.5))*26.+noise(p*1.6)*9.+noise(p*5.)*2.4;
          float seen = 1.-smoothstep(.5, 2.2, fwidth(wind)), grit = mix(.5, hash(floor(p*420.)), 1.-smoothstep(.5, 2.5, fwidth(p.x*420.)))*.5+noise(p*90.)*.5;
          vec3 sand = mix(vec3(.36,.19,.085), vec3(.70,.46,.24), smoothstep(.2,.8,drift))*(1.+.13*sin(wind)*seen)*(.78+.44*grit);
          dune = vec2(.86,.5)*cos(wind)*seen*.34*uGrain*uDune;
          col = mix(col, mix(vec3(.74,.33,.10), sand, uGrain), uDune);
        }
        diffuseColor.rgb = col; roughnessFactor = mix(.95, .09, sea); metalnessFactor = sea*.55;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 wv = vec2(noise(vAt.xz*vec2(3.,7.)+uTime*.35)-.5, noise(vAt.xz*vec2(4.,9.)-uTime*.3+9.)-.5);
        normal = normalize(normal + (viewMatrix*vec4(wv.x, 0., wv.y, 0.)).xyz*.16*sea);
        normal = normalize(normal-(viewMatrix*vec4(dune.x, 0., dune.y, 0.)).xyz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float post = (fract(vFlat.z/34.)-.5)*34., rim = (1.-abs(vFlat.y))*vFlat.w*.5;
        totalEmissiveRadiance += uNight*vec3(1.,.58,.26)*(road*(.07+.9*exp(-(post*post+rim*rim)*.016))+sea*.5*pow(noise(vec2(vAt.x*3.+noise(vAt.xz*5.+uTime*.4)*.8, vAt.z*.7)), 5.));`)
      .replace('#include <opaque_fragment>', `${SHADE}
        if (sea > 0.) {
          gl_FragColor.rgb += vec3(.35,.55,.52)*web(vAt.xz*2.6)*uCaustic*(1.-uNight)*.09;
          vec4 m = texture2D(uWater, vec2(gl_FragCoord.x/uWide+wv.x*.012, 1.-gl_FragCoord.y/uRes+wv.y*.035));
          float k = uMirror*mix(.55, .95, pow(1.-abs(dot(normalize(vViewPosition), (viewMatrix*vec4(0.,1.,0.,0.)).xyz)), 3.));
          gl_FragColor.rgb = gl_FragColor.rgb*(1.-m.a*k)+m.rgb*k*.92;
        }`)
      .replace('#include <dithering_fragment>', HAZE);
  };
  // The place seen from straight above, storing heights instead of colours.
  const plan = new Scene(), bird = new OrthographicCamera(-1, 1, 1, -1, 1, 60);
  bird.position.y = 50; bird.up.set(0, 0, -1); bird.lookAt(0, 0, 0);
  const TOP = 'varying float vTop; void main(){ gl_FragColor = vec4(vTop, 0., 0., 1.); }';
  const heights = new ShaderMaterial({ vertexShader: 'varying float vTop; void main(){ vTop = position.y; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }', fragmentShader: TOP });
  const tops = new InstancedMesh(geo, new ShaderMaterial({ fragmentShader: TOP,
    vertexShader: `attribute vec3 aForm; varying float vTop; void main(){ vec3 transformed; ${BEND} vec4 w = instanceMatrix*vec4(transformed, 1.); vTop = w.y; gl_Position = projectionMatrix*viewMatrix*w; }`,
  }), N);
  tops.instanceMatrix = mesh.instanceMatrix; tops.frustumCulled = false; plan.add(tops);
  let planned: PlaceName | undefined;
  type Built = Real & { group: Group; top: Mesh };
  const built: Partial<Record<PlaceName, Built>> = {};
  /** Turns loaded map data into a city, once. */
  const raise = (name: PlaceName) => {
    if (built[name]) return built[name];
    const data = buildReal(name);
    if (!data) return null;
    const group = new Group(), walls = new Mesh(data.walls, solid), floor = new Mesh(data.ground, flat);
    walls.castShadow = walls.receiveShadow = floor.receiveShadow = true;
    floor.renderOrder = -5; walls.frustumCulled = floor.frustumCulled = false; group.visible = false;
    group.add(floor, walls); scene.add(group);
    // Prepare the materials in the background, long before the place is shown.
    group.visible = true; void renderer.compileAsync(group, camera, scene);
    renderer.setRenderTarget(bloom.source); void renderer.compileAsync(group, camera, scene); renderer.setRenderTarget(null); group.visible = false;
    const top = new Mesh(data.walls, heights); top.frustumCulled = false; top.visible = false; plan.add(top);
    return (built[name] = { ...data, group, top });
  };

  const soft = (color: number, rough: number, lights = false, leaves = false) => {
    const m = new MeshStandardMaterial({ color, roughness: rough });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uni);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying float vEnd;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEnd = position.x; vAt = (instanceMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `${COMMON}\nvarying float vEnd;`)
        .replace('#include <emissivemap_fragment>', lights ? 'totalEmissiveRadiance += uNight*(vEnd > .05 ? vec3(5.,4.2,3.) : vEnd < -.05 ? vec3(3.2,.18,.08) : vec3(0.));' : leaves ? `vec3 toSun = normalize((viewMatrix*vec4(uSun, 0.)).xyz);
          totalEmissiveRadiance += uSunlight*diffuseColor.rgb*vec3(1.25,1.3,.5)*(1.-uNight)*uScatter*(.9*max(0., .25+dot(-normal, toSun))+1.2*pow(max(0., dot(-normalize(vViewPosition), toSun)), 4.));` : '')
        .replace('#include <dithering_fragment>', `hazeMore = uFocus*.2;\n${HAZE}`);
    };
    return m;
  };
  const trees = new InstancedMesh(new IcosahedronGeometry(1, 1).translate(0, 0.8, 0), soft(0xffffff, 1, false, true), TREES);
  trees.castShadow = true;
  const cars = new InstancedMesh(new BoxGeometry(0.15, 0.055, 0.07).translate(0, 0.03, 0), soft(0xffffff, 0.35, true), small ? 40 : 84);
  cars.castShadow = true;
  for (const m of [trees, cars]) { m.frustumCulled = false; scene.add(m); }
  const leaf = [0x3f5a2a, 0x55702f, 0x6b7d3c, 0x34502b].map((c) => new Color(c)), paint = [0xf4f4f2, 0xf4f4f2, 0x22262b, 0x9aa1a8, 0xb23a1c].map((c) => new Color(c));
  for (let i = 0; i < TREES; i++) trees.setColorAt(i, leaf[i % 4]);
  const lanes = Array.from({ length: cars.count }, (_, i) => { cars.setColorAt(i, paint[i % 5]); return { seat: Math.random(), x: i % 3 > 0, lane: Math.floor(Math.random() * 15) - 7, p: Math.random() * 2 - 1, v: (0.5 + Math.random() * 0.35) * (i % 2 ? 1 : -1) }; });
  const below = new PerspectiveCamera();
  let grown = -1, wood: Formation['trees'] = [];

  const noon = new Color(0xffe6c6);
  let W = 0, H = 0, quality = 1, slow = 0;
  const resize = () => {
    W = document.documentElement.clientWidth; H = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2) * quality);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    uni.uRes.value = renderer.domElement.height; uni.uWide.value = renderer.domElement.width;
    water.setSize(renderer.domElement.width >> 1, renderer.domElement.height >> 1); bloom.size(renderer.domElement.width, renderer.domElement.height);
  };
  resize();
  addEventListener('resize', resize);

  const from = new Float32Array(N * STRIDE), to = new Float32Array(N * STRIDE), now = new Float32Array(N * STRIDE);
  const delay = Float32Array.from({ length: N }, () => Math.random() * 0.35);
  const m4 = new Matrix4(), e4 = m4.elements;
  let state: StageState | null = null, form: Formation | null = null, key = '', mix = 1;
  const look = { target: new Vector3(0, 2, 0), yaw: 0.3, pitch: 0.4, w: 20, h: 10, cx: 0, cy: 0 };
  let drag: { x: number; y: number } | null = null, turn = 0, tilt = 0, spin = 0, px = 0.5, py = 0.4, sunAt = 0.35, hovered = -1, probe = false, first = true, glow = 0, backlit = 0, longways = 0;

  function set(next: StageState) {
    state = next;
    if (next.key === key) return;
    key = next.key;
    from.set(now);
    form = next.build(N);
    grown = -1;
    to.set(form.blocks);
    mix = calm ? 1 : 0;
    turn = spin = tilt = 0;
    hovered = -1;
  }

  addEventListener('pointermove', (e) => {
    if (drag) { spin = (e.clientX - drag.x) * 0.005; turn += spin; tilt = Math.max(-0.18, Math.min(0.5, tilt + (e.clientY - drag.y) * 0.003)); drag = { x: e.clientX, y: e.clientY }; }
    px = e.clientX / W; py = e.clientY / H;
    probe = !!(e.target as HTMLElement).closest?.('.stage');
  }, { passive: true });
  addEventListener('pointerdown', (e) => { const t = e.target as HTMLElement; if (t.closest?.('.stage') && !t.closest('a,button')) drag = { x: e.clientX, y: e.clientY }; });
  for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => (drag = null));

  const v = new Vector3(), ray = new Raycaster(), ndc = new Vector2();
  const project = (n: ArrayLike<number>, lift = 0): [number, number] => {
    v.set(n[0], n[1] + lift, n[2]).project(camera);
    return [(v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H];
  };

  function overlay(r: DOMRect) {
    if (!state || !form) return;
    const taken: number[][] = [], ready = mix > 0.8, ceiling = state.shot ? (W < 760 ? 134 : 76) : 0;
    for (const el of state.el.querySelectorAll<HTMLElement>('[data-node]')) {
      const i = Number(el.dataset.node), n = form.nodes[i];
      if (!n) continue;
      const [sx, sy] = project(n, (form.rise ?? 0) * (state.hot?.[i] ?? 0));
      const w = el.offsetWidth, h = el.offsetHeight, side = el.dataset.side === 'end';
      let y = 0;
      const x = Math.max(0, Math.min(r.width - w, sx - r.left - (side ? -10 : w / 2)));
      y = Math.max(ceiling, Math.min(r.height - h, sy - r.top - (side ? h / 2 : h + 10)));
      const hits = () => !side && taken.some(([a, b, c, d]) => x < a + c + 4 && x + w + 4 > a && y < b + d + 2 && y + h + 2 > b);
      // A label that a line runs to climbs to the next free row instead of hiding.
      if (state.hot?.[i]) for (let up = 0; up < 6 && hits() && y - h - 4 > ceiling; up++) y -= h + 4;
      const clash = hits();
      if (!clash) taken.push([x, y, w, h]);
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`;
      el.style.opacity = ready && !clash ? '1' : '0';
      el.style.visibility = ready && !clash ? 'visible' : 'hidden';
    }
    const start = document.getElementById('thread-from');
    for (const p of document.querySelectorAll<SVGPathElement>('[data-thread]')) {
      const n = form.nodes[Number(p.dataset.thread)];
      if (!n || !start || !ready) { p.setAttribute('d', ''); continue; }
      const b = start.getBoundingClientRect(), x0 = b.left + b.width / 2, y0 = b.bottom + 2, [x1, y1] = project(n, 0.1), k = Math.max(40, Math.abs(y1 - y0) * 0.55);
      p.setAttribute('d', `M${x0.toFixed(1)} ${y0.toFixed(1)}C${x0.toFixed(1)} ${(y0 + k).toFixed(1)},${x1.toFixed(1)} ${(y1 - k).toFixed(1)},${x1.toFixed(1)} ${y1.toFixed(1)}`);
    }
  }

  const HOME_AIM = new Vector3(), shotAim = new Vector3();
  let last = performance.now(), t = 0;
  function frame(ms: number) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (ms - last) / 1000);
    const took = ms - last;
    last = ms;
    // On a slower device, draw fewer pixels rather than fewer frames.
    if (t > 4 && took < 120 && !document.hidden) slow = Math.max(0, slow + (took > 23 ? 1 : -1.5));
    if (slow > 45 && quality > 0.6) { quality *= 0.82; slow = 0; resize(); }
    if (document.hidden || !state || !form) return;
    if (!state.el.isConnected) { canvas.style.visibility = 'hidden'; return; }
    const r = state.el.getBoundingClientRect(), seen = r.bottom > -40 && r.top < H + 40;
    canvas.style.visibility = seen ? 'visible' : 'hidden';
    if (!seen) return;
    const ease = (a: number, b: number, k: number) => a + (b - a) * (calm || first ? 1 : 1 - Math.exp(-dt * k));
    if (!calm) t += dt;
    uni.uTime.value = t;
    mix = Math.min(1, mix + dt / MORPH);

    // Real places are built while a map hides the view, one per frame.
    const here = form.real ? raise(form.real) : null;
    if (cover.on || t < 1) { const todo = (Object.keys(places) as PlaceName[]).find((p) => !built[p]); if (todo) raise(todo); }
    for (const p of Object.values(built)) p.group.visible = p === here;
    ground.visible = !form.real; mesh.visible = !form.real;

    // Every effect runs wherever there is something for it to work on. Fog only where the place asks for it.
    const fx = (id: Fx) => (stageFx.on && !stageFx.off.has(id) ? 1 : 0), glide = (u: { value: number }, to: number) => { u.value = Math.abs(u.value - to) < 0.004 ? to : ease(u.value, to, 5); };
    const wet = !!form.shore || form.real === 'bay';
    glide(uni.uMirror, wet ? fx('mirror') : 0); glide(uni.uTone, fx('tone')); glide(uni.uRim, fx('rim') * (form.real ? 0.22 : 0.6)); glide(uni.uGaps, fx('gaps') * (form.fog === 1 ? 0.3 : form.streets ? 0.8 : 1)); glide(uni.uFog, fx('fog') * (form.fog ?? 0)); glide(uni.uScatter, fx('scatter'));
    glide(uni.uDune, form.real === 'prod' || form.real === 'bay' ? 1 : 0); glide(uni.uGrain, fx('noise')); glide(uni.uBrick, fx('normal')); glide(uni.uRiver, form.shore ? 1 : 0); glide(uni.uCaustic, fx('caustics')); glide(uni.uDeep, form.deep ?? 0.9);
    uni.uSpan.value.set(form.edge[0] * 1.1, form.edge[1] * 1.1);
    sun.shadow.intensity = ease(sun.shadow.intensity, fx('shadows'), 5);
    glow = ease(glow, fx('bloom'), 5); backlit = ease(backlit, form.sun === 'back' ? 1 : 0, 3); longways = ease(longways, form.sun === 'side' ? 1 : 0, 3);

    const lit = state.hot, g = form.group;
    m4.identity();
    uni.uFocus.value = ease(uni.uFocus.value, (lit && !state.shot) || hovered >= 0 ? 1 : 0, 7);
    uni.uEdge.value.set(ease(uni.uEdge.value.x, form.edge[0], 3), ease(uni.uEdge.value.y, form.edge[1], 3));
    for (let i = 0; i < N; i++) {
      const goal = g[i] < 0 ? 0 : Math.max(lit ? lit[g[i]] ?? 0 : 0, g[i] === hovered ? 1 : 0);
      const heat = (hot.array[i * 2] = ease(hot.array[i * 2], goal, 8));
      const o = i * STRIDE, m = smooth(Math.max(0, Math.min(1, (mix - delay[i]) / 0.65)));
      // Nearby moves slide. Longer ones sink into the ground and rise somewhere new.
      const slide = from[o + 4] < 0.001 ? 0 : Math.hypot(from[o] - to[o], from[o + 2] - to[o + 2]) < 1.2 ? 1 : 0;
      if (slide) for (let k = 0; k < STRIDE; k++) now[o + k] = from[o + k] + (to[o + k] - from[o + k]) * m;
      else {
        const src = m < 0.5 ? from : to, s = Math.abs(m * 2 - 1);
        for (let k = 0; k < STRIDE; k++) now[o + k] = src[o + k];
        now[o + 1] *= s; now[o + 4] *= s;
      }
      const hgt = now[o + 4] + heat * (form.rise ?? 0) * (mix > 0.6 ? 1 : 0);
      hot.array[i * 2 + 1] = now[o + 9];
      for (let k = 0; k < 3; k++) shape.array[i * 3 + k] = now[o + 6 + k];
      e4[0] = now[o + 3]; e4[5] = Math.max(hgt, 0.0001); e4[10] = now[o + 5];
      e4[12] = now[o]; e4[13] = hgt < 0.002 ? -5 : now[o + 1]; e4[14] = now[o + 2];
      mesh.setMatrixAt(i, m4);
    }
    mesh.instanceMatrix.needsUpdate = hot.needsUpdate = shape.needsUpdate = true;

    sunAt = ease(sunAt, px, 2);
    // The sun follows Dubai's sky. After sunset a faint moon takes over from the other side.
    const now24 = hourNow(), want = phase();
    if (want !== coming) { coming = want; changed = ms; }
    if (changed) {
      readSky();
      if (ms - changed > 350 || calm) { if (shown !== want) applySky(want); shown = want; }
      if (ms - changed > 3000) changed = 0;
    }
    high = ease(high, sunHeight(), 3);
    const night = smooth(Math.max(0, Math.min(1, (4 - high) / 9))), up = Math.max(0, Math.min(1, high / 14)), moon = high < -1;
    uni.uNight.value = night;
    const a = moon ? -0.7 + sunAt * 0.5 : (now24 - 12) * 0.2 - 0.35 + (sunAt - 0.5) * 0.7;
    sun.position.set(Math.sin(a) * 27, moon ? 18 : 5 + Math.min(high, 50) * 0.32, Math.cos(a) * 14 + 8);
    // On the Work page the sun stands low to one side, so the shadows run long.
    if (longways > 0.001 && !moon) sun.position.lerp(v.set(-19, 10.5, 3), smooth(longways));
    // On the Contact page the trees are lit from behind, so the sun crosses to the far side.
    if (backlit > 0.001) sun.position.lerp(v.set(-11, 15, -19), smooth(backlit));
    uni.uSun.value.copy(sun.position);
    const aim = form.real && state.shot ? shotAim : HOME_AIM;
    sun.target.position.copy(aim); sun.position.add(aim);
    sun.color.set(moon ? 0x9db8ff : 0xff9a52).lerp(noon, moon ? 0 : up);
    sun.intensity = moon ? Math.min(1, (-1 - high) / 5) * 0.5 : Math.min(1, (high + 1) / 5) * (2.9 + up) * (1 + 0.45 * smooth(longways));
    uni.uSunlight.value.copy(sun.color).multiplyScalar(0.3 * sun.intensity + night * 0.7);
    scene.environmentIntensity = ease(scene.environmentIntensity, changed && shown !== want ? 0.4 : 0.95 - 0.28 * smooth(longways) * (1 - night), 5);
    uni.uShore.value = ease(uni.uShore.value, form.shore ?? 30, 3);
    uni.uStreets.value = ease(uni.uStreets.value, form.streets ? 1 : 0, 4);

    if (!drag) { turn += spin; spin *= 0.93; turn = ease(turn, 0, 0.25); tilt = ease(tilt, 0, 0.25); }
    if (state.shot) {
      const shot = state.shot(dt, W / H < 0.8), dx = shot.look[0] - shot.from[0], dy = shot.look[1] - shot.from[1], dz = shot.look[2] - shot.from[2], flat = Math.hypot(dx, dz);
      shotAim.set(shot.look[0], 0, shot.look[2]);
      const yaw = Math.atan2(dx, dz) + turn * 0.6 + (px - 0.5) * -0.06, pitch = Math.atan2(dy, flat) + tilt * 0.5;
      if (!drag) { turn = ease(turn, 0, 0.8); tilt = ease(tilt, 0, 0.8); }
      camera.fov = shot.fov; camera.near = 0.1; camera.far = 120;
      camera.position.set(...shot.from);
      camera.lookAt(shot.from[0] + Math.sin(yaw) * Math.cos(pitch), shot.from[1] + Math.sin(pitch), shot.from[2] + Math.cos(yaw) * Math.cos(pitch));
      uni.uDist.value = 14;
      camera.setViewOffset(W, H, 0, (H - r.height) / 2 - r.top, W, H);
    } else {
      camera.fov = FOV;
      look.target.lerp(v.set(...form.target), calm || first ? 1 : 1 - Math.exp(-dt * 2.6));
      look.yaw = ease(look.yaw, form.yaw + (px - 0.5) * 0.14, 2.4);
      look.pitch = ease(look.pitch, form.pitch + (py - 0.5) * 0.05, 2.4);
      look.w = ease(look.w, form.size[0], 2.6);
      look.h = ease(look.h, form.size[1], 2.6);
      const goalX = r.left + r.width / 2, goalY = r.top + scrollY + r.height / 2;
      look.cx = ease(look.cx, goalX, 4); look.cy = ease(look.cy, goalY, 4);
      const unit = Math.min(r.width / look.w, r.height / look.h);
      const d = H / (2 * Math.tan((FOV * Math.PI) / 360) * unit), yaw = look.yaw + turn + (calm ? 0 : Math.sin(t * 0.13) * 0.035), pitch = look.pitch + tilt;
      camera.position.set(look.target.x + Math.sin(yaw) * Math.cos(pitch) * d, look.target.y + Math.sin(pitch) * d, look.target.z + Math.cos(yaw) * Math.cos(pitch) * d);
      uni.uDist.value = d;
      camera.near = Math.max(1, d - 45); camera.far = d + 60;
      camera.lookAt(look.target);
      camera.setViewOffset(W, H, W / 2 - look.cx, H / 2 - (look.cy - scrollY), W, H);
    }
    camera.updateMatrixWorld();

    const planted = here ? here.trees : form.real ? [] : form.trees;
    if (planted !== wood) { wood = planted; grown = -1; }
    const lively = !!form.streets, sprout = lively ? smooth(Math.max(0, (mix - 0.5) * 2)) : 0;
    if (sprout !== grown) {
      grown = sprout;
      for (let i = 0; i < TREES; i++) {
        const p = planted[Math.floor(i * Math.max(1, planted.length / TREES))], k = p ? p[2] * sprout : 0;
        m4.makeScale(k || 0.0001, k * 1.25 || 0.0001, k || 0.0001).setPosition(p?.[0] ?? 0, k ? 0 : -3, p?.[1] ?? 0);
        trees.setMatrixAt(i, m4);
      }
      trees.instanceMatrix.needsUpdate = true;
    }
    cars.visible = trees.visible = sprout > 0.01;
    if (cars.visible) {
      const [ex, ez] = [form.edge[0] * 0.9, form.edge[1] * 0.9], south = (form.shore ?? 99) - 0.6;
      if (form.real) lanes.forEach((c, i) => {
        const road = here?.lanes[Math.floor(c.seat * here.lanes.length)];
        if (!road) { cars.setMatrixAt(i, m4.makeScale(0.0001, 0.0001, 0.0001).setPosition(0, -3, 0)); return; }
        if (!calm) c.p += (Math.abs(c.v) * METRES * 0.5 * dt) / road.length;
        if (c.p > 1) c.p = 0;
        const d = Math.abs(c.p) * road.length, k = Math.max(1, road.at.findIndex((v) => v >= d)), a = road.line[k - 1], b = road.line[k], l = road.at[k] - road.at[k - 1] || 1, f = (d - road.at[k - 1]) / l, ux = (b[0] - a[0]) / l, uy = (b[1] - a[1]) / l, off = 1.8 * (i % 2 ? 1 : -1);
        cars.setMatrixAt(i, m4.makeRotationY(Math.atan2(uy, ux)).setPosition((a[0] + (b[0] - a[0]) * f + uy * off) / METRES, 0.005, -(a[1] + (b[1] - a[1]) * f - ux * off) / METRES));
      });
      else lanes.forEach((c, i) => {
        const span = c.x ? ex : ez;
        if (!calm) c.p += (c.v * dt) / span;
        if (Math.abs(c.p) > 1) c.p = -Math.sign(c.p);
        const line = (c.lane + 0.5) * LOT + Math.sign(c.v) * (c.x ? 0.09 : -0.09), run = c.p * span, x = c.x ? run : line, z = c.x ? line : run;
        const show = z < south && Math.abs(x) < ex && Math.abs(z) < ez ? sprout : 0.0001;
        m4.makeRotationY(c.x ? (c.v > 0 ? 0 : Math.PI) : c.v > 0 ? -Math.PI / 2 : Math.PI / 2).scale(v.setScalar(show)).setPosition(x, show > 0.01 ? 0.005 : -3, z);
        cars.setMatrixAt(i, m4);
      });
      cars.instanceMatrix.needsUpdate = true;
      m4.identity();
    }
    if (state.onHover) {
      let hit = -1;
      if (probe && !drag && mix > 0.95) {
        ray.setFromCamera(ndc.set(px * 2 - 1, 1 - py * 2), camera);
        mesh.boundingSphere = null;
        const id = ray.intersectObject(mesh)[0]?.instanceId;
        if (id !== undefined) hit = g[id];
      }
      if (hit !== hovered) { hovered = hit; state.onHover(hit < 0 ? null : hit); }
    }
    first = false;
    // Keep drawing for the first moments, so the shaders are ready when the map lifts.
    if (!cover.on || t < 1.5) draw();
    overlay(r);
  }
  /** The picture, with the extra views some effects need. */
  function draw() {
    // The extra views are blurred or rippled, so they skip the fine detail.
    const fine = [uni.uGaps, uni.uBrick, uni.uCaustic], kept = fine.map((u) => u.value);
    const plainly = (pass: number) => { uni.uPass.value = pass; fine.forEach((u, i) => (u.value = pass ? 0 : kept[i])); };
    // Real places never change, so their height map is drawn once.
    if (uni.uGaps.value > 0.01 && (!form?.real || planned !== form.real)) {
      const { x, y } = uni.uSpan.value, here = form?.real && built[form.real];
      bird.left = -x; bird.right = x; bird.top = y; bird.bottom = -y; bird.updateProjectionMatrix();
      tops.visible = !here; for (const b of Object.values(built)) b.top.visible = b === here;
      renderer.setRenderTarget(above); renderer.render(plan, bird);
      planned = form?.real;
    }
    if (uni.uMirror.value > 0.01) {
      // The same camera, mirrored below the water line.
      below.copy(camera, false);
      below.position.y *= -1; below.up.set(0, 1, 0);
      camera.getWorldDirection(v); v.y *= -1; below.lookAt(v.add(below.position));
      const o = camera.view!;
      below.setViewOffset(o.fullWidth, o.fullHeight, o.offsetX, -o.offsetY, o.width, o.height);
      below.updateMatrixWorld();
      const floor = form?.real && built[form.real]?.group.children[0];
      ground.visible = false; if (floor) floor.visible = false;
      plainly(1);
      renderer.setRenderTarget(water); renderer.render(scene, below);
      ground.visible = !form?.real; if (floor) floor.visible = true;
      plainly(0);
      renderer.shadowMap.autoUpdate = false;
    }
    renderer.setRenderTarget(null); renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = true;
    if (glow > 0.01 && uni.uNight.value > 0.01) {
      renderer.shadowMap.autoUpdate = false; plainly(2);
      renderer.setRenderTarget(bloom.source); renderer.render(scene, camera);
      plainly(0); bloom.draw(glow * 0.75); renderer.shadowMap.autoUpdate = true;
    }
  }
  requestAnimationFrame(frame);
  return { set };
}
