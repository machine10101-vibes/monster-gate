import{n as e}from"./base-4tVxZq34.js";import{c as t}from"./waterDetail-Bz1M39hj.js";import{n}from"./lamps-DOGad7jq.js";import{$t as r,Bt as i,Jt as a,K as o,P as s,Qn as c,Rt as l,Vn as u,Zt as d,_n as f,dn as p,et as m,it as h,kt as g,mr as _,pr as v,qn as y,rr as b,rt as x,yt as S,z as C}from"./relax-BLE879pb.js";import{t as w}from"./worldClock-CrwkNC0c.js";var T=e({GeometryBatch:()=>o,Sky:()=>B,cloudPlan:()=>L}),E=[{h:0,top:461604,hor:1450058,fog:1186362,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1},{h:5,top:1844562,hor:5917310,fog:4867696,sun:11571392,si:.52,hs:4868746,hg:2762304,hi:.8,exp:1},{h:6.5,top:4875432,hor:16754810,fog:14723224,sun:16756856,si:1.25,hs:10137824,hg:6969944,hi:.92,exp:1},{h:8.5,top:4690908,hor:11853046,fog:12376298,sun:16773330,si:1.95,hs:10932991,hg:7109208,hi:1.05,exp:1},{h:12,top:3836120,hor:11130612,fog:11588328,sun:16775142,si:2.15,hs:10934015,hg:7307352,hi:1.12,exp:1},{h:16.5,top:5214164,hor:15129798,fog:14472900,sun:16769194,si:1.95,hs:10668276,hg:8024144,hi:1.05,exp:1},{h:18.7,top:5923504,hor:16751208,fog:14192768,sun:16747088,si:1.25,hs:10129616,hg:5917264,hi:.92,exp:1},{h:20.3,top:1844312,hor:5917320,fog:3816048,sun:8425727,si:.6,hs:4871336,hg:2762824,hi:.82,exp:1},{h:22,top:659504,hor:1712720,fog:1383744,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1},{h:24,top:461604,hor:1450058,fog:1186362,sun:8361471,si:.48,hs:2899078,hg:1448504,hi:.82,exp:1}],D=new g(13886190),O=new g(8828124),k=new g(12113138),A=new g(15003647),j=new g(4532774),M=new g(13666922),N=new g(16751722),P=new g(2890268),F=new g(8010280);E.forEach(e=>{for(let t of[`top`,`hor`,`fog`,`sun`,`hs`,`hg`])e[t]=new g(e[t])});var I=null;function L(){return I||(I=new l(new Uint8Array(262144),256,256,u),I.wrapS=I.wrapT=y,I.magFilter=I.minFilter=p,s({kind:`clouds`},e=>{I.image.data.set(e),I.needsUpdate=!0}),I)}var R=[512/w,256/w],z=e=>(e?.viewFar??150)<110?22:34,B=class{constructor(e,t){this.scene=e,this.hour=10.2,this.quality=t,this.night=0,this.camp=!1,this.fog=new a(12574964,34,150),e.fog=this.fog,e.background=new g(12574964),this.hemi=new r(10934015,7307352,1.1),e.add(this.hemi),this.amb=new S(13161704,.22),e.add(this.amb),this.sun=new i(16773330,2.1),this.sun.castShadow=!0;let o=t.shadowSize;this.sun.shadow.mapSize.set(o,o);let s=t.shadowExtent,l=this.sun.shadow.camera;l.left=-s,l.right=s,l.top=s,l.bottom=-s,l.near=1,l.far=140,this.sun.shadow.bias=-4e-4,this.sun.shadow.normalBias=.04,this.shadowExtent=s,e.add(this.sun),e.add(this.sun.target),this.torchLights=[];for(let t=0;t<3;t++){let t=n(16754768,0,9,1.6);e.add(t),this.torchLights.push(t)}let u=new b(300,32,16);this.skyMat=new c({side:1,depthWrite:!1,fog:!1,toneMapped:!1,defines:{CLOUD_STEPS:z(t)},uniforms:{uTop:{value:new g},uHor:{value:new g},uFog:{value:new g},uGloom:{value:0},uSun:{value:new _(0,1,0)},uMoon:{value:new _(0,-1,0)},uSunCol:{value:new g},uNight:{value:0},uTime:{value:0},uClouds:{value:L()},uDrift:{value:new v}},vertexShader:`varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }`,fragmentShader:`
        #include <common>
        uniform vec3 uTop; uniform vec3 uHor; uniform vec3 uFog; uniform vec3 uSun; uniform vec3 uMoon; uniform vec3 uSunCol; uniform float uNight; uniform float uTime; uniform float uGloom;
        uniform sampler2D uClouds;
        uniform vec2 uDrift;
        varying vec3 vDir;
        float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        // The sky is laid out in small squares, like everything else, on the six faces of a cube round the hunter.
        vec3 faceOf(vec3 d){
          vec3 a = abs(d);
          if (a.y >= a.x && a.y >= a.z) return vec3(d.xz / a.y, d.y > 0.0 ? 1.0 : 2.0);
          if (a.x >= a.z) return vec3(d.zy / a.x, d.x > 0.0 ? 3.0 : 4.0);
          return vec3(d.xy / a.z, d.z > 0.0 ? 5.0 : 6.0);
        }
        // Where d lies on a disc drawn round c: -1..1 across it, in n squares.
        vec2 onDisc(vec3 d, vec3 c, float size, float n){
          vec3 r = normalize(cross(vec3(0.0,1.0,0.0), c));
          vec3 u = cross(c, r);
          vec2 p = vec2(dot(d, r), dot(d, u)) / size;
          return (floor(p * n * .5) + .5) / (n * .5);
        }
        // A disc in squares: 1 inside.
        float disc(vec2 p){ return step(dot(p, p), 1.0); }
        // One sheet of stars: cells to a face, how rare a star is, and how big.
        vec3 stars(vec3 f, float cells, float rare, float size){
          vec2 q = f.xy * cells;
          vec2 c = floor(q);
          float h = h12(c + f.z * 71.0);
          if (h < rare) return vec3(0.0);
          float k = h12(c.yx + f.z * 37.0 + 9.0);
          vec2 o = abs(fract(q) - (.3 + .4*vec2(k, h12(c + 5.0))));
          float glow = step(max(o.x, o.y), size) + .3*step(min(o.x, o.y), size*.45)*step(max(o.x, o.y), size*2.6);
          vec3 hue = k < .3 ? vec3(1.0,.86,.72) : k < .62 ? vec3(.80,.87,1.0) : vec3(1.0,.98,.94);
          return hue * min(glow, 1.0) * (.45 + .55*k) * (.72 + .28*sin(uTime*(1.1 + 2.2*k) + h*900.0));
        }
        // The heaped clouds are real blocks standing on a floor one unit up: a ray climbs from cell to cell of
        // their plan until it runs into one. Gives (height above the floor, thickness there, which face, reach).
        vec4 heaps(vec3 d, vec2 at, vec2 k){
          float s = 0.0;
          float face = 3.0;
          vec2 dirn = step(0.0, k);
          for (int i = 0; i < CLOUD_STEPS; i++) {
            vec2 c = floor(at + k*s + (dirn - .5)*.002);
            vec4 q = texelFetch(uClouds, ivec2(mod(c, 256.0)), 0) * 255.0;
            float clearBy = max(q.b, 1.0);
            vec2 wall = mix(c - clearBy + 1.0, c + clearBy, dirn);
            vec2 reach = (wall - at) / k;
            float next = min(reach.x, reach.y);
            if (q.r > .5 && next > q.g && s < q.r) {
              if (s < q.g) return vec4(q.g, q.r - q.g, 3.0, 1.0);
              return vec4(s, q.r - q.g, face, 1.0);
            }
            face = reach.x < reach.y ? 1.0 : 2.0;
            s = max(next, s + .001);
            if (s > 16.0) break;
          }
          return vec4(0.0);
        }
        void main(){
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          float day = 1.0 - uNight;
          vec3 col = mix(uHor, uTop, smoothstep(0.02, 0.72, h) * .55 + .45 * pow(max(h, 0.0), 0.55));
          float toward = max(dot(d, uSun), 0.0);
          // Low sun: the glow gathers on its own side of the sky and the far side goes to violet.
          float low = (1.0 - smoothstep(.05, .55, abs(uSun.y))) * day;
          vec2 az = normalize(d.xz + 1e-4);
          float side = dot(az, normalize(uSun.xz + 1e-4))*.5 + .5;
          col = mix(col, col*vec3(.80,.80,1.08), low*(1.0 - side)*.8);
          col += uSunCol * low * side*side * exp(-h*4.2) * .34;
          col += uSunCol * (pow(max(toward, 0.0), 26.0)*.34 + pow(max(toward, 0.0), 5.0)*.10 + pow(max(toward, 0.0), 240.0)*.35) * day * (1.0 - .6*uGloom);
          vec3 f = faceOf(d);
          if (uNight > .01 && d.y > 0.0) {
            // The river of stars, across the sky from one side to the other.
            float band = dot(d, vec3(.52,.36,-.775));
            vec2 bq = f.xy*110.0;
            float dust = texture2D(uClouds, d.xz/(d.y + .6)*.55 + .2).a;
            float milk = exp(-band*band*22.0) * (.80 + .20*h12(floor(bq) + f.z*13.0)) * (1.0 - .75*dust);
            float up = smoothstep(.06, .4, d.y) * uNight * (1.0 - uGloom);
            col += vec3(.115,.125,.21) * milk * up;
            col += (stars(f, 34.0, .94, .036) + stars(f + 11.0, 74.0, .955 - .05*milk, .10)*.62 + stars(f + 23.0, 120.0, .965 - .16*milk, .19)*.34) * up;
          }
          vec2 sq = onDisc(d, uSun, .043, 14.0);
          if (dot(d, uSun) > 0.0) {
            float r = length(sq);
            col += uSunCol * (.5*(1.0 - smoothstep(1.0, 2.3, r)) + .16*(1.0 - smoothstep(1.0, 4.6, r))) * day * (1.0 - disc(sq));
            col = mix(col, mix(vec3(1.0,.985,.9), vec3(1.0,.9,.68), smoothstep(.35, 1.0, r)), disc(sq) * (1.0 - uNight*.9));
          } else if (uNight > .01) {
            vec2 mq = onDisc(d, uMoon, .046, 22.0);
            float r = length(mq);
            float seas = (1.0 - smoothstep(.2, .55, length(mq-vec2(-.28,.3)))) + (1.0 - smoothstep(.16, .42, length(mq-vec2(.2,.42))))*.8 + (1.0 - smoothstep(.2, .5, length(mq-vec2(-.36,-.3))))*.7;
            float pits = step(length(mq-vec2(.42,-.42)),.17) + step(length(mq-vec2(.02,-.68)),.12) + step(length(mq-vec2(.62,.1)),.1);
            float limb = .80 + .2*dot(normalize(vec3(mq, sqrt(max(.02, 1.0-r*r)))), normalize(vec3(-.5,.55,.68)));
            vec3 moon = mix(vec3(.93,.95,1.0), vec3(.62,.68,.83), clamp(seas*.75 + pits*.45, 0.0, 1.0)) * limb;
            col += vec3(.33,.42,.72) * (.34*(1.0 - smoothstep(1.0, 2.4, r)) + .15*(1.0 - smoothstep(1.0, 6.0, r))) * uNight * (1.0 - disc(mq));
            col = mix(col, moon, disc(mq) * uNight);
          }
          if (d.y > .045) {
            // High, thin streaks, far above the rest.
            vec2 hq = d.xz / (d.y + .12);
            float streak = texture2D(uClouds, hq*vec2(.10,.16) + uDrift/256.0).a * smoothstep(.1, .42, d.y) * (1.0 - uGloom);
            col = mix(col, mix(vec3(.96,.98,1.0), uSunCol, low*.6)*mix(1.0, .22, uNight) + uHor*.12*uNight, streak*mix(.52,.2,uNight));

            // The heaped clouds, 34 cells above the hunter's head to their floor.
            vec2 k = d.xz / d.y;
            k += vec2(lessThan(abs(k), vec2(1e-4)))*2e-4;
            vec2 at = k*34.0 + uDrift;
            vec4 hit = heaps(d, at, k);
            if (hit.w > .5) {
              float tall = hit.x / 15.0;
              vec2 cell = floor(at + k*hit.x + (hit.z < 1.5 ? vec2(sign(k.x)*.02, 0.0) : hit.z < 2.5 ? vec2(0.0, sign(k.y)*.02) : vec2(0.0)));
              vec3 key = uNight > .5 ? uMoon : uSun;
              float facing = hit.z < 1.5 ? -sign(k.x)*key.x : hit.z < 2.5 ? -sign(k.y)*key.z : -.25 - key.y*.3;
              // Cloud between this block and the light: two looks along the way to it.
              vec2 way = key.xz / max(key.y, .35);
              vec2 s1 = texelFetch(uClouds, ivec2(mod(cell + way*2.0, 256.0)), 0).rg * 255.0;
              vec2 s2 = texelFetch(uClouds, ivec2(mod(cell + way*4.5, 256.0)), 0).rg * 255.0;
              float cover = step(hit.x + 2.0, s1.x)*.55 + step(hit.x + 4.5, s2.x)*.45;
              float light = clamp(.50 + facing*.42 + tall*.62 - cover*.36, 0.0, 1.0);
              // Undersides: grey where the cloud stands tall over them, bright where it is thin.
              if (hit.z > 2.5) light = clamp(.60 - hit.y*.034 + low*.22*side, .12, 1.0);
              light += (h12(cell + hit.z*17.0) - .5)*.07;
              vec3 lit = mix(mix(vec3(1.0,.985,.955), uSunCol*1.06 + .05, low*.72), uHor*1.7 + vec3(.05,.06,.10), uNight);
              vec3 dim = mix(mix(vec3(.60,.70,.83), uHor*vec3(.70,.64,.80), low*.75), uHor*.92 + vec3(.004,.006,.014), uNight);
              vec3 cloud = mix(dim, lit, smoothstep(.12, .92, light));
              cloud += uSunCol * pow(max(toward, 0.0), 14.0) * .22 * day * (1.0 - smoothstep(2.0, 9.0, hit.y));
              cloud = mix(cloud, uFog*1.2, uGloom*.92);
              // Far clouds take the colour of the air between.
              float far = length(k)*(34.0 + hit.x)/34.0;
              cloud = mix(cloud, mix(uHor, uFog, .5), smoothstep(1.5, 8.5, far)*.82);
              col = mix(col, cloud, smoothstep(.05, .13, d.y));
            }
          }
          // The foot of the sky is the haze the land fades into, so hills dissolve instead of standing out of it.
          float haze = 1.0 - smoothstep(-.01, .17, d.y);
          col = mix(col, uFog, haze*haze*(3.0-2.0*haze));
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`}),this.skyMesh=new f(u,this.skyMat),this.skyMesh.frustumCulled=!1,this.skyMesh.renderOrder=50,e.add(this.skyMesh),this.clouds=new d,this.clouds.visible=!1,this.cloudShadows=null,this.cloudSpan=260,this.tmpA=new g,this.tmpB=new g,this.state={}}setHour(e){this.hour=(e%24+24)%24}sample(){let e=this.hour,t=0;for(;t<E.length-2&&E[t+1].h<=e;)t++;let n=E[t],r=E[t+1],i=m((e-n.h)/(r.h-n.h),0,1),a=e=>new g().copy(n[e]).lerp(r[e],i);return{top:a(`top`),hor:a(`hor`),fog:a(`fog`),sun:a(`sun`),hs:a(`hs`),hg:a(`hg`),si:x(n.si,r.si,i),hi:x(n.hi,r.hi,i)}}update(e,n,r,i){let a=this.sample(),o=this.hour,s=m(h(18.6,20.6,o)+1-h(4.6,6.6,o),0,1);this.night=s;let c=(o-6)/12*Math.PI,l=new _(Math.cos(c)*.9,Math.sin(c),.42).normalize(),u=l.clone().multiplyScalar(-1),d=l.y>-.05?l.clone():u.clone();d.y<.2&&(d.y=.2+(.2-d.y)*0,d.normalize()),this.sun.color.copy(a.sun),this.sun.intensity=a.si;let f=2*this.shadowExtent/this.sun.shadow.mapSize.x,p=Math.round(r.x/f)*f,g=Math.round(r.y/f)*f,v=Math.round(r.z/f)*f;this.sun.target.position.set(p,g,v),this.sun.position.set(p+d.x*60,g+d.y*60,v+d.z*60),this.hemi.color.copy(a.hs),this.hemi.groundColor.copy(a.hg),this.hemi.intensity=a.hi,this.amb&&(this.amb.intensity=.16+(1-s)*.1),this.fog.color.copy(a.fog);let y=this.chill||0;y>.01&&(this.fog.color.lerp(D,y*.5*(1-s*.7)),this.hemi.color.lerp(k,y*.35),this.sun.color.lerp(A,y*.3),this.sun.intensity*=1-y*.08);let b=this.ember||0;if(b>.01&&(this.fog.color.lerp(j,b*.9*(1-s*.4)),this.hemi.color.lerp(M,b*.4),this.sun.color.lerp(N,b*.4),this.sun.intensity*=1-b*.22),this.scene.background.copy(this.fog.color),this.indoors){this.fog.color.setHex(1445919),this.scene.background.setHex(1051670),this.fog.near=18,this.fog.far=72,this.sun.intensity*=.22,this.hemi.intensity*=.5;let e=this.denMood;this.denMood=null,e&&(this.fog.color.setHex(e.fog),this.scene.background.setHex(e.bg),this.fog.near=e.near,this.fog.far=e.far,this.hemi.color.setHex(e.sky),this.hemi.groundColor.setHex(e.ground),this.hemi.intensity=e.hemi,this.sun.color.setHex(e.sun),this.sun.intensity=e.sunI,e.dir&&this.sun.position.set(e.dir[0],e.dir[1],e.dir[2]).normalize().multiplyScalar(60).add(this.sun.target.position)),this.skyMesh.visible=!1,this.clouds.visible=!1,C.uCloudAmt.value=0}else{let e=this.quality&&this.quality.viewFar||150;this.fog.near=34-y*8-b*8,this.fog.far=e-y*28-b*22,this.camp&&(this.fog.near=18,this.fog.far=86,this.hemi.intensity*=1.12,this.sun.intensity*=1.08),this.skyMesh.visible=!0,this.clouds.visible=!1}let x=this.skyMat.uniforms;x.uTop.value.copy(a.top),x.uHor.value.copy(a.hor),x.uFog.value.copy(this.fog.color),x.uGloom.value=b,y>.01&&x.uTop.value.lerp(O,y*.45*(1-s)),b>.01&&(x.uTop.value.lerp(P,b*.8),x.uHor.value.lerp(F,b*.7)),t.uWaterSun.value.copy(d),t.uWaterNight.value=s,t.uWaterHorizon.value.copy(x.uHor.value),x.uSun.value.copy(l),x.uMoon.value.copy(u),x.uSunCol.value.copy(a.sun),x.uNight.value=s,x.uTime.value=n%6283.18,x.uDrift.value.set(n*R[0]%256,n*R[1]%256),this.skyMesh.position.copy(i.position),C.uCloudTime.value=n,this.cloudShadowStrong?(C.uCloudAmt.value=1,C.uCloudDark.value=.25,C.uCloudForce.value=1):this.indoors?(C.uCloudDark.value=.58,C.uCloudForce.value=0):(C.uCloudAmt.value=(1-s)*1+s*.22,C.uCloudDark.value=.58,C.uCloudForce.value=0),this.state={night:s,sunDir:l,lightDir:d,...a}}assignTorchLights(e,t,n){let r=[];for(let i of e){let e=(i.x-t)**2+(i.z-n)**2;e<400&&r.push({sp:i,d:e})}r.sort((e,t)=>e.d-t.d);for(let e=0;e<this.torchLights.length;e++){let t=this.torchLights[e],n=r[e];n?(t.position.set(n.sp.x,n.sp.y+.2,n.sp.z),t.color.set(n.sp.color),t.intensity=(this.indoors?4.4:.35+this.night*5)*(.92+Math.sin(performance.now()*.013+e*3)*.08)):t.intensity=0}}};export{L as n,T as r,B as t};