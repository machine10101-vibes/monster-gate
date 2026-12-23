import * as THREE from 'three';

// Match the active sky without a reflection camera or an extra scene pass.
export const waterSky = {
  uWaterSun: { value: new THREE.Vector3(.35, .8, .42).normalize() },
  uWaterHorizon: { value: new THREE.Color(0xcfe9ff) },
  uWaterNight: { value: 0 },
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
