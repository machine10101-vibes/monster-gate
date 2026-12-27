import * as THREE from 'three';
import { order } from '../engine/paintShop.js';
import { SHEET_PX } from '../engine/slate.js';

let detail = null;
/** The water's fine detail, one sheet that repeats (src/engine/bakes.js): wavelets, foam lace and the net of light. */
export function waterDetail() {
  if (detail) return detail;
  const data = new Uint8Array(SHEET_PX * SHEET_PX * 4).fill(128);
  detail = new THREE.DataTexture(data, SHEET_PX, SHEET_PX, THREE.RGBAFormat);
  detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
  detail.magFilter = THREE.LinearFilter;
  detail.minFilter = THREE.LinearMipmapLinearFilter;
  detail.generateMipmaps = true;
  detail.anisotropy = 4;
  order({ kind: 'water' }, (bytes) => {
    data.set(bytes);
    detail.needsUpdate = true;
  });
  return detail;
}

// Match the active sky without a reflection camera or an extra scene pass.
export const waterSky = {
  uWaterSun: { value: new THREE.Vector3(.35, .8, .42).normalize() },
  uWaterHorizon: { value: new THREE.Color(0xcfe9ff) },
  uWaterNight: { value: 0 },
  uWaterDetail: { value: waterDetail() },
};

// Compact value noise with analytic gradients. Each octave gives both the
// height and the normal from the same four samples, including on mobile.
export const SURFACE_GLSL = `
vec3 waterField(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = fract(p);
  vec4 x = fract((cell.x + vec4(0,1,0,1)) * .1031);
  vec4 y = fract((cell.y + vec4(0,0,1,1)) * .11369);
  vec4 h = x*(y+33.33) + y*(x+17.37);
  h = fract((h+x)*(h+y));
  vec2 u = f*f*(3.0 - 2.0*f);
  vec2 slope = 6.0*f*(1.0-f);
  vec2 rows = mix(h.xz, h.yw, u.x);
  return vec3(mix(rows.x, rows.y, u.y),
              slope.x * mix(h.y-h.x, h.w-h.z, u.y), slope.y * (rows.y-rows.x));
}
vec3 waterRipple(vec2 p, float t, float detail) {
  vec2 axis = vec2(0.8, 0.6);
  vec2 crossAxis = vec2(-0.6, 0.8);
  vec2 q = vec2(dot(p,axis), dot(p,crossAxis));
  vec3 a = waterField(q * vec2(.42,1.14) + vec2(.18,-.63)*t);
  vec3 b = waterField(p * vec2(1.21,2.83) + vec2(-.45,-1.1)*t + a.x*.68);
  vec3 c = waterField(q.yx * vec2(8.1,3.89) + vec2(-1.76,.67)*t + b.x*.54);
  vec2 g = axis * (.38*a.y + .39*c.z*detail) + crossAxis * (a.z + .8*c.y*detail);
  return vec3(a.x*.53 + b.x*.32 + c.x*.15, g + b.yz * vec2(.54,1.0));
}
float waterLace(vec2 p, float t) {
  vec3 a = waterField(p*1.62 + vec2(.34,-.28)*t);
  vec3 b = waterField(p*2.17 + a.yz*.24 + vec2(-.3,.19)*t);
  return 1.0 - smoothstep(.012,.105,abs(a.x-b.x));
}
vec3 poolDetail(vec3 base, vec2 p, float t, vec3 tint, float clarity) {
  vec3 r = waterRipple(p,t,.88);
  float rim = smoothstep(.58,1.55,r.z + .36*r.y);
  float ribbon = waterLace(p*.77 + r.yz*.055,t);
  return base*(.82+.33*r.x) + tint*(.16*rim + .12*ribbon*clarity);
}
`;

// The baked sheet, laid over the water at a few scales. Far off its mipmaps smooth it away by themselves.
export const FOAM_GLSL = `
uniform sampler2D uWaterDetail;
// How the wavelets lean at p: two trains of them crossing.
vec2 wavelets(vec2 p, float t) {
  vec2 a = texture2D(uWaterDetail, p*.118 + vec2(.017,-.031)*t).rg;
  vec2 b = texture2D(uWaterDetail, vec2(p.y,-p.x)*.241 + vec2(-.049,.022)*t).rg;
  return (a*2.0-1.0)*.62 + vec2(-(b.y*2.0-1.0), b.x*2.0-1.0)*.38;
}
// Foam that covers "cover" of the water at p: a lace of bubbles that closes up as there is more of it.
float foamLace(vec2 p, float cover) {
  float web = texture2D(uWaterDetail, p).b;
  float froth = texture2D(uWaterDetail, p.yx*2.7 + .37).b;
  float lace = web*.50 + froth*.44 + web*froth*.30;
  float mark = 1.0 - clamp(cover,0.0,1.0)*.92;
  return smoothstep(mark - .05, mark + .24, lace) * smoothstep(0.0, .10, cover);
}
// The net of light on a shallow bed: two nets sliding over one another.
float lightNet(vec2 p, float t) {
  float a = texture2D(uWaterDetail, p*.135 + vec2(.019,.012)*t).a;
  float b = texture2D(uWaterDetail, p.yx*.171 + vec2(-.015,.021)*t).a;
  return min(a,b)*1.5 + a*b*.6;
}
`;

