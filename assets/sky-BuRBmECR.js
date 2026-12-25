import{n as e}from"./base-4tVxZq34.js";import{i as t}from"./waterDetail-DuG6oDjK.js";import{$n as n,Bt as r,Cn as i,Dt as a,Ft as o,Hn as s,I as c,Q as l,Rn as u,Rt as d,U as f,in as p,lt as m,q as h,tt as g,yt as _}from"./relax-DSiUhrJ6.js";var v=e({GeometryBatch:()=>f,Sky:()=>k}),y=[{h:0,top:461604,hor:1450058,fog:1186362,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1},{h:5,top:1844562,hor:5917310,fog:4867696,sun:11571392,si:.52,hs:4868746,hg:2762304,hi:.8,exp:1},{h:6.5,top:4875432,hor:16754810,fog:14723224,sun:16756856,si:1.25,hs:10137824,hg:6969944,hi:.92,exp:1},{h:8.5,top:4690908,hor:11853046,fog:12376298,sun:16773330,si:1.95,hs:10932991,hg:7109208,hi:1.05,exp:1},{h:12,top:3836120,hor:11130612,fog:11588328,sun:16775142,si:2.15,hs:10934015,hg:7307352,hi:1.12,exp:1},{h:16.5,top:5214164,hor:15129798,fog:14472900,sun:16769194,si:1.95,hs:10668276,hg:8024144,hi:1.05,exp:1},{h:18.7,top:5923504,hor:16751208,fog:14192768,sun:16747088,si:1.25,hs:10129616,hg:5917264,hi:.92,exp:1},{h:20.3,top:1844312,hor:5917320,fog:3816048,sun:8425727,si:.6,hs:4871336,hg:2762824,hi:.82,exp:1},{h:22,top:659504,hor:1712720,fog:1383744,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1},{h:24,top:461604,hor:1450058,fog:1186362,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1}],b=new _(13886190),x=new _(8828124),S=new _(12113138),C=new _(15003647),w=new _(4532774),T=new _(13666922),E=new _(16751722),D=new _(2890268),O=new _(8010280);y.forEach(e=>{for(let t of[`top`,`hor`,`fog`,`sun`,`hs`,`hg`])e[t]=new _(e[t])});var k=class{constructor(e,t){this.scene=e,this.hour=10.2,this.quality=t,this.night=0,this.camp=!1,this.fog=new o(12574964,34,150),e.fog=this.fog,e.background=new _(12574964),this.hemi=new r(10934015,7307352,1.1),e.add(this.hemi),this.amb=new m(13161704,.22),e.add(this.amb),this.sun=new a(16773330,2.1),this.sun.castShadow=!0;let c=t.shadowSize;this.sun.shadow.mapSize.set(c,c);let l=t.shadowExtent,f=this.sun.shadow.camera;f.left=-l,f.right=l,f.top=l,f.bottom=-l,f.near=1,f.far=140,this.sun.shadow.bias=-4e-4,this.sun.shadow.normalBias=.04,this.shadowExtent=l,e.add(this.sun),e.add(this.sun.target),this.torchLights=[];for(let t=0;t<3;t++){let t=new i(16754768,0,9,1.6);e.add(t),this.torchLights.push(t)}let h=new s(300,32,16);this.skyMat=new u({side:1,depthWrite:!1,fog:!1,toneMapped:!1,uniforms:{uTop:{value:new _},uHor:{value:new _},uFog:{value:new _},uGloom:{value:0},uSun:{value:new n(0,1,0)},uMoon:{value:new n(0,-1,0)},uSunCol:{value:new _},uNight:{value:0},uTime:{value:0}},vertexShader:`varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,fragmentShader:`
        #include <common>
        uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uFog; uniform vec3 uSun; uniform vec3 uMoon; uniform vec3 uSunCol; uniform float uNight; uniform float uTime; uniform float uGloom;
        varying vec3 vDir;
        float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float h13(vec3 p){ vec3 q = fract(p * .1031); q += dot(q, q.zyx + 31.32); return fract((q.x + q.y) * q.z); }
        float vn(vec3 p){
          vec3 i = floor(p);
          vec3 f = fract(p);
          f = f*f*(3.0-2.0*f);
          vec4 a = vec4(h13(i), h13(i+vec3(1,0,0)), h13(i+vec3(0,1,0)), h13(i+vec3(1,1,0)));
          vec4 b = vec4(h13(i+vec3(0,0,1)), h13(i+vec3(1,0,1)), h13(i+vec3(0,1,1)), h13(i+vec3(1,1,1)));
          vec4 c = mix(a, b, f.z);
          vec2 e = mix(c.xz, c.yw, f.x);
          return mix(e.x, e.y, f.y);
        }
        // Heaped cloud: a broad bank with smaller billows on it.
        float heap(vec3 p){ return vn(p*.8 + 7.0)*.46 + vn(p*1.9 + 13.0)*.30 + vn(p*4.6 + 29.0)*.24; }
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
          vec3 col = mix(uHor, uTop, smoothstep(0.02, 0.72, h) * .55 + .45 * pow(max(h, 0.0), 0.55));
          float toward = max(dot(d, uSun), 0.0);
          float glow = pow(max(toward, 0.0), 26.0) * .34 + pow(max(toward, 0.0), 5.0) * .10;
          col += uSunCol * glow * (1.0 - uNight) * (1.0 - .6*uGloom);
          vec3 sd = floor(d * 120.0);
          float star = step(0.9965, h31(sd)) * smoothstep(0.1, 0.5, d.y) * uNight;
          star *= 0.6 + 0.4 * sin(uTime * 2.0 + h31(sd + 3.0) * 20.0);
          col += vec3(star);
          float sunD = square(d, uSun, 0.035) * (1.0 - uNight * 0.9);
          col = mix(col, vec3(1.0, 0.97, 0.82), sunD);
          float moonD = square(d, uMoon, 0.03) * uNight;
          col = mix(col, vec3(0.88, 0.92, 1.0), moonD);
          // Clouds in blocks, like everything else, wider than they are tall and lit from the sun's side.
          float hz = smoothstep(.05, .2, d.y) * (1.0 - .55*smoothstep(.5, .95, d.y));
          if (hz > 0.0) {
            vec3 cp = (floor(d*64.0) + .5) / 64.0 * vec3(3.4, 8.2, 3.4) + uTime*vec3(.0062, 0.0, .0038);
            float n = heap(cp);
            float shade = heap(cp + (uSun + vec3(0.0,.7,0.0)) * vec3(.13,.32,.13));
            float puffs = smoothstep(.535, .575, n)*.68 + smoothstep(.575, .65, n)*.3;
            vec3 lit = mix(vec3(.93,.96,1.0), vec3(1.0,.985,.95), clamp(uSun.y*2.0,0.0,1.0));
            lit = mix(lit * mix(vec3(1.0), uSunCol, .45*(1.0 - clamp(uSun.y*1.6,0.0,1.0))), uHor*1.35 + vec3(.012,.016,.03), uNight);
            vec3 dim = mix(lit * mix(vec3(.72,.79,.88), uFog/max(max(uFog.r,uFog.g),max(uFog.b,.05)), .25), uHor*.95, uNight);
            vec3 cloud = mix(lit, dim, smoothstep(-.10, .10, shade - n));
            cloud = mix(cloud, uFog*1.2, uGloom*.92);
            col = mix(col, cloud, clamp(puffs * hz, 0.0, .96));
          }
          // The foot of the sky is the haze the land fades into, so hills dissolve instead of standing out of it.
          float haze = 1.0 - smoothstep(-.01, .17, d.y);
          col = mix(col, uFog, haze*haze*(3.0-2.0*haze));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`}),this.skyMesh=new p(h,this.skyMat),this.skyMesh.frustumCulled=!1,this.skyMesh.renderOrder=-10,e.add(this.skyMesh),this.clouds=new d,this.clouds.visible=!1,this.cloudShadows=null,this.cloudSpan=260,this.tmpA=new _,this.tmpB=new _,this.state={}}setHour(e){this.hour=(e%24+24)%24}sample(){let e=this.hour,t=0;for(;t<y.length-2&&y[t+1].h<=e;)t++;let n=y[t],r=y[t+1],i=h((e-n.h)/(r.h-n.h),0,1),a=e=>new _().copy(n[e]).lerp(r[e],i);return{top:a(`top`),hor:a(`hor`),fog:a(`fog`),sun:a(`sun`),hs:a(`hs`),hg:a(`hg`),si:l(n.si,r.si,i),hi:l(n.hi,r.hi,i)}}update(e,r,i,a){let o=this.sample(),s=this.hour,l=h(g(18.6,20.6,s)+1-g(4.6,6.6,s),0,1);this.night=l;let u=(s-6)/12*Math.PI,d=new n(Math.cos(u)*.9,Math.sin(u),.42).normalize(),f=d.clone().multiplyScalar(-1),p=d.y>-.05?d.clone():f.clone();p.y<.2&&(p.y=.2+(.2-p.y)*0,p.normalize()),this.sun.color.copy(o.sun),this.sun.intensity=o.si;let m=2*this.shadowExtent/this.sun.shadow.mapSize.x,_=Math.round(i.x/m)*m,v=Math.round(i.y/m)*m,y=Math.round(i.z/m)*m;this.sun.target.position.set(_,v,y),this.sun.position.set(_+p.x*60,v+p.y*60,y+p.z*60),this.hemi.color.copy(o.hs),this.hemi.groundColor.copy(o.hg),this.hemi.intensity=o.hi,this.amb&&(this.amb.intensity=.16+(1-l)*.1),this.fog.color.copy(o.fog);let k=this.chill||0;k>.01&&(this.fog.color.lerp(b,k*.5*(1-l*.7)),this.hemi.color.lerp(S,k*.35),this.sun.color.lerp(C,k*.3),this.sun.intensity*=1-k*.08);let A=this.ember||0;if(A>.01&&(this.fog.color.lerp(w,A*.9*(1-l*.4)),this.hemi.color.lerp(T,A*.4),this.sun.color.lerp(E,A*.4),this.sun.intensity*=1-A*.22),this.scene.background.copy(this.fog.color),this.indoors){this.fog.color.setHex(1445919),this.scene.background.setHex(1051670),this.fog.near=18,this.fog.far=72,this.sun.intensity*=.22,this.hemi.intensity*=.5;let e=this.denMood;this.denMood=null,e&&(this.fog.color.setHex(e.fog),this.scene.background.setHex(e.bg),this.fog.near=e.near,this.fog.far=e.far,this.hemi.color.setHex(e.sky),this.hemi.groundColor.setHex(e.ground),this.hemi.intensity=e.hemi,this.sun.color.setHex(e.sun),this.sun.intensity=e.sunI,e.dir&&this.sun.position.set(e.dir[0],e.dir[1],e.dir[2]).normalize().multiplyScalar(60).add(this.sun.target.position)),this.skyMesh.visible=!1,this.clouds.visible=!1,c.uCloudAmt.value=0}else{let e=this.quality&&this.quality.viewFar||150;this.fog.near=34-k*8-A*8,this.fog.far=e-k*28-A*22,this.camp&&(this.fog.near=18,this.fog.far=86,this.hemi.intensity*=1.12,this.sun.intensity*=1.08),this.skyMesh.visible=!0,this.clouds.visible=!1}let j=this.skyMat.uniforms;j.uTop.value.copy(o.top),j.uHor.value.copy(o.hor),j.uFog.value.copy(this.fog.color),j.uGloom.value=A,k>.01&&j.uTop.value.lerp(x,k*.45*(1-l)),A>.01&&(j.uTop.value.lerp(D,A*.8),j.uHor.value.lerp(O,A*.7)),t.uWaterSun.value.copy(p),t.uWaterNight.value=l,t.uWaterHorizon.value.copy(j.uHor.value),j.uSun.value.copy(d),j.uMoon.value.copy(f),j.uSunCol.value.copy(o.sun),j.uNight.value=l,j.uTime.value=r,this.skyMesh.position.copy(a.position),c.uCloudTime.value=r,this.cloudShadowStrong?(c.uCloudAmt.value=1,c.uCloudDark.value=.25,c.uCloudForce.value=1):this.indoors?(c.uCloudDark.value=.58,c.uCloudForce.value=0):(c.uCloudAmt.value=(1-l)*1+l*.22,c.uCloudDark.value=.58,c.uCloudForce.value=0),this.state={night:l,sunDir:d,lightDir:p,...o}}assignTorchLights(e,t,n){let r=[];for(let i of e){let e=(i.x-t)**2+(i.z-n)**2;e<400&&r.push({sp:i,d:e})}r.sort((e,t)=>e.d-t.d);for(let e=0;e<this.torchLights.length;e++){let t=this.torchLights[e],n=r[e];n?(t.position.set(n.sp.x,n.sp.y+.2,n.sp.z),t.color.set(n.sp.color),t.intensity=(this.indoors?4.4:.35+this.night*5)*(.92+Math.sin(performance.now()*.013+e*3)*.08)):t.intensity=0}}};export{v as n,k as t};