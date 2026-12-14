import{n as e}from"./rolldown-runtime-4tVxZq34.js";import{A as t,C as n,M as r,Ot as i,P as a,Rt as o,Y as s,ft as c,g as l,s as u,wt as d}from"./three.module-Ds92TFtu.js";import{C as f,b as p,d as m,h,i as g}from"./materials-D4enmmjQ.js";var _=e({GeometryBatch:()=>m,Sky:()=>D}),v=[{h:0,top:461604,hor:1450058,fog:1186362,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1},{h:5,top:1844562,hor:5917310,fog:4867696,sun:11571392,si:.52,hs:4868746,hg:2762304,hi:.8,exp:1},{h:6.5,top:4875432,hor:16754810,fog:14723224,sun:16756856,si:1.25,hs:10137824,hg:6969944,hi:.92,exp:1},{h:8.5,top:4168944,hor:12575999,fog:13034228,sun:16773330,si:1.95,hs:10932991,hg:7109208,hi:1.05,exp:1},{h:12,top:3116784,hor:11854591,fog:12574964,sun:16775142,si:2.15,hs:10934015,hg:7307352,hi:1.12,exp:1},{h:16.5,top:4888296,hor:16771272,fog:15129796,sun:16769194,si:1.95,hs:10668276,hg:8024144,hi:1.05,exp:1},{h:18.7,top:5923504,hor:16751208,fog:14192768,sun:16747088,si:1.25,hs:10129616,hg:5917264,hi:.92,exp:1},{h:20.3,top:1844312,hor:5917320,fog:3816048,sun:8425727,si:.6,hs:4871336,hg:2762824,hi:.82,exp:1},{h:22,top:659504,hor:1712720,fog:1383744,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1},{h:24,top:461604,hor:1450058,fog:1186362,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1}],y=new l(14478326),b=new l(12113138),x=new l(15003647),S=new l(4532774),C=new l(13666922),w=new l(16751722),T=new l(2890268),E=new l(8010280);v.forEach(e=>{for(let t of[`top`,`hor`,`fog`,`sun`,`hs`,`hg`])e[t]=new l(e[t])});var D=class{constructor(e,f){this.scene=e,this.hour=10.2,this.quality=f,this.night=0,this.camp=!1,this.fog=new t(12574964,34,150),e.fog=this.fog,e.background=new l(12574964),this.hemi=new a(10934015,7307352,1.1),e.add(this.hemi),this.amb=new u(13161704,.22),e.add(this.amb),this.sun=new n(16773330,2.1),this.sun.castShadow=!0;let p=f.shadowSize;this.sun.shadow.mapSize.set(p,p);let m=f.shadowExtent,h=this.sun.shadow.camera;h.left=-m,h.right=m,h.top=m,h.bottom=-m,h.near=1,h.far=140,this.sun.shadow.bias=-4e-4,this.sun.shadow.normalBias=.04,this.shadowExtent=m,e.add(this.sun),e.add(this.sun.target),this.torchLights=[];for(let t=0;t<3;t++){let t=new c(16754768,0,9,1.6);e.add(t),this.torchLights.push(t)}let g=new i(300,32,16);this.skyMat=new d({side:1,depthWrite:!1,fog:!1,uniforms:{uTop:{value:new l},uHor:{value:new l},uSun:{value:new o(0,1,0)},uMoon:{value:new o(0,-1,0)},uSunCol:{value:new l},uNight:{value:0},uTime:{value:0}},vertexShader:`varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,fragmentShader:`
        #include <common>
        uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uSun; uniform vec3 uMoon; uniform vec3 uSunCol; uniform float uNight; uniform float uTime;
        varying vec3 vDir;
        float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float square(vec3 d, vec3 c, float size){
          if (dot(d, c) < 0.0) return 0.0;
          vec3 r = normalize(cross(vec3(0.0,1.0,0.0), c));
          vec3 u = cross(c, r);
          vec2 p = vec2(dot(d, r), dot(d, u));
          p = floor(p * 90.0) / 90.0;
          return step(abs(p.x), size) * step(abs(p.y), size);
        }
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          vec3 col = mix(uHor, uTop, pow(max(h, 0.0), 0.55));
          float glow = pow(max(dot(d, uSun), 0.0), 18.0);
          col += uSunCol * glow * 0.32 * (1.0 - uNight);
          float below = smoothstep(0.0, -0.25, d.y);
          col = mix(col, uHor * 0.9, below);
          float hz = smoothstep(0.34, 0.02, abs(d.y - 0.12)) * step(d.y, 0.42);
          float cx = d.x * 2.4 + d.z * 1.1 + uTime * 0.008;
          float cz = d.z * 2.1 - d.x * 0.7 + uTime * 0.005;
          float puffs = 0.0;
          puffs += smoothstep(0.62, 0.18, length(vec2(fract(cx) - 0.5, fract(cz * 0.7) - 0.45)));
          puffs += 0.7 * smoothstep(0.55, 0.16, length(vec2(fract(cx * 0.6 + 0.2) - 0.5, fract(cz * 0.85 + 0.35) - 0.5)));
          puffs += 0.55 * smoothstep(0.48, 0.14, length(vec2(fract(cx * 1.3 + 0.55) - 0.48, fract(cz * 0.5 + 0.1) - 0.5)));
          col = mix(col, vec3(0.56, 0.60, 0.68), clamp(puffs * hz * 0.82, 0.0, 0.78) * (1.0 - uNight * 0.6));
          vec3 sd = floor(d * 120.0);
          float star = step(0.9965, h31(sd)) * smoothstep(0.1, 0.5, d.y) * uNight;
          star *= 0.6 + 0.4 * sin(uTime * 2.0 + h31(sd + 3.0) * 20.0);
          col += vec3(star);
          float sunD = square(d, uSun, 0.035) * (1.0 - uNight * 0.9);
          col = mix(col, vec3(1.0, 0.97, 0.82), sunD);
          float moonD = square(d, uMoon, 0.03) * uNight;
          col = mix(col, vec3(0.88, 0.92, 1.0), moonD);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}),this.skyMesh=new s(g,this.skyMat),this.skyMesh.frustumCulled=!1,this.skyMesh.renderOrder=-10,e.add(this.skyMesh),this.clouds=new r,this.clouds.visible=!1,this.cloudShadows=null,this.cloudSpan=260,this.tmpA=new l,this.tmpB=new l,this.state={}}setHour(e){this.hour=(e%24+24)%24}sample(){let e=this.hour,t=0;for(;t<v.length-2&&v[t+1].h<=e;)t++;let n=v[t],r=v[t+1],i=h((e-n.h)/(r.h-n.h),0,1),a=e=>new l().copy(n[e]).lerp(r[e],i);return{top:a(`top`),hor:a(`hor`),fog:a(`fog`),sun:a(`sun`),hs:a(`hs`),hg:a(`hg`),si:p(n.si,r.si,i),hi:p(n.hi,r.hi,i)}}update(e,t,n,r){let i=this.sample(),a=this.hour,s=h(f(18.6,20.6,a)+1-f(4.6,6.6,a),0,1);this.night=s;let c=(a-6)/12*Math.PI,l=new o(Math.cos(c)*.9,Math.sin(c),.42).normalize(),u=l.clone().multiplyScalar(-1),d=l.y>-.05?l.clone():u.clone();d.y<.2&&(d.y=.2+(.2-d.y)*0,d.normalize()),this.sun.color.copy(i.sun),this.sun.intensity=i.si;let p=2*this.shadowExtent/this.sun.shadow.mapSize.x,m=Math.round(n.x/p)*p,_=Math.round(n.y/p)*p,v=Math.round(n.z/p)*p;this.sun.target.position.set(m,_,v),this.sun.position.set(m+d.x*60,_+d.y*60,v+d.z*60),this.hemi.color.copy(i.hs),this.hemi.groundColor.copy(i.hg),this.hemi.intensity=i.hi,this.amb&&(this.amb.intensity=.16+(1-s)*.1),this.fog.color.copy(i.fog);let D=this.chill||0;D>.01&&(this.fog.color.lerp(y,D*.5*(1-s*.7)),this.hemi.color.lerp(b,D*.35),this.sun.color.lerp(x,D*.3),this.sun.intensity*=1-D*.08);let O=this.ember||0;if(O>.01&&(this.fog.color.lerp(S,O*.9*(1-s*.4)),this.hemi.color.lerp(C,O*.4),this.sun.color.lerp(w,O*.4),this.sun.intensity*=1-O*.22),this.scene.background.copy(this.fog.color),this.indoors)this.fog.color.setHex(1445919),this.scene.background.setHex(1051670),this.fog.near=18,this.fog.far=72,this.sun.intensity*=.22,this.hemi.intensity*=.5,this.skyMesh.visible=!1,this.clouds.visible=!1,g.uCloudAmt.value=0;else{let e=this.quality&&this.quality.viewFar||150;this.fog.near=34-D*8-O*8,this.fog.far=e-D*28-O*22,this.camp&&(this.fog.near=18,this.fog.far=86,this.hemi.intensity*=1.12,this.sun.intensity*=1.08),this.skyMesh.visible=!0,this.clouds.visible=!1}let k=this.skyMat.uniforms;k.uTop.value.copy(i.top),k.uHor.value.copy(i.hor),O>.01&&(k.uTop.value.lerp(T,O*.8),k.uHor.value.lerp(E,O*.7)),k.uSun.value.copy(l),k.uMoon.value.copy(u),k.uSunCol.value.copy(i.sun),k.uNight.value=s,k.uTime.value=t,this.skyMesh.position.copy(r.position),g.uCloudTime.value=t,this.cloudShadowStrong?(g.uCloudAmt.value=1,g.uCloudDark.value=.25,g.uCloudForce.value=1):this.indoors?(g.uCloudDark.value=.58,g.uCloudForce.value=0):(g.uCloudAmt.value=(1-s)*1+s*.22,g.uCloudDark.value=.58,g.uCloudForce.value=0),this.state={night:s,sunDir:l,lightDir:d,...i}}assignTorchLights(e,t,n){let r=[];for(let i of e){let e=(i.x-t)**2+(i.z-n)**2;e<400&&r.push({sp:i,d:e})}r.sort((e,t)=>e.d-t.d);for(let e=0;e<this.torchLights.length;e++){let t=this.torchLights[e],n=r[e];n?(t.position.set(n.sp.x,n.sp.y+.2,n.sp.z),t.color.set(n.sp.color),t.intensity=(this.indoors?4.4:.35+this.night*5)*(.92+Math.sin(performance.now()*.013+e*3)*.08)):t.intensity=0}}};export{_ as n,D as t};