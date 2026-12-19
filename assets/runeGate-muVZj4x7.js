import{Et as e,M as t,Tt as n,X as r,Y as i,d as a,dt as o,f as s,ft as c,mt as l,pt as u,wt as d}from"./three.module-j4vtNlM-.js";import{S as f,m as p,u as m,v as h}from"./materials-D3Tv24wl.js";import{t as g}from"./models-BqrPFFg1.js";var _=46,v=50,y=13,b=.2,x=23,S=5,C=16722458,w=16719658,T=12,E=29,D=4.4;function O(e=1){let t=Math.max(1,Math.floor(e)||1),n=t>1,r=new p(_*t,v*t,y*t),i=n?new Uint8Array(r.data.length):null,a=e=>Math.floor(e/t),o=(e,o,s,c=!1)=>{let l=a(e),u=a(o),d=a(s),p=Math.floor(u/3),m=Math.floor((l+p%2*3)/5),_=[3881794,4868691,3158070,5723999][Math.abs(m*3+p)%4],v=g(_,l,u,d,21,.05);if(!n)return o%3==0&&(v=f(v,.7)),(e+s)%4==0&&o%3!=0&&(v=f(v,.88)),h(e>>2,o>>2,s>>2,22)>.92&&(v=f(v,.66)),v;if(v=g(v,e,o,s,27,.03),h(l>>2,u>>2,d>>2,22)>.92&&(v=f(v,.66)),h(e>>1,o>>1,s>>1,28)>.88&&(v=f(v,.88)),c)return v;let y=o%(3*t),b=(e+p%2*3*t)%(5*t);return y===0||b===0?(i[r.idx(e,o,s)]=1,f(v,.5)):y===3*t-1?f(v,1.16):y===1||b===1?f(v,.84):v},s=(e,t,n,r)=>f(o(e,t,n,r),.74),c=(e,r,i)=>{let o=a(e),s=a(r),c=g((o+s)%3==0?13936964:10122280,o,s,a(i),23,.05);if(!n)return c;let l=r%t;return f(g(c,e,r,i,29,.03),l===t-1?1.22:l===0?.72:1)},l=(e,t,r)=>n&&h(e>>1,t>>1,r,30)>.8?16730668:C,u=(e,n,i,a,o,s,c,l)=>r.box(e*t,n*t,i*t,a*t,o*t,s*t,c,l),d=(e,t,n,r,i)=>u(e,t,n,e+1,t+1,n+1,r,i),m=(e,n,i,a,o=.45)=>{let s=i+o;for(let o=Math.floor((n-s)*t);o<=Math.ceil((n+s)*t);o++)for(let l=Math.floor((e-s)*t);l<=Math.ceil((e+s)*t);l++){let u=(l+.5)/t-e,d=(o+.5)/t-n,f=Math.abs(u)+Math.abs(d);if(f>s)continue;if(f>i){r.set(l,o,a*t,c(l,o,a*t));continue}let p=Math.min(Math.abs(u),Math.abs(d))<.6/t,m=f<i*.2?16765128:p?16747136:d>0?u<0?16734810:w:u<0?13635616:10487832;for(let e=0;e<Math.max(1,t>>1);e++)r.set(l,o,a*t+e,m,!0)}};u(0,0,0,_,2,12,s),u(1,2,0,45,4,12,o),u(2,4,0,44,5,y,c),u(3,5,0,43,6,12,o);for(let e of[4,33]){u(e,6,0,e+9,26,11,o);for(let r=e+1;r<e+9;r+=2)u(r,7,11,r+1,25,12,(e,r,i)=>n&&i%t===t-1&&(e%t===0||e%t===t-1)?null:f(o(e,r,i,n),.82));u(e-1,6,0,e+10,9,12,s),u(e-1,9,0,e+10,10,12,c),u(e-1,24,0,e+10,27,12,s),u(e-2,27,0,e+11,28,12,o),u(e-2,28,0,e+11,29,12,c);for(let n=11;n<25;n+=6)d(e+1,n,11,(e,n,r)=>c(e-t,n,r)),d(e+7,n,11,(e,n,r)=>c(e-7*t,n,r));for(let n=0;n<3;n++){let r=11+n*5,i=e+2;for(let e=i;e<=i+5;e++)d(e,r,12,c),d(e,r+5,12,c);for(let e=r;e<=r+5;e++)d(i,e,12,c),d(i+5,e,12,(e,n,r)=>c(e-5*t,n,r));let a=(e,t)=>d(e,t,11,l,!0);if(n%2==0){for(let e=r+1;e<=r+4;e++)a(i+2,e);a(i+3,r+4),a(i+3,r+3),a(i+4,r+2),a(i+1,r+4)}else{for(let e=i+1;e<=i+4;e++)a(e,r+2);a(i+2,r+1),a(i+3,r+3),a(i+2,r+4)}}n&&m(e+4.5,7.5,.9,12)}for(let e=E*t;e<v*t;e++)for(let a=0;a<_*t;a++){let u=(a+.5)/t-x,d=(e+.5)/t-E,p=Math.hypot(u,d);if(p<T||p>18.5)continue;let m=(Math.atan2(d,u)+Math.PI)/Math.PI*9,h=Math.floor(m),g=n?h===13:h===4||h===5,_=n&&p<15.8&&m-h<9/(Math.PI*t*p);for(let l=0;l<11*t;l++){let t;t=p>=16.9?c(a,e,l):p>=15.8?f(c(a,e,l),.6):g?f(o(a,e,l,n),1.25):h%2?o(a,e,l,n):s(a,e,l,n),_&&(t=f(t,.5),i[r.idx(a,e,l)]=1),r.set(a,e,l,t)}if(p<13){for(let n=10*t;n<11*t;n++)r.set(a,e,n,c(a,e,n));for(let n=11*t;n<12*t;n++)r.set(a,e,n,l(a,e,n),!0)}else n&&!_&&(g?Math.abs(u)+Math.abs(p-14.4)<.85:p>13.7&&p<15.1&&Math.abs(m-h-.5)<.07)&&r.set(a,e,11*t,l(a,e,11*t),!0)}u(11,5,11,36,6,12,l,!0);for(let e=13;e<34;e+=4)d(e,6,12,c);if(!n){for(let e=37;e<=49;e++){let t=e<43?6:Math.max(2,6-(e-43)*.7);for(let n=Math.floor(x-t);n<=Math.ceil(x+t);n++){let i=Math.abs(n+.5-x)>t-1.2||e<=37;r.set(n,e,0,i?c(n,e,0):o(n,e,0));for(let i=1;i<12;i++){let a=Math.abs(n+.5-x)>t-1||e===49;r.set(n,e,i,a?c(n,e,i):o(n,e,i))}}}return((e,t,n)=>{for(let i=-3;i<=n;i++){let a=n-Math.abs(i);for(let n=-a;n<=a;n++)r.set(e+n,t+i,12,n===0&&i===0?16765128:w,!0)}})(x,44,3),r.set(18,43,12,C,!0),r.set(28,43,12,C,!0),r.build(b,x,0,S)}for(let e=37*t;e<50*t;e++){let n=(e+.5)/t-.5,i=n<43?6:Math.max(2,6-(n-43)*.7),s=a(e);for(let a=Math.floor((x-i-.5)*t);a<Math.ceil((x+i+.5)*t);a++){let l=Math.abs((a+.5)/t-x),u=l>i-.6||s===49||s===37,d=!u&&n<42.4&&s>38&&l>i-1.5&&l<i-1.2;for(let n=0;n<12*t;n++)r.set(a,e,n,u?c(a,e,n):d?f(c(a,e,n),.6):o(a,e,n,!0))}}m(x,44.5,3.4,12,.6),m(18.4,43.5,.7,12,.35),m(27.6,43.5,.7,12,.35);for(let e=2*t;e<4*t;e++)for(let n=4*t;n<42*t;n++){let i=Math.floor((n/t-4)/3),a=(n+.5)/t-4-i*3,o=(e+.5)/t-2;if(o<.35||o>1.65)continue;let s=i%3;(s===0?Math.abs(a-1.5)<.17:s===1?Math.abs(Math.abs(a-1.5)-(1.65-o)*.55)<.16:Math.abs(Math.abs(a-1.5)-.45)<.15&&o>.55&&o<1.45)&&r.set(n,e,12*t,l(n,e,12*t),!0)}let{data:D,sx:O,sy:k,sz:A}=r,j=[];for(let e=0;e<A;e++)for(let t=0;t<k;t++)for(let n=0;n<O;n++){let a=r.idx(n,t,e),o=D[a];if(!o||o&33554432)continue;let s=o>>16&255,c=o>>8&255,l=o&255;Math.max(s,c,l)-Math.min(s,c,l)>40||!i[a]&&h(n>>1,t>>1,e>>1,91)<.99||r.has(n+1,t,e)&&r.has(n-1,t,e)&&r.has(n,t+1,e)&&r.has(n,t-1,e)&&r.has(n,t,e+1)&&r.has(n,t,e-1)||j.push(a)}for(let e of j)D[e]=0;return r.build(b/t,x*t,0,S*t)}var k=`
uniform float uTime;
uniform float uDir;
uniform float uAlpha;
varying vec2 vP;
float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(){
  vec2 c = vec2(vP.x, vP.y - ${D.toFixed(2)});
  float r = length(c);
  float a = atan(c.y, c.x);
  // Spiral arms that wind inward and turn with time, in the direction of uDir.
  float spin = a * 2.0 + 4.2 / (r + 0.55) - uDir * uTime * 1.9;
  float arms = 0.5 + 0.5 * sin(spin * 3.0 + vn(vec2(r * 3.0, uTime * 0.6)) * 2.5);
  float n = vn(vec2(spin * 1.8, r * 5.0 - uDir * uTime * 1.4)) * 0.7 + vn(vec2(a * 4.0 + uTime * 0.35, r * 9.0)) * 0.3;
  float swirl = smoothstep(0.42, 0.95, arms * 0.62 + n * 0.55);
  float core = smoothstep(1.5, 0.0, r);
  vec3 deep = vec3(0.26, 0.02, 0.03);
  vec3 red = vec3(0.95, 0.14, 0.08);
  vec3 hot = vec3(1.0, 0.72, 0.36);
  vec3 col = mix(deep, red, clamp(n * 0.8 + swirl * 0.6, 0.0, 1.0));
  col = mix(col, hot, clamp(swirl * core * 0.9 + core * 0.22, 0.0, 1.0));
  float fade = smoothstep(0.0, 0.55, vP.y);
  float alpha = (0.22 + swirl * 0.7 + core * 0.25) * fade * uAlpha;
  gl_FragColor = vec4(col, alpha);
}
`,A=`
uniform float uTime;
uniform float uPhase;
uniform float uCells;
varying vec2 vUv;
void main(){
  vec2 p = (vUv - 0.5) * 2.0;
  p = floor(p * uCells) / uCells;
  float r = length(p);
  float t = fract(uTime * 0.42 + uPhase);
  float band = abs(r - mix(0.15, 1.05, t));
  float a = smoothstep(0.1, 0.0, band) * (1.0 - t);
  a *= smoothstep(1.05, 0.82, r);
  vec3 col = mix(vec3(1.0, 0.3, 0.12), vec3(1.0, 0.82, 0.55), t);
  gl_FragColor = vec4(col * (0.75 + a), a);
}
`;function j(){let t=T*b,r=E*b,i=new n;return i.moveTo(-2.4000000000000004,.6),i.lineTo(t,.6),i.lineTo(t,r),i.absarc(0,r,t,0,Math.PI,!1),i.lineTo(-2.4000000000000004,.6),new e(i,16)}var M=90;function N(){let e=new Float32Array(270),t=new Float32Array(M);for(let e=0;e<M;e++)t[e]=h(e,7,3,31);let n=new s;n.setAttribute(`position`,new a(e,3));let r=new l({color:16726554,size:.42,transparent:!0,opacity:.5,depthWrite:!1,blending:2,sizeAttenuation:!0});return{points:new u(n,r),pos:e,seed:t,geo:n}}function P(e,t){let{pos:n,seed:r,geo:i}=e,a=T*b*.9;for(let e=0;e<M;e++){let i=(t*(.22+r[e]*.2)+r[e])%1,o=Math.sin(t*1.3+e*1.7)*.25*i;n[e*3]=(r[e]*2-1)*a*(.5+i*.7)+o,n[e*3+1]=.5+i*5.4,n[e*3+2]=.2+Math.cos(t*.9+e)*.35*i}i.attributes.position.needsUpdate=!0}function F(e,n){let a=O(n.detail),s=0;if(n.y!=null)s=n.y;else for(let t=-3.6;t<=3.6;t+=.6)for(let r=-1.6;r<=1.6;r+=.4)s=Math.max(s,e.heightAt(n.x+r,n.z+t));let l=new t;if(l.name=n.name||`rune-gate`,l.position.set(n.x,s,n.z),l.rotation.y=n.yaw||0,a.solid){let e=new i(a.solid,m({vertexColors:!0}));e.castShadow=!0,e.receiveShadow=!0,l.add(e)}a.glow&&l.add(new i(a.glow,new r({vertexColors:!0})));let u=(e,t,n)=>{let r=new d({transparent:!0,depthWrite:!1,side:2,blending:2,uniforms:{uTime:{value:0},uDir:{value:e},uAlpha:{value:t}},vertexShader:`varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:k}),a=new i(j(),r);return a.position.set(0,0,n),a.renderOrder=3,l.add(a),r},f=new i(j(),new r({color:656133}));f.position.set(0,0,-.5),l.add(f);let p=n.glow??1,h=[u(1,1*p,0),u(-1,.55*p,.04)],g=new o(4.2,4.2),_=[0,1].map(e=>new d({transparent:!0,depthWrite:!1,side:2,blending:2,uniforms:{uTime:{value:0},uPhase:{value:e/2},uCells:{value:18*(n.detail||1)}},vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:A}));_.forEach((e,t)=>{let n=new i(g,e);n.position.set(0,D,.25+t*.05),n.renderOrder=4,l.add(n)});let v=N();v.points.position.set(0,0,.4),v.points.renderOrder=5,l.add(v.points);let y=new c(16726554,2.4,12,1.5);y.position.set(0,1.8,1.2),l.add(y),(n.parent||e.group).add(l);let b=n.yaw||0;if(n.collide!==!1)for(let t of[-3.3,3.3])e.circle(n.x+Math.cos(b)*t,n.z-Math.sin(b)*t,.9);let x={...n,y:s,group:l,mapParent:n.parent||e.group,light:y,tick(e){for(let t of h)t.uniforms.uTime.value=e;for(let t of _)t.uniforms.uTime.value=e;P(v,e),y.intensity=1.8+.8*Math.sin(e*3.1)*Math.sin(e*1.7)}};return e.runeGates||(e.runeGates=[]),e.runeGates.push(x),x}export{F as t};