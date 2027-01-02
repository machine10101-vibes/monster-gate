import{a as e,c as t,i as n,o as r,r as i,t as a}from"./waterDetail-Bz1M39hj.js";import{Ct as o,Kt as s,Ot as c,Qn as l,Rn as u,Rt as d,Vn as f,Zt as p,_n as m,dn as h,dr as g,fn as _,kt as v,lr as y,n as b,nt as x,pt as S,ur as C,wt as w,zn as T}from"./relax-BLE879pb.js";import"./casindoraTerrain-Blh6-v9F.js";import{Sa as E}from"./rotationRecovery-Bg7oNQ5o.js";var D=8,O=Math.SQRT2;function k(e,t,n,r){let i=e+16,a=t+16,o=new Uint8Array(i*a),s=new Float32Array(i*a);for(let e=0;e<a;e++)for(let t=0;t<i;t++){let a=e*i+t;o[a]=+!!n(t-D,e-D),s[a]=o[a]?0:r(t-D,e-D)}for(let e=0;e<2;e++)s=A(A(s,i,a,1,i),i,a,i,1);let c=i+1,l=a+1,u=new Float32Array(c*l).fill(D);for(let e=0;e<a;e++)for(let t=0;t<i;t++){if(!o[e*i+t])continue;let n=e*c+t;u[n]=u[n+1]=u[n+c]=u[n+c+1]=0}let d=(e,t,n)=>{u[t]+n<u[e]&&(u[e]=u[t]+n)};for(let e=0;e<l;e++)for(let t=0;t<c;t++){let n=e*c+t;t>0&&d(n,n-1,1),e>0&&(d(n,n-c,1),t>0&&d(n,n-c-1,O),t<c-1&&d(n,n-c+1,O))}for(let e=l-1;e>=0;e--)for(let t=c-1;t>=0;t--){let n=e*c+t;t<c-1&&d(n,n+1,1),e<l-1&&(d(n,n+c,1),t<c-1&&d(n,n+c+1,O),t>0&&d(n,n+c-1,O))}let f=(e,t)=>(t+D)*c+e+D,p=e=>.06+e*.62;return{shore:(e,t)=>u[f(e,t)],deep:(e,t)=>{let n=(t+D)*i+e+D,r=(s[n]+s[n-1]+s[n-i]+s[n-i-1])/4;return Math.min(r,p(u[f(e,t)]))},middle:(e,t)=>{let n=(t+D)*i+e+D,r=o[n-1]||o[n+1]||o[n-i]||o[n+i],a=o[n-i-1]||o[n-i+1]||o[n+i-1]||o[n+i+1],c=r?.5:a?.71:1.5;return[c,Math.min(s[n],p(c))]}}}function A(e,t,n,r,i){let a=new Float32Array(e.length),o=r===1?t:n,s=r===1?n:t;for(let t=0;t<s;t++){let n=t*i,s=t=>e[n+Math.min(o-1,Math.max(0,t))*r],c=0;for(let e=-3;e<=3;e++)c+=s(e);for(let e=0;e<o;e++)a[n+e*r]=c/7,c+=s(e+3+1)-s(e-3)}return a}function j(){let e=[],t=[],n=[],r=[];return{pos:e,deep:t,shore:n,idx:r,cell(i,a){let o=e.length/3;for(let r of i)e.push(r[0],r[1],r[2]),t.push(r[3]),n.push(r[4]);if(!a){r.push(o,o+1,o+2,o,o+2,o+3);return}e.push(a[0],a[1],a[2]),t.push(a[3]),n.push(a[4]);let s=i.length;for(let e=0;e<s;e++)r.push(o+s,o+e,o+(e+1)%s)}}}var M=32,N={flake:(e,t)=>{let n=Math.hypot(e,t),r=(Math.atan2(t,e)/(Math.PI/3)%1+1.5)%1-.5,i=Math.abs(Math.sin(r*Math.PI/3))*n,a=Math.cos(r*Math.PI/3)*n,o=Math.min(Math.abs(a-.36-i),Math.abs(a-.64-i*.9)),s=Math.max(0,1.5-i/.12)*+(a<.95);return Math.max(s,+(i<.3&&o<.12),+(n<.3),Math.max(0,.62-n*.62))},ash:(e,t)=>{let n=Math.atan2(t,e);return Math.hypot(e*1.25,t)/(.62+.2*Math.sin(n*3+.7)+.13*Math.sin(n*7+2))>1?0:.72+.28*(e-t>0)},puff:(e,t)=>{let n=Math.hypot(e,t)+(x(Math.floor(e*5),Math.floor(t*5),77)-.5)*.12,r=Math.max(0,1-n/.95);return r*r*(3-2*r)}},P={};function F(e){if(P[e])return P[e];let t=new Uint8Array(4096).fill(255);for(let n=0;n<M;n++)for(let r=0;r<M;r++){let i=N[e]((r+.5)/M*2-1,(n+.5)/M*2-1),a=(n*M+r)*4,o=Math.min(1,Math.max(0,i));e===`flake`&&t.set([170+o*85,200+o*55,238+o*17],a),t[a+3]=Math.round(o*255)}let n=new d(t,M,M,f);return n.magFilter=h,n.minFilter=_,n.generateMipmaps=!0,n.needsUpdate=!0,P[e]=n,n}var I=144,L=null,R=null,z=null,B={value:0};function V(r){return L||(L=new l({transparent:!0,depthWrite:!0,fog:!0,uniforms:g.merge([S.fog,{uLight:{value:1},uDeep:{value:new v(1858174)},uShallow:{value:new v(6077636)},uFoam:{value:new v(16777215)}}]),vertexShader:`
      #include <fog_pars_vertex>
      attribute vec4 aFlow; // along (cells), across (-1..1), speed, and how much of a river it still is: 2 in its bed, 1 at its mouth, 0 out in a lake or the sea
      varying vec4 vFlow;
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        vFlow = aFlow;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,fragmentShader:`
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uLight;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uFoam;
      varying vec4 vFlow;
      varying vec3 vWorld;
      ${e}
      ${i}
      ${n}
      void main() {
        // Keep phase continuous over changes in slope. Speed adds whitewater
        // without multiplying elapsed time by a varying per-vertex value.
        float along = vFlow.x - uTime*1.45;
        float across = vFlow.y;
        float edge = 1.0 - abs(across);
        float fast = smoothstep(1.2,4.8,vFlow.z);
        float detail = 1.0 - smoothstep(10.0,48.0,distance(cameraPosition,vWorld));
        vec2 flow = vec2(across*4.6,along*.56);
        vec3 r = waterRipple(flow,uTime*.38,detail);
        // The same small detail as the sea's, drawn out along the current and carried down it.
        vec2 bedAt = vec2(across*2.6, along);
        vec2 small = texture2D(uWaterDetail, bedAt*vec2(.19,.075)).rg*2.0 - 1.0 + (texture2D(uWaterDetail, bedAt*vec2(.37,.16) + vec2(.3,-uTime*.05)).rg*2.0 - 1.0)*.6;
        r.yz = r.yz*.62 + small*1.5;
        r.x += (small.x+small.y)*.10;
        float eddy = waterField(flow*vec2(3.8,1.2) + r.yz*.23).x;
        vec3 col = mix(uShallow, uDeep, smoothstep(.04,.87,edge));
        col += vec3(.08,.17,.12)*lightNet(vWorld.xz+r.yz*.09,uTime)*(1.0-edge)*detail;
        col = waterLight(col,vWorld,r,.086+.06*fast,detail,1.0);
        // Past its mouth a river has no banks to break on, and it thins away into the water it runs into.
        float bed = smoothstep(.55,1.0,vFlow.w);
        float fringe = (1.0 - smoothstep(.01,.19,edge + (r.x-.5)*.13))*smoothstep(1.0,2.0,vFlow.w);
        float white = foamLace(bedAt*vec2(.40,.16), smoothstep(.46,.90,eddy)*(.16+.80*fast))*(.35+.65*detail);
        float bank = foamLace(bedAt*vec2(.52,.29), fringe*(.42+.7*eddy));
        col = mix(col,uFoam*(1.0-.78*uWaterNight),max(white,bank*.87));
        // Clear at the banks, where the bed shows through, and closed over midstream.
        gl_FragColor = vec4(col*uLight, max(mix(smoothstep(.0,.7,edge),.62 + .36*smoothstep(.05,.62,edge),bed), max(white,bank))*smoothstep(.0,.85,vFlow.w));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`}),Object.assign(L.uniforms,t),L.uniforms.uTime=B,L)}function H(){return R||(R=new l({transparent:!0,depthWrite:!1,side:2,fog:!0,uniforms:g.merge([S.fog,{}]),vertexShader:`
      #include <fog_pars_vertex>
      attribute vec2 aSpan;
      varying vec2 vUv; varying vec2 vSpan;
      void main(){ vUv = uv; vSpan = aSpan; vec4 mvPosition = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,fragmentShader:`
      #include <common>
      #include <fog_pars_fragment>
      uniform float uTime; uniform float uWaterNight; varying vec2 vUv; varying vec2 vSpan;
      ${i}
      ${a}
      void main(){
        gl_FragColor = fallingRopes(vUv, uTime, vec3(.065,.34,.48), vSpan);
        gl_FragColor.rgb *= 1.0-.66*uWaterNight;
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`}),Object.assign(R.uniforms,t,{uTime:B}),R)}function U(){return z||(z=new T({color:15398911,map:F(`puff`),size:1.15,transparent:!0,opacity:.42,depthWrite:!1})),z}function W(e,t=1){B.value=e,L&&(L.uniforms.uLight.value=t)}var G=8,K={origin:E,cols:20,rows:10};function q(e,t,n,r,i=null,{origin:a}=K){let{H:o,water:c,kind:l}=e,u=I,d=e=>l[e]===1||l[e]===2,f=e=>Math.min(u-1,Math.max(0,e)),p=(e,t)=>f(t)*u+f(e),h=!1;for(let e=0;e<u*u&&!h;e++)h=d(e);if(!h)return null;let g=k(u,u,(e,t)=>!l[p(e,t)],(e,t)=>{let n=p(e,t);return Math.max(0,c[n]-o[n])}),_=(e,t)=>l[p(e,t)]===3||l[p(e-1,t)]===3||l[p(e,t-1)]===3||l[p(e-1,t-1)]===3,v=j(),x=[0,0],S=a.x+t*I,T=a.z+n*I;for(let e=0;e<u;e++)for(let t=0;t<u;t++){let n=e*u+t;if(!d(n))continue;let r=c[n],a=9,o=0,s=0,l=[[t,e],[t,e+1],[t+1,e+1],[t+1,e]].map(([e,t])=>{let n=i?b(i,u,u,e,t,x):x,c=_(e,t)?Math.max(1,g.shore(e,t)):g.shore(e,t);a=Math.min(a,c);let l=S+e+n[0],d=T+t+n[1];return o+=l/4,s+=d/4,[l,r,d,g.deep(e,t),c]}),f=a<.9?g.middle(t,e):null;v.cell(l,f&&[o,r,s,f[1],f[0]])}let{pos:E,idx:D}=v,O=new w;O.setAttribute(`position`,new s(E,3)),O.setAttribute(`aDepth`,new s(v.deep,1)),O.setAttribute(`aShore`,new s(v.shore,1)),O.setIndex(E.length/3>65535?new C(D,1):new y(D,1)),O.computeBoundingSphere();let A=new m(O,r);return A.name=`cas-water`,A.renderOrder=2,A}function J(e,t,n,{origin:r}=K){let i=e=>e+r.x,a=e=>e+r.z,o=t*I,c=n*I,l=[],u=[],d=[];for(let t of e.rivers){let e=t.line.pts,[n,r,s,f]=t.line.box;if(s<o-2||n>o+I+2||f<c-2||r>c+I+2)continue;let p=-1,m=e=>t.level[e]<=.3||!!t.inLake?.[e],h=(t,n)=>{for(let r=0;r<G;r++)if(t-r>=0&&m(t-r)===n||t+r<e.length&&m(t+r)===n)return r;return G},g=e=>h(e,!1),_=0,v=0;for(;_<e.length&&m(_);)_++;for(;v<e.length&&m(e.length-1-v);)v++;let y=Math.floor((e.length-1)/2)*2,b=(t,n)=>n?Math.min(1-n/G,t<_?t/_:1,t>=e.length-v?(y-t)/v:1):1+Math.min(1,(h(t,!0)-1)/3);for(let n=0;n<e.length;n+=2){let[r,s]=e[n],f=g(n);if(f===G&&(p<0||g(n-2)===G)&&(p=-1,n+2>=e.length||g(n+2)===G))continue;let m=r>=o&&r<o+I&&s>=c&&s<c+I;if(!m&&p<0)continue;let h=e[Math.max(0,n-1)],_=e[Math.min(e.length-1,n+1)],v=_[0]-h[0],y=_[1]-h[1],x=Math.hypot(v,y)||1;v/=x,y/=x;let S=t.width[n]+.9,C=Math.max(t.level[n],.28)+.04,w=b(n,f),T=Math.min(e.length-1,n+6),E=1.2+Math.min(4,(t.level[n]-t.level[T])*4),D=l.length/3;if(l.push(i(r-y*S),C,a(s+v*S),i(r+y*S),C,a(s-v*S)),u.push(t.line.s[n],-1,E,w,t.line.s[n],1,E,w),p>=0&&d.push(p,D,p+1,p+1,D,D+1),p=D,!m)break}}if(!l.length)return null;let f=new w;f.setAttribute(`position`,new s(l,3)),f.setAttribute(`aFlow`,new s(u,4)),f.setIndex(d),f.computeBoundingSphere();let p=new m(f,V());return p.name=`cas-river`,p.renderOrder=2.5,p}function Y(e,t,n,{origin:i}=K){let a=e=>e+i.x,l=e=>e+i.z,d=t*I,f=n*I,h=new p;h.name=`cas-falls`;let g=[];for(let t of e.falls){if(t.x<d||t.x>=d+I||t.z<f||t.z>=f+I)continue;let e=t.top-t.bottom,n=t.half+.4,i=[],p=[],_=[],v=[],y=-t.dz,b=t.dx;for(let r=0;r<=10;r++){let o=r/10,s=t.top+.05-e*(o*o*.85+o*.15),c=Math.sqrt(o)*Math.min(2.2,.6+e*.18);for(let r of[-1,-.5,0,.5,1])i.push(a(t.x+y*r*n+t.dx*c),s,l(t.z+b*r*n+t.dz*c)),p.push((r+1)/2,1-o),_.push(n*2,e)}for(let e=0;e<10;e++)for(let t=0;t<4;t++){let n=e*5+t;v.push(n,n+5,n+1,n+1,n+5,n+6)}let x=new w;x.setAttribute(`position`,new s(i,3)),x.setAttribute(`uv`,new s(p,2)),x.setAttribute(`aSpan`,new s(_,2)),x.setIndex(v),x.computeBoundingSphere();let S=new m(x,H());S.renderOrder=3,h.add(S);let C=t.x+t.dx*(Math.min(2.2,.6+e*.18)+.8),T=t.z+t.dz*(Math.min(2.2,.6+e*.18)+.8),E=new m(new c(1,18),r(B));E.rotation.x=-Math.PI/2,E.position.set(a(C),t.bottom+.08,l(T)),E.scale.set(n+2.2,n+2.2,1),E.renderOrder=3,h.add(E);let D=Math.round(24+e*6),O=new Float32Array(D*3),k=Array.from({length:D},(e,t)=>({ox:(t*7919%97/97-.5)*2*(n+1),oz:t*104729%89/89*2.6,sp:.4+t*31%17/17,ph:t*13%29/29})),A=new w;A.setAttribute(`position`,new o(O,3));let j=new u(A,U());j.frustumCulled=!1,j.renderOrder=4,h.add(j),g.push({mist:j,seeds:k,x:a(C),z:l(T),y:t.bottom,ax:y,az:b,dx:t.dx,dz:t.dz,rise:Math.min(4,1+e*.4)})}return h.children.length?(h.userData.tick=e=>{for(let t of g){let n=t.mist.geometry.attributes.position.array;t.seeds.forEach((r,i)=>{let a=(e*r.sp*.35+r.ph)%1;n[i*3]=t.x+t.ax*r.ox+t.dx*(r.oz+a*1.5),n[i*3+1]=t.y+.2+a*t.rise,n[i*3+2]=t.z+t.az*r.ox+t.dz*(r.oz+a*1.5)}),t.mist.geometry.attributes.position.needsUpdate=!0}},h):null}var X=.24,Z=-3.6;function Q(e,{origin:t,cols:n,rows:r}=K){let i=n+8,a=r+8,o=[],c=[];for(let e=0;e<a;e++)for(let n=0;n<i;n++){let r=t.x+(n-4)*I,i=t.z+(e-4)*I,a=o.length/3;o.push(r,X,i,r,X,i+I,r+I,X,i+I,r+I,X,i),c.push(a,a+1,a+2,a,a+2,a+3)}let l=o.length/3,u=new w,d=new s(o,3);u.setAttribute(`position`,d),u.setAttribute(`aDepth`,new s(new Float32Array(l).fill(3),1)),u.setAttribute(`aShore`,new s(new Float32Array(l).fill(8),1)),u.setIndex(c),u.computeBoundingSphere();let f=new m(u,e);return f.name=`cas-far-sea`,f.renderOrder=1,f.userData.under=(e,t,n)=>{let r=((t+4)*i+e+4)*4;for(let e=0;e<4;e++)d.setY(r+e,n?Z:X);d.needsUpdate=!0},f}export{W as a,j as c,q as i,Y as n,F as o,J as r,k as s,Q as t};