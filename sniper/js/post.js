/* One Breath: the sky, the light, and the lens (HDR bloom, film tone curve, scope optics, thermal, grain). */
import * as THREE from '../vendor/three.js';

const V3 = THREE.Vector3;

/* the three skies: where the sun should sit relative to you, and the grade that goes with it */
export const SKIES = {
  dusk: { sunAz: [-0.86, 0.42], minEl: 0.3, sun: 5.4, sunColor: 0xffbd88, env: 0.5, fog: 0x8f7f86, density: 0.0014, exposure: 0.82, sky: 0.94, hemi: [0x8ea6da, 0x5a3e28, 0.28], grade: [1.02, 0.99, 0.96], sat: 0.95, particle: [0.95, 0.8, 0.68], haze: 0.3 },
  day: { sunAz: [0.55, 0.62], minEl: 0.7, sun: 4.8, sunColor: 0xfff0d6, env: 0.55, fog: 0xa7b4c2, density: 0.001, exposure: 0.74, sky: 1.0, hemi: [0xbdd4ff, 0x8a6a46, 0.3], grade: [1.02, 1.0, 0.96], sat: 1.03, particle: [1.15, 1.1, 1.0], haze: 1.0 },
  night: { sunAz: [0.5, 0.6], minEl: 0.65, sun: 0.42, sunColor: 0x8fadff, env: 0.62, fog: 0x0a101a, density: 0.0023, exposure: 1.0, sky: 0.8, hemi: [0x2c4580, 0x100c09, 0.4], grade: [0.92, 0.98, 1.1], sat: 0.92, particle: [0.16, 0.19, 0.26], haze: 0 },
};

export async function loadSky(base, name, renderer, cache) {
  if (cache[name]) return cache[name];
  const [hdr, jpg] = await Promise.all([
    new THREE.HDRLoader().setDataType(THREE.FloatType).loadAsync(`${base}sky/${name}.hdr`),
    new THREE.TextureLoader().loadAsync(`${base}sky/${name}.jpg`),
  ]);
  jpg.colorSpace = THREE.SRGBColorSpace;
  jpg.wrapS = THREE.RepeatWrapping;
  jpg.minFilter = THREE.LinearFilter; jpg.generateMipmaps = false;
  // find the sun (or the brightest sky) in the HDR
  const { data, width, height } = hdr.image;
  let best = -1, bx = 0, by = 0;
  for (let y = 0; y < height / 2; y += 2) for (let x = 0; x < width; x += 2) {
    const i = (y * width + x) * 4, l = data[i] + data[i + 1] + data[i + 2];
    if (l > best) { best = l; bx = x; by = y; }
  }
  const phi = (bx / width - 0.5) * Math.PI * 2, el = (0.5 - by / height) * Math.PI;
  const sunRaw = new V3(Math.cos(phi) * Math.cos(el), Math.sin(el), Math.sin(phi) * Math.cos(el));
  // clamp the little disc so reflections don't sparkle; the directional light stands in for it
  for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) if (data[i + k] > 24) data[i + k] = 24;
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  hdr.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromEquirectangular(hdr).texture;
  pm.dispose(); hdr.dispose();
  return (cache[name] = { env, jpg, sunRaw });
}