export const SKY_WATER_GLSL = `
uniform vec3 uWaterSun;
uniform vec3 uWaterHorizon;
uniform float uWaterNight;
vec3 waterLight(vec3 base, vec3 world, vec3 r, float roughness, float detail, float sunlit) {
  vec3 V = normalize(cameraPosition - world);
  vec3 N = normalize(vec3(-r.y * roughness, 1.0, -r.z * roughness));
  vec3 R = reflect(-V, N);
  float grazing = 1.0 - clamp(dot(N,V),0.0,1.0);
  float fresnel = .038 + .83*grazing*grazing*grazing*grazing*grazing;
  vec3 sky = mix(uWaterHorizon, uWaterHorizon*vec3(.24,.53,.82), smoothstep(.0,.72,R.y));
  float sparkle = max(0.0, dot(R,uWaterSun));
  float sun = .10*smoothstep(.955,.999,sparkle) + 1.65*smoothstep(.9968,.9999,sparkle);
  vec3 source = mix(vec3(1.0,.93,.72),vec3(.42,.68,1.0),uWaterNight);
  vec3 body = base * (.79 + .4*r.x + .12*r.z) * (1.0-.73*uWaterNight);
  return mix(body, sky, fresnel) + source * sun * sunlit * (.13+.87*detail) * (1.0-.87*uWaterNight);
}
`;

// All fall meshes use v=1 at the lip. Warping distance instead of time
// accelerates the sheet without stretching it as the world clock advances.
export const FALL_GLSL = `
vec4 fallingSheet(vec2 uv, float t, vec3 tint) {
  float drop = clamp(1.0-uv.y,0.0,1.0);
  float travel = sqrt(drop+.055);
  float x = uv.x + .012*sin(uv.x*26.0+t*2.4)*drop;
  float sheet = waterField(vec2(x*13.0,travel*3.0-t*2.3)).x;
  float strand = waterField(vec2(x*47.0+sheet*.75,travel*8.0-t*6.13)).x;
  float mist = waterField(vec2(x*91.0,travel*22.0-t*16.87)).x;
  float froth = smoothstep(.75,1.04,drop+mist*.12);
  float white = smoothstep(.21,.92,.47*sheet+.38*strand+.15*mist+.11*drop);
  float edge = smoothstep(0.0,.095,min(x,1.0-x)+.045*(strand-.5));
  vec3 col = mix(tint,vec3(.92,.985,1.0),white*.89);
  return vec4(mix(col,vec3(.98,1.0,1.0),froth),edge*(.5+.41*white+.09*froth));
}
`;

// The falls that share the baked sheet: ropes of water with gaps of blue between, that break up on the way down.
export const FALL_DETAIL_GLSL = `
vec4 fallingRopes(vec2 uv, float t, vec3 tint, vec2 span) {
  float drop = clamp(1.0-uv.y,0.0,1.0);
  float travel = sqrt(drop+.055)*span.y;
  float x = uv.x*span.x;
  float sway = texture2D(uWaterDetail, vec2(x*.05,travel*.04-t*.11)).r - .5;
  vec2 q = vec2(x + sway*.5*drop, travel);
  float rope = texture2D(uWaterDetail, vec2(q.x*.21,q.y*.030-t*.155)).b;
  float cord = texture2D(uWaterDetail, vec2(q.x*.52+.31,q.y*.062-t*.31)).b;
  float bits = texture2D(uWaterDetail, vec2(q.x*.37+.7,q.y*.21-t*.72)).b;
  float body = texture2D(uWaterDetail, vec2(q.x*.085,q.y*.017-t*.075)).r;
  float white = smoothstep(.34,.80,rope*.50+cord*.42+body*.30-.16+.20*drop);
  float froth = smoothstep(.55,1.0,drop+bits*.42-.16);
  float lipGlow = (1.0 - smoothstep(.0, .16, drop));
  float edge = smoothstep(0.0,.55,min(x,span.x-x)+.5*(cord-.62));
  vec3 col = mix(tint*(.8+.7*body), vec3(.86,.95,1.0), white*.9);
  col = mix(col, tint*1.9+vec3(.05,.10,.10), lipGlow*.6);
  col = mix(col, vec3(.97,1.0,1.0), froth*.9);
  return vec4(col, edge*clamp(.62+.34*white+.2*froth,0.0,1.0));
}
// Where falling water lands: churned white under the fall, with rings of foam running out from it and thinning.
vec4 plunge(vec2 p, vec2 world, float t) {
  float r = length(p);
  float ring = .5+.5*sin(r*13.0 - t*3.1 + texture2D(uWaterDetail, world*.07).r*5.0);
  float cover = (1.0 - smoothstep(.12, 1.0, r))*(.55+.45*ring) + (1.0 - smoothstep(.0, .52, r))*.75;
  vec2 dir = p/max(r,.001);
  float lace = foamLace(world*.36 - dir*t*.075, cover);
  float boil = texture2D(uWaterDetail, world*.33 + vec2(.13,-.17)*t).b;
  vec3 col = mix(vec3(.70,.87,.94), vec3(1.0), smoothstep(.25,.8,boil+cover*.35));
  return vec4(col, lace*(1.0 - smoothstep(.72, 1.0, r))*.94);
}
`;

const plunges = new Map();
/** The churned water at the foot of a fall, for a flat disc: `clock` is the fall's own time uniform. */
export function plungeMaterial(clock) {
  if (plunges.has(clock)) return plunges.get(clock);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vAt; varying vec2 vWorld;
      void main(){ vAt = uv*2.0-1.0; vWorld = (modelMatrix*vec4(position,1.0)).xz; vec4 mvPosition = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime; uniform float uWaterNight; varying vec2 vAt; varying vec2 vWorld;
      ${FOAM_GLSL}
      ${FALL_DETAIL_GLSL}
      void main(){
        gl_FragColor = plunge(vAt, vWorld, uTime);
        gl_FragColor.rgb *= 1.0-.68*uWaterNight;
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  Object.assign(mat.uniforms, waterSky, { uTime: clock });
  plunges.set(clock, mat);
  return mat;
}
