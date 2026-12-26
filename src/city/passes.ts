import { Camera, CustomBlending, HalfFloatType, Mesh, OneFactor, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget, ZeroFactor, type Texture, type WebGLRenderer } from 'three';

const target = () => new WebGLRenderTarget(4, 4, { type: HalfFloatType });
/** Emissive bloom: blurs what glows at three sizes and adds it over the finished picture. */
export function createBloom(renderer: WebGLRenderer) {
  const source = new WebGLRenderTarget(4, 4, { type: HalfFloatType });
  const levels = [0, 1, 2].map(() => [target(), target()]);
  const vertexShader = 'varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const blur = new ShaderMaterial({ vertexShader, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: null as Texture | null }, step: { value: new Vector2() } },
    fragmentShader: `varying vec2 at; uniform sampler2D map; uniform vec2 step;
      void main(){ vec3 c = min(texture2D(map, at).rgb, vec3(6.))*.227;
        c += min(texture2D(map, at+step*1.385).rgb+texture2D(map, at-step*1.385).rgb, vec3(12.))*.316;
        c += min(texture2D(map, at+step*3.231).rgb+texture2D(map, at-step*3.231).rgb, vec3(12.))*.0703;
        gl_FragColor = vec4(c, 1.); }` });
  const add = new ShaderMaterial({ vertexShader, depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    uniforms: { a: { value: levels[0][1].texture }, b: { value: levels[1][1].texture }, c: { value: levels[2][1].texture }, power: { value: 0 } },
    fragmentShader: `varying vec2 at; uniform sampler2D a, b, c; uniform float power;
      void main(){ vec3 g = texture2D(a, at).rgb*.55+texture2D(b, at).rgb*.75+texture2D(c, at).rgb*.9; gl_FragColor = vec4((1.-exp(-g*1.5))*power, 0.); }` });
  const quad = new Mesh(new PlaneGeometry(2, 2), blur), stage = new Scene(), eye = new Camera();
  quad.frustumCulled = false; stage.add(quad);
  return {
    source,
    size(w: number, h: number) { source.setSize(Math.max(4, Math.round(w / 3)), Math.max(4, Math.round(h / 3))); levels.forEach((l, i) => l.forEach((t) => t.setSize(Math.max(4, w >> (i + 2)), Math.max(4, h >> (i + 2))))); },
    draw(power: number) {
      let from = source;
      quad.material = blur;
      for (const [x, y] of levels) {
        for (const [out, input, dx, dy] of [[x, from, 1, 0], [y, x, 0, 1]] as [WebGLRenderTarget, WebGLRenderTarget, number, number][]) {
          blur.uniforms.map.value = input.texture; blur.uniforms.step.value.set(dx / out.width, dy / out.height);
          renderer.setRenderTarget(out); renderer.render(stage, eye);
        }
        from = y;
      }
      renderer.setRenderTarget(null);
      add.uniforms.power.value = power; quad.material = add;
      renderer.autoClear = false; renderer.render(stage, eye); renderer.autoClear = true;
    },
  };
}
