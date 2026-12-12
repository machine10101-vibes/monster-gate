import{n as e}from"./rolldown-runtime-4tVxZq34.js";import{$ as t,D as n,Dn as r,Et as i,G as a,H as o,L as s,N as c,St as l,_n as u,ct as d,ht as f,pn as p,tn as m,wt as h,zt as g}from"./terrain--e5ddgxK.js";var _=e({GeometryBatch:()=>c,Sky:()=>D}),v=[{h:0,top:461604,hor:1450058,fog:1186362,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1},{h:5,top:1844562,hor:5917310,fog:4867696,sun:11571392,si:.52,hs:4868746,hg:2762304,hi:.8,exp:1},{h:6.5,top:4875432,hor:16754810,fog:14723224,sun:16756856,si:1.25,hs:10137824,hg:6969944,hi:.92,exp:1},{h:8.5,top:4168944,hor:12575999,fog:13034228,sun:16773330,si:1.95,hs:10932991,hg:7109208,hi:1.05,exp:1},{h:12,top:3116784,hor:11854591,fog:12574964,sun:16775142,si:2.15,hs:10934015,hg:7307352,hi:1.12,exp:1},{h:16.5,top:4888296,hor:16771272,fog:15129796,sun:16769194,si:1.95,hs:10668276,hg:8024144,hi:1.05,exp:1},{h:18.7,top:5923504,hor:16751208,fog:14192768,sun:16747088,si:1.25,hs:10129616,hg:5917264,hi:.92,exp:1},{h:20.3,top:1844312,hor:5917320,fog:3816048,sun:8425727,si:.6,hs:4871336,hg:2762824,hi:.82,exp:1},{h:22,top:659504,hor:1712720,fog:1383744,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1},{h:24,top:461604,hor:1450058,fog:1186362,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1}],y=new d(14478326),b=new d(12113138),x=new d(15003647),S=new d(4532774),C=new d(13666922),w=new d(16751722),T=new d(2890268),E=new d(8010280);v.forEach(e=>{for(let t of[`top`,`hor`,`fog`,`sun`,`hs`,`hg`])e[t]=new d(e[t])});var D=class{constructor(e,n){this.scene=e,this.hour=10.2,this.quality=n,this.night=0,this.camp=!1,this.fog=new l(12574964,34,150),e.fog=this.fog,e.background=new d(12574964),this.hemi=new i(10934015,7307352,1.1),e.add(this.hemi),this.amb=new t(13161704,.22),e.add(this.amb),this.sun=new f(16773330,2.1),this.sun.castShadow=!0;let a=n.shadowSize;this.sun.shadow.mapSize.set(a,a);let o=n.shadowExtent,s=this.sun.shadow.camera;s.left=-o,s.right=o,s.top=o,s.bottom=-o,s.near=1,s.far=140,this.sun.shadow.bias=-4e-4,this.sun.shadow.normalBias=.04,this.shadowExtent=o,e.add(this.sun),e.add(this.sun.target),this.torchLights=[];for(let t=0;t<3;t++){let t=new m(16754768,0,9,1.6);e.add(t),this.torchLights.push(t)}let c=new u(300,32,16);this.skyMat=new p({side:1,depthWrite:!1,fog:!1,uniforms:{uTop:{value:new d},uHor:{value:new d},uSun:{value:new r(0,1,0)},uMoon:{value:new r(0,-1,0)},uSunCol:{value:new d},uNight:{value:0},uTime:{value:0}},vertexShader:`varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,fragmentShader:`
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
        }`}),this.skyMesh=new g(c,this.skyMat),this.skyMesh.frustumCulled=!1,this.skyMesh.renderOrder=-10,e.add(this.skyMesh),this.clouds=new h,this.clouds.visible=!1,this.cloudShadows=null,this.cloudSpan=260,this.tmpA=new d,this.tmpB=new d,this.state={}}setHour(e){this.hour=(e%24+24)%24}sample(){let e=this.hour,t=0;for(;t<v.length-2&&v[t+1].h<=e;)t++;let n=v[t],r=v[t+1],i=s((e-n.h)/(r.h-n.h),0,1),a=e=>new d().copy(n[e]).lerp(r[e],i);return{top:a(`top`),hor:a(`hor`),fog:a(`fog`),sun:a(`sun`),hs:a(`hs`),hg:a(`hg`),si:o(n.si,r.si,i),hi:o(n.hi,r.hi,i)}}update(e,t,i,o){let c=this.sample(),l=this.hour,u=s(a(18.6,20.6,l)+1-a(4.6,6.6,l),0,1);this.night=u;let d=(l-6)/12*Math.PI,f=new r(Math.cos(d)*.9,Math.sin(d),.42).normalize(),p=f.clone().multiplyScalar(-1),m=f.y>-.05?f.clone():p.clone();m.y<.2&&(m.y=.2+(.2-m.y)*0,m.normalize()),this.sun.color.copy(c.sun),this.sun.intensity=c.si;let h=2*this.shadowExtent/this.sun.shadow.mapSize.x,g=Math.round(i.x/h)*h,_=Math.round(i.y/h)*h,v=Math.round(i.z/h)*h;this.sun.target.position.set(g,_,v),this.sun.position.set(g+m.x*60,_+m.y*60,v+m.z*60),this.hemi.color.copy(c.hs),this.hemi.groundColor.copy(c.hg),this.hemi.intensity=c.hi,this.amb&&(this.amb.intensity=.16+(1-u)*.1),this.fog.color.copy(c.fog);let D=this.chill||0;D>.01&&(this.fog.color.lerp(y,D*.5*(1-u*.7)),this.hemi.color.lerp(b,D*.35),this.sun.color.lerp(x,D*.3),this.sun.intensity*=1-D*.08);let O=this.ember||0;if(O>.01&&(this.fog.color.lerp(S,O*.9*(1-u*.4)),this.hemi.color.lerp(C,O*.4),this.sun.color.lerp(w,O*.4),this.sun.intensity*=1-O*.22),this.scene.background.copy(this.fog.color),this.indoors)this.fog.color.setHex(1445919),this.scene.background.setHex(1051670),this.fog.near=18,this.fog.far=72,this.sun.intensity*=.22,this.hemi.intensity*=.5,this.skyMesh.visible=!1,this.clouds.visible=!1,n.uCloudAmt.value=0;else{let e=this.quality&&this.quality.viewFar||150;this.fog.near=34-D*8-O*8,this.fog.far=e-D*28-O*22,this.camp&&(this.fog.near=18,this.fog.far=86,this.hemi.intensity*=1.12,this.sun.intensity*=1.08),this.skyMesh.visible=!0,this.clouds.visible=!1}let k=this.skyMat.uniforms;k.uTop.value.copy(c.top),k.uHor.value.copy(c.hor),O>.01&&(k.uTop.value.lerp(T,O*.8),k.uHor.value.lerp(E,O*.7)),k.uSun.value.copy(f),k.uMoon.value.copy(p),k.uSunCol.value.copy(c.sun),k.uNight.value=u,k.uTime.value=t,this.skyMesh.position.copy(o.position),n.uCloudTime.value=t,this.cloudShadowStrong?(n.uCloudAmt.value=1,n.uCloudDark.value=.25,n.uCloudForce.value=1):this.indoors?(n.uCloudDark.value=.58,n.uCloudForce.value=0):(n.uCloudAmt.value=(1-u)*1+u*.22,n.uCloudDark.value=.58,n.uCloudForce.value=0),this.state={night:u,sunDir:f,lightDir:m,...c}}assignTorchLights(e,t,n){let r=[];for(let i of e){let e=(i.x-t)**2+(i.z-n)**2;e<400&&r.push({sp:i,d:e})}r.sort((e,t)=>e.d-t.d);for(let e=0;e<this.torchLights.length;e++){let t=this.torchLights[e],n=r[e];n?(t.position.set(n.sp.x,n.sp.y+.2,n.sp.z),t.color.set(n.sp.color),t.intensity=(this.indoors?4.4:.35+this.night*5)*(.92+Math.sin(performance.now()*.013+e*3)*.08)):t.intensity=0}}};export{_ as n,D as t};