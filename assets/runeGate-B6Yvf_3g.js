import{B as e,Bt as t,I as n,M as r,W as i,en as a,hn as o,it as s,mn as c,nn as l,pn as u,rn as d,rt as f,tn as p,wt as m,zt as h}from"./terrain-DHiS4sEo.js";import{t as g}from"./models-DA15au7G.js";var _=46,v=50,y=13,b=.2,x=23,S=5,C=16722458,w=16719658,T=12,E=29,D=4.4;function O(t=1){let r=Math.max(1,Math.floor(t)||1),a=r>1,o=new n(_*r,v*r,y*r),s=a?new Uint8Array(o.data.length):null,c=e=>Math.floor(e/r),l=(t,n,l,u=!1)=>{let d=c(t),f=c(n),p=c(l),m=Math.floor(f/3),h=Math.floor((d+m%2*3)/5),_=[3881794,4868691,3158070,5723999][Math.abs(h*3+m)%4],v=g(_,d,f,p,21,.05);if(!a)return n%3==0&&(v=i(v,.7)),(t+l)%4==0&&n%3!=0&&(v=i(v,.88)),e(t>>2,n>>2,l>>2,22)>.92&&(v=i(v,.66)),v;if(v=g(v,t,n,l,27,.03),e(d>>2,f>>2,p>>2,22)>.92&&(v=i(v,.66)),e(t>>1,n>>1,l>>1,28)>.88&&(v=i(v,.88)),u)return v;let y=n%(3*r),b=(t+m%2*3*r)%(5*r);return y===0||b===0?(s[o.idx(t,n,l)]=1,i(v,.5)):y===3*r-1?i(v,1.16):y===1||b===1?i(v,.84):v},u=(e,t,n,r)=>i(l(e,t,n,r),.74),d=(e,t,n)=>{let o=c(e),s=c(t),l=g((o+s)%3==0?13936964:10122280,o,s,c(n),23,.05);if(!a)return l;let u=t%r;return i(g(l,e,t,n,29,.03),u===r-1?1.22:u===0?.72:1)},f=(t,n,r)=>a&&e(t>>1,n>>1,r,30)>.8?16730668:C,p=(e,t,n,i,a,s,c,l)=>o.box(e*r,t*r,n*r,i*r,a*r,s*r,c,l),m=(e,t,n,r,i)=>p(e,t,n,e+1,t+1,n+1,r,i),h=(e,t,n,i,a=.45)=>{let s=n+a;for(let a=Math.floor((t-s)*r);a<=Math.ceil((t+s)*r);a++)for(let c=Math.floor((e-s)*r);c<=Math.ceil((e+s)*r);c++){let l=(c+.5)/r-e,u=(a+.5)/r-t,f=Math.abs(l)+Math.abs(u);if(f>s)continue;if(f>n){o.set(c,a,i*r,d(c,a,i*r));continue}let p=Math.min(Math.abs(l),Math.abs(u))<.6/r,m=f<n*.2?16765128:p?16747136:u>0?l<0?16734810:w:l<0?13635616:10487832;for(let e=0;e<Math.max(1,r>>1);e++)o.set(c,a,i*r+e,m,!0)}};p(0,0,0,_,2,12,u),p(1,2,0,45,4,12,l),p(2,4,0,44,5,y,d),p(3,5,0,43,6,12,l);for(let e of[4,33]){p(e,6,0,e+9,26,11,l);for(let t=e+1;t<e+9;t+=2)p(t,7,11,t+1,25,12,(e,t,n)=>a&&n%r===r-1&&(e%r===0||e%r===r-1)?null:i(l(e,t,n,a),.82));p(e-1,6,0,e+10,9,12,u),p(e-1,9,0,e+10,10,12,d),p(e-1,24,0,e+10,27,12,u),p(e-2,27,0,e+11,28,12,l),p(e-2,28,0,e+11,29,12,d);for(let t=11;t<25;t+=6)m(e+1,t,11,(e,t,n)=>d(e-r,t,n)),m(e+7,t,11,(e,t,n)=>d(e-7*r,t,n));for(let t=0;t<3;t++){let n=11+t*5,i=e+2;for(let e=i;e<=i+5;e++)m(e,n,12,d),m(e,n+5,12,d);for(let e=n;e<=n+5;e++)m(i,e,12,d),m(i+5,e,12,(e,t,n)=>d(e-5*r,t,n));let a=(e,t)=>m(e,t,11,f,!0);if(t%2==0){for(let e=n+1;e<=n+4;e++)a(i+2,e);a(i+3,n+4),a(i+3,n+3),a(i+4,n+2),a(i+1,n+4)}else{for(let e=i+1;e<=i+4;e++)a(e,n+2);a(i+2,n+1),a(i+3,n+3),a(i+2,n+4)}}a&&h(e+4.5,7.5,.9,12)}for(let e=E*r;e<v*r;e++)for(let t=0;t<_*r;t++){let n=(t+.5)/r-x,c=(e+.5)/r-E,p=Math.hypot(n,c);if(p<T||p>18.5)continue;let m=(Math.atan2(c,n)+Math.PI)/Math.PI*9,h=Math.floor(m),g=a?h===13:h===4||h===5,_=a&&p<15.8&&m-h<9/(Math.PI*r*p);for(let n=0;n<11*r;n++){let r;r=p>=16.9?d(t,e,n):p>=15.8?i(d(t,e,n),.6):g?i(l(t,e,n,a),1.25):h%2?l(t,e,n,a):u(t,e,n,a),_&&(r=i(r,.5),s[o.idx(t,e,n)]=1),o.set(t,e,n,r)}if(p<13){for(let n=10*r;n<11*r;n++)o.set(t,e,n,d(t,e,n));for(let n=11*r;n<12*r;n++)o.set(t,e,n,f(t,e,n),!0)}else a&&!_&&(g?Math.abs(n)+Math.abs(p-14.4)<.85:p>13.7&&p<15.1&&Math.abs(m-h-.5)<.07)&&o.set(t,e,11*r,f(t,e,11*r),!0)}p(11,5,11,36,6,12,f,!0);for(let e=13;e<34;e+=4)m(e,6,12,d);if(!a){for(let e=37;e<=49;e++){let t=e<43?6:Math.max(2,6-(e-43)*.7);for(let n=Math.floor(x-t);n<=Math.ceil(x+t);n++){let r=Math.abs(n+.5-x)>t-1.2||e<=37;o.set(n,e,0,r?d(n,e,0):l(n,e,0));for(let r=1;r<12;r++){let i=Math.abs(n+.5-x)>t-1||e===49;o.set(n,e,r,i?d(n,e,r):l(n,e,r))}}}return((e,t,n)=>{for(let r=-3;r<=n;r++){let i=n-Math.abs(r);for(let n=-i;n<=i;n++)o.set(e+n,t+r,12,n===0&&r===0?16765128:w,!0)}})(x,44,3),o.set(18,43,12,C,!0),o.set(28,43,12,C,!0),o.build(b,x,0,S)}for(let e=37*r;e<50*r;e++){let t=(e+.5)/r-.5,n=t<43?6:Math.max(2,6-(t-43)*.7),a=c(e);for(let s=Math.floor((x-n-.5)*r);s<Math.ceil((x+n+.5)*r);s++){let c=Math.abs((s+.5)/r-x),u=c>n-.6||a===49||a===37,f=!u&&t<42.4&&a>38&&c>n-1.5&&c<n-1.2;for(let t=0;t<12*r;t++)o.set(s,e,t,u?d(s,e,t):f?i(d(s,e,t),.6):l(s,e,t,!0))}}h(x,44.5,3.4,12,.6),h(18.4,43.5,.7,12,.35),h(27.6,43.5,.7,12,.35);for(let e=2*r;e<4*r;e++)for(let t=4*r;t<42*r;t++){let n=Math.floor((t/r-4)/3),i=(t+.5)/r-4-n*3,a=(e+.5)/r-2;if(a<.35||a>1.65)continue;let s=n%3;(s===0?Math.abs(i-1.5)<.17:s===1?Math.abs(Math.abs(i-1.5)-(1.65-a)*.55)<.16:Math.abs(Math.abs(i-1.5)-.45)<.15&&a>.55&&a<1.45)&&o.set(t,e,12*r,f(t,e,12*r),!0)}let{data:D,sx:O,sy:k,sz:A}=o,j=[];for(let t=0;t<A;t++)for(let n=0;n<k;n++)for(let r=0;r<O;r++){let i=o.idx(r,n,t),a=D[i];if(!a||a&33554432)continue;let c=a>>16&255,l=a>>8&255,u=a&255;Math.max(c,l,u)-Math.min(c,l,u)>40||!s[i]&&e(r>>1,n>>1,t>>1,91)<.99||o.has(r+1,n,t)&&o.has(r-1,n,t)&&o.has(r,n+1,t)&&o.has(r,n-1,t)&&o.has(r,n,t+1)&&o.has(r,n,t-1)||j.push(i)}for(let e of j)D[e]=0;return o.build(b/r,x*r,0,S*r)}var k=`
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
`;function j(){let e=T*b,t=E*b,n=new c;return n.moveTo(-2.4000000000000004,.6),n.lineTo(e,.6),n.lineTo(e,t),n.absarc(0,t,e,0,Math.PI,!1),n.lineTo(-2.4000000000000004,.6),new o(n,16)}var M=90;function N(){let t=new Float32Array(270),n=new Float32Array(M);for(let t=0;t<M;t++)n[t]=e(t,7,3,31);let r=new s;r.setAttribute(`position`,new f(t,3));let i=new d({color:16726554,size:.42,transparent:!0,opacity:.5,depthWrite:!1,blending:2,sizeAttenuation:!0});return{points:new l(r,i),pos:t,seed:n,geo:r}}function P(e,t){let{pos:n,seed:r,geo:i}=e,a=T*b*.9;for(let e=0;e<M;e++){let i=(t*(.22+r[e]*.2)+r[e])%1,o=Math.sin(t*1.3+e*1.7)*.25*i;n[e*3]=(r[e]*2-1)*a*(.5+i*.7)+o,n[e*3+1]=.5+i*5.4,n[e*3+2]=.2+Math.cos(t*.9+e)*.35*i}i.attributes.position.needsUpdate=!0}function F(e,n){let i=O(n.detail),o=0;if(n.y!=null)o=n.y;else for(let t=-3.6;t<=3.6;t+=.6)for(let r=-1.6;r<=1.6;r+=.4)o=Math.max(o,e.heightAt(n.x+r,n.z+t));let s=new m;if(s.name=n.name||`rune-gate`,s.position.set(n.x,o,n.z),s.rotation.y=n.yaw||0,i.solid){let e=new h(i.solid,r({vertexColors:!0}));e.castShadow=!0,e.receiveShadow=!0,s.add(e)}i.glow&&s.add(new h(i.glow,new t({vertexColors:!0})));let c=(e,t,n)=>{let r=new u({transparent:!0,depthWrite:!1,side:2,blending:2,uniforms:{uTime:{value:0},uDir:{value:e},uAlpha:{value:t}},vertexShader:`varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:k}),i=new h(j(),r);return i.position.set(0,0,n),i.renderOrder=3,s.add(i),r},l=new h(j(),new t({color:656133}));l.position.set(0,0,-.5),s.add(l);let d=n.glow??1,f=[c(1,1*d,0),c(-1,.55*d,.04)],g=new a(4.2,4.2),_=[0,1].map(e=>new u({transparent:!0,depthWrite:!1,side:2,blending:2,uniforms:{uTime:{value:0},uPhase:{value:e/2},uCells:{value:18*(n.detail||1)}},vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:A}));_.forEach((e,t)=>{let n=new h(g,e);n.position.set(0,D,.25+t*.05),n.renderOrder=4,s.add(n)});let v=N();v.points.position.set(0,0,.4),v.points.renderOrder=5,s.add(v.points);let y=new p(16726554,2.4,12,1.5);y.position.set(0,1.8,1.2),s.add(y),(n.parent||e.group).add(s);let b=n.yaw||0;if(n.collide!==!1)for(let t of[-3.3,3.3])e.circle(n.x+Math.cos(b)*t,n.z-Math.sin(b)*t,.9);let x={...n,y:o,group:s,mapParent:n.parent||e.group,light:y,tick(e){for(let t of f)t.uniforms.uTime.value=e;for(let t of _)t.uniforms.uTime.value=e;P(v,e),y.intensity=1.8+.8*Math.sin(e*3.1)*Math.sin(e*1.7)}};return e.runeGates||(e.runeGates=[]),e.runeGates.push(x),x}export{F as t};