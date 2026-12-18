import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

// An original cylindrical backdrop. Repeat the ridge profiles around the
// horizon; the painted shoreline is distant scenery, not collision geometry.
function skyline() {
  const canvas = document.createElement('canvas');
  const w = canvas.width = 4096, h = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  let seed = 358;
  const random = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  for (const [y, colour] of [[0, '#265e96'], [0.7, '#80bddb'], [0.9, '#ffe2bc'], [1, '#ffa676']]) sky.addColorStop(y, colour);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 150; i++) {
    const x = random() * w, y = h * (0.57 + random() * 0.37);
    ctx.fillStyle = 'rgba(255,240,210,.09)';
    for (let j = 0; j < 20; j++) {
      ctx.beginPath();
      ctx.ellipse(x + random() * 162, y + random() * 12, 6 + random() * 38, 0.6 + random() * 2.5, -0.04, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const [layer, colour] of ['#aa97a0', '#677e94', '#39596b', '#183e47'].entries()) {
    const ridge = new Float32Array(w + 1);
    for (let step = 256; step >= 2; step /= 2) {
      for (let x = step / 2; x < w; x += step) {
        ridge[x] = (ridge[x - step / 2] + ridge[x + step / 2]) / 2 + (random() - 0.5) * step ** 0.83;
      }
    }
    for (let x = 0; x < w; x++) {
      const a = (x / w - 0.5) * Math.PI * 2;
      const slope = 0.5 + 0.5 * Math.cos(9 * a + layer * 2);
      const z = [124, 78, 40, 12][layer] + [96, 65, 50, 17][layer] * slope + ridge[x] * (1 - 0.24 * layer);
      const y = h - Math.max(1, z * 0.38);
      ctx.fillStyle = colour;
      ctx.fillRect(x, y, 1, h - y);
      if (layer < 2 && z > 113) {
        const snow = Math.max(0, z - 134 + Math.sin(72 * a) * 11 + random() * 5);
        ctx.fillStyle = ridge[x] > ridge[(x + 9) % w] ? '#f8d5bf' : '#e0cfd0';
        ctx.fillRect(x, y, 1, snow * 0.22);
      }
      if (layer >= 2) {
        const tree = 2 + random() ** 2 * (layer === 3 ? 12 : 5);
        ctx.beginPath();
        ctx.moveTo(x - tree * 0.17, y + 3);
        ctx.lineTo(x, y - tree);
        ctx.lineTo(x + tree * 0.17, y + 3);
        ctx.fill();
      }
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  return map;
}

const horizon = `
  uniform sampler2D panorama;
  uniform vec2 axes;
  const vec3 sun = normalize(vec3(1., .134, -.38));
  vec3 world(vec3 d) {
    return vec3(dot(d.xz, vec2(axes.x,-axes.y)), d.y, dot(d.xz, axes.yx));
  }
  vec3 landscape(vec3 d) {
    vec2 uv = vec2(.5 + atan(d.z,d.x)/6.283185, clamp(d.y * .637, .001, .999));
    vec3 c = texture2D(panorama, uv).rgb;
    float r = length(d - sun);
    return c + vec3(1.,.65,.32) * (.32*exp(-r*8.) + 2.*exp(-r*56.) + 4.*(1.-smoothstep(.009,.011,r)));
  }`;

// Adapted from Sierra Water's water.js and optics.js (MIT, see tank.html).
// The reflection pass supplies local objects. Outside that pass the same
// panoramic sky is sampled directly along the perturbed reflected ray.
const waterShader = {
  uniforms: {
    ...Reflector.ReflectorShader.uniforms,
    modes: { value: [] }, panorama: { value: null }, axes: { value: null },
    drift: { value: new THREE.Vector2() }, clock: { value: 0 },
  },
  vertexShader: `
    uniform vec4 modes[7];
    uniform mat4 textureMatrix;
    varying vec3 pos;
    varying vec2 slope;
    varying vec4 mirror;
    void main() {
      vec2 p = vec2(position.x,-position.y) * .001;
      float z = 0.;
      slope = vec2(0.);
      for(int i=0;i<7;i++) {
        vec4 m = modes[i];
        float phase = dot(p,m.xy) + m.z;
        z += m.w*sin(phase);
        slope += m.xy*m.w*cos(phase);
      }
      mirror = textureMatrix * vec4(position,1.);
      vec4 at = modelMatrix * vec4(position.xy,z*1000.,1.);
      pos = at.xyz;
      gl_Position = projectionMatrix * viewMatrix * at;
    }`,
  fragmentShader: `
    ${horizon}
    uniform sampler2D tDiffuse;
    uniform vec2 drift;
    uniform float clock;
    varying vec3 pos;
    varying vec2 slope;
    varying vec4 mirror;
    float filmFresnel(vec3 V, vec3 N) {
      float v = clamp(dot(V,N),0.,1.);
      float t = sqrt(.43722+.56278*v*v);
      float rs = (v-1.333*t)/(v+1.333*t);
      float rp = (t-1.333*v)/(t+1.333*v);
      return .5*(rs*rs+rp*rp);
    }
    float hash(vec2 p) {
      vec3 q = fract(p.xyx * vec3(.1031,.1030,.0973));
      q += dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p) {
      vec2 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main() {
      vec3 V = isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z) : normalize(cameraPosition-pos);
      vec2 p = world(pos*.001).xz + drift;
      float range = length(cameraPosition-pos)*.001;
      vec2 wind = vec2(clock*.27,clock*.42);
      vec2 fine = vec2(noise(p*vec2(7.,19.)-wind*3.),noise(p.yx*vec2(8.,14.)+wind*2.))-.5;
      fine += .5*vec2(noise(p*43.-wind*5.), noise(p*37.+wind*7.))-.25;
      vec2 s = slope + vec2(dot(fine,axes),dot(fine,vec2(-axes.y,axes.x))) * .095/(1.+range*.025);
      vec3 N = normalize(vec3(-s.x,1.,-s.y));
      vec3 R = reflect(-V,N);
      vec3 ray = world(R);
      ray.y = max(.003,ray.y);
      vec2 uv = mirror.xy/mirror.w + s*.14;
      float edge = max(abs(uv.x-.5),abs(uv.y-.5));
      vec3 reflected = texture2D(tDiffuse,uv).rgb;
      vec3 environment = mix(reflected,landscape(ray),max(smoothstep(.42,.5,edge),smoothstep(16.,60.,range)));
      float fresnel = filmFresnel(V,N);
      vec3 lake = mix(vec3(.008,.12,.143),vec3(.01,.052,.087),smoothstep(0.,32.,range));
      lake *= .9 + .28*noise(p*.45-wind*.25) + s.y*1.4;
      vec3 colour = mix(lake,environment,fresnel);
      colour += vec3(1.,.76,.42)*pow(max(0.,dot(normalize(ray),sun)),1500.)*fresnel*3.;
      gl_FragColor = vec4(colour,1.);
      #include <colorspace_fragment>
    }`,
};

export function lakeView() {
  const group = new THREE.Group();
  const panorama = { value: skyline() }, axes = { value: new THREE.Vector2() };
  const sky = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { panorama, axes },
    vertexShader: `varying vec3 dir;
      void main() {
        dir = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader: `${horizon}
      varying vec3 dir;
      void main() {
        gl_FragColor = vec4(landscape(world(normalize(dir))),1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -2;
  // Keep 10 cm cells over the full adjustable line, widening toward the horizon.
  const geometry = new THREE.PlaneGeometry(24, 24, 240, 240);
  const pos = geometry.attributes.position;
  const stretch = n => 1000 * (n + Math.sign(n) * 1800 * (Math.max(0, Math.abs(n) - 8) / 4) ** 5);
  for (let i = 0; i < pos.count; i++) pos.setXY(i, stretch(pos.getX(i)), stretch(pos.getY(i)));
  const surface = new Reflector(geometry, { shader: waterShader, textureWidth: 640, textureHeight: 384, multisample: 0 });
  surface.getRenderTarget().texture.type = THREE.UnsignedByteType;
  surface.rotation.x = -Math.PI / 2;
  const u = surface.material.uniforms;
  u.panorama = panorama;
  u.axes = axes;
  u.modes.value = Array.from({ length: 7 }, () => new THREE.Vector4());
  group.add(sky, surface);
  function update(frame, time, sea) {
    axes.value.set(frame.c, frame.s);
    u.drift.value.set(frame.x - sea.cx * time, frame.y - sea.cy * time);
    u.clock.value = time;
    frame.wave.waves.forEach((m, i) => u.modes.value[i].set(m.along, m.across, m.phase, m.amplitude));
  }
  return { group, update };
}
