import{Bt as e,Ct as t,It as n,Lt as r,S as i,W as a,et as o,f as s,g as c,gt as l,k as u,p as d,q as f,tt as p,zt as m}from"./three.module-xUOQv1qo.js";var h=class{constructor(e=1){this.s=e>>>0||1}next(){let e=this.s+=1831565813;return e=Math.imul(e^e>>>15,e|1),e^=e+Math.imul(e^e>>>7,e|61),((e^e>>>14)>>>0)/4294967296}range(e,t){return e+(t-e)*this.next()}int(e,t){return Math.floor(this.range(e,t+1))}pick(e){return e[Math.floor(this.next()*e.length)%e.length]}chance(e){return this.next()<e}};function g(e,t,n=0){let r=Math.imul(e|0,374761393)^Math.imul(t|0,668265263)^Math.imul(n|0,2147483647);return r=Math.imul(r^r>>>13,1274126177),r^=r>>>16,(r>>>0)/4294967296}function _(e,t,n,r=0){return g(e+Math.imul(n|0,7919),t,r+(n|0)*31)}function v(e,t,n){let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)}var y=(e,t,n)=>Math.min(n,Math.max(t,e)),b=(e,t,n)=>e+(t-e)*n;function x(e,t,n=0){let r=Math.floor(e),i=Math.floor(t),a=e-r,o=t-i,s=a*a*(3-2*a),c=o*o*(3-2*o),l=g(r,i,n),u=g(r+1,i,n),d=g(r,i+1,n),f=g(r+1,i+1,n);return b(b(l,u,s),b(d,f,s),c)}function S(e,t,n=0,r=4){let i=.5,a=1,o=0,s=0;for(let c=0;c<r;c++)o+=x(e*a,t*a,n+c*17)*i,s+=i,i*=.5,a*=2;return o/s}new c;function C(e,t,n){return(e&255)<<16|(t&255)<<8|n&255}function w(e,t){return C(y((e>>16&255)*t,0,255),y((e>>8&255)*t,0,255),y((e&255)*t,0,255))}function T(e,t,n){return C(b(e>>16&255,t>>16&255,n),b(e>>8&255,t>>8&255,n),b(e&255,t&255,n))}function E(e,t,n){return w(e,1+(n-.5)*2*t)}var D=1<<24,O=1<<25,k=O,A=1<<26,j=[{n:[1,0,0],u:[0,1,0],v:[0,0,1]},{n:[-1,0,0],u:[0,0,1],v:[0,1,0]},{n:[0,1,0],u:[0,0,1],v:[1,0,0]},{n:[0,-1,0],u:[1,0,0],v:[0,0,1]},{n:[0,0,1],u:[1,0,0],v:[0,1,0]},{n:[0,0,-1],u:[0,1,0],v:[1,0,0]}],M=[[-1,-1],[1,-1],[1,1],[-1,1]],N=[.5,.68,.84,1],P=class{constructor(e,t,n){this.sx=e,this.sy=t,this.sz=n,this.data=new Int32Array(e*t*n)}idx(e,t,n){return e+this.sx*(t+this.sy*n)}inside(e,t,n){return e>=0&&t>=0&&n>=0&&e<this.sx&&t<this.sy&&n<this.sz}set(e,t,n,r,i=!1){e|=0,t|=0,n|=0,this.inside(e,t,n)&&(this.data[this.idx(e,t,n)]=r&16777215|D|(i===2?100663296:i?O:0))}clear(e,t,n){this.inside(e,t,n)&&(this.data[this.idx(e,t,n)]=0)}get(e,t,n){return this.inside(e,t,n)?this.data[this.idx(e,t,n)]:0}has(e,t,n){return this.get(e,t,n)!==0}box(e,t,n,r,i,a,o,s=!1){for(let c=n;c<a;c++)for(let n=t;n<i;n++)for(let t=e;t<r;t++){let e=typeof o==`function`?o(t,n,c):o;e!=null&&this.set(t,n,c,e,s)}}carve(e,t,n,r,i,a){for(let o=n;o<a;o++)for(let n=t;n<i;n++)for(let t=e;t<r;t++)this.clear(t,n,o)}ellipsoid(e,t,n,r,i,a,o,s=!1){let c=Math.floor(e-r),l=Math.ceil(e+r),u=Math.floor(t-i),d=Math.ceil(t+i),f=Math.floor(n-a),p=Math.ceil(n+a);for(let m=f;m<=p;m++)for(let f=u;f<=d;f++)for(let u=c;u<=l;u++){let c=(u+.5-e)/r,l=(f+.5-t)/i,d=(m+.5-n)/a;if(c*c+l*l+d*d<=1){let e=typeof o==`function`?o(u,f,m):o;if(e==null)continue;this.set(u,f,m,e,s)}}}line(e,t,n,r,i,a,o,s=1,c=!1){let l=Math.ceil(Math.max(Math.abs(r-e),Math.abs(i-t),Math.abs(a-n)))*2;for(let u=0;u<=l;u++){let d=l===0?0:u/l,f=e+(r-e)*d,p=t+(i-t)*d,m=n+(a-n)*d,h=Math.floor(s/2);for(let e=-h;e<s-h;e++)for(let t=-h;t<s-h;t++)for(let n=-h;n<s-h;n++){let r=typeof o==`function`?o(Math.floor(f)+e,Math.floor(p)+t,Math.floor(m)+n):o;r!=null&&this.set(Math.floor(f)+e,Math.floor(p)+t,Math.floor(m)+n,r,c)}}}count(){let e=0;for(let t=0;t<this.data.length;t++)this.data[t]&&e++;return e}build(e=1,n=0,r=0,i=0,a=1,{cullGlow:o=!1,cullBelow:s=!1}={}){let l={solid:{p:[],n:[],c:[],i:[]},glow:{p:[],n:[],c:[],i:[]},window:{p:[],n:[],c:[],i:[]}},{sx:u,sy:d,sz:f,data:p}=this,m=new c,h=(e,t,n)=>{if(e<0||t<0||n<0||e>=u||t>=d||n>=f)return 0;let r=p[e+u*(t+d*n)];return r&&!(r&O)?1:0},g=[0,0,0,0];for(let c=0;c<f;c++)for(let _=0;_<d;_++)for(let v=0;v<u;v++){let y=p[v+u*(_+d*c)];if(!y)continue;let b=(y&O)!==0,x=b?y&A?l.window:l.glow:l.solid;m.setRGB((y>>16&255)/255,(y>>8&255)/255,(y&255)/255,t);for(let t=0;t<6;t++){if(s&&t===3&&_===0)continue;let l=j[t],y=v+l.n[0],S=_+l.n[1],C=c+l.n[2];if(y>=0&&S>=0&&C>=0&&y<u&&S<d&&C<f){let e=p[y+u*(S+d*C)];if(e&&(b||!(e&O)||o&&!(e&A)))continue}let w=x.p.length/3,T=v+.5+l.n[0]*.5,E=_+.5+l.n[1]*.5,D=c+.5+l.n[2]*.5;for(let t=0;t<4;t++){let o=M[t][0],s=M[t][1];x.p.push((T+o*.5*l.u[0]+s*.5*l.v[0]-n)*e,(E+o*.5*l.u[1]+s*.5*l.v[1]-r)*e,(D+o*.5*l.u[2]+s*.5*l.v[2]-i)*e),x.n.push(l.n[0],l.n[1],l.n[2]);let u=3;if(!b){let e=v+l.n[0],t=_+l.n[1],n=c+l.n[2],r=h(e+o*l.u[0],t+o*l.u[1],n+o*l.u[2]),i=h(e+s*l.v[0],t+s*l.v[1],n+s*l.v[2]),a=h(e+o*l.u[0]+s*l.v[0],t+o*l.u[1]+s*l.v[1],n+o*l.u[2]+s*l.v[2]);u=r&&i?0:3-(r+i+a)}g[t]=u;let d=b?1:1-(1-N[u])*a;x.c.push(m.r*d,m.g*d,m.b*d)}g[0]+g[2]>g[1]+g[3]?x.i.push(w,w+1,w+2,w,w+2,w+3):x.i.push(w+1,w+2,w+3,w+1,w+3,w)}}return{solid:F(l.solid),glow:F(l.glow),window:F(l.window)}}};function F(e){if(!e.p.length)return null;let t=new s;return t.setAttribute(`position`,new u(e.p,3)),t.setAttribute(`normal`,new u(e.n,3)),t.setAttribute(`color`,new u(e.c,3)),t.setIndex(e.i),t.computeBoundingSphere(),t.computeBoundingBox(),t}var I=class{constructor(){this.p=[],this.n=[],this.c=[],this.u=[],this.i=[],this.hasUV=!1}add(t,n,r=null){if(!t)return;let i=t.attributes.position,a=t.attributes.normal,o=t.attributes.color,s=this.p.length/3,c=new e,l=new f().getNormalMatrix(n),u=new e;for(let e=0;e<i.count;e++)c.fromBufferAttribute(i,e).applyMatrix4(n),this.p.push(c.x,c.y,c.z),u.fromBufferAttribute(a,e).applyMatrix3(l).normalize(),this.n.push(u.x,u.y,u.z),r?this.c.push(o.getX(e)*r[0],o.getY(e)*r[1],o.getZ(e)*r[2]):this.c.push(o.getX(e),o.getY(e),o.getZ(e));let d=t.index;for(let e=0;e<d.count;e++)this.i.push(s+d.getX(e))}get empty(){return this.p.length===0}toGeometry(){let e=new s;return e.setAttribute(`position`,new u(this.p,3)),e.setAttribute(`normal`,new u(this.n,3)),e.setAttribute(`color`,new u(this.c,3)),e.setIndex(this.p.length/3>65535?new r(this.i,1):new n(this.i,1)),e.computeBoundingSphere(),e.computeBoundingBox(),e}},L={uPlayerScreen:{value:new m(-9999,-9999)},uPlayerDepth:{value:10},uHideRadius:{value:40}};function R(e,t,n=0){let r=Math.max(1,Math.min(e,t)),i=n>0?n*1.2:r*.075;return Math.max(28,Math.min(i,r*.12))}function z(e){e.uniforms.uCloudTime||(e.uniforms.uCloudTime=W.uCloudTime,e.uniforms.uCloudAmt=W.uCloudAmt,e.uniforms.uCloudDark=W.uCloudDark,e.uniforms.uCloudForce=W.uCloudForce,e.vertexShader.includes(`vCloudWorld`)||(e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vCloudWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
vCloudWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`)),e.fragmentShader.includes(`cloudShade(`)||(e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
varying vec3 vCloudWorld;
uniform float uCloudTime;
uniform float uCloudAmt;
uniform float uCloudDark;
uniform float uCloudForce;
${G}`).replace(`#include <opaque_fragment>`,`outgoingLight *= cloudShade(vCloudWorld.xz, uCloudTime, uCloudAmt);
#include <opaque_fragment>`)))}function B(e,t=`hide`){return e&&(e.onBeforeCompile=e=>{e.uniforms.uPlayerScreen=L.uPlayerScreen,e.uniforms.uPlayerDepth=L.uPlayerDepth,e.uniforms.uHideRadius=L.uHideRadius,e.uniforms.uCloudTime=W.uCloudTime,e.uniforms.uCloudAmt=W.uCloudAmt,e.uniforms.uCloudDark=W.uCloudDark,e.uniforms.uCloudForce=W.uCloudForce,e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
varying float vHideDepth;
varying vec3 vCloudWorld;`).replace(`#include <project_vertex>`,`#include <project_vertex>
vHideDepth = -mvPosition.z;
vCloudWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
varying float vHideDepth;
varying vec3 vCloudWorld;
uniform vec2 uPlayerScreen;
uniform float uPlayerDepth;
uniform float uHideRadius;
uniform float uCloudTime;
uniform float uCloudAmt;
uniform float uCloudDark;
uniform float uCloudForce;
${G}`).replace(`#include <clipping_planes_fragment>`,`#include <clipping_planes_fragment>
{
  vec2 dlt = gl_FragCoord.xy - uPlayerScreen;
  float hd = length(dlt);
  if (vHideDepth < uPlayerDepth - 0.8 && hd < uHideRadius) {
    float t = clamp(hd / uHideRadius, 0.0, 1.0);
    float bayer = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (bayer > t * t * 0.92) discard;
  }
}`).replace(`#include <opaque_fragment>`,`outgoingLight *= cloudShade(vCloudWorld.xz, uCloudTime, uCloudAmt);
#include <opaque_fragment>`)},e.customProgramCacheKey=()=>t+`cloudShadow`,e)}function V(e){let t=new Uint8Array(e.length*4);e.forEach((e,n)=>{let r=Math.round(y(e,0,1)*255);t[n*4]=r,t[n*4+1]=r,t[n*4+2]=r,t[n*4+3]=255});let n=new i(t,e.length,1,l);return n.minFilter=p,n.magFilter=p,n.generateMipmaps=!1,n.needsUpdate=!0,n}var H=V([.22,.36,.5,.64,.76,.86,.94,1]);function U(e={}){return new o({gradientMap:H,...e})}var W={uCloudTime:{value:0},uCloudAmt:{value:1},uCloudDark:{value:.58},uCloudForce:{value:0}},G=`
float cloudHash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloudNoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cloudHash(i), cloudHash(i + vec2(1.0, 0.0)), f.x), mix(cloudHash(i + vec2(0.0, 1.0)), cloudHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float cloudShade(vec2 xz, float t, float amt){
  vec2 drift = vec2(t * 2.8, t * -2.2);
  float n = cloudNoise((xz + drift) * 0.04);
  n = n * 0.74 + 0.26 * cloudNoise((xz + drift * 0.7) * 0.09 + 5.3);
  float lo = mix(0.52, 0.28, uCloudForce);
  float hi = mix(0.66, 0.48, uCloudForce);
  float sh = smoothstep(lo, hi, n);
  return mix(1.0, uCloudDark, sh * amt);
}
`,K=`
float gdHash(vec2 p){ p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float gdNoise(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gdHash(i), gdHash(i + vec2(1.0, 0.0)), f.x), mix(gdHash(i + vec2(0.0, 1.0)), gdHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// A cell's top is one atlas tile however far it is tilted, so on the rolled slopes of the dunes and the oasis
// cliffs a 16 px tile was smeared over a face many units tall. On steep tops (not walls, which are mapped by
// height already) the tile is laid on by world position instead: across the slope and up it, one tile per unit.
vec4 groundSample(sampler2D atlas, vec2 muv, vec3 wp){
  vec3 fn = normalize(cross(dFdx(wp), dFdy(wp)));
  float up = abs(fn.y);
  if (up > 0.62 || up < 0.08) return texture2D(atlas, muv);
  vec2 tu = vec2(muv.x * 16.0, (1.0 - muv.y) * 16.0);
  vec2 cell = floor(tu);
  vec2 c = vec2(abs(fn.x) > abs(fn.z) ? wp.z : wp.x, wp.y);
  vec2 f = clamp(fract(c), 0.03, 0.97);
  vec2 uv = vec2((cell.x + f.x) / 16.0, 1.0 - (cell.y + 1.0 - f.y) / 16.0);
  return textureGrad(atlas, uv, dFdx(c) / 16.0, dFdy(c) / 16.0);
}
vec3 groundDetail(vec3 base, vec3 wp, vec2 muv){
  vec2 tu = vec2(muv.x * 16.0, (1.0 - muv.y) * 16.0);
  float ti = floor(tu.x) + floor(tu.y) * 16.0;
  // Lava glows on its own; leave it alone.
  if (tu.x >= 9.0 && tu.x < 12.0 && tu.y >= 2.0 && tu.y < 5.0) return base;
  // Walls slide the pattern along their height so vertical faces are not streaked.
  vec2 w = wp.xz + wp.y * vec2(0.37, 0.61);
  vec2 tex = floor(w * 16.0 + 0.001);
  float px = max(fwidth(w.x), fwidth(w.y)) * 16.0;
  float fine = clamp(1.6 - px, 0.0, 1.0);
  float mid = clamp(2.2 - px * 0.25, 0.0, 1.0);
  float grain = gdHash(tex);
  float clump = gdNoise(floor(w * 8.0) / 8.0 * 2.6 + 11.0);
  float patchN = gdNoise(floor(w * 4.0) / 4.0 * 0.62 + 37.0);
  float broad = gdNoise(w * 0.085 + 71.0) * 0.65 + gdNoise(w * 0.23 + 5.0) * 0.35;
  bool grass = ti == 0.0 || ti == 1.0 || ti == 12.0 || ti == 16.0;
  bool sand = ti == 8.0;
  bool snow = ti == 6.0 || ti == 7.0;
  vec3 c = base;
  if (grass) {
    // Lush in the hollows of the noise, sun-dried on its crests.
    vec3 dry = c * vec3(1.13, 1.04, 0.72);
    vec3 lush = c * vec3(0.80, 0.93, 0.88);
    c = mix(c, dry, smoothstep(0.54, 0.78, broad) * 0.6);
    c = mix(c, lush, smoothstep(0.46, 0.22, broad) * 0.65);
    c *= 1.0 + (floor(patchN * 5.0) / 4.0 - 0.5) * 0.16 * mid;
    c *= 1.0 + (floor(clump * 4.0) / 3.0 - 0.5) * 0.14 * fine;
    // Blades: a scatter of dark roots and bright tips.
    c *= 1.0 - step(0.83, grain) * 0.16 * fine;
    c *= 1.0 + step(grain, 0.09) * 0.16 * fine;
  } else if (sand) {
    float rip = sin((w.x * 0.55 + w.y * 1.9) * 3.2 + gdNoise(w * 0.4) * 5.0);
    c *= 1.0 + floor(rip * 1.5 + 0.5) * 0.035 * mid;
    c *= 1.0 + (floor(patchN * 4.0) / 3.0 - 0.5) * 0.08 * mid;
    c = mix(c, c * vec3(0.93, 0.90, 0.84), smoothstep(0.52, 0.25, broad) * 0.5);
    c *= 1.0 - step(0.9, grain) * 0.10 * fine + step(grain, 0.05) * 0.07 * fine;
  } else if (snow) {
    c = mix(c, c * vec3(0.84, 0.90, 1.0), smoothstep(0.52, 0.22, broad) * 0.8);
    c *= 1.0 + (floor(patchN * 4.0) / 3.0 - 0.5) * 0.08 * mid;
    c *= 1.0 - step(0.9, grain) * 0.05 * fine;
    c += step(grain, 0.025) * 0.10 * fine;
  } else {
    c *= 1.0 + (broad - 0.5) * 0.14;
    c *= 1.0 + (floor(patchN * 4.0) / 3.0 - 0.5) * 0.09 * mid;
    c *= 1.0 + (grain - 0.5) * 0.07 * fine;
  }
  return c;
}
`;function q(e,t=`terrainGlow`){if(!e)return e;e.onBeforeCompile=e=>{z(e),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>\n${K}`).replace(`#include <map_fragment>`,`#ifdef USE_MAP
diffuseColor *= groundSample(map, vMapUv, vCloudWorld);
diffuseColor.rgb = groundDetail(diffuseColor.rgb, vCloudWorld, vMapUv);
#endif`),e.fragmentShader=e.fragmentShader.replace(`#include <emissivemap_fragment>`,`#include <emissivemap_fragment>
#ifdef USE_MAP
{
  vec2 tu = vec2(vMapUv.x * 16.0, (1.0 - vMapUv.y) * 16.0);
  float lava = step(9.0, tu.x) * step(tu.x, 12.0) * step(2.0, tu.y) * step(tu.y, 5.0);
  float pulse = 0.75 + 0.25 * sin(vMapUv.x * 48.0 + vMapUv.y * 32.0);
  totalEmissiveRadiance += vec3(1.4, 0.42, 0.07) * lava * pulse;
}
#endif`)};let n=e.customProgramCacheKey;return e.customProgramCacheKey=function(){return(n?n.call(this):``)+t+`cloudShadow`},e}var J={GRASS:0,GRASS_SIDE:1,DIRT:2,STONE:3,COBBLE:4,BRICK:5,SNOW:6,SNOW_SIDE:7,SAND:8,FARMLAND:9,MOSS_STONE:10,GRAVEL:11,FLOWER_GRASS:12,PATH:13,DARK_STONE:14,ICE:15,FROST_GRASS:16,BASALT:49,ASH:52,CINDER:55,LAVA:58,OBSIDIAN:61,FLAGSTONE:97},Y=16,X=16;function Z(e){return`#`+(e&16777215).toString(16).padStart(6,`0`)}function Q(){let e=document.createElement(`canvas`);e.width=256,e.height=256;let n=e.getContext(`2d`),r=new h(1234),i=(e,t,r,i)=>{let a=e%X*Y,o=Math.floor(e/X)*Y;n.fillStyle=Z(i),n.fillRect(a+t,o+r,1,1)},o=(e,t)=>{for(let n=0;n<Y;n++)for(let r=0;r<Y;r++)i(e,r,n,t(r,n))},s=(e,t)=>{for(let n=-1;n<=1;n++)for(let r=-1;r<=1;r++)o(e+n*X+r,t)},c=(e,t)=>e[Math.floor(t*e.length)%e.length],l=(e,t,n)=>g((e%Y+Y)%Y,(t%Y+Y)%Y,n),u=(e,t,n)=>{let r=l(e,t,n),i=l(e>>1,t>>1,n+9),a=r*.5+i*.5,o=Math.min(e,t,15-e,15-t),s=Math.min(1,o/2),c=T(6595652,T(5937726,7516234,a),.4+.6*s),u=l(e,t>>1,n+31);return s>=1&&u>.86?c=w(c,t%2==0?1.1:.88):s>=1&&l(e,t,n+32)>.95&&(c=T(c,9223244,.5)),c};o(J.GRASS,(e,t)=>u(e,t,11)),o(J.FLOWER_GRASS,(e,t)=>u(e,t,11));let f=[16773833,16765503,16743324,10212351,16777215];for(let e=0;e<4;e++){let t=r.int(1,14),n=r.int(1,14),a=f[e%f.length];i(J.FLOWER_GRASS,t,n,a),i(J.FLOWER_GRASS,t,n+1,4164140)}let m=[8082486,8806463,7293488,9595210,6964524],_=(e,t,n)=>{let r=l(e,t,n),i=c(m,r*.6+l(e>>1,t>>1,n+2)*.4);return l(e,t,n+7)>.94&&(i=10652530),l(e,t,n+8)>.95&&(i=5190947),l(e>>1,t>>1,n+9)>.88&&(i=t%2==0?w(i,1.14):w(i,.8)),i};o(J.DIRT,(e,t)=>_(e,t,21)),o(J.GRASS_SIDE,(e,t)=>{let n=.98+(1-t/16)*.02;return w(u(e,t,12),n)});let v=[9212568,9870498,8423052,10528428,7830916],y=(e,t,n)=>{let r=l(e,t,n),i=l(e>>2,t>>2,n+4),a=c(v,r*.4+i*.6);return l(e,t,n+7)>.9&&(a=w(a,.8)),a};o(J.STONE,(e,t)=>y(e,t,41)),[[3,2],[4,3],[5,3],[5,4],[6,5],[7,5],[8,6],[8,7],[11,10],[12,11],[12,12],[13,12]].forEach(([e,t])=>i(J.STONE,e,t,6186090)),o(J.DARK_STONE,(e,t)=>w(y(e,t,43),.62)),o(J.MOSS_STONE,(e,t)=>b(e,t,51)>.52?w(u(e,t,14),.8):y(e,t,41));function b(e,t,n){return l(e>>2,t>>2,n)*.55+l(e>>1,t>>1,n+1)*.3+l(e,t,n+2)*.15}let x=[13807224,12884580,14729354,12095576,14203016,12619872,11042384,15257754];o(J.COBBLE,(e,t)=>{let n=Math.floor(l(e,0,59)*2),r=Math.floor((t+n)/4),i=r%2==0?0:2+Math.floor(l(r,0,60)*2),a=Math.floor((e+i)/5),o=(t+n)%4,s=(e+i)%5,u=l(a,r,64)>.78;if(o===3||s===4)return u?8020536:9202240;let d=c(x,g(a,r,61));return o===0&&(d=w(d,1.1)),u&&o>1&&(d=T(d,6978114,.22)),l(e,t,62)>.84&&(d=T(d,9069376,.35)),l(e,t,63)>.92&&(d=w(d,.88)),d}),o(J.BRICK,(e,t)=>{let n=Math.floor(t/4),r=n%2==0?0:4,i=Math.floor((e+r)/8),a=t%4,o=(e+r)%8;if(a===3||o===7)return 5592154;let s=c([10132642,9211798,11053744,8685454],g(i,n,71));return a===0&&(s=w(s,1.1)),l(e,t,72)>.9&&(s=w(s,.86)),s});let S=[14477042,13688044,12899558,15265526];o(J.SNOW,(e,t)=>{let n=c(S,l(e,t,81)*.5+l(e>>1,t>>1,82)*.5);return l(e>>2,t>>1,84)>.8&&(n=T(n,11847904,.4)),l(e,t,85)>.965&&(n=16777215),n}),o(J.SNOW_SIDE,(e,t)=>t<3+Math.floor(l(e,0,83)*4)?c(S,l(e,t,81)):y(e,t,41));let C=[11132159,12182783,10212086,13167871,9423086];o(J.ICE,(e,t)=>{let n=c(C,l(e>>1,t>>1,131)*.6+l(e,t,132)*.4),r=(e+t*2)%11,i=(e*2-t+40)%13;return r===0&&l(e,t,133)>.35&&(n=15137023),i===0&&l(e,t,134)>.5&&(n=7320804),l(e,t,135)>.95&&(n=16777215),n}),o(J.FROST_GRASS,(e,t)=>{let n=u(e,t,11);return l(e>>1,t>>1,141)*.6+l(e,t,142)*.4>.52?c(S,l(e,t,143)):n});let E=[15061658,14469004,15719590,13876608,13151858,15786160];o(J.SAND,(e,t)=>{let n=l(e>>2,t>>2,90),r=c(E,l(e,t,91)*.45+l(e>>1,t>>1,92)*.3+n*.25);return l(e,t,93)>.94&&(r=w(r,.85)),n>.72&&(r=w(r,1.08)),n<.28&&(r=w(r,.9)),l(e,t,94)>.965?r=16182480:l(e,t,95)>.97&&(r=11046492),r}),o(J.FARMLAND,(e,t)=>{let n=t%4<2,r=c(n?[5059104,5650474,4664606]:[7162416,7820346,6439467],l(e,t,101));return!n&&t%4==2&&(r=w(r,1.15)),r}),o(J.GRAVEL,(e,t)=>{let n=l(e>>1,t>>1,111),r=c([8222059,9274745,7103837,10129796,6248787,9076592,10721932],n*.75+l(e,t,112)*.25),i=l(e,t,114);return i>.8?r=w(r,1.14):i<.16&&(r=w(r,.74)),l(e>>1,t>>1,113)>.9&&(r=T(r,12891804,.5)),r}),o(J.PATH,(e,t)=>{let n=c([11569756,10846035,12425320,10254156,12886128],l(e,t,121)*.5+l(e>>1,t>>1,122)*.5);return l(e,t,123)>.93&&(n=8027264),l(e,t,124)>.95&&(n=w(n,.78)),n});let D=[2829105,3421243,2434347,4013381,2039588],O=(e,t,n)=>{let r=c(D,l(e,t,n)*.45+l(e>>1,t>>1,n+3)*.55);return l(e,t,n+5)>.94&&(r=4868692),r};s(J.BASALT,(e,t)=>O(e,t,151));let k=[5789790,5066067,6645099,4342344,7303029];s(J.ASH,(e,t)=>{let n=c(k,l(e,t,161)*.5+l(e>>1,t>>1,162)*.5);return l(e,t,163)>.92&&(n=w(n,.74)),n});let A=[16738842,16747044,14699018,16757302,16731664];s(J.LAVA,(e,t)=>{let n=c(A,l(e,t,171)*.5+l(e>>1,t>>1,172)*.5);return l(e,t,173)>.9&&(n=16767088),l(e>>1,t>>1,174)>.86&&(n=w(n,.55)),n}),s(J.CINDER,(e,t)=>{let n=O(e,t,181),r=(e*3+t*2)%13,i=(e*2-t*3+52)%11;return(r===0&&l(e,t,182)>.3||i===0&&l(e,t,183)>.45)&&(n=l(e,t,184)>.5?16742940:14172682),n}),s(J.OBSIDIAN,(e,t)=>{let n=c([1447451,1908004,1184278,2368556],l(e>>1,t>>1,191)*.6+l(e,t,192)*.4);return(e+t*2)%9==0&&l(e,t,193)>.5&&(n=4868712),n});let j=[15389854,14465160,15784104,13675128,14993560];s(J.FLAGSTONE,(e,t)=>{let n=c(j,l(e,t,201)*.4+l(e>>2,t>>2,202)*.6);return(e%8==0||t%8==0)&&(n=w(n,.86)),l(e,t,203)>.96&&(n=12887646),n});let M=new d(e);return M.colorSpace=t,M.magFilter=p,M.minFilter=a,M.generateMipmaps=!0,M.anisotropy=4,M.needsUpdate=!0,{texture:M,canvas:e}}function $(e,t=.35){let n=e%X,r=Math.floor(e/X),i=t/256;return{u0:n/X+i,u1:(n+1)/X-i,vTop:1-r/X-i,vBot:1-(r+1)/X+i}}export{v as C,w as S,g as _,R as a,b,q as c,I as d,h as f,S as g,y as h,W as i,$ as l,P as m,J as n,L as o,k as p,Q as r,B as s,G as t,U as u,_ as v,x as w,T as x,E as y};