export function makeSkyDome() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, rot: { value: 0 }, exposure: { value: 1 }, gain: { value: 1 }, sunDir: { value: new V3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, fogCol: { value: new THREE.Color() } },
    side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform sampler2D map; uniform float rot, exposure, gain; uniform vec3 sunDir, sunCol, fogCol; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD);
        float c = cos(rot), s = sin(rot);
        vec3 r = vec3(c*d.x + s*d.z, d.y, -s*d.x + c*d.z);
        vec2 uv = vec2(atan(r.z, r.x) / 6.2831853 + 0.5, asin(clamp(r.y,-1.0,1.0)) / 3.14159265 + 0.5);
        vec3 L = min(textureLod(map, uv, 0.0).rgb * gain, vec3(0.975));
        // undo the film curve the lens will apply, so the photographed sky keeps its own colours
        vec3 a = 2.43*L - 2.51, b = 0.59*L - 0.03, cc = 0.14*L;
        vec3 x = (-b - sqrt(max(b*b - 4.0*a*cc, 0.0))) / (2.0*a);
        x = max(x, 0.0) / exposure;
        x = mix(x, fogCol, (1.0 - smoothstep(-0.005, 0.045, d.y)) * 0.85);
        float sd = max(dot(d, sunDir), 0.0);
        x += sunCol * (pow(sd, 2400.0) * 18.0 + pow(sd, 90.0) * 0.22);
        gl_FragColor = vec4(x, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat);
  m.frustumCulled = false;
  m.renderOrder = 1; // after the solid world, so only the visible sky is shaded
  return m;
}

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Lens {
  constructor(renderer, lite) {
    this.r = renderer; this.lite = lite;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
    this.levels = lite ? 4 : 5;
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: lite ? 0 : 2 });
    this.down = []; this.up = [];
    for (let i = 0; i < this.levels; i++) { this.down.push(rt()); if (i < this.levels - 1) this.up.push(rt()); }
    this.mDown = new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, texel: { value: new THREE.Vector2() }, first: { value: 0 } }, vertexShader: VS, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D t; uniform vec2 texel; uniform float first; varying vec2 vUv;
        void main(){
          vec3 a = texture2D(t, vUv + texel*vec2(-1,-1)).rgb, b = texture2D(t, vUv + texel*vec2(1,-1)).rgb;
          vec3 c = texture2D(t, vUv + texel*vec2(-1,1)).rgb, d = texture2D(t, vUv + texel*vec2(1,1)).rgb;
          vec3 col = (a+b+c+d)*0.25;
          if (first > 0.5) col = min(col, vec3(30.0));
          gl_FragColor = vec4(max(col, 0.0), 1.0);
        }`,
    });
    this.mUp = new THREE.ShaderMaterial({
      uniforms: { t: { value: null }, base: { value: null }, texel: { value: new THREE.Vector2() } }, vertexShader: VS, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D t, base; uniform vec2 texel; varying vec2 vUv;
        void main(){
          vec3 s = texture2D(t, vUv + texel*vec2(-1,0)).rgb + texture2D(t, vUv + texel*vec2(1,0)).rgb + texture2D(t, vUv + texel*vec2(0,-1)).rgb + texture2D(t, vUv + texel*vec2(0,1)).rgb;
          s = s*0.25;
          gl_FragColor = vec4(mix(texture2D(base, vUv).rgb, s, 0.62), 1.0);
        }`,
    });
    this.final = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, vertexShader: VS,
      uniforms: {
        t: { value: null }, glow: { value: null }, soft: { value: null }, time: { value: 0 }, aspect: { value: 1 }, exposure: { value: 1 }, grade: { value: new V3(1, 1, 1) }, sat: { value: 1 },
        scope: { value: 0 }, eye: { value: new THREE.Vector2() }, radius: { value: 0.47 }, thermal: { value: 0 }, damage: { value: 0 }, flash: { value: 0 }, haze: { value: 0 }, horizon: { value: 0.5 }, focus: { value: 0 }, fade: { value: 0 }, res: { value: new THREE.Vector2() },
      },
      fragmentShader: `uniform sampler2D t, glow, soft; uniform float time, aspect, exposure, sat, scope, radius, thermal, damage, flash, haze, horizon, focus, fade;
        uniform vec2 eye, res; uniform vec3 grade; varying vec2 vUv;
        float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
        vec3 aces(vec3 x){ return clamp((x*(2.51*x+0.03))/(x*(2.43*x+0.59)+0.14), 0.0, 1.0); }
        void main(){
          vec2 uv = vUv;
          vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
          // heat shimmer low over the distant ground
          if (haze > 0.001) {
            float band = exp(-pow((uv.y - horizon + 0.07) * 7.0, 2.0));
            vec2 q = uv * vec2(aspect, 1.0) * vec2(38.0, 70.0);
            uv += (vec2(vn(q + vec2(0.0, -time*4.0)), vn(q*1.3 + vec2(7.0, -time*5.0))) - 0.5) * 0.0032 * haze * band;
          }
          float d = length(p - eye*0.35);
          float k = scope * pow(min(d / radius, 1.0), 4.0);
          vec2 dir = (uv - 0.5);
          vec3 col;
          col.r = texture2D(t, uv - dir*k*0.012).r;
          col.g = texture2D(t, uv).g;
          col.b = texture2D(t, uv + dir*k*0.012).b;
          vec3 blur = texture2D(glow, uv).rgb;
          // soft edge of the glass
          col = mix(col, texture2D(soft, uv).rgb, k * 0.55);
          col += max(blur - 1.1, 0.0) * 0.42 + blur * 0.018;
          if (thermal > 0.5) {
            float l = dot(col, vec3(0.299, 0.587, 0.114));
            float hot = smoothstep(2.6, 4.6, l), warm = smoothstep(1.0, 1.6, l) * (1.0 - smoothstep(1.75, 2.2, l));
            float cold = pow(l / (l + 0.18), 1.25) * 0.5;
            float v = mix(cold, 0.97, hot); v = mix(v, 0.66, warm*(1.0-hot));
            v += (h21(floor(vUv*res*0.5) + floor(time*24.0)) - 0.5) * 0.07 + sin(vUv.y*res.y*1.6) * 0.012;
            col = vec3(v*0.96, v, v*0.97);
          } else {
            col = aces(col * exposure);
            col *= grade;
            col = mix(col, col*col*(3.0 - 2.0*col), 0.22);
            col = mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, sat - focus*0.35);
            col = pow(max(col, 0.0), vec3(1.0/2.2));
          }
          float vig = 1.0 - dot(p, p) * (0.2 + focus*0.35);
          col *= clamp(vig, 0.0, 1.0);
          if (scope > 0.001) {
            // the eyepiece: tube shadow, and a crescent when your eye is off axis
            float inside = 1.0 - smoothstep(radius - 0.008, radius + 0.002, length(p - eye*0.35));
            inside *= 1.0 - smoothstep(radius*0.96, radius*1.08, length(p + eye*1.4));
            float edge = 1.0 - smoothstep(radius*0.7, radius, d) * 0.6;
            vec3 outside = pow(aces(texture2D(soft, (uv-0.5)*0.6+0.5).rgb * exposure * 0.07), vec3(1.0/2.2)) * 0.45;
            float rim = exp(-pow((d - radius - 0.012) * 120.0, 2.0)) * 0.05 + exp(-pow((d - radius - 0.075) * 90.0, 2.0)) * 0.07;
            outside = outside * smoothstep(radius + 0.01, radius + 0.1, d) + rim;
            col = mix(col, mix(outside, col*edge, inside), scope);
          }
          col = mix(col, vec3(0.34, 0.0, 0.0), clamp(damage * smoothstep(0.18, 0.85, length(p)) + damage*0.12, 0.0, 0.85));
          col += flash;
          col += (h21(vUv*res + fract(time)*91.7) - 0.5) * 0.032;
          col *= 1.0 - fade;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
  }
  setSize(w, h) {
    this.main.setSize(w, h);
    let x = w, y = h;
    for (let i = 0; i < this.levels; i++) {
      x = Math.max(2, x >> 1); y = Math.max(2, y >> 1);
      this.down[i].setSize(x, y);
      if (i < this.levels - 1) this.up[i].setSize(x, y);
    }
    this.final.uniforms.res.value.set(w, h);
    this.final.uniforms.aspect.value = w / h;
  }
  pass(mat, target) {
    this.quad.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }
  render(scene, camera, over, overCam) {
    const r = this.r;
    r.setRenderTarget(this.main);
    r.clear();
    r.render(scene, camera);
    if (over) { r.clearDepth(); r.render(over, overCam); }
    let src = this.main;
    for (let i = 0; i < this.levels; i++) {
      this.mDown.uniforms.t.value = src.texture;
      this.mDown.uniforms.texel.value.set(1 / src.width, 1 / src.height);
      this.mDown.uniforms.first.value = i === 0 ? 1 : 0;
      this.pass(this.mDown, this.down[i]);
      src = this.down[i];
    }
    for (let i = this.levels - 2; i >= 0; i--) {
      this.mUp.uniforms.t.value = src.texture;
      this.mUp.uniforms.base.value = this.down[i].texture;
      this.mUp.uniforms.texel.value.set(1 / src.width, 1 / src.height);
      this.pass(this.mUp, this.up[i]);
      src = this.up[i];
    }
    const u = this.final.uniforms;
    u.t.value = this.main.texture;
    u.glow.value = src.texture;
    u.soft.value = this.down[1].texture;
    this.pass(this.final, null);
  }
}
