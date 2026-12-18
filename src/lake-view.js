import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { rippleAtlas, skyline } from './lake-atlas.js';

// Local foam coverage, not water displacement. Ribbons advect with current
// from each sampled stern, narrowing to a mast trace when the board lifts.
function foamMap(compact) {
  const canvas = document.createElement('canvas');
  const size = canvas.width = canvas.height = compact ? 384 : 768;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  ctx.setTransform(size / 32, 0, 0, size / 32, size / 2, size / 2);
  ctx.lineCap = 'round';
  ctx.strokeStyle = 'white';
  function update(frame, tank, track) {
    const { sea } = tank.handling;
    ctx.clearRect(-16, -16, 32, 32);
    for (const board of [false, true]) {
      if (board && !tank.tow) continue;
      let previous;
      for (let i = track.length - 1; i >= 0; i--) {
        const a = track[i], age = tank.state.time - a.time;
        if (age > 3.6 || (board && a.bx == null)) break;
        const heading = board ? a.bHeading : a.heading, speed = board ? a.bSpeed : a.waterSpeed;
        const wet = board ? a.contact : a.hullWet;
        const beam = board ? .03 + wet * tank.settings.boardWidth / 2350 : tank.p.sternWidth / 2150;
        const dx = board ? (wet ? tank.settings.boardLength * .00037 : -tank.settings.mastX * .001) : tank.cgX;
        const c = Math.cos(heading), s = Math.sin(heading);
        const origin = frame.local({ x: (board ? a.bx : a.x) - c * dx + age * sea.cx,
          y: (board ? a.by : a.y) - s * dx + age * sea.cy });
        const span = beam + age * speed * (board ? .075 + .12 * wet : .19);
        const energy = Math.min(1, speed / 4) * (1 - age / 3.6) ** 2;
        const next = [];
        for (const side of [-1, 0, 1]) {
          const x = origin.x - side * span * (s * frame.c - c * frame.s);
          const y = origin.y + side * span * (c * frame.c + s * frame.s);
          next.push([x, y]);
          if (!previous || energy <= 0) continue;
          ctx.beginPath();
          ctx.moveTo(...previous[side + 1]);
          ctx.lineTo(x, y);
          const strength = side ? (board ? .22 + .78 * wet : wet) : board ? .4 + .45 * wet : a.wash;
          const width = side ? .08 + .22 * wet + age * .18 : (board ? .1 + wet * .45 : .48) + age * .34;
          for (const scale of [1.6, .85, .36]) {
            ctx.lineWidth = width * scale;
            ctx.globalAlpha = Math.min(.85, energy * strength * (side ? .24 : .16) / scale);
            ctx.stroke();
          }
        }
        previous = next;
      }
    }
    texture.needsUpdate = true;
  }
  return { texture, update };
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
    return c + vec3(1.,.57,.23) * (.46*exp(-r*6.) + 1.3*exp(-r*38.) + 4.*(1.-smoothstep(.01,.012,r)));
  }`;

// Adapted from Sierra Water's water.js and optics.js (MIT, see tank.html).
const waterShader = {
  uniforms: {
    ...Reflector.ReflectorShader.uniforms,
    modes: { value: [] }, panorama: { value: null }, axes: { value: null },
    wind: { value: new THREE.Vector2() }, origin: { value: new THREE.Vector2() },
    drift: { value: new THREE.Vector2() }, clock: { value: 0 },
    foam: { value: null }, atlas: { value: null }, breeze: { value: 0 },
    hull: { value: new THREE.Vector2() }, board: { value: new THREE.Vector2() },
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
    uniform sampler2D tDiffuse, foam, atlas;
    uniform vec2 drift, origin, wind, hull, board;
    uniform float clock, breeze;
    varying vec3 pos;
    varying vec2 slope;
    varying vec4 mirror;
    float fresnel(vec3 V, vec3 N) {
      float v = clamp(dot(V,N),0.,1.);
      float t = sqrt(.43722+.56278*v*v);
      float rs = (v-1.333*t)/(v+1.333*t);
      float rp = (t-1.333*v)/(t+1.333*v);
      return .5*(rs*rs+rp*rp);
    }
    const mat2 turn = mat2(.8,.6,-.6,.8);
    void main() {
      vec3 V = isOrthographic ? vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z) : normalize(cameraPosition-pos);
      vec2 local = pos.xz*.001, fixedPos = world(pos*.001).xz + origin, p = fixedPos - drift;
      float range = length(cameraPosition-pos)*.001;
      vec2 w = vec2(dot(p,wind),dot(p,vec2(-wind.y,wind.x)));
      vec4 swell = texture2D(atlas,w*vec2(.105,.052)-clock*vec2(.047,.003));
      vec4 wave = texture2D(atlas,turn*w*vec2(.32,.15)-clock*vec2(.084,.014)+swell.rg*.04);
      vec4 cap = texture2D(atlas,w*vec2(.94,.52)-clock*vec2(.14,-.03)+wave.rg*.05);
      vec2 eddy = (wave.rg-.5)*.29+(cap.rg-.5)*.16+(swell.gr-.5)*.15;
      float trail = texture2D(foam,.5+(local+eddy)/32.).a*(1.-smoothstep(13.,16.,length(local)));
      vec2 fine = (swell.rg-.5)*.16 + (wave.rg-.5)*.11 + (cap.rg-.5)*.071;
      fine *= vec2(1.,.65)*(breeze*(.52+wave.b)+trail*2.4);
      fine = mat2(wind.x,wind.y,-wind.y,wind.x)*fine;
      vec2 s = slope + vec2(dot(fine,axes),dot(fine,vec2(-axes.y,axes.x)));
      s *= 1.-.84*smoothstep(18.,150.,range);
      vec3 N = normalize(vec3(-s.x,1.,-s.y));
      vec3 ray = world(reflect(-V,N));
      ray.y = max(.001,ray.y);
      vec3 environment = landscape(ray);
      #ifndef COARSE
        vec2 uv = mirror.xy/mirror.w + (mat3(viewMatrix)*vec3(s.x,0.,s.y)).xy*.22 + vec2(0.,s.x*.33);
        float edge = max(abs(uv.x-.5),abs(uv.y-.5));
        vec3 reflected = texture2D(tDiffuse,uv).rgb;
        float nearby = min(length(local-hull),length(local-board));
        environment = mix(environment, reflected, (1.-smoothstep(.39,.5,edge))*(1.-smoothstep(.7,4.,nearby)));
      #endif
      // Stationary, irregular gravel shelves. Trace the refracted ray to the
      // bed and attenuate the downward and return paths separately by band.
      float shelf = texture2D(atlas,fixedPos*.008).b + .26*texture2D(atlas,turn*fixedPos*.026).b;
      float depth = 1.45+5.8*smoothstep(.39,.85,shelf)+pos.y*.001;
      vec3 T = world(refract(-V,N,.7502));
      float path = depth/max(.58,-T.y);
      vec2 bed = fixedPos+T.xz*path;
      vec4 rock = texture2D(atlas,bed*.15);
      vec4 sand = texture2D(atlas,turn*bed*.71);
      vec3 gravel = mix(vec3(.19,.17,.116),vec3(.68,.59,.385),smoothstep(.29,.7,rock.b));
      gravel *= .54+.36*sand.a+.24*rock.a+.22*sand.b;
      vec4 caustic = texture2D(atlas,bed*.29+wave.rg*.057+clock*.018);
      gravel *= 1.+.66*pow(1.-caustic.a,3.)+.36*pow(1.-wave.a,4.);
      vec3 trans = exp(-vec3(.95,.49,.4)*(path+depth*1.18));
      vec3 scatter = mix(vec3(.016,.245,.225),vec3(.005,.064,.102),smoothstep(1.6,6.8,depth));
      vec3 lake = mix(scatter,gravel,trans)*(.84+.3*swell.b+1.35*s.y);
      float shade = exp(-3.8*dot(local-hull,local-hull))+.8*exp(-2.6*dot(local-board,local-board));
      lake *= 1.-.57*shade;
      float F = fresnel(V,N);
      vec3 colour = mix(lake,environment,F);
      float spec = clamp(dot(normalize(ray),sun),0.,1.);
      float sparkle = pow(spec,850.)*1.75+pow(spec,5300.)*6.;
      colour += vec3(1.,.67,.33)*sparkle*F;
      float froth = smoothstep(.14,1.18,trail*(.08+wave.b*.87+swell.b*.43+cap.b*.25+(.5-cap.a)*.66));
      colour = mix(colour,vec3(.83,.94,.94)*(.65+.63*cap.b),froth);
      colour = mix(colour,vec3(.31,.44,.48),.22*smoothstep(65.,310.,range));
      gl_FragColor = vec4(colour,1.-.51*(1.-F)*(1.-froth)*exp(-depth*.125));
      #include <colorspace_fragment>
    }`,
};

export function lakeView(renderer) {
  const group = new THREE.Group();
  const compact = renderer.capabilities.maxTextureSize < 8192 || navigator.hardwareConcurrency <= 4 ||
    (navigator.deviceMemory && navigator.deviceMemory <= 4);
  const panorama = { value: skyline(compact) }, axes = { value: new THREE.Vector2() };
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
        vec3 ray = world(normalize(dir));
        gl_FragColor = vec4(mix(vec3(.006,.075,.098),landscape(ray),smoothstep(-.012,0.,ray.y)),1.);
        #include <colorspace_fragment>
      }`,
  }));
  sky.frustumCulled = false;
  sky.renderOrder = -2;
  const cells = compact ? 144 : 240;
  const geometry = new THREE.PlaneGeometry(24, 24, cells, cells);
  const pos = geometry.attributes.position;
  const stretch = n => 1000 * (n + Math.sign(n) * 1800 * (Math.max(0, Math.abs(n) - 8) / 4) ** 5);
  for (let i = 0; i < pos.count; i++) pos.setXY(i, stretch(pos.getX(i)), stretch(pos.getY(i)));
  const surface = compact
    ? new THREE.Mesh(geometry, new THREE.ShaderMaterial({ ...waterShader, defines: { COARSE: 1 },
      uniforms: THREE.UniformsUtils.clone(waterShader.uniforms) }))
    : new Reflector(geometry, { shader: waterShader, textureWidth: 640, textureHeight: 384, multisample: 0 });
  if (!compact) surface.getRenderTarget().texture.type = THREE.UnsignedByteType;
  surface.rotation.x = -Math.PI / 2;
  surface.material.transparent = true;
  surface.renderOrder = -1;
  const u = surface.material.uniforms, foam = foamMap(compact);
  if (compact) u.textureMatrix.value = new THREE.Matrix4();
  u.panorama = panorama;
  u.axes = axes;
  u.atlas.value = rippleAtlas();
  u.foam.value = foam.texture;
  u.modes.value = Array.from({ length: 7 }, () => new THREE.Vector4());
  group.add(sky, surface);
  function update(frame, tank, track) {
    const { state, settings, handling: { sea } } = tank;
    const wind = settings.windDir * Math.PI / 180;
    axes.value.set(frame.c, frame.s);
    u.wind.value.set(Math.cos(wind), Math.sin(wind));
    u.origin.value.set(frame.x, frame.y);
    u.drift.value.set(sea.cx * state.time, sea.cy * state.time);
    u.clock.value = state.time;
    u.breeze.value = .74 + settings.windSpeed * .055;
    u.hull.value.copy(frame.local(state));
    u.board.value.copy(tank.tow ? frame.local(tank.tow.state) : { x: -50, y: -50 });
    frame.wave.waves.forEach((m, i) => u.modes.value[i].set(m.along, m.across, m.phase, m.amplitude));
    foam.update(frame, tank, track);
  }
  return { group, update, compact };
}
