import{$t as e,B as t,Ct as n,I as r,Lt as i,M as a,Rt as o,W as s,dn as c,en as l,fn as u,it as d,nn as f,pn as p,rt as m,tn as h}from"./terrain-CJI8Q5qv.js";import{t as g}from"./models-CONalId7.js";var _=46,v=50,y=13,b=.2,x=23,S=5,C=16722458,w=16719658,T=12,E=29,D=4.4;function O(e=1){let n=Math.max(1,Math.floor(e)||1),i=n>1,a=new r(_*n,v*n,y*n),o=i?new Uint8Array(a.data.length):null,c=e=>Math.floor(e/n),l=(e,r,l,u=!1)=>{let d=c(e),f=c(r),p=c(l),m=Math.floor(f/3),h=Math.floor((d+m%2*3)/5),_=[3881794,4868691,3158070,5723999][Math.abs(h*3+m)%4],v=g(_,d,f,p,21,.05);if(!i)return r%3==0&&(v=s(v,.7)),(e+l)%4==0&&r%3!=0&&(v=s(v,.88)),t(e>>2,r>>2,l>>2,22)>.92&&(v=s(v,.66)),v;if(v=g(v,e,r,l,27,.03),t(d>>2,f>>2,p>>2,22)>.92&&(v=s(v,.66)),t(e>>1,r>>1,l>>1,28)>.88&&(v=s(v,.88)),u)return v;let y=r%(3*n),b=(e+m%2*3*n)%(5*n);return y===0||b===0?(o[a.idx(e,r,l)]=1,s(v,.5)):y===3*n-1?s(v,1.16):y===1||b===1?s(v,.84):v},u=(e,t,n,r)=>s(l(e,t,n,r),.74),d=(e,t,r)=>{let a=c(e),o=c(t),l=g((a+o)%3==0?13936964:10122280,a,o,c(r),23,.05);if(!i)return l;let u=t%n;return s(g(l,e,t,r,29,.03),u===n-1?1.22:u===0?.72:1)},f=(e,n,r)=>i&&t(e>>1,n>>1,r,30)>.8?16730668:C,p=(e,t,r,i,o,s,c,l)=>a.box(e*n,t*n,r*n,i*n,o*n,s*n,c,l),m=(e,t,n,r,i)=>p(e,t,n,e+1,t+1,n+1,r,i),h=(e,t,r,i,o=.45)=>{let s=r+o;for(let o=Math.floor((t-s)*n);o<=Math.ceil((t+s)*n);o++)for(let c=Math.floor((e-s)*n);c<=Math.ceil((e+s)*n);c++){let l=(c+.5)/n-e,u=(o+.5)/n-t,f=Math.abs(l)+Math.abs(u);if(f>s)continue;if(f>r){a.set(c,o,i*n,d(c,o,i*n));continue}let p=Math.min(Math.abs(l),Math.abs(u))<.6/n,m=f<r*.2?16765128:p?16747136:u>0?l<0?16734810:w:l<0?13635616:10487832;for(let e=0;e<Math.max(1,n>>1);e++)a.set(c,o,i*n+e,m,!0)}};p(0,0,0,_,2,12,u),p(1,2,0,45,4,12,l),p(2,4,0,44,5,y,d),p(3,5,0,43,6,12,l);for(let e of[4,33]){p(e,6,0,e+9,26,11,l);for(let t=e+1;t<e+9;t+=2)p(t,7,11,t+1,25,12,(e,t,r)=>i&&r%n===n-1&&(e%n===0||e%n===n-1)?null:s(l(e,t,r,i),.82));p(e-1,6,0,e+10,9,12,u),p(e-1,9,0,e+10,10,12,d),p(e-1,24,0,e+10,27,12,u),p(e-2,27,0,e+11,28,12,l),p(e-2,28,0,e+11,29,12,d);for(let t=11;t<25;t+=6)m(e+1,t,11,(e,t,r)=>d(e-n,t,r)),m(e+7,t,11,(e,t,r)=>d(e-7*n,t,r));for(let t=0;t<3;t++){let r=11+t*5,i=e+2;for(let e=i;e<=i+5;e++)m(e,r,12,d),m(e,r+5,12,d);for(let e=r;e<=r+5;e++)m(i,e,12,d),m(i+5,e,12,(e,t,r)=>d(e-5*n,t,r));let a=(e,t)=>m(e,t,11,f,!0);if(t%2==0){for(let e=r+1;e<=r+4;e++)a(i+2,e);a(i+3,r+4),a(i+3,r+3),a(i+4,r+2),a(i+1,r+4)}else{for(let e=i+1;e<=i+4;e++)a(e,r+2);a(i+2,r+1),a(i+3,r+3),a(i+2,r+4)}}i&&h(e+4.5,7.5,.9,12)}for(let e=E*n;e<v*n;e++)for(let t=0;t<_*n;t++){let r=(t+.5)/n-x,c=(e+.5)/n-E,p=Math.hypot(r,c);if(p<T||p>18.5)continue;let m=(Math.atan2(c,r)+Math.PI)/Math.PI*9,h=Math.floor(m),g=i?h===13:h===4||h===5,_=i&&p<15.8&&m-h<9/(Math.PI*n*p);for(let r=0;r<11*n;r++){let n;n=p>=16.9?d(t,e,r):p>=15.8?s(d(t,e,r),.6):g?s(l(t,e,r,i),1.25):h%2?l(t,e,r,i):u(t,e,r,i),_&&(n=s(n,.5),o[a.idx(t,e,r)]=1),a.set(t,e,r,n)}if(p<13){for(let r=10*n;r<11*n;r++)a.set(t,e,r,d(t,e,r));for(let r=11*n;r<12*n;r++)a.set(t,e,r,f(t,e,r),!0)}else i&&!_&&(g?Math.abs(r)+Math.abs(p-14.4)<.85:p>13.7&&p<15.1&&Math.abs(m-h-.5)<.07)&&a.set(t,e,11*n,f(t,e,11*n),!0)}p(11,5,11,36,6,12,f,!0);for(let e=13;e<34;e+=4)m(e,6,12,d);if(!i){for(let e=37;e<=49;e++){let t=e<43?6:Math.max(2,6-(e-43)*.7);for(let n=Math.floor(x-t);n<=Math.ceil(x+t);n++){let r=Math.abs(n+.5-x)>t-1.2||e<=37;a.set(n,e,0,r?d(n,e,0):l(n,e,0));for(let r=1;r<12;r++){let i=Math.abs(n+.5-x)>t-1||e===49;a.set(n,e,r,i?d(n,e,r):l(n,e,r))}}}return((e,t,n)=>{for(let r=-3;r<=n;r++){let i=n-Math.abs(r);for(let n=-i;n<=i;n++)a.set(e+n,t+r,12,n===0&&r===0?16765128:w,!0)}})(x,44,3),a.set(18,43,12,C,!0),a.set(28,43,12,C,!0),a.build(b,x,0,S)}for(let e=37*n;e<50*n;e++){let t=(e+.5)/n-.5,r=t<43?6:Math.max(2,6-(t-43)*.7),i=c(e);for(let o=Math.floor((x-r-.5)*n);o<Math.ceil((x+r+.5)*n);o++){let c=Math.abs((o+.5)/n-x),u=c>r-.6||i===49||i===37,f=!u&&t<42.4&&i>38&&c>r-1.5&&c<r-1.2;for(let t=0;t<12*n;t++)a.set(o,e,t,u?d(o,e,t):f?s(d(o,e,t),.6):l(o,e,t,!0))}}h(x,44.5,3.4,12,.6),h(18.4,43.5,.7,12,.35),h(27.6,43.5,.7,12,.35);for(let e=2*n;e<4*n;e++)for(let t=4*n;t<42*n;t++){let r=Math.floor((t/n-4)/3),i=(t+.5)/n-4-r*3,o=(e+.5)/n-2;if(o<.35||o>1.65)continue;let s=r%3;(s===0?Math.abs(i-1.5)<.17:s===1?Math.abs(Math.abs(i-1.5)-(1.65-o)*.55)<.16:Math.abs(Math.abs(i-1.5)-.45)<.15&&o>.55&&o<1.45)&&a.set(t,e,12*n,f(t,e,12*n),!0)}let{data:D,sx:O,sy:k,sz:A}=a,j=[];for(let e=0;e<A;e++)for(let n=0;n<k;n++)for(let r=0;r<O;r++){let i=a.idx(r,n,e),s=D[i];if(!s||s&33554432)continue;let c=s>>16&255,l=s>>8&255,u=s&255;Math.max(c,l,u)-Math.min(c,l,u)>40||!o[i]&&t(r>>1,n>>1,e>>1,91)<.99||a.has(r+1,n,e)&&a.has(r-1,n,e)&&a.has(r,n+1,e)&&a.has(r,n-1,e)&&a.has(r,n,e+1)&&a.has(r,n,e-1)||j.push(i)}for(let e of j)D[e]=0;return a.build(b/n,x*n,0,S*n)}var k=`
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
`;function j(){let e=T*b,t=E*b,n=new u;return n.moveTo(-2.4000000000000004,.6),n.lineTo(e,.6),n.lineTo(e,t),n.absarc(0,t,e,0,Math.PI,!1),n.lineTo(-2.4000000000000004,.6),new p(n,16)}var M=90;function N(){let e=new Float32Array(270),n=new Float32Array(M);for(let e=0;e<M;e++)n[e]=t(e,7,3,31);let r=new d;r.setAttribute(`position`,new m(e,3));let i=new f({color:16726554,size:.42,transparent:!0,opacity:.5,depthWrite:!1,blending:2,sizeAttenuation:!0});return{points:new h(r,i),pos:e,seed:n,geo:r}}function P(e,t){let{pos:n,seed:r,geo:i}=e,a=T*b*.9;for(let e=0;e<M;e++){let i=(t*(.22+r[e]*.2)+r[e])%1,o=Math.sin(t*1.3+e*1.7)*.25*i;n[e*3]=(r[e]*2-1)*a*(.5+i*.7)+o,n[e*3+1]=.5+i*5.4,n[e*3+2]=.2+Math.cos(t*.9+e)*.35*i}i.attributes.position.needsUpdate=!0}function F(t,r){let s=O(r.detail),u=0;if(r.y!=null)u=r.y;else for(let e=-3.6;e<=3.6;e+=.6)for(let n=-1.6;n<=1.6;n+=.4)u=Math.max(u,t.heightAt(r.x+n,r.z+e));let d=new n;if(d.name=r.name||`rune-gate`,d.position.set(r.x,u,r.z),d.rotation.y=r.yaw||0,s.solid){let e=new i(s.solid,a({vertexColors:!0}));e.castShadow=!0,e.receiveShadow=!0,d.add(e)}s.glow&&d.add(new i(s.glow,new o({vertexColors:!0})));let f=(e,t,n)=>{let r=new c({transparent:!0,depthWrite:!1,side:2,blending:2,uniforms:{uTime:{value:0},uDir:{value:e},uAlpha:{value:t}},vertexShader:`varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:k}),a=new i(j(),r);return a.position.set(0,0,n),a.renderOrder=3,d.add(a),r},p=new i(j(),new o({color:656133}));p.position.set(0,0,-.5),d.add(p);let m=r.glow??1,h=[f(1,1*m,0),f(-1,.55*m,.04)],g=new e(4.2,4.2),_=[0,1].map(e=>new c({transparent:!0,depthWrite:!1,side:2,blending:2,uniforms:{uTime:{value:0},uPhase:{value:e/2},uCells:{value:18*(r.detail||1)}},vertexShader:`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,fragmentShader:A}));_.forEach((e,t)=>{let n=new i(g,e);n.position.set(0,D,.25+t*.05),n.renderOrder=4,d.add(n)});let v=N();v.points.position.set(0,0,.4),v.points.renderOrder=5,d.add(v.points);let y=new l(16726554,2.4,12,1.5);y.position.set(0,1.8,1.2),d.add(y),(r.parent||t.group).add(d);let b=r.yaw||0;if(r.collide!==!1)for(let e of[-3.3,3.3])t.circle(r.x+Math.cos(b)*e,r.z-Math.sin(b)*e,.9);let x={...r,y:u,group:d,mapParent:r.parent||t.group,light:y,tick(e){for(let t of h)t.uniforms.uTime.value=e;for(let t of _)t.uniforms.uTime.value=e;P(v,e),y.intensity=1.8+.8*Math.sin(e*3.1)*Math.sin(e*1.7)}};return t.runeGates||(t.runeGates=[]),t.runeGates.push(x),x}export{F as t};