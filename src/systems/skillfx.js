import * as THREE from 'three';
import { SKILLS } from '../data/skills.js';
import { actorDice, actorEvents, clockEvents, sparkDice } from '../engine/sparkDice.js';
import { diceBox } from '../engine/diceBox.js';
import { worldSeconds } from '../world/worldClock.js';
import { LEGEND_SWORDS } from '../data/legendSwords.js';
import { GRAND_SLASHES } from '../entities/grand/wardrobe.js';
import { COCK_FEATHER, aimArrow, buildArrowMesh } from './arrowMesh.js';
import { GREAT_STYLES, greatBody, greatBurst, greatSwing } from './greatBolts.js';
import { hurledStone } from '../entities/hurledStone.js';
import { ghostLine, ghostRun, leaveGhost } from '../engine/afterimage.js';
import { axeBolt, crescentBolt, fireBolt, hammerBolt, iceBolt, orbBolt, rockBolt, shieldBolt, tickBolts, turnBolt, zapBolt } from './boltArt.js';

const TAU = Math.PI * 2;
// Every effect here rolls dice every World 1 screen agrees on (src/engine/sparkDice.js), never its own Math.random:
// a skill's by its caster and cast number, a swing's by its hunter and swing number, a burst's by its spot, and a
// steady emitter's by the world clock.
const D = diceBox('skillfx');
const R = D.R;
/** The place key of a spot, to half a block, for emitters tied to a place. */
const spotKey = (x, z) => `${Math.round((Number(x) || 0) * 2)}:${Math.round((Number(z) || 0) * 2)}`;
const tmpV = new THREE.Vector3();
  
// Short-lived surface detail. Keep a fixed draw-call ceiling even in crowded fights.
// All phases derive from position and actor age, leaving the shared dice stream alone.
const activeDetails = new WeakMap();
function detail(v, mesh, life, animate) {
  const n = activeDetails.get(v) || 0;
  activeDetails.set(v, n + 1);
  mesh.renderOrder = 5;
  mesh.frustumCulled = false;
  mesh.visible = false;
  v.scene.add(mesh);
  v.add({
    update(dt, self) {
      if (self.t >= life) return false;
      mesh.visible = true;
      animate(self.t / life);
      return true;
    },
    dispose() {
      activeDetails.set(v, activeDetails.get(v) - 1);
      mesh.removeFromParent();
      mesh.dispose?.();
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  });
}

function canDetail(v) {
  return v.scene?.isScene === true && typeof v.add === 'function' &&
    (activeDetails.get(v) || 0) < (v.density < 0.8 ? 8 : 20);
}

// Advect two scales of turbulence upward through a tapered thermal gradient.
function flame(v, x, y, z, size, follow = null) {
  if (!canDetail(v)) return;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { age: { value: 0 }, phase: { value: (x + z) % 13 } },
    vertexShader: `
      varying vec2 q;
      void main() {
        q = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 q;
      uniform float age, phase;
      float hash(vec2 p) {
        vec3 a = fract(p.xyx * vec3(.1031,.103,.0973));
        a += dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise2d(vec2 p) {
        vec2 i=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
                   mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
      }
      void main() {
        vec2 p=q*vec2(6.,4.)+vec2(phase,-age*7.);
        float n=noise2d(p)+.48*noise2d(p*2.3)+.22*noise2d(p*5.1);
        float skew = (noise2d(p*.6)-.5)*q.y*.85;
        float u=abs(2.*q.x-1.+skew);
        float tongues = .18*sin(q.x*29.+skew*5.+age*5.+phase) + .09*sin(q.x*51.-q.y*5.+age*9.);
        float heat=1.05-u-q.y*1.12+(n-.88)*.94+tongues;
        vec3 c=mix(vec3(.76,.024,.002),vec3(1.,.32,.008),smoothstep(.08,.54,heat));
        c=mix(c,vec3(1.,.96,.62),smoothstep(.48,.88,heat));
        float edge=smoothstep(.065,.20,q.y+.04*(n-.8))*(1.-smoothstep(.8,1.,max(q.y,abs(q.x*2.-1.))));
        gl_FragColor=vec4(c,edge*smoothstep(.02,.27,heat)*(1.-smoothstep(.52,1.,age)));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  detail(v, mesh, follow ? .38 : .88, t => {
    mat.uniforms.age.value = t;
    const h = size * (1.28 + 1.16 * Math.sin(Math.PI * t));
    mesh.position.set(x, y, z);
    if (follow) mesh.position.copy(follow);
    mesh.position.y += h * .45 + size * t * .16;
    if (v.cam) {
      mesh.rotation.y = Math.atan2(v.cam.x - mesh.position.x, v.cam.z - mesh.position.z);
      mesh.rotation.x = -Math.min(.66, Math.atan2(v.cam.y - mesh.position.y,
        Math.hypot(v.cam.x-mesh.position.x, v.cam.z-mesh.position.z))*.5);
      mesh.rotation.order = 'YXZ';
    }
    mesh.scale.set(size * (2.05 - t), h, 1);
  });
}

// The rim rises first, stretches into fingers and then folds back under gravity.
// A bright crest and a translucent base follow the arc of the droplets.
function splashSheet(v, x, y, z, size) {
  if (!canDetail(v)) return;
  const geo = new THREE.PlaneGeometry(1, 1, v.density < .8 ? 48 : 96, 7);
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    uniforms: { age: { value: 0 }, tint: { value: new THREE.Color(0x008adc) },
      foam: { value: new THREE.Color(0xd9ffff) } },
    vertexShader: `
      uniform float age;
      varying vec3 P;
      varying vec2 q;
      void main(){
        float a = uv.x*6.2831853, h = uv.y;
        float lobe = .5 + .25*sin(9.*a+1.) + .25*cos(15.*a);
        float r = .08 + age*(1.45+.24*lobe) + h*h*(.18+.24*age) + .033*sin(19.*a+age*17.+h*5.);
        float lift = max(0.,age*(3.8-4.5*age));
        vec3 p = vec3(cos(a)*r,h*lift*(.38+.58*lobe+.52*pow(clamp(lobe,0.,1.),5.)),sin(a)*r);
        q = vec2(a,h);
        vec4 view = modelViewMatrix*vec4(p,1.);
        P = view.xyz;
        gl_Position = projectionMatrix*view;
      }`,
    fragmentShader: `
      uniform float age;
      uniform vec3 tint, foam;
      varying vec3 P;
      varying vec2 q;
      void main(){
        vec3 n = normalize(cross(dFdx(P),dFdy(P)));
        float grazing = 1.-abs(dot(n,normalize(P)));
        float light = pow(max(0.,dot(n,normalize(vec3(.4,.7,.6)))),12.);
        float lace = smoothstep(.89,1.,q.y+.04*sin(q.x*27.+age*12.));
        float holes = smoothstep(.15,.33,.5+.25*sin(21.*q.x+q.y*6.)+.25*sin(32.*q.x-q.y*7.));
        float breakup = mix(1.,holes,smoothstep(.28,.96,q.y));
        float shine = clamp(.13 + .45*grazing + light + lace,0.,1.);
        gl_FragColor = vec4(mix(tint,foam,shine),breakup*(.26+.58*shine)*smoothstep(0.,.09,age)*(1.-smoothstep(.48,.84,age)));
        #include <colorspace_fragment>
      }`,
  });
  const sheet = new THREE.Mesh(geo, material);
  sheet.position.set(x,y,z);
  sheet.scale.setScalar(size);
  detail(v, sheet, .68, t => { material.uniforms.age.value = t; });
}

// A single terrain-following mesh for branching cracks. Sample heights once at impact.
function faultLines(game, x, z, radius) {
  const v = game.vfx;
  if (!canDetail(v)) return;
  const positions = [], indices = [];
  const rng = sparkDice(x, z, 'fractures', 0);
  function crack(px, pz, yaw, length, width, count) {
    for (let i=0; i<=count; i++) {
      const u = i/count;
      const n = positions.length/3;
      const y = game.world.heightAt(px,pz) + .057;
      const w = width*(1-u);
      const dx = Math.cos(yaw)*w, dz = -Math.sin(yaw)*w;
      positions.push(px-dx,y,pz-dz,px+dx,y,pz+dz);
      if (i) indices.push(n-2,n-1,n,n,n-1,n+1);
      const a = yaw + (rng()-.5)*1.32;
      px += Math.sin(a)*length/count;
      pz += Math.cos(a)*length/count;
    }
  }
  for (let j=0; j<9; j++) {
    const a = (j+rng()*.45)*TAU/9;
    const start = positions.length;
    crack(x,z,a,radius*(.84+rng()*.39),.075,10);
    const k = start + 6*(4+j%3);
    crack(positions[k],positions[k+2],a+(j%2 ? .72 : -.72),radius*.36,.037,5);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  const mat = new THREE.MeshBasicMaterial({color:0xffc564,transparent:true,depthWrite:false,side:THREE.DoubleSide,forceSinglePass:true});
  const mesh = new THREE.Mesh(geo,mat);
  const cooled = new THREE.Color(0x170f0e), hot = new THREE.Color(0xffc564);
  detail(v,mesh,1.7,t => {
    mat.color.lerpColors(hot,cooled,THREE.MathUtils.smoothstep(t,.08,.46));
    mat.opacity = .92*(1-THREE.MathUtils.smoothstep(t,.58,1));
  });
}

// One instanced group per cast. Staggered movement keeps the hunter visible at the centre.
function castMotion(v, p, skill, color, duration) {
  if (!canDetail(v) || !skill) return;
  const holy = skill.classId === 'paladin', earth = skill.classId === 'warrior';
  const wind = skill.classId === 'ranger';
  const n = v.density < .8 ? 12 : 24;
  const geo = new THREE.OctahedronGeometry(1);
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const rays = new THREE.InstancedMesh(geo, mat, n);
  const part = new THREE.Object3D();
  const reach = Math.min(2.35, .65 + (skill.radius || 0)*.45);
  const yaw = Math.atan2(p.facing?.x || 0, p.facing?.z || 0);
  detail(v, rays, Math.max(.52, Math.min(.95, duration + .24)), t => {
    if (p.dead) { rays.visible = false; return; }
    rays.position.copy(p.pos);
    mat.opacity = (holy ? .6 : .86)*(1-THREE.MathUtils.smoothstep(t,.56,1));
    for (let i = 0; i < n; i++) {
      const k = (i*.618034)%1;
      const u = THREE.MathUtils.clamp((t-.24*k)/.76,0,1);
      const a = TAU*i/n + yaw + (earth ? 0 : holy ? u*.42 : u*2.8);
      const pulse = Math.sin(Math.PI*u);
      const r = reach*(earth ? .18+u*(.7+k) : holy ? .7+.23*k : .2+.62*pulse);
      const h = holy ? .02 + u*(1.8+k) : earth ? .04 + pulse*(.18+.28*k) : .16+u*1.56+.3*k;
      part.position.set(Math.sin(a)*r,h,Math.cos(a)*r);
      part.rotation.set(0,a,holy ? 0 : earth ? u*3 : wind ? 1.3 : .7,'YXZ');
      const w = (holy ? .02 : .017)*pulse;
      part.scale.set(w, pulse*(holy ? .12+.26*k : wind ? .22 : .09+.08*k), w);
      part.updateMatrix();
      rays.setMatrixAt(i,part.matrix);
    }
    rays.instanceMatrix.needsUpdate = true;
  });
}

// A single instanced draw for each crown of spray, crystal cluster or gathering cast.
function fragments(v, kind, point, size, color, life) {
  if (!canDetail(v)) return;
  const ice = kind === 'ice', venom = kind === 'venom', spray = kind === 'water' || venom, charge = kind === 'charge';
  const count = spray ? 38 : ice ? 11 : 9;
  const geo = spray ? new THREE.SphereGeometry(1, 8, 6) : new THREE.OctahedronGeometry(1);
  const mat = charge ? new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending })
    : new THREE.MeshPhongMaterial({ color, specular: 0xffffff, shininess: ice ? 38 : 80,
      emissive: venom ? 0x284800 : ice ? 0x265078 : 0x05365a, flatShading: ice });
  mat.transparent = true;
  mat.depthWrite = false;
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const part = new THREE.Object3D();
  const seed = typeof point === 'function' ? 0 : point.x + point.z;
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) mesh.setColorAt(i, tint.setScalar(.58 + .42 * (i % 4) / 3));
  detail(v, mesh, life, t => {
    mesh.position.copy(charge ? point() : point);
    mat.opacity = .9 * (1 - THREE.MathUtils.smoothstep(t, .64, 1));
    for (let i = 0; i < count; i++) {
      const k = (i * .618034) % 1;
      const a = i * 2.4 + seed + (charge ? t * 3 : 0);
      const c = Math.cos(a), s = Math.sin(a);
      if (ice) {
        const grow = THREE.MathUtils.smoothstep(t, k * .15, .23 + k * .15);
        const split = Math.max(0, t - .56);
        const r = .13 + .38 * k + split * split * 3;
        const h = grow * (.62 - .38 * k);
        part.position.set(c*r, h*.65 - split*split*2, s*r);
        part.rotation.set(s*(k+split), 0, -c*(k+split));
        part.scale.set(.115*grow, h, .14*grow);
      } else if (venom) {
        const u = Math.max(0, t - .35*k);
        const r = .25 + k*.7 + u*.35;
        const w = (.035+.048*k)*Math.sin(Math.PI*u);
        part.position.set(c*r, u*(1.1+k)+.1*Math.sin(i+u*5), s*r);
        part.scale.set(w,w,w);
      } else if (spray) {
        const r = .08 + t * (.7 + k * 1.45);
        const rise = 2.15 + Math.sin(i*17) * .9;
        const w = .022 + .047*(1-k);
        part.position.set(c*r, t*(rise-3.15*t), s*r);
        const tilt = Math.atan2(.7 + k*1.45, rise-6.3*t);
        part.rotation.set(s*tilt, 0, -c*tilt);
        part.scale.set(w, w*(1.2+Math.abs(rise-6.3*t)), w);
      } else {
        const r = .48*(1-t);
        part.position.set(c*r, Math.sin(i*4+t*3)*r*.7, s*r);
        part.rotation.set(s*1.5, 0, -c*1.5);
        part.scale.set(.015, .09*(1-t), .015);
      }
      part.updateMatrix();
      mesh.setMatrixAt(i, part.matrix);
    }
    mesh.scale.setScalar(size);
    mesh.instanceMatrix.needsUpdate = true;
  });
}



const FIRE = [0xfff4c0, 0xffd25a, 0xff8a1e, 0xff4a1a];
const ICE = [0xffffff, 0xd7f4ff, 0x8fd4ff];
const WATER = [0xeafcff, 0x9fe8ff, 0x28c8ff, 0x1478b4];
const ZAP = [0xffffff, 0xd9ffff, 0x4ad0ff];
const ARCANE = [0xffffff, 0xe6c8ff, 0xb46aff, 0x7a5cff];
const VOID = [0xf0c8ff, 0xb25cff, 0x6a2cc8];
const TOXIN = [0xd7ffb0, 0x8fe35a, 0x4aa83a];
const SAP = [0xfff6c8, 0xffc23a, 0xe0782a, 0x8fe35a];
const WISP = [0xe8fff6, 0x9affe6, 0x4af0c4, 0x1e7a6c];
const MUD = [0x8ed636, 0x5a4a2c, 0x3a3020, 0x2a2418];
const CHAFF = [0xfff2c0, 0xffc04a, 0xff6a1a, 0xdcb050];
const HOLY = [0xfffef6, 0xfff6c4, 0xffe08a, 0xfff2d0];
const FEL = [0xdcffb4, 0x86ff4e, 0x3cc624, 0x1f6a16];

/* ------------------------------------------------------------------ */
/* projectile looks                                                   */
/* ------------------------------------------------------------------ */

const STYLES = {
  ...GREAT_STYLES,
  fireball: { core: 0xfff4c0, c1: 0xff8a1e, size: 2.5, trail: [0xff6a1a, 0.55, 0.38], sparks: FIRE, rate: 60, smoke: true, light: 0xff8a2a, coreSize: 0.34 },
  frostbolt: { core: 0xffffff, c1: 0x7fd0ff, size: 2.1, trail: [0x9fdcff, 0.4, 0.35], sparks: ICE, rate: 50, light: 0x8fd4ff, coreSize: 0.3, shard: true },
  spark: { core: 0xffffff, c1: 0x4ad0ff, size: 1.7, trail: [0x8fe4ff, 0.26, 0.2], sparks: ZAP, rate: 70, coreSize: 0.22, zap: true },
  arcanemissiles: { core: 0xffffff, c1: 0xb46aff, size: 2.0, trail: [0xc48aff, 0.34, 0.34], sparks: ARCANE, rate: 70, light: 0xb46aff, coreSize: 0.24 },
  bolt: { core: 0xffffff, c1: 0x4ad0ff, size: 1.9, trail: [0x6fd8ff, 0.3, 0.26], sparks: ZAP, rate: 55, coreSize: 0.26, zap: true },
  ember: { core: 0xfff4c0, c1: 0xff8a1e, size: 2.2, trail: [0xff6a1a, 0.45, 0.32], sparks: FIRE, rate: 50, smoke: true, coreSize: 0.3 },
  frost: { core: 0xffffff, c1: 0x7fd0ff, size: 1.9, trail: [0x9fdcff, 0.34, 0.3], sparks: ICE, rate: 40, coreSize: 0.26 },
  icicle: { c1: 0x9fdcff, size: 1.5, trail: [0xbfeaff, 0.22, 0.28], sparks: ICE, rate: 34, arrow: { tip: 0xe6f9ff, fletch: 0x8fd4ff, thick: 1.15 } },
  iceboulder: { core: 0xe6f9ff, c1: 0x7fd0ff, size: 3.2, trail: [0x9fdcff, 0.7, 0.4], sparks: ICE, rate: 70, coreSize: 0.78, shard: true },
  icebreath: { core: 0xffffff, c1: 0xaee4ff, size: 2.6, trail: [0xcdeeff, 0.5, 0.26], sparks: ICE, rate: 60, coreSize: 0.34 },
  lavabolt: { core: 0xfff0c0, c1: 0xff5a12, size: 2.8, trail: [0xff6a1a, 0.7, 0.32], sparks: FIRE, rate: 70, smoke: true, smokeCol: 0x3a2418, light: 0xff6a12, coreSize: 0.42 },
  waterbolt: { core: 0xeafcff, c1: 0x18b4e8, size: 2.6, trail: [0x5fd8f0, 0.6, 0.34], sparks: WATER, rate: 70, light: 0x28c8ff, coreSize: 0.4 },
  // Morrowgaunt's grave-fire: a green spirit flame trailing pale mist.
  gravefire: { core: 0xe6fff0, c1: 0x3cff8a, size: 2.4, trail: [0x2ad874, 0.5, 0.36], sparks: [0xc8ffd8, 0x3cff8a, 0x14a85a], rate: 55, smoke: true, smokeCol: 0x9ad8bc, light: 0x3cff8a, coreSize: 0.32 },
  // An Orc Warlock's fel bolt: a knot of sickly green fire trailing black smoke.
  cannonball: { core: 0x332b2b, c1: 0xff8924, size: 1.8, trail: [0xe88037, 0.38, 0.24], sparks: FIRE, rate: 32, smoke: true, smokeCol: 0x483833, light: 0xff8424, coreSize: 0.4 },
  moonbolt: { core: 0xffedff, c1: 0xcc84ff, size: 2.4, trail: [0x8d45ea, 0.46, 0.34], sparks: [0xcc84ff, 0xffedff], rate: 46, light: 0xc584ff, coreSize: 0.34 },
  felbolt: { core: 0xdcffb4, c1: 0x5ee82c, size: 2.4, trail: [0x3cc624, 0.5, 0.34], sparks: FEL, rate: 58, smoke: true, smokeCol: 0x1c2a14, light: 0x5ee82c, coreSize: 0.34 },
  // A Blacktide Gunner's pistol ball: a hot bead of lead trailing powder smoke.
  pistolshot: { core: 0xfff4d0, c1: 0xffb040, size: 1.3, trail: [0xc8c8d0, 0.34, 0.3], sparks: [0xfff0c0, 0xffb040, 0xffffff], rate: 46, smoke: true, smokeCol: 0x5a5a62, coreSize: 0.18 },
  // A Sunless Hexer's bolt: a knot of shadow in a shell of violet light, trailing dark smoke.
  // The Blackrock Arbalest's quarrel: a streak of iron with a forge-hot head.
  ironbolt: { core: 0xffe8b0, c1: 0xff7a1a, size: 1.2, trail: [0x86888e, 0.42, 0.22], sparks: [0xffe8b0, 0xff7a1a, 0xffffff], rate: 40, coreSize: 0.16 },
  // A One-Eyed Hurler's boulder and the Stone-Seer's seeing-stone; an Ember Caster's fire and the Flamecaller's.
  hurledrock: { core: 0x7c6e62, c1: 0x5e5248, size: 2.3, trail: [0xc8b08a, 0.34, 0.3], sparks: [0xc8b08a, 0x8c7e70, 0x5e5248], rate: 30, smoke: true, smokeCol: 0x6a5c4c, coreSize: 0.5, boulder: 'boulder' },
  seeingstone: { core: 0x8c7e70, c1: 0xffc83a, size: 2.8, trail: [0xffc83a, 0.5, 0.3], sparks: [0xfff2b0, 0xffc83a, 0x8c7e70], rate: 46, smoke: true, smokeCol: 0x6a5c4c, light: 0xffc83a, coreSize: 0.6, boulder: 'seer' },
  emberbolt: { core: 0xfff4c8, c1: 0xff6a12, size: 2.3, trail: [0xff6a12, 0.5, 0.3], sparks: [0xffd66a, 0xff6a12, 0xc42a06], rate: 56, smoke: true, smokeCol: 0x1c1618, light: 0xff6a12, coreSize: 0.32, burns: true, boulder: 'ember' },
  sunbolt: { core: 0xffffff, c1: 0xffd66a, size: 3.0, trail: [0xff8a1e, 0.62, 0.34], sparks: [0xfff4c8, 0xffd66a, 0xff6a12], rate: 70, smoke: true, smokeCol: 0x1c1618, light: 0xffb040, coreSize: 0.44, burns: true, boulder: 'sun' },
  // A Hellcaller's burning skull; the Embalmer's gold scarabs; the Sun-Vizier's spear of noon. Then the two that hunters
  // throw from what is forged of Malzagoth and Ankharet.
  skullbolt: { core: 0xffe4d4, c1: 0xff2a3c, size: 2.4, trail: [0xff2a3c, 0.5, 0.32], sparks: [0xffa08a, 0xff2a3c, 0x9a0a1c], rate: 58, smoke: true, smokeCol: 0x1a1014, light: 0xff2a3c, coreSize: 0.36, burns: true, boulder: 'skull' },
  bloodbolt: { core: 0xffe8ea, c1: 0xd8142e, size: 2.3, trail: [0xb0101c, 0.52, 0.34], sparks: [0xff6a72, 0xd8142e, 0x6a0616], rate: 58, light: 0xff2a3c, coreSize: 0.34 },
  mothbolt: { core: 0xffffff, c1: 0xb0d0ff, size: 2.4, trail: [0x9a8ae0, 0.5, 0.4], sparks: [0xf0f8ff, 0xb0d0ff, 0xa45aff], rate: 64, light: 0xb0d0ff, coreSize: 0.36, boulder: 'moths' },
  scarabbolt: { core: 0xfff0b0, c1: 0xffc84a, size: 1.9, trail: [0xe2a630, 0.46, 0.3], sparks: [0xfff0b0, 0xffc84a, 0x2ec4b4], rate: 62, light: 0xffc84a, coreSize: 0.28, boulder: 'scarabs' },
  noonlance: { core: 0xffffff, c1: 0xffe08a, size: 3.0, trail: [0xffc84a, 0.6, 0.36], sparks: [0xfffae0, 0xfff0b0, 0xffc84a], rate: 72, light: 0xffd87a, coreSize: 0.2, boulder: 'noon' },
  pitbolt: { core: 0xffe4d4, c1: 0xff2a3c, size: 2.7, trail: [0xe01428, 0.6, 0.34], sparks: [0xffa08a, 0xff2a3c, 0x9a0a1c], rate: 68, smoke: true, smokeCol: 0x1a1014, light: 0xff3040, coreSize: 0.4, burns: true },
  sunlance: { core: 0xffffff, c1: 0xffd25a, size: 2.7, trail: [0xffc84a, 0.6, 0.34], sparks: [0xfffae0, 0xffc84a, 0x3664cc], rate: 66, light: 0xffd25a, coreSize: 0.38 },
  // The Starfall Orrery: the Star-Reader's falling star, then what hunters throw from its staves: a lit moth, a spark off
  // the Wright's coil, a jet of the brass sea, a drop of midnight, and a piece of the sun.
  // Gidra's raids: a splinter of every colour at once, a coal out of a censer, and a note that has been under water.
  prismbolt: { core: 0xffffff, c1: 0xb79cff, size: 2.4, trail: [0xff7ac8, 0.5, 0.36], sparks: [0xff7ac8, 0xffc45a, 0x5ae8f0], rate: 66, light: 0xb79cff, coreSize: 0.3 },
  censerbolt: { core: 0xfff6d8, c1: 0xffa848, size: 2.3, trail: [0xe0d8c8, 0.5, 0.4], sparks: [0xffd88a, 0xffa848, 0x7affc0], rate: 54, smoke: true, smokeCol: 0xb8b0a0, light: 0xffa848, coreSize: 0.3 },
  dirgebolt: { core: 0xf0fffc, c1: 0x4af0d8, size: 2.4, trail: [0x1e6a8a, 0.54, 0.4], sparks: [0xd0fff6, 0x4af0d8, 0x6ac4dc], rate: 60, light: 0x4af0d8, coreSize: 0.32 },
  starbolt: { core: 0xffffff, c1: 0x8fc0ff, size: 2.4, trail: [0x4a86e8, 0.52, 0.36], sparks: [0xf2faff, 0x8fc0ff, 0xf0cc7a], rate: 60, light: 0x8fc0ff, coreSize: 0.32, boulder: 'star' },
  mothlight: { core: 0xffffff, c1: 0xffd98a, size: 2.3, trail: [0x8fc0ff, 0.48, 0.42], sparks: [0xfff2c8, 0xffd98a, 0x8fc0ff], rate: 62, light: 0xffd98a, coreSize: 0.3 },
  starspark: { core: 0xffffff, c1: 0xa8ccff, size: 2.4, trail: [0xf0cc7a, 0.42, 0.26], sparks: [0xffffff, 0xa8ccff, 0xf0cc7a], rate: 74, light: 0xa8ccff, coreSize: 0.3, zap: true },
  tidejet: { core: 0xe8fff8, c1: 0x34b49a, size: 2.6, trail: [0x5ad0b4, 0.62, 0.34], sparks: [0xe8fff8, 0x5ad0b4, 0x1c6a5c], rate: 70, light: 0x4ac8ac, coreSize: 0.38 },
  venomstar: { core: 0xf0dcff, c1: 0x9a5cff, size: 2.4, trail: [0x5a3ad0, 0.54, 0.36], sparks: [0xe2c4ff, 0x9a5cff, 0xbfe0ff], rate: 62, light: 0x9a6aff, coreSize: 0.32, shard: true },
  sunshot: { core: 0xffffff, c1: 0xffb63a, size: 2.8, trail: [0xffa020, 0.64, 0.34], sparks: [0xfff6da, 0xffc860, 0xf08a1a], rate: 72, light: 0xffb84a, coreSize: 0.42, burns: true },
  // Castle Sangrave: the Red Handmaid's drop of the vintage, then the hunters' own: a bead of the Abbess's rosary, a
  // candle's flame, what the Marrow Chalice pours, and a gob of dripping from the Larder.
  blooddrop: { core: 0xff8a7a, c1: 0xd01428, size: 2.3, trail: [0xa00c1c, 0.5, 0.36], sparks: [0xff8a7a, 0xd01428, 0x5a0814], rate: 52, light: 0xd01428, coreSize: 0.32 },
  // The Dry Cistern: what the Charmer's viper spits.
  venomdart: { core: 0xf4ffc8, c1: 0x9ae03a, size: 2.2, trail: [0x6cb422, 0.5, 0.32], sparks: [0xe4ff9a, 0x9ae03a, 0xe0b040], rate: 56, light: 0x9ae03a, coreSize: 0.28, shard: true },
  bloodbead: { core: 0xffc8c0, c1: 0xe02438, size: 2.2, trail: [0xc01024, 0.44, 0.4], sparks: [0xffc8c0, 0xe02438, 0xf0d8a0], rate: 60, light: 0xe02438, coreSize: 0.28 },
  candleflame: { core: 0xffffff, c1: 0xffc46a, size: 2.4, trail: [0xffa03a, 0.52, 0.32], sparks: [0xfff0c0, 0xffc46a, 0xe8e0d0], rate: 60, smoke: true, smokeCol: 0x5a5450, light: 0xffc46a, coreSize: 0.32, burns: true },
  chalicebolt: { core: 0xffe0d8, c1: 0xd81830, size: 2.8, trail: [0x9a0818, 0.66, 0.38], sparks: [0xff9a8a, 0xd81830, 0xd8d8e4], rate: 72, smoke: true, smokeCol: 0x20060c, light: 0xe02038, coreSize: 0.42 },
  gristlebolt: { core: 0xffd8c8, c1: 0xb03a4a, size: 2.4, trail: [0x7a2434, 0.56, 0.3], sparks: [0xffd8c8, 0xc04a5a, 0x5a1a2a], rate: 48, smoke: true, smokeCol: 0x3a2026, light: 0xc04a4a, coreSize: 0.4 },
  // The Rimewake: a shard of ice off the Skald's harp.
  rimeshard: { core: 0xf4fbff, c1: 0x62e8e0, size: 2.1, trail: [0x9fdcf4, 0.5, 0.36], sparks: [0xf4fbff, 0x9fdcf4, 0x62e8e0], rate: 56, light: 0x62e8e0, coreSize: 0.2, boulder: 'rime' },
  // The Undercap: the light out of a Lampbearer's lamp.
  sporeball: { core: 0xe6f7ff, c1: 0x6ab8ff, size: 2.5, trail: [0x6a7ae0, 0.5, 0.4], sparks: [0xd0ecff, 0x6ab8ff, 0xd8b8ff], rate: 54, light: 0x6ab8ff, coreSize: 0.24, boulder: 'spore' },
  // The Squibworks: a Fireworker's rocket.
  squibrocket: { core: 0xfffbe8, c1: 0xff9a30, size: 1.9, trail: [0xffd84a, 0.55, 0.3], sparks: [0xfffbe8, 0xffd84a, 0x4ac0ff], rate: 64, smoke: true, smokeCol: 0xa8a098, light: 0xff9a30, coreSize: 0.16, boulder: 'rocket' },
  // The Midnight Carnival: a knife, turning over.
  thrownknife: { core: 0xf4f8ff, c1: 0xb8d8ff, size: 1.1, trail: [0xc8d4e8, 0.3, 0.2], sparks: [0xffffff, 0xb8d8ff, 0xffc860], rate: 16, light: 0xb8d8ff, coreSize: 0.05, boulder: 'knife' },
  // The Unwritten Tale: a gout of ink, dark, with a wet light on it.
  inkgout: { core: 0x8ab0ff, c1: 0x3a5ab8, size: 0.9, trail: [0x1a1c2c, 0.5, 0.4], sparks: [0x1a1c2c, 0x0c0c16, 0x3e4468], rate: 46, smoke: true, smokeCol: 0x0c0c16, light: 0x7a90b8, coreSize: 0.05, boulder: 'ink' },
  hexbolt: { core: 0xf0e4ff, c1: 0xb06aff, size: 2.2, trail: [0x7e34cc, 0.5, 0.34], sparks: [0xe2c4ff, 0xb06aff, 0x6a2ad8], rate: 56, smoke: true, smokeCol: 0x1a0e2a, light: 0xb06aff, coreSize: 0.3 },
  // The throne casters: a Lightbearer's bolt of white-gold light in a blue shell, a Hellcaster's burning coal.
  lightbolt: { core: 0xfffef2, c1: 0xffd66a, size: 2.6, trail: [0x6fb8ff, 0.52, 0.34], sparks: [0xfffef2, 0xffd66a, 0x6fb8ff], rate: 58, light: 0xffd66a, coreSize: 0.32 },
  hellbolt: { core: 0xffe0a0, c1: 0xff3a1a, size: 2.6, trail: [0xff3a1a, 0.55, 0.32], sparks: [0xffd27a, 0xff8a2a, 0xff3a1a], rate: 60, smoke: true, smokeCol: 0x1a1214, light: 0xff4a1a, coreSize: 0.42 },
  // Velthra's staff and wand: a lobbed bead of glowing amber sap trailing pollen.
  sapbolt: { core: 0xfff6c8, c1: 0xffa21e, size: 2.5, trail: [0xffc23a, 0.6, 0.32], sparks: SAP, rate: 64, light: 0xffb02a, coreSize: 0.38 },
  // Quagmaw's staff and wand: a drifting will-o'-wisp of marsh-gas light that leads its way to the foe.
  wispbolt: { core: 0xe8fff6, c1: 0x2ee8b8, size: 2.5, trail: [0x4af0c4, 0.6, 0.4], sparks: WISP, rate: 64, smoke: true, smokeCol: 0x1e3a30, light: 0x4af0c4, coreSize: 0.36 },
  // A Bogling's spit: a gob of black bog mud with a toxic green froth.
  mudspit: { core: 0x8ed636, c1: 0x3a3020, size: 2.0, trail: [0x4a4028, 0.42, 0.3], sparks: MUD, rate: 36, smoke: true, smokeCol: 0x2a2418, coreSize: 0.3 },
  // Grimthresh's staff and wand: a lobbed wisp of burning wicker trailing chaff and smoke.
  wickerbolt: { core: 0xfff2c0, c1: 0xff6a1a, size: 2.6, trail: [0xff8a1e, 0.6, 0.3], sparks: CHAFF, rate: 66, smoke: true, smokeCol: 0x3a2c22, light: 0xff6a1a, coreSize: 0.4, burns: true },
  orb: { core: 0xf3d6ff, c1: 0xb04dff, size: 2.1, trail: [0xb04dff, 0.36, 0.3], sparks: VOID, rate: 45, coreSize: 0.28 },
  gloom: { core: 0xf0c8ff, c1: 0x7a34e0, size: 2.7, trail: [0x6a2cc8, 0.5, 0.45], sparks: VOID, rate: 55, smoke: true, smokeCol: 0x2a1c44, coreSize: 0.32, homing: true },
  crescent: { core: 0xe9e4ff, c1: 0xb25cff, size: 2.2, trail: [0xb25cff, 0.6, 0.3], sparks: VOID, rate: 50, coreSize: 0 },
  hurlaxe: { core: 0xfff0c8, c1: 0xffa04a, size: 1.5, trail: [0xffb65e, 0.6, 0.34], sparks: [0xffffff, 0xffd27a, 0xff8a2a], rate: 46, light: 0xffa04a, coreSize: 0, axe: true },
  poisonvolley: { c1: 0x6dce4a, size: 1.0, trail: [0x7fe05a, 0.14, 0.3], sparks: TOXIN, rate: 22, arrow: { tip: 0x7fe05a, fletch: 0x4aa83a } },
  plaguearrow: { c1: 0x8a4ad0, size: 1.7, trail: [0x7a3ac8, 0.28, 0.5], sparks: [0xd7ffb0, 0x9a5ae0, 0x6dce4a], rate: 48, smoke: true, smokeCol: 0x2c4a2a, arrow: { tip: 0xb8ff7a, fletch: 0x8a4ad0, thick: 1.5 } },
  hunterbolt: { c1: 0x9cfc8a, size: 1, trail: [0x9cfc8a, 0.14, 0.24], rate: 0, arrow: { tip: 0xdfe6ee, fletch: 0x56bd68 } },
  aimedshot: { c1: 0xffd23f, size: 1.5, trail: [0xffd23f, 0.2, 0.28], sparks: [0xffffff, 0xffd23f], rate: 28, arrow: { tip: 0xfff0b0, fletch: 0xffd23f, thick: 1.2 } },
  snipe: { c1: 0x8fe4ff, size: 1.8, trail: [0xaee9ff, 0.26, 0.5], sparks: [0xffffff, 0x8fe4ff], rate: 36, arrow: { tip: 0xffffff, fletch: 0x8fe4ff, thick: 1.3 } },
  multishot: { c1: 0xffe9b0, size: 1.1, trail: [0xffe9b0, 0.16, 0.26], sparks: [0xffffff, 0xffe9b0], rate: 20, arrow: { tip: 0xffffff, fletch: 0xffc04a } },
  heartseeker: { c1: 0xff4a6a, size: 2.2, trail: [0xff4a6a, 0.34, 0.6], sparks: [0xffffff, 0xff8aa0, 0xff4a6a], rate: 60, light: 0xff4a6a, arrow: { tip: 0xffffff, fletch: 0xff4a6a, thick: 1.6 } },
  arrow: { c1: 0xfff2d0, size: 0, trail: [0xfff2d0, 0.09, 0.14], rate: 0, arrow: { tip: 0xdfe6ee, fletch: COCK_FEATHER } },
  stone: { c1: 0xd9c9a0, size: 0, trail: [0xd9c9a0, 0.12, 0.2], rate: 0 },
  holybolt: { core: 0xfffef6, c1: 0xffe08a, size: 2.3, trail: [0xffe9a0, 0.42, 0.34], sparks: HOLY, rate: 58, light: 0xffe08a, coreSize: 0.3 },
  smite: { core: 0xfffef6, c1: 0xffe08a, size: 2.3, trail: [0xffe9a0, 0.42, 0.34], sparks: HOLY, rate: 58, light: 0xffe08a, coreSize: 0.3 },
  hammerofjustice: { c1: 0xffd98a, size: 1.9, trail: [0xffe9a0, 0.3, 0.3], sparks: HOLY, rate: 44, light: 0xffe08a, hammer: 1 },
  hammerofwrath: { c1: 0xffb040, size: 2.6, trail: [0xffc860, 0.5, 0.42], sparks: [0xfffef6, 0xffe08a, 0xffb040, 0xff7a2a], rate: 70, light: 0xffb040, hammer: 1.45 },
  holyshield: { core: 0xfff6d0, c1: 0xffd98a, size: 2.5, trail: [0xffe9a0, 0.36, 0.32], sparks: HOLY, rate: 42, light: 0xffe08a, coreSize: 0.16, shield: true },
  avengershield: { core: 0xfff6d0, c1: 0xffd98a, size: 2.5, trail: [0xffe9a0, 0.36, 0.32], sparks: HOLY, rate: 42, light: 0xffe08a, coreSize: 0.16, shield: true },
};

function styleOf(p) {
  return STYLES[p.skill] || STYLES[p.kind] || STYLES.arrow;
}

export function buildProjectileMesh(o) {
  const st = STYLES[o.skill] || STYLES[o.kind] || STYLES.arrow;
  const g = new THREE.Group();
  const kind = o.kind;
  if (st.arrow) return buildArrowMesh(st.arrow);
  if (kind === 'stone') {
    rockBolt(g, 0.24, 0xa9a9b2);
    return g;
  }
  if (st.shield || kind === 'holyshield') {
    shieldBolt(g);
    return g;
  }
  if (st.hammer) {
    // A war hammer of light, tumbling end over end (tickProjectile turns `tumble`).
    const tumble = new THREE.Group();
    tumble.name = 'tumble';
    hammerBolt(tumble, st.hammer, st.hammer > 1 ? 0xffb040 : 0xffe9a8);
    g.add(tumble);
    return g;
  }
  if (st.axe) {
    axeBolt(g);
    return g;
  }
  if (kind === 'crescent') {
    crescentBolt(g);
    return g;
  }
  if (st.body) greatBody(g, st.body);
  if (st.body && !st.coreSize) return g;
  const s = st.coreSize || 0.28;
  if (st.boulder) hurledStone(g, st.boulder, o);
  else if (st.rock) rockBolt(g, s, st.rock, st.c1 === 0xffc83a ? st.c1 : null);
  else if (st.shard || st.sparks === ICE) iceBolt(g, s, st.c1);
  else if (st.zap) zapBolt(g, s, st.core, st.c1);
  else if (st.sparks === FIRE || st.burns) fireBolt(g, s, st.core, st.c1);
  else orbBolt(g, s, st.core, st.c1, st.rings || (st.sparks === ARCANE || st.sparks === HOLY ? 2 : 1));
  return g;
}

export function initProjectile(game, p) {
  const st = styleOf(p);
  p.fxStyle = st;
  if (st.sparks === FIRE && p.mesh?.position) flame(game.vfx, p.x || 0, 0, p.z || 0, .58, p.mesh.position);
  if (st.trail) {
    const [c, w, life] = st.trail;
    p.trail = game.vfx.trail(c, { width: w, life, pts: 24, white: st.arrow ? 0.5 : 0.7, step: 0.05 });
  }
}

export function tickProjectile(game, p, dt) {
  const st = p.fxStyle;
  if (!st) return;
  const vfx = game.vfx;
  const m = p.mesh.position;
  // An arrow noses along its flight path, dipping as it falls, and turns about its shaft.
  if (st.arrow && p.mesh.rotation.order === 'YXZ') aimArrow(p.mesh, p.vx, p.vy, p.vz, p.age);
  if (st.hammer) {
    const tumble = p.mesh.getObjectByName('tumble');
    if (tumble) tumble.rotation.x = p.age * 16;
  }
  if (!st.arrow && p.mesh.children) {
    tickBolts(worldSeconds());
    turnBolt(p.mesh, p.age);
  }
  if (p.trail) p.trail.add(m.x, m.y, m.z);
  if (st.size) {
    const pulse = 1 + Math.sin(p.age * 30) * 0.08;
    // The light it sheds round itself: soft enough that its own shape shows through.
    vfx.glowNow(m.x, m.y, m.z, st.c1, st.size * pulse, st.arrow ? 0.7 : 0.42);
    if (st.arrow) vfx.glowNow(m.x, m.y, m.z, 0xffffff, st.size * 0.34 * pulse, 0.6);
  }
  // Its sparks, smoke and crackle leave on World 1's clock with the clock's dice, the same on every screen.
  const ev = (p.fxEv = p.fxEv || {});
  const kind = p.skill || p.kind || 'shot';
  if (st.rate) {
    D.each(clockEvents((ev.s = ev.s || {}), st.rate, `proj:${kind}:spark`, vfx.density), () => {
      const c = D.pick(st.sparks);
      vfx.spark(m.x + R(-0.12, 0.12), m.y + R(-0.12, 0.12), m.z + R(-0.12, 0.12), -p.vx * 0.06 + R(-0.8, 0.8), R(-0.4, 1.2), -p.vz * 0.06 + R(-0.8, 0.8), c, R(0.04, 0.09), R(0.25, 0.5), st.zap ? 0 : 3, 1.5);
    });
  }
  if (st.smoke) {
    D.each(clockEvents((ev.m = ev.m || {}), 22, `proj:${kind}:smoke`, vfx.density), () => {
      game.fx.emit(m.x, m.y, m.z, R(-0.3, 0.3), R(0.4, 1), R(-0.3, 0.3), st.smokeCol || 0x4a4040, R(0.12, 0.2), R(0.4, 0.7), -0.8);
    });
    // And a soft wake of smoke that hangs in the air behind it and climbs (fire lights its first moments).
    D.each(clockEvents((ev.w = ev.w || {}), 12, `proj:${kind}:wake`, vfx.density), () => {
      vfx.puff(m.x + R(-0.1, 0.1), m.y + R(-0.1, 0.1), m.z + R(-0.1, 0.1), -p.vx * 0.04 + R(-0.2, 0.2), R(0.1, 0.4), -p.vz * 0.04 + R(-0.2, 0.2), st.smokeCol || 0x3c3430, R(0.22, 0.32) * (st.size / 2.4 || 1), R(0.8, 1.2), { grow: 2.6, alpha: 0.38, lift: 0.5, drag: 1.6, curl: 0.3, hot: st.sparks === FIRE ? 0.3 : 0 });
    });
  }
  if (st.zap) {
    D.each(clockEvents((ev.z = ev.z || {}), 14, `proj:${kind}:zap`, vfx.density), () => {
      const a = R(0, TAU);
      const r = R(0.3, 0.7);
      vfx.bolt({ x: m.x, y: m.y, z: m.z }, { x: m.x + Math.cos(a) * r, y: m.y + R(-0.4, 0.4), z: m.z + Math.sin(a) * r }, { seg: 3, width: 0.07, jag: 0.15, life: 0.1, branches: 0, color: 0xb5ecff });
    });
  }
  if (st.light && p.skill) vfx.flash(m.x, m.y, m.z, st.light, 2.2, 0.12);
}

export function endProjectile(game, p, ground) {
  const st = p.fxStyle;
  p.trail?.end();
  if (!st) return;
  const m = p.mesh.position;
  const vfx = game.vfx;
  const { x, y, z } = m;
  const key = p.skill || p.kind;
  if (p.splash) return;
  if (st.grand) return void greatBurst(game, st, x, y, z, ground, R);
  switch (key) {
    case 'frostbolt':
    case 'frost':
    case 'icicle':
    case 'icebreath':
      iceBurst(game, x, y, z, key === 'icebreath' ? 0.7 : 1);
      break;
    case 'iceboulder':
      iceBurst(game, x, y, z, 2.1);
      iceShards(game, x, y, z, 12, 6);
      coldMist(game, x, Math.min(y, game.world.heightAt(x, z) + 0.2), z, 1.4);
      break;
    case 'spark':
    case 'bolt':
      zapBurst(game, x, y, z, key === 'spark' ? 0.8 : 1.1);
      break;
    case 'orb':
      voidBurst(game, x, y, z, 0.8, 0xb04dff);
      break;
    case 'gloom':
    case 'crescent':
      voidBurst(game, x, y, z, 1.1, 0x8a3ae0);
      break;
    case 'plaguearrow':
      toxinPuff(game, x, y, z, 1.3);
      break;
    case 'poisonvolley':
      toxinPuff(game, x, y, z, 0.6);
      break;
    case 'snipe':
      vfx.ring(x, y, z, { axis: 'cam', color: 0xaee9ff, r0: 0.1, r1: 1.0, life: 0.22, thick: 0.2 });
      vfx.sparks(x, y, z, [0xffffff, 0xaee9ff], 8, 6, 0.06, 0.3, 6);
      break;
    case 'aimedshot':
      vfx.ring(x, y, z, { axis: 'cam', color: 0xffd23f, r0: 0.1, r1: 0.8, life: 0.2, thick: 0.2 });
      vfx.sparks(x, y, z, [0xffffff, 0xffd23f], 6, 5, 0.06, 0.3, 6);
      break;
    case 'smite':
    case 'holybolt':
      holyBurst(game, x, y, z, 1.05);
      break;
    case 'avengershield':
    case 'holyshield':
      holyBurst(game, x, y, z, 1.35);
      break;
    case 'hammerofjustice':
      // The gavel falls: a flat ring and a short column where it struck.
      holyBurst(game, x, y, z, 1.2);
      vfx.ring(x, y - 0.5, z, { color: 0xffe08a, r0: 0.2, r1: 1.6, life: 0.35, thick: 0.14, fill: 0.2 });
      vfx.ring(x, y + 0.6, z, { color: 0xfffef6, r0: 0.9, r1: 0.3, life: 0.5, thick: 0.08, ease: 'lin' });
      if (ground) earthBlow(game, x, game.world.heightAt(x, z), z, 0.9, { chunks: 5 });
      break;
    case 'hammerofwrath':
      holyBurst(game, x, y, z, 1.9);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xffb040, r0: 0.2, r1: 2.4, life: 0.34, thick: 0.2 });
      vfx.sparks(x, y, z, [0xfffef6, 0xffb040, 0xff7a2a], 18, 8, 0.08, 0.5, 8);
      vfx.flash(x, y, z, 0xffb040, 3.4, 0.2, 18);
      if (ground) earthBlow(game, x, game.world.heightAt(x, z), z, 1.4, { chunks: 9 });
      break;
    case 'stone':
      game.fx.dust(x, y, z, 4, 1, 0xb8b0a0);
      vfx.plume(x, y + 0.1, z, { color: DUST, count: 3, spread: 0.15, out: 0.7, up: 0.5, size: 0.3, grow: 2.4, life: 0.9, alpha: 0.4, lift: 0.1, drag: 2.4 });
      break;
    case 'waterbolt':
      splashSheet(vfx, x, y, z, 1);
      fragments(vfx, 'water', { x, y, z }, 1, 0x83eaff, .68);
      for (let i = 0; i < 2; i++) {
        vfx.ring(x, game.world.heightAt(x, z) + .065, z, { color: 0xa3efff, r0: .12, r1: 1.54 - i*.42, life: .62, thick: .045, delay: .18 + i*.14 });
      }
      vfx.glow(x, y, z, 0xd8fdff, 1.2, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0x18b4e8, 2, 0.28, { grow: 0.45, gain: 0.6 });
      vfx.sparks(x, y, z, WATER, 12, 5, 0.08, 0.45, 9);
      vfx.ring(x, y, z, { axis: 'cam', color: 0x5fd8f0, r0: 0.1, r1: 1, life: 0.24, thick: 0.12 });
      break;
    case 'gravefire':
      vfx.glow(x, y, z, 0xe6fff0, 1.2, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0x3cff8a, 2, 0.3, { grow: 0.45, gain: 0.6 });
      vfx.sparks(x, y, z, [0xc8ffd8, 0x3cff8a, 0x14a85a], 10, 4, 0.08, 0.45, -2);
      vfx.ring(x, y, z, { axis: 'cam', color: 0x3cff8a, r0: 0.1, r1: 0.95, life: 0.24, thick: 0.12 });
      break;
    case 'moonbolt':
      vfx.glow(x, y, z, 0xcc84ff, 2.2, 0.25);
      vfx.sparks(x, y, z, [0x8d45ea, 0xffedff], 16, 5, 0.08, 0.45, 4);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xcc84ff, r0: 0.1, r1: 1, life: 0.24, thick: 0.12 });
      break;
    case 'felbolt':
      vfx.glow(x, y, z, 0xdcffb4, 1.3, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0x3cc624, 2.2, 0.3, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, FEL, 14, 5, 0.08, 0.45, 4);
      vfx.ring(x, y, z, { axis: 'cam', color: 0x86ff4e, r0: 0.1, r1: 1, life: 0.24, thick: 0.12 });
      if (ground) vfx.scorch(x, z, 0.8, 0x0c1408, 0.4, 3);
      break;
    case 'lightbolt':
      vfx.glow(x, y, z, 0xfffef2, 1.4, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0xffd66a, 2.3, 0.3, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, [0xfffef2, 0xffd66a, 0x6fb8ff], 14, 5, 0.08, 0.45, 2);
      vfx.ring(x, y, z, { axis: 'cam', color: 0x6fb8ff, r0: 0.1, r1: 1.1, life: 0.26, thick: 0.12 });
      break;
    case 'hellbolt':
      vfx.glow(x, y, z, 0xffe0a0, 1.2, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0xff3a1a, 2.3, 0.3, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, [0xffd27a, 0xff8a2a, 0xff3a1a], 16, 5, 0.09, 0.5, 6);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xff5a1a, r0: 0.1, r1: 1.1, life: 0.24, thick: 0.12 });
      if (ground) vfx.scorch(x, z, 0.9, 0x140806, 0.45, 3);
      break;
    case 'hexbolt':
      vfx.glow(x, y, z, 0xf0e4ff, 1.2, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0x7e34cc, 2.1, 0.3, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, [0xe2c4ff, 0xb06aff, 0x6a2ad8], 12, 5, 0.08, 0.45, 2);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xb06aff, r0: 0.1, r1: 1, life: 0.24, thick: 0.12 });
      break;
    case 'hurledrock':
    case 'seeingstone':
      if (key === 'seeingstone') vfx.glow(x, y, z, 0xffc83a, 1.4, 0.16, { grow: 0.5 });
      vfx.sparks(x, y, z, [0xc8b08a, 0x8c7e70, 0x5e5248], 14, 5, 0.1, 0.4, 12);
      game.fx.dust(x, Math.max(y, 0), z, 6, 1.4, 0x8c7e70);
      break;
    case 'emberbolt':
    case 'sunbolt':
      vfx.glow(x, y, z, 0xfff4c8, key === 'sunbolt' ? 1.5 : 1.1, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0xff6a12, key === 'sunbolt' ? 2.6 : 1.9, 0.3, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, [0xffd66a, 0xff6a12, 0xc42a06], 14, 5, 0.08, 0.5, 5);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xffb040, r0: 0.1, r1: 1.1, life: 0.24, thick: 0.12 });
      break;
    case 'skullbolt':
    case 'pitbolt':
      vfx.glow(x, y, z, 0xffe4d4, 1.3, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0xff2a3c, 2.3, 0.32, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, [0xffa08a, 0xff2a3c, 0x9a0a1c], 14, 5, 0.08, 0.5, 5);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xff5a5a, r0: 0.1, r1: 1.1, life: 0.24, thick: 0.12 });
      if (ground) vfx.scorch(x, z, 0.8, 0x14060a, 0.4, 3);
      break;
    case 'bloodbolt':
    case 'mothbolt':
    case 'starbolt': {
      const [hi, mid, low] = key === 'bloodbolt' ? [0xff6a72, 0xd8142e, 0x6a0616] : key === 'starbolt' ? [0xf2faff, 0x8fc0ff, 0xffe2a8] : [0xf0f8ff, 0xb0d0ff, 0xa45aff];
      vfx.glow(x, y, z, 0xffffff, 1.2, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, mid, 2.2, 0.32, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, [hi, mid, low], 15, 5, 0.09, 0.55, key === 'bloodbolt' ? 9 : 2);
      vfx.ring(x, y, z, { axis: 'cam', color: hi, r0: 0.1, r1: 1.2, life: 0.26, thick: 0.12 });
      break;
    }
    case 'prismbolt':
    case 'censerbolt':
    case 'dirgebolt': {
      const [hi, mid, low] = { prismbolt: [0x5ae8f0, 0xb79cff, 0xff7ac8], censerbolt: [0xffe09a, 0xffa848, 0x7affc0], dirgebolt: [0xd0fff6, 0x4af0d8, 0x1e6a8a] }[key];
      vfx.glow(x, y, z, 0xffffff, 1.2, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, mid, 2.2, 0.34, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, [hi, mid, low], 16, 5, 0.09, 0.6, key === 'dirgebolt' ? 7 : 2);
      vfx.ring(x, y, z, { axis: 'cam', color: hi, r0: 0.1, r1: 1.3, life: 0.28, thick: 0.12 });
      break;
    }
    case 'sporeball':
      // It comes open, and what is in it hangs about.
      vfx.glow(x, y, z, 0xe6f7ff, 1.4, 0.16, { grow: 0.6 });
      vfx.glow(x, y, z, 0x6ab8ff, 2.6, 0.42, { grow: 0.5, gain: 0.65 });
      vfx.sparks(x, y, z, [0xd0ecff, 0x6ab8ff, 0xd8b8ff], 18, 3.2, 0.09, 0.9, -0.6);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xa4daff, r0: 0.1, r1: 1.4, life: 0.32, thick: 0.12 });
      break;
    case 'squibrocket':
      // It opens like a flower: blue, with a gold middle.
      vfx.glow(x, y, z, 0xfffbe8, 1.5, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0x4ac0ff, 2.5, 0.34, { grow: 0.5, gain: 0.65 });
      vfx.sparks(x, y, z, [0xe6f8ff, 0x4ac0ff, 0x4ac0ff, 0x1a62b0], 24, 6.4, 0.09, 0.6, 4);
      vfx.sparks(x, y, z, [0xfffbe8, 0xffd84a], 10, 2.6, 0.09, 0.5, 3);
      vfx.ring(x, y, z, { axis: 'cam', color: 0x4ac0ff, r0: 0.1, r1: 1.5, life: 0.3, thick: 0.12 });
      break;
    case 'thrownknife':
      vfx.glow(x, y, z, 0xf4f8ff, 0.9, 0.1, { grow: 0.4 });
      vfx.sparks(x, y, z, [0xffffff, 0xb8d8ff, 0xffc860], 12, 5, 0.07, 0.34, 8);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xd8e6ff, r0: 0.08, r1: 0.8, life: 0.2, thick: 0.1 });
      break;
    case 'inkgout':
      // It bursts, and it does not wash out.
      vfx.glow(x, y, z, 0x7a90b8, 1.1, 0.12, { grow: 0.5 });
      vfx.debris(x, y, z, { color: [0x1a1c2c, 0x0c0c16, 0x3e4468], count: 16, speed: 4.6, up: 3.2, size: [0.06, 0.18], life: 0.9 });
      vfx.sparks(x, y, z, [0x8ab0ff, 0x3e4468, 0x1a1c2c], 12, 4, 0.08, 0.4, 9);
      vfx.ring(x, y, z, { axis: 'cam', color: 0x3e4468, r0: 0.1, r1: 1.3, life: 0.28, thick: 0.16 });
      break;
    case 'rimeshard':
      vfx.glow(x, y, z, 0xf4fbff, 1.1, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0x62e8e0, 1.9, 0.3, { grow: 0.45, gain: 0.6 });
      vfx.debris(x, y, z, { color: [0xdcf6ff, 0x9fdcf4, 0x62aece], count: 10, speed: 4, up: 3, size: [0.05, 0.14], life: 1.2 });
      vfx.ring(x, y, z, { axis: 'cam', color: 0x9fdcf4, r0: 0.1, r1: 1.1, life: 0.24, thick: 0.12 });
      break;
    case 'scarabbolt':
    case 'noonlance':
    case 'sunlance':
      vfx.glow(x, y, z, 0xffffff, key === 'scarabbolt' ? 1 : 1.4, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0xffc84a, key === 'scarabbolt' ? 1.8 : 2.4, 0.3, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, key === 'scarabbolt' ? [0xfff0b0, 0xe2a630, 0x2ec4b4] : [0xfffae0, 0xffd25a, 0x3664cc], 14, 5, 0.08, 0.5, 4);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xffe08a, r0: 0.1, r1: 1.1, life: 0.24, thick: 0.12 });
      break;
    case 'ironbolt':
      vfx.glow(x, y, z, 0xffe8b0, 0.8, 0.1, { grow: 0.4 });
      vfx.sparks(x, y, z, [0xffe8b0, 0xff7a1a, 0x86888e], 9, 5, 0.07, 0.32, 9);
      if (ground) game.fx.dust(x, Math.max(y, 0), z, 4, 1, 0x3c3844);
      break;
    case 'pistolshot':
      vfx.glow(x, y, z, 0xfff4d0, 0.9, 0.1, { grow: 0.4 });
      vfx.sparks(x, y, z, [0xfff0c0, 0xffb040, 0xffffff], 8, 5, 0.07, 0.3, 9);
      if (ground) game.fx.dust(x, Math.max(y, 0), z, 4, 1, 0x8a8a92);
      break;
    case 'wickerbolt':
      vfx.glow(x, y, z, 0xfff2c0, 1.2, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0xff6a1a, 2.1, 0.3, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, CHAFF, 14, 5, 0.08, 0.5, 7);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xffc04a, r0: 0.1, r1: 1, life: 0.24, thick: 0.12 });
      break;
    case 'sapbolt':
      vfx.glow(x, y, z, 0xfff6c8, 1.2, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0xffa21e, 2, 0.28, { grow: 0.45, gain: 0.6 });
      vfx.sparks(x, y, z, SAP, 12, 5, 0.08, 0.45, 6);
      vfx.ring(x, y, z, { axis: 'cam', color: 0x8fe35a, r0: 0.1, r1: 0.9, life: 0.24, thick: 0.12 });
      break;
    case 'wispbolt':
      vfx.glow(x, y, z, 0xe8fff6, 1.2, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0x2ee8b8, 2.1, 0.3, { grow: 0.5, gain: 0.6 });
      vfx.sparks(x, y, z, WISP, 12, 4, 0.08, 0.5, -1.5);
      vfx.ring(x, y, z, { axis: 'cam', color: 0x4af0c4, r0: 0.1, r1: 0.95, life: 0.26, thick: 0.12 });
      break;
    case 'mudspit':
      vfx.sparks(x, y, z, MUD, 10, 4, 0.09, 0.4, 9);
      game.fx.dust(x, Math.max(y, 0), z, 5, 1, 0x3a3020);
      vfx.debris(x, y, z, { color: [0x3a3020, 0x4a4028, 0x5a4a2c], count: 5, speed: 3, up: 3, size: [0.05, 0.11], life: 1.4, bounce: 0.1 });
      vfx.ring(x, Math.max(y - 0.4, 0.05), z, { color: 0x8ed636, r0: 0.1, r1: 0.9, life: 0.3, thick: 0.14 });
      break;
    case 'cannonball':
    case 'lavabolt':
      vfx.glow(x, y, z, 0xffe08a, 1.3, 0.14, { grow: 0.5 });
      vfx.glow(x, y, z, 0xff5a12, 2.1, 0.28, { grow: 0.45, gain: 0.65 });
      vfx.sparks(x, y, z, FIRE, 10, 5, 0.08, 0.4, 5);
      vfx.ring(x, y, z, { axis: 'cam', color: 0xff8a24, r0: 0.1, r1: 0.9, life: 0.22, thick: 0.14 });
      if (ground) vfx.scorch(x, z, 0.85, 0x140c08, 0.4, 3);
      fireSmoke(game, x, y - 0.2, z, 0.7);
      break;
    default:
      if (ground) {
        vfx.sparks(x, Math.max(y, 0), z, [0xfff2d0, 0xd9c9a0], 3, 2, 0.05, 0.25, 8);
        // An arrow in the dirt kicks up a little puff of it.
        vfx.plume(x, Math.max(y, 0), z, { color: DUST, count: 2, spread: 0.1, out: 0.4, up: 0.4, size: 0.22, grow: 2.2, life: 0.8, alpha: 0.35, lift: 0.05, drag: 2.6 });
      }
  }
}

/* ------------------------------------------------------------------ */
/* matter: smoke, dust, mist, gas and debris                           */
/* ------------------------------------------------------------------ */
// The real stuff a blow throws about, laid under the light of the effects above: dust rolling out along the ground,
// chunks of earth and ice that bounce and settle, smoke that climbs off fire, cold mist that creeps, poison gas that
// hangs. Each comes from game.vfx.plume / debris with the dice of its spot: the same on every screen.

const DUST = [0xc2b294, 0xa89878, 0xd2c4a4];
const EARTH = [0x6e5a42, 0x7a6248, 0x8a7458, 0x5a4a36];
const SMOKE = [0x3a3836, 0x4a4644, 0x5c5856];
const MIST = [0xf2fbff, 0xdcefff, 0xc8e6ff];
const ICE_CHUNK = [0xeefaff, 0xc6e8ff, 0x9fd4f0];
const GAS = [0x6dae3a, 0x5a8a30, 0x86c24a, 0x6a4a90];
const VOID_SMOKE = [0x2a1c44, 0x3a2458, 0x4a2c6a];
const HALO_DUST = [0xfff0c8, 0xffe6a8, 0xfff8e0];

/** Earth thrown up by a heavy blow of size r: a ring of dust rolling out over the ground, a billow, and chunks. */
function earthBlow(game, x, y, z, r, o = {}) {
  const v = game.vfx;
  const k = Math.max(0.4, r / 2);
  v.plume(x, y + 0.1, z, { color: o.dust || DUST, count: Math.round(9 + 5 * k), ring: true, spread: r * 0.3, out: r * 2.1, up: 0.45, size: 0.55 + 0.25 * k, grow: 2.6, life: 1.5, alpha: 0.42, lift: 0.12, drag: 2.4, curl: 0.25 });
  v.plume(x, y + 0.2, z, { color: o.dust || DUST, count: Math.round(4 + 3 * k), spread: r * 0.25, out: 0.6, up: 1.4 + k, size: 0.7 + 0.3 * k, grow: 2.8, life: 1.9, alpha: 0.34, lift: 0.2, drag: 1.4, stagger: 0.12 });
  if (o.chunks !== 0) v.debris(x, y + 0.15, z, { color: o.chunk || EARTH, count: o.chunks ?? Math.round(6 + 6 * k), speed: 3 + 2.2 * k, up: 4.5 + 2 * k, size: [0.08, 0.14 + 0.08 * k], spread: r * 0.35, dust: (o.dust || DUST)[0], dir: o.dir });
}

/** Smoke climbing off a fire of size s, lit orange from underneath for its first moments. */
function fireSmoke(game, x, y, z, s = 1) {
  flame(game.vfx, x, y, z, Math.min(2.4, s * 1.35));
  game.vfx.plume(x, y + 0.3, z, { color: SMOKE, count: Math.round(5 + 4 * s), spread: 0.35 * s, out: 0.7 * s, up: 1.8 + s * 0.5, size: 0.6 + 0.35 * s, grow: 3, life: 2.2 + 0.4 * s, alpha: 0.46, lift: 0.9, drag: 1.3, curl: 0.4, hot: 0.22, stagger: 0.2 });
}

/** Cold mist of size s, creeping out low over the ground and thinning. */
function coldMist(game, x, y, z, s = 1) {
  fragments(game.vfx, 'ice', { x, y, z }, Math.min(2, s), 0xa0eaff, .84);
  game.vfx.plume(x, y + 0.15, z, { color: MIST, count: Math.round(6 + 5 * s), ring: s > 1.2, spread: 0.4 * s, out: 1.3 * s, up: 0.25, size: 0.55 + 0.3 * s, grow: 3.2, life: 2.0 + 0.3 * s, alpha: 0.32, lift: -0.04, drag: 1.8, curl: 0.3 });
}

/** Shards of ice broken off with speed sp. */
function iceShards(game, x, y, z, count, sp = 4, dir = null) {
  game.vfx.debris(x, y, z, { color: ICE_CHUNK, count, speed: sp, up: 4 + sp * 0.4, size: [0.06, 0.16], life: 1.8, bounce: 0.22, dust: MIST[0], dir });
}

/** Poison gas of size s that hangs and rolls before it thins. */
function gasCloud(game, x, y, z, s = 1) {
  if (canDetail(game.vfx)) game.vfx.plume(x, y+.06, z, { color: GAS, count: 8, ring: true, spread: s*.56,
    out: s*.52, up: .72, size: .65*s, life: 1.6, alpha: .48, curl: .6, grow: 1.65, stagger: .21 });
  fragments(game.vfx, 'venom', { x, y, z }, s, 0xb2eb45, 1.45);
  game.vfx.plume(x, y + 0.3, z, { color: GAS, count: Math.round(5 + 4 * s), spread: 0.5 * s, out: 0.9 * s, up: 0.5, size: 0.6 + 0.3 * s, grow: 3.2, life: 2.6 + 0.4 * s, alpha: 0.42, lift: 0.12, drag: 2, curl: 0.55, stagger: 0.25 });
}

/* ------------------------------------------------------------------ */
/* shared bursts                                                      */
/* ------------------------------------------------------------------ */

function holyBurstAt(game, x, y, z, s = 1) {
  const v = game.vfx;
  v.glow(x, y, z, 0xffffff, 1.5 * s, 0.12, { grow: 0.55 });
  v.glow(x, y, z, 0xffe08a, 2.7 * s, 0.3, { grow: 0.75 });
  v.ring(x, y, z, { axis: 'cam', color: 0xfff6c4, r0: 0.1, r1: 1.15 * s, life: 0.28, thick: 0.16 });
  v.ring(x, y, z, { axis: 'cam', color: 0xffffff, r0: 0.05, r1: 0.7 * s, life: 0.18, thick: 0.22, delay: 0.04 });
  v.sparks(x, y, z, HOLY, Math.round(12 * s), 5, 0.06, 0.5, 8);
  v.prism(x, y - 0.35, z, { w: 0.26 * s, h: 1.7 * s, segs: 4, color: 0xffe08a, core: 0xfffef6, rise: 0.08, hold: 0.08, fall: 0.28, taper: 0.5, alpha: 0.5 });
}

function iceBurstAt(game, x, y, z, s = 1) {
  fragments(game.vfx, 'ice', { x, y, z }, Math.min(2, s), 0xa0eaff, .84);
  const v = game.vfx;
  v.glow(x, y, z, 0xffffff, 1.6 * s, 0.14, { grow: 0.6 });
  v.glow(x, y, z, 0x7fd0ff, 2.8 * s, 0.3, { grow: 0.8 });
  v.ring(x, y, z, { axis: 'cam', color: 0xbfeaff, r0: 0.1, r1: 1.2 * s, life: 0.28, thick: 0.18 });
  v.sparks(x, y, z, ICE, 14 * s, 5.5, 0.07, 0.55, 9);
  for (let i = 0; i < v.n(5); i++) {
    const a = (i / 5) * TAU + R(0, 0.5);
    v.spark(x, y, z, Math.cos(a) * 3.4, R(1.5, 4), Math.sin(a) * 3.4, 0xe8fbff, 0.14, 0.6, 12, 0.8);
  }
  // Real shards of the bolt break off and fall, and its cold hangs a moment as mist.
  iceShards(game, x, y, z, Math.round(4 * s), 3 + s);
  v.plume(x, y, z, { color: MIST, count: Math.round(3 + 2 * s), spread: 0.2 * s, out: 0.8 * s, up: 0.2, size: 0.35 * s + 0.15, grow: 2.6, life: 1.2, alpha: 0.32, lift: -0.1, drag: 2.2, curl: 0.2 });
  v.flash(x, y, z, 0x8fd4ff, 2.4, 0.2);
}

function zapBurstAt(game, x, y, z, s = 1) {
  later(game, .092, () => game.vfx.bolt({ x, y, z }, { x: x + .3*s, y: y + .86*s, z: z - .5*s },
    { seg: 8, width: .055, life: .09, jag: .16, branches: 2, color: 0xeaffff }));
  const v = game.vfx;
  v.glow(x, y, z, 0xffffff, 1.4 * s, 0.1, { grow: 0.5 });
  v.glow(x, y, z, 0x4ad0ff, 2.6 * s, 0.22, { grow: 0.8 });
  v.ring(x, y, z, { axis: 'cam', color: 0x9fe8ff, r0: 0.1, r1: 1.0 * s, life: 0.2, thick: 0.2, fill: 0.2 });
  for (let i = 0; i < 3; i++) {
    const a = R(0, TAU);
    const r = R(0.8, 1.5) * s;
    v.bolt({ x, y, z }, { x: x + Math.cos(a) * r, y: y + R(-0.5, 0.6), z: z + Math.sin(a) * r }, { seg: 4, width: 0.09, jag: 0.2, life: 0.16, branches: 0, color: 0xb5ecff });
  }
  v.sparks(x, y, z, ZAP, 10 * s, 6, 0.06, 0.35, 5);
  // A curl of scorched air where it struck.
  v.plume(x, y, z, { color: [0x8a8f9a, 0x6a6e78], count: 2, spread: 0.1, out: 0.3, up: 0.6, size: 0.25 * s, grow: 2.4, life: 0.9, alpha: 0.28, lift: 0.5, drag: 1.8 });
  v.flash(x, y, z, 0x6fd8ff, 2.4, 0.16);
}

function voidBurstAt(game, x, y, z, s, color) {
  const v = game.vfx;
  v.glow(x, y, z, 0xffffff, 1.2 * s, 0.1, { grow: 0.5 });
  v.glow(x, y, z, color, 2.8 * s, 0.34, { grow: 0.9 });
  v.ring(x, y, z, { axis: 'cam', color, r0: 1.4 * s, r1: 0.1, life: 0.2, thick: 0.25, ease: 'lin' });
  v.ring(x, y, z, { axis: 'cam', color: 0xe8c8ff, r0: 0.1, r1: 1.5 * s, life: 0.3, thick: 0.14, delay: 0.1 });
  v.sparks(x, y, z, VOID, 12 * s, 4.5, 0.07, 0.6, 3);
  v.plume(x, y, z, { color: VOID_SMOKE, count: Math.round(3 + 2 * s), spread: 0.2 * s, out: 0.9 * s, up: 0.4, size: 0.35 * s + 0.1, grow: 2.8, life: 1.3, alpha: 0.5, lift: 0.4, drag: 1.8, curl: 0.5 });
  v.flash(x, y, z, 0x8a3ae0, 2, 0.2);
}

function toxinPuffAt(game, x, y, z, s = 1) {
  const v = game.vfx;
  for (let i = 0; i < v.n(5); i++) {
    v.glow(x + R(-0.4, 0.4) * s, y + R(0, 0.4), z + R(-0.4, 0.4) * s, i % 2 ? 0x6dce4a : 0x9a5ae0, R(1.2, 2.2) * s, R(0.5, 0.9), { grow: 0.8, vy: R(0.4, 1), gain: 0.7 });
  }
  v.ring(x, y, z, { axis: 'cam', color: 0x8fe35a, r0: 0.1, r1: 1.1 * s, life: 0.3, thick: 0.16 });
  v.sparks(x, y, z, TOXIN, 10 * s, 3, 0.08, 0.7, -0.5, 1, 0.8);
  gasCloud(game, x, y - 0.3, z, s * 0.7);
}

function fireExplosionAt(game, x, y, z, radius) {
  const v = game.vfx;
  const gy = game.world.heightAt(x, z);
  v.glow(x, y, z, 0xffffff, radius * 1.5, 0.12, { grow: 0.6, pow: 1.2 });
  v.glow(x, y, z, 0xffa040, radius * 2.6, 0.3, { grow: 0.7, gain: 0.7 });
  v.glow(x, y + 0.2, z, 0xff4a1a, radius * 3.4, 0.45, { grow: 0.5, gain: 0.35 });
  v.ring(x, gy + 0.12, z, { color: 0xffc040, r0: 0.3, r1: radius * 1.5, life: 0.32, thick: 0.18, fill: 0.2 });
  v.ring(x, gy + 0.14, z, { color: 0xff5a1a, r0: 0.2, r1: radius * 1.9, life: 0.5, thick: 0.08, delay: 0.05 });
  v.ring(x, y, z, { axis: 'cam', color: 0xffd080, r0: 0.2, r1: radius * 1.2, life: 0.25, thick: 0.16 });
  v.sparks(x, y, z, FIRE, 26 * (radius / 2), 8, 0.1, 0.8, 9, 1, 0.4);
  const n = v.n(6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + R(-0.3, 0.3);
    const d = radius * R(0.35, 0.8);
    const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (i % 2 === 0 && canDetail(v)) later(game, .025*i, () => flame(v, px, gy, pz, Math.min(1.55,radius*.5)));
    v.prism(px, gy, pz, { w: R(0.4, 0.6), h: R(1.1, 1.9) * (radius / 2.2), segs: 5, color: 0xe84a10, core: 0xffb040, delay: i * 0.025, rise: 0.12, hold: 0.12, fall: 0.38, flicker: true, tilt: 0.15 });
  }
  for (let i = 0; i < v.n(8); i++) {
    game.fx.emit(x + R(-0.5, 0.5), y, z + R(-0.5, 0.5), R(-1.6, 1.6), R(1.5, 3.2), R(-1.6, 1.6), i % 3 ? 0x4a4040 : 0x2a2626, R(0.16, 0.3), R(0.7, 1.2), -1.2);
  }
  v.scorch(x, z, radius * 0.95, 0x120c08, 0.5, 5);
  // The blast's smoke climbs off it, and a big one throws scorched earth.
  fireSmoke(game, x, Math.max(gy, y - 0.6), z, radius / 1.6);
  if (radius >= 1.8) v.debris(x, gy + 0.2, z, { color: [0x2a1e16, 0x3a2a1e, 0x4a3626, 0x6e5a42], count: Math.round(radius * 3), speed: radius * 2.2, up: 6, size: [0.08, 0.18], spread: radius * 0.3, dust: 0x4a403a });
  v.flash(x, y + 0.5, z, 0xff8a2a, 3, 0.35, 12 + radius * 3);
}

/** A burst at a spot, with the dice of that spot, kind and size: the same burst on every screen. */
const atSpot = (kind, fn) => (game, x, y, z, s = 1, ...rest) => D.use(sparkDice(x, z, kind, Math.round((Number(s) || 1) * 10)), () => fn(game, x, y, z, s, ...rest));
export const holyBurst = atSpot('holyBurst', holyBurstAt);
export const iceBurst = atSpot('iceBurst', iceBurstAt);
export const zapBurst = atSpot('zapBurst', zapBurstAt);
export const voidBurst = atSpot('voidBurst', voidBurstAt);
export const toxinPuff = atSpot('toxinPuff', toxinPuffAt);
export const fireExplosion = atSpot('fireExplosion', fireExplosionAt);

/* ------------------------------------------------------------------ */
/* helpers                                                            */
/* ------------------------------------------------------------------ */

function yawOf(f) {
  return Math.atan2(f.x, f.z);
}

function handPos(p) {
  const slot = p.model?.heldSlot;
  if (slot) {
    p.obj.updateMatrixWorld(true);
    slot.getWorldPosition(tmpV);
    return { x: tmpV.x, y: tmpV.y, z: tmpV.z };
  }
  return { x: p.pos.x + p.facing.x * 0.6, y: p.pos.y + 1.2, z: p.pos.z + p.facing.z * 0.6 };
}

const WARCRY_AURA = [0xffe0c0, 0xff7a4a, 0xff3a2a];
const PACK_AURA = [0xfff0c0, 0xffa850, 0xe86a2a];

/**
 * The lasting auras War Cry and Pack Tactics start at the cast, for a hunter whose cast this screen never saw (they
 * came into view while the buff ran): the rest of the aura, for as long as the buff has left.
 */
export function keepBuffAuras(game) {
  const p = game.player;
  const store = game.vfxAuras || {};
  if (p?.warcryT > 0 && !store.warcry) aura(game, 'warcry', WARCRY_AURA, () => game.player.warcryT > 0);
  if (p?.packT > 0 && !store.pack) aura(game, 'pack', PACK_AURA, () => game.player.packT > 0);
  for (const [key, field, colors, rate] of ROGUE_AURAS) {
    if (p?.[field] > 0 && !store[key]) aura(game, key, colors, () => game.player[field] > 0, { rate });
  }
}

/** The Rogue's short buffs that show on the hunter while they last: aura key, the timer that runs it, its colours. */
const STEEL = [0xffffff, 0xe8ecff, 0xa98bff];
const SHADE = [0xc9b8ff, 0x8a7bd8, 0x4a2c6a];
const HASTE_GOLD = [0xfff6c4, 0xffd866, 0xe8a020];
const BLOOD = [0xffd0c8, 0xe2495f, 0x8a1626];
const ROGUE_AURAS = [
  ['evasion', 'evasionT', SHADE, 20],
  ['sprint', 'sprintT', HASTE_GOLD, 22],
  ['flurry', 'flurryT', STEEL, 24],
  ['crip', 'cripT', TOXIN, 14],
  ['dance', 'danceT', SHADE, 16],
  ['blur', 'blurT', HASTE_GOLD, 36],
];
function rogueAura(game, key) {
  const [, field, colors, rate] = ROGUE_AURAS.find((a) => a[0] === key);
  return aura(game, key, colors, () => game.player[field] > 0, { rate });
}

/** A hunter gone in a breath of dark smoke, or stepping out of one. */
function shadowPuff(game, x, y, z, out = false, big = 1) {
  const v = game.vfx;
  v.plume(x, y + 0.2, z, { color: VOID_SMOKE, count: Math.round(7 * big), ring: true, spread: out ? 0.2 : 0.9 * big, out: out ? 1.5 * big : 0.25, up: 0.9, size: 0.7 * big, grow: 1.8, life: 1.1, alpha: 0.6, lift: 0.3, drag: 1.8, curl: 0.7 });
  v.ring(x, y + 0.1, z, { color: 0x8a7bd8, r0: out ? 0.2 : 1.6 * big, r1: out ? 1.6 * big : 0.2, life: 0.32, thick: 0.09, fill: 0.15, ease: out ? undefined : 'in' });
  v.glow(x, y + 1, z, 0x4a2c6a, 2.6 * big, 0.36, { grow: out ? 0.5 : -0.4, gain: 0.7 });
  v.sparks(x, y + 1, z, SHADE, Math.round(10 * big), out ? 3.5 : 2, 0.06, 0.5, 0, 1);
}

function aura(game, key, color, active, o = {}) {
  const v = game.vfx;
  const store = (game.vfxAuras = game.vfxAuras || {});
  if (store[key]) store[key].dead = true;
  const a = v.add({
    update: (dt, self) => {
      if (self.dead || !active()) {
        if (store[key] === self) store[key] = null;
        return false;
      }
      const p = game.player;
      D.each(actorEvents(p, self, o.rate ?? 26, `aura:${key}`, v.density), () => {
        const ang = R(0, TAU);
        const r = R(0.3, 0.7);
        v.spark(p.pos.x + Math.cos(ang) * r, p.pos.y + R(0.1, 0.5), p.pos.z + Math.sin(ang) * r, 0, R(1.2, 2.6), 0, D.pick(color), R(0.05, 0.09), R(0.5, 0.9), -0.5, 0.2);
      });
      v.glowNow(p.pos.x, p.pos.y + 0.12, p.pos.z, color[color.length > 2 ? 2 : 0], 1.7 + Math.sin(self.t * 9) * 0.15, 0.35);
      return true;
    },
  });
  store[key] = a;
  return a;
}

/* ------------------------------------------------------------------ */
/* melee swings                                                       */
/* ------------------------------------------------------------------ */

const SWING = {
  blade: { c: 0xfff2c0, h: 0xffffff },
  budgeblade: { c: 0xb8ff7a, h: 0xffffff },
  budgegreatsword: { c: 0xb8ff8a, h: 0xfff09a },
  darkgreatsword: { c: 0xc78bff, h: 0xf0e0ff },
  volcgreatsword: { c: 0xff6a12, h: 0xffe08a },
  grandgreatsword: { c: 0x28e0ff, h: 0xd8fdff },
  varkgreatsword: { c: 0xffb040, h: 0xffe6a0 },
  morrowgreatsword: { c: 0x3cff8a, h: 0xc8ffd8 },
  bellgreatsword: { c: 0x46f0c0, h: 0xc8fff0 },
  bellwardenclaw: { c: 0x46f0c0, h: 0xc8fff0 },
  velthgreatsword: { c: 0xff3a5a, h: 0xffd0b0 },
  skyrgreatsword: { c: 0x8ac8ff, h: 0xeaf6ff },
  quaggreatsword: { c: 0x4af0c4, h: 0xe8fff6 },
  grimgreatsword: { c: 0xff7a1e, h: 0xffe6a0 },
  sobekgreatsword: { c: 0xe0623a, h: 0xffe2c0 },
  coppergreatsword: { c: 0xffc890, h: 0xffe8c8 },
  irongreatsword: { c: 0xe6edf5, h: 0xffffff },
  steelgreatsword: { c: 0xdde8f5, h: 0xffffff },
  mithrilgreatsword: { c: 0xa8d8ff, h: 0xf0faff },
  adamitegreatsword: { c: 0x9ae6a8, h: 0xe6ffe8 },
  titaniumgreatsword: { c: 0xf2f6fb, h: 0x9fc4ff },
  platinumgreatsword: { c: 0xfff0c0, h: 0xffd95a },
  runegreatsword: { c: 0x8fd8ff, h: 0xd8c8ff },
  dragonitegreatsword: { c: 0xff7a30, h: 0xffd166 },
  ...Object.fromEntries(LEGEND_SWORDS.map((w) => [w.id, { c: w.col, h: w.hot }])),
  dual: { c: 0xd7f4ff, h: 0xffffff },
  axe: { c: 0xffe0b0, h: 0xffffff },
  hammer: { c: 0xffd9a0, h: 0xffffff },
  darkscythe: { c: 0xb25cff, h: 0xf0e0ff },
  yetisword: { c: 0x9fdcff, h: 0xffffff },
  yetigreatsword: { c: 0x9fdcff, h: 0xffffff },
  yetidual: { c: 0xbfeaff, h: 0xffffff },
  yetihammer: { c: 0xbfeaff, h: 0xffffff },
  yetispear: { c: 0xbfeaff, h: 0xffffff },
  yetiscythe: { c: 0x9fdcff, h: 0xffffff },
  tigerclaws: { c: 0xff9a3a, h: 0xfff0c0 },
  tigerspear: { c: 0xff9a3a, h: 0xfff0c0 },
  raptorsaber: { c: 0xd2da72, h: 0xffffff },
  raptorscythe: { c: 0xd2da72, h: 0xffffff },
  rexblade: { c: 0xf0e6cc, h: 0xffa818 },
  rexgreatsword: { c: 0xf0e6cc, h: 0xffa818 },
  rexhammer: { c: 0xdccfac, h: 0xffa818 },
  rexspear: { c: 0xf0e6cc, h: 0xffa818 },
  piratecutlass: { c: 0xdfe8f5, h: 0xffe9a0 },
  piratedual: { c: 0xdfe8f5, h: 0xffe9a0 },
  piratecleaver: { c: 0xe8eef8, h: 0xffd95a },
  cursedblade: { c: 0x5cff9a, h: 0xe0ffe8 },
  demonsword: { c: 0xff3a1a, h: 0xffd0a0 },
  holyhammer: { c: 0x9fd0ff, h: 0xffffff },
  varkarnhammer: { c: 0xffb040, h: 0xfff6d8 },
  vaelsaber: { c: 0x9a5cff, h: 0xe8dcff },
  vaelgreatsword: { c: 0x9a5cff, h: 0xe8dcff },
  vaeldagger: { c: 0x9a5cff, h: 0xe8dcff },
  noctyrdual: { c: 0x9a5cff, h: 0xe8dcff },
  noctyrgreatsword: { c: 0x9a5cff, h: 0xe8dcff },
  noctyrblade: { c: 0x9a5cff, h: 0xe8dcff },
  ...GRAND_SLASHES,
  hellsword: { c: 0xff2a3c, h: 0xffe4d4 },
  helldagger: { c: 0xff2a3c, h: 0xffe4d4 },
  hellhammer: { c: 0xff2a3c, h: 0xffe4d4 },
  hellhammer_twohand: { c: 0xff2a3c, h: 0xffe4d4 },
  malzagothgreatsword: { c: 0xff2a3c, h: 0xffe4d4 },
  malzagothmaul: { c: 0xff2a3c, h: 0xffe4d4 },
  malzagothdagger: { c: 0xff2a3c, h: 0xffe4d4 },
  sphinxsword: { c: 0xffc84a, h: 0xfffae0 },
  sphinxdagger: { c: 0xffc84a, h: 0xfffae0 },
  sphinxhammer: { c: 0xffc84a, h: 0xfffae0 },
  sphinxhammer_twohand: { c: 0xffc84a, h: 0xfffae0 },
  ankharetgreatsword: { c: 0xffc84a, h: 0xfffae0 },
  ankharetmaul: { c: 0xffc84a, h: 0xfffae0 },
  ankharetdagger: { c: 0xffc84a, h: 0xfffae0 },
  gorrimaxe: { c: 0xf25c0a, h: 0xffb648 },
  gorrimhammer: { c: 0xf25c0a, h: 0xffb648 },
  gorrimdagger: { c: 0xf25c0a, h: 0xffb648 },
  blackrockaxe: { c: 0xff8a2a, h: 0xffd98a },
  blackrockmaul: { c: 0xff8a2a, h: 0xffd98a },
  blackrockhammer: { c: 0xff8a2a, h: 0xffd98a },
  juggernautmaul: { c: 0xffd66a, h: 0xeaf6ff },
  shadowkinggreatsword: { c: 0x7a2ae0, h: 0xe0b8ff },
  malgrathdagger: { c: 0xff3a1a, h: 0xffc27a },
};

/** A swing's effects, with the dice of this hunter's swing number (relayed with the swing): the same on every screen. */
export function meleeSwing(game, p, it, combo, reach, shape = null) {
  return D.use(actorDice(p, 'swing', p?.attackId | 0), () => swingAt(game, p, it, combo, reach, shape));
}

function swingAt(game, p, it, combo, reach, shape) {
  const v = game.vfx;
  const f = p.facing;
  const yaw = yawOf(f);
  const spec = SWING[it.held] || greatSwing(it.held) || SWING.blade;
  const heavy = shape ? !!shape.heavy : combo === 2;
  const x = p.pos.x;
  const z = p.pos.z;
  const big = it.style === 'twohand' || it.dur > 0.5;
  const radius = Math.max(1.3, reach * 0.88);
  const thick = reach * (big ? 0.32 : 0.22);
  if (shape?.thrust) {
    // A thrust reads as a narrow, long streak down the weapon line, the air parting in rings off its point.
    const ty = p.pos.y + 1.1;
    const line = (k0, k1) => [{ x: x + f.x * radius * k1, y: ty, z: z + f.z * radius * k1 }, { x: x + f.x * radius * k0, y: ty, z: z + f.z * radius * k0 }];
    v.streak?.(...line(0.35, 1.25), { color: spec.c, width: heavy ? 0.3 : 0.2, life: heavy ? 0.28 : 0.22 });
    v.streak?.(...line(0.4, 1.36), { color: 0xffffff, width: 0.07, life: heavy ? 0.24 : 0.18 });
    // The air is drawn in along the shaft and meets at the point.
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + combo * 0.5;
      const w = heavy ? 0.5 : 0.36;
      const out = Math.cos(a) * w;
      const from = radius * (0.3 + (i % 3) * 0.12);
      v.streak?.({ x: x + f.x * radius * 1.22, y: ty, z: z + f.z * radius * 1.22 }, { x: x + f.x * from - f.z * out, y: ty + Math.sin(a) * w, z: z + f.z * from + f.x * out }, { color: i % 2 ? spec.c : spec.h, width: 0.06, life: heavy ? 0.26 : 0.2 });
    }
    for (let i = 0; i < (heavy ? 3 : 2); i++) {
      const d = radius * (1.05 - i * 0.24);
      v.ring(x + f.x * d, ty, z + f.z * d, { axis: f, color: i ? spec.c : spec.h, r0: 0.06, r1: (heavy ? 0.62 : 0.4) + i * 0.12, life: 0.18 + i * 0.03, thick: 0.12, delay: i * 0.02, gain: 0.8 });
    }
    if (heavy) {
      const gx = x + f.x * reach * 0.95;
      const gz = z + f.z * reach * 0.95;
      v.ring(gx, p.pos.y + 1.1, gz, { axis: f, color: 0xffd27a, r0: 0.1, r1: 1.1, life: 0.24, thick: 0.18, fill: 0.15 });
      v.sparks(gx, p.pos.y + 1.1, gz, [0xffd27a, 0xffffff, spec.c], 10, 6, 0.06, 0.35, 4);
    }
  } else if (shape?.spin) {
    // A full reaping circle around the hunter.
    v.slashArc(x, p.pos.y + 1.0, z, yaw, { radius: radius * 1.02, thick: thick * 1.1, sweep: Math.PI * 2 - 0.2, color: spec.c, hot: 0xffd27a, tilt: 0, flip: -1, life: 0.36, sweepT: 0.2, tail: 0.9, from: 0.15 });
    v.ring(x, game.world.heightAt(x, z) + 0.1, z, { color: spec.c, r0: 0.4, r1: radius * 1.1, life: 0.34, thick: 0.12, fill: 0.15 });
  } else if (heavy) {
    const tilt = shape?.tilt ?? 1.2;
    v.slashArc(x, p.pos.y + 1.15, z, yaw, { radius: radius * 1.05, thick: thick * 1.15, sweep: 2.5, color: 0xffd27a, hot: spec.c, tilt, life: 0.32, sweepT: 0.12, grow: 0.15, tail: 0.85, from: 0.42 });
    if (shape?.cross) {
      v.slashArc(x, p.pos.y + 1.15, z, yaw, { radius: radius * 1.0, thick: thick, sweep: 2.3, color: spec.c, hot: 0xffd27a, tilt: -tilt, flip: -1, life: 0.3, sweepT: 0.12, from: 0.42 });
    } else {
      v.slashArc(x, p.pos.y + 1.0, z, yaw, { radius: radius * 0.9, thick: thick * 0.6, sweep: 2.2, color: spec.c, hot: spec.c, tilt: tilt * 0.92, life: 0.26, sweepT: 0.12, from: 0.42, gain: 0.7 });
    }
    const gx = x + f.x * reach * 0.85;
    const gz = z + f.z * reach * 0.85;
    v.ring(gx, game.world.heightAt(gx, gz) + 0.1, gz, { color: 0xffd27a, r0: 0.2, r1: 1.7, life: 0.32, thick: 0.16, fill: 0.2 });
    v.sparks(gx, game.world.heightAt(gx, gz) + 0.15, gz, [0xffd27a, 0xffffff, 0xd9c9a0], 12, 5, 0.07, 0.45, 9);
    v.scorch(gx, gz, 0.9, 0x3a2e20, 0.35, 3);
  } else {
    const dir = shape?.flip ?? (combo === 1 ? -1 : 1);
    const tilt = shape?.tilt ?? dir * 0.38;
    const sweep = shape?.sweep ?? 2.1 + (it.arc || 2) * 0.2;
    v.slashArc(x, p.pos.y + 1.0, z, yaw, { radius, thick, sweep, color: spec.c, hot: spec.c, tilt, flip: dir, life: 0.24, sweepT: 0.09, from: 0.42, gain: 0.75 });
    if (it.style === 'dual' && !shape) {
      v.slashArc(x, p.pos.y + 1.1, z, yaw, { radius: radius * 0.9, thick: thick * 0.8, sweep: 2.0, color: spec.c, hot: spec.h, tilt: -dir * 0.5, flip: -dir, life: 0.24, sweepT: 0.09, from: 0.42, gain: 0.75 });
    }
  }
  const h = handPos(p);
  v.glow(h.x + f.x * 0.55, h.y, h.z + f.z * 0.55, spec.c, 0.42, 0.1, { grow: 0.15, gain: 0.55 });
  legendSwing(game, p, { spec, heavy, shape, radius, thick, reach, yaw, combo });
}

/** Each class's own energy: it echoes every swing and lights every cast circle. */
const CLASS_AURA = {
  warrior: { c: 0xff7a2a, hot: 0xffd27a, dust: 0x4a2e1c },
  paladin: { c: 0xffe08a, hot: 0xfffef0, dust: 0x5a4a2a },
  ranger: { c: 0x8fe35a, hot: 0xeaffc0, dust: 0x2e3a1e },
  mage: { c: 0x8f9cff, hot: 0xe6eaff, dust: 0x2a2a4a },
  rogue: { c: 0xa98bff, hot: 0xf0e6ff, dust: 0x2a2238 },
};
function classAura(game) {
  return CLASS_AURA[game.progress?.classId] || CLASS_AURA.warrior;
}

/**
 * The heroic layer on top of every melee swing: an afterimage crescent in the class's energy,
 * sparks thrown off the edge, and for finishers a wave that tears forward, a pillar of light at
 * the point of impact and, when the hunter came down out of a leap, a ground-shaking landing.
 */
function legendSwing(game, p, o) {
  const v = game.vfx;
  const f = p.facing;
  const au = classAura(game);
  const { spec, heavy, shape, radius, thick, reach, yaw, combo } = o;
  const x = p.pos.x;
  const z = p.pos.z;
  const y = p.pos.y + 1.0;
  const step = p.attackStep;
  if (!shape?.thrust) {
    const dir = shape?.flip ?? (combo === 1 ? -1 : 1);
    const tilt = shape?.spin ? 0 : shape?.tilt ?? dir * 0.38;
    const sweep = shape?.spin ? Math.PI * 2 - 0.2 : heavy ? 2.6 : (shape?.sweep ?? 2.3);
    // Afterimage: a wider, softer crescent a beat behind the blade.
    v.slashArc(x, y + 0.05, z, yaw, { radius: radius * 1.22, thick: thick * 0.55, sweep, color: au.c, hot: au.hot, tilt, flip: dir, life: heavy ? 0.36 : 0.24, sweepT: heavy ? 0.14 : 0.1, from: 0.3, delay: 0.035, gain: heavy ? 0.7 : 0.4, tail: 0.9 });
    if (heavy) v.slashArc(x, y + 0.1, z, yaw, { radius: radius * 1.42, thick: thick * 0.32, sweep, color: au.hot, hot: 0xffffff, tilt, flip: dir, life: 0.4, sweepT: 0.16, from: 0.25, delay: 0.07, gain: 0.4, tail: 0.95 });
  }
  // Sparks flung off the cutting edge, fanned across the arc.
  const n = v.n(heavy ? 14 : 6);
  for (let i = 0; i < n; i++) {
    const a = yaw + R(-1, 1) * (shape?.spin ? Math.PI : shape?.thrust ? 0.15 : 0.9);
    const dx = Math.sin(a);
    const dz = Math.cos(a);
    const sp = R(4, heavy ? 11 : 7);
    v.spark(x + dx * radius * 0.9, y + R(-0.3, 0.4), z + dz * radius * 0.9, dx * sp, R(0.5, 3), dz * sp, i % 3 ? au.c : au.hot, R(0.04, 0.07), R(0.25, 0.5), 5, 1.2);
  }
  if (!heavy) return;
  const gx = x + f.x * reach * 0.85;
  const gz = z + f.z * reach * 0.85;
  const gy = game.world.heightAt(gx, gz);
  // A wave of force tears on past the blade.
  for (let i = 1; i <= 3; i++) {
    const d = reach * (0.55 + i * 0.5);
    v.slashArc(x + f.x * d, y, z + f.z * d, yaw, { radius: radius * (0.7 - i * 0.08), thick: thick * (0.9 - i * 0.18), sweep: 1.7 - i * 0.2, color: au.c, hot: au.hot, tilt: shape?.tilt ?? 1.2, life: 0.22, sweepT: 0.08, delay: 0.05 + i * 0.045, gain: 0.8 - i * 0.15, tail: 0.9 });
  }
  v.prism(gx, gy, gz, { w: 0.42, h: 3.2, segs: 5, color: au.c, core: au.hot, rise: 0.05, hold: 0.06, fall: 0.26, taper: 0.25, alpha: 0.55 });
  v.ring(gx, gy + 0.12, gz, { color: au.hot, r0: 0.3, r1: 2.6, life: 0.42, thick: 0.1, delay: 0.06 });
  v.flash(gx, gy + 1, gz, au.c, 3.2, 0.2);
  if (step?.leap) {
    // Landing out of a leap: the ground answers, and the way down still hangs in the air behind.
    leaveGhost(v, p, { color: au.c, hot: au.hot, life: 0.3, gain: 0.6 });
    const big = Math.min(1.6, 0.8 + step.leap[0]);
    v.ring(x, p.pos.y + 0.1, z, { color: au.c, r0: 0.4, r1: 3.2 * big, life: 0.5, thick: 0.2, fill: 0.12 });
    v.ring(x, p.pos.y + 0.14, z, { color: 0xffffff, r0: 0.2, r1: 2.0 * big, life: 0.3, thick: 0.12 });
    v.scorch(gx, gz, 0.75 * big, au.dust, 0.3, 3);
    const k = v.n(16);
    for (let i = 0; i < k; i++) {
      const a = (i / k) * TAU + R(0, 0.3);
      const sp = R(3, 6.5) * big;
      game.fx?.emit?.(x + Math.cos(a) * 0.5, p.pos.y + 0.15, z + Math.sin(a) * 0.5, Math.cos(a) * sp, R(1.2, 3.2), Math.sin(a) * sp, i % 2 ? 0x8a7a66 : au.dust, R(0.12, 0.24), R(0.4, 0.8), 7);
      v.spark(x + Math.cos(a) * 0.6, p.pos.y + 0.2, z + Math.sin(a) * 0.6, Math.cos(a) * sp * 1.4, R(2.5, 6), Math.sin(a) * sp * 1.4, i % 3 ? au.c : au.hot, 0.06, R(0.35, 0.6), 9, 0.6);
    }
    game.shake?.(0.32 * big);
  }
}

/* ------------------------------------------------------------------ */
/* skills                                                             */
/** Whether the hunter casts through what is in the weapon hand: a war staff or a wand. */
function holdsFocus(p) {
  return /staff|wand/.test(String(p.heldKind || '')) && p.heldTipZ > 0 && !!p.model?.heldSlot;
}

/** The head of the staff or the tip of the wand in the hunter's hand; the hand itself for anyone else. */
export function focusPos(p) {
  if (!holdsFocus(p)) return handPos(p);
  p.obj.updateMatrixWorld(true);
  // A staff or scythe sits slid along its shaft in the fist; measure from where the model actually is.
  tmpV.set(0, 0, p.heldTipZ * 0.94 + (p.model.heldSlot.children?.[0]?.position?.z || 0));
  p.model.heldSlot.localToWorld(tmpV);
  return { x: tmpV.x, y: tmpV.y, z: tmpV.z };
}

/**
 * Where a bolt spell leaves the caster and which way it flies: out of the staff head or wand tip when it is on the
 * line of fire, converging on the hunter's aim; the old chest point otherwise.
 */
export function spellMuzzle(p, ahead = 0.6, height = 1.2) {
  return muzzleAt(p, holdsFocus(p) ? focusPos(p) : null, ahead, height);
}

/** The point (or head) of whatever weapon is in the hunter's hand; the hand itself when it is empty. */
export function weaponTip(p) {
  if (!(p.heldKind && p.heldTipZ > 0 && p.model?.heldSlot)) return handPos(p);
  p.obj.updateMatrixWorld(true);
  // A staff or scythe sits slid along its shaft in the fist; measure from where the model actually is.
  tmpV.set(0, 0, p.heldTipZ * 0.94 + (p.model.heldSlot.children?.[0]?.position?.z || 0));
  p.model.heldSlot.localToWorld(tmpV);
  return { x: tmpV.x, y: tmpV.y, z: tmpV.z };
}

/** Where a paladin's bolt or thrown hammer leaves: off the weapon as it comes level, down the hunter's aim. */
export function weaponMuzzle(p, ahead = 0.6, height = 1.25) {
  return muzzleAt(p, p.heldKind && p.heldTipZ > 0 && p.model?.heldSlot ? weaponTip(p) : null, ahead, height);
}

/** Run a part of an effect a beat later, on the effects clock. */
function later(game, delay, fn) {
  game.vfx.add({ update: (dt, self) => (self.t < delay ? true : (fn(), false)) });
}

/** A bow's arrow rest or a crossbow's nose, in the frame of the hand that holds it; null with neither in hand. */
function shotPoint(p) {
  if (!p.model?.heldSlot) return null;
  const held = String(p.heldKind || '');
  if (/crossbow|gun/.test(held)) return p.heldTipZ > 0 ? [0, 0, p.heldTipZ * 0.96] : null;
  return /bow/.test(held) ? [0.03, 0.1, 0.14] : null;
}

/** Where the arrow sits on the hunter's bow (or the nose of their crossbow); the hand itself for anyone else. */
export function bowPos(p) {
  const at = shotPoint(p);
  if (!at) return handPos(p);
  p.obj.updateMatrixWorld(true);
  tmpV.set(at[0], at[1], at[2]);
  p.model.heldSlot.localToWorld(tmpV);
  return { x: tmpV.x, y: tmpV.y, z: tmpV.z };
}

/** Where a skill's arrow leaves the archer and which way it flies: off the bow in their hand, down their aim. */
export function arrowMuzzle(p, ahead = 0.55, height = 1.2) {
  return muzzleAt(p, shotPoint(p) ? bowPos(p) : null, ahead, height);
}

function muzzleAt(p, h, ahead, height) {
  const f = p.facing;
  const out = { x: p.pos.x + f.x * ahead, y: p.pos.y + height, z: p.pos.z + f.z * ahead, dx: f.x, dz: f.z };
  if (!h) return out;
  const rx = h.x - p.pos.x;
  const rz = h.z - p.pos.z;
  const along = rx * f.x + rz * f.z;
  const side = rx * f.z - rz * f.x;
  const up = h.y - p.pos.y;
  if (!Number.isFinite(along + side + up) || along < 0.3 || along > 2.8 || Math.abs(side) > 0.9 || up < 0.6 || up > 2.0) return out;
  // The shot starts at the focus or the bow but never far off the hunter's line or out of a foe's height, so a
  // sweep caught a frame early or late still flies true; what is left of the offset closes within a few strides.
  const off = Math.max(-0.25, Math.min(0.25, side));
  out.x = p.pos.x + f.x * along + f.z * off;
  out.y = p.pos.y + Math.max(0.95, Math.min(1.45, up));
  out.z = p.pos.z + f.z * along - f.x * off;
  const reach = Math.max(6, along + 3);
  const tx = p.pos.x + f.x * reach - out.x;
  const tz = p.pos.z + f.z * reach - out.z;
  const d = Math.hypot(tx, tz) || 1;
  out.dx = tx / d;
  out.dz = tz / d;
  return out;
}

/**
 * Run `fn` when a keyed cast reaches its release (the thrust, flick or slam a beat after the press), on the
 * world's clock so it lands on the same frame of the animation on every screen. A dead caster releases nothing.
 */
export function atRelease(game, p, delay, fn) {
  const epoch = game.huntEpoch || 0;
  game.vfx.add({
    update: (dt, self) => {
      // Back at camp (or on another hunter) before the release: the cast is dropped.
      if (p.dead || (game.huntEpoch || 0) !== epoch) return false;
      if (self.t < delay) return true;
      fn();
      return false;
    },
  });
}

/* ------------------------------------------------------------------ */

/**
 * Colour and casting hand(s) per skill for the cast flourish: a charge burst
 * at the hand, then a glowing trail that follows the hand through the body
 * animation. R right, L left, B both.
 */
const FLOURISH = {
  leap: [0xffc070, 'B'], hurlaxe: [0xffb65e, 'R'],
  shieldbash: [0x9fd8ff, 'L'], bulwark: [0x9fd8ff, 'L'], ironcitadel: [0xffd98a, 'B'],
  whirlwind: [0xffb347, 'B'], bloodstorm: [0xff3a3a, 'B'], execute: [0xff5a3a, 'B'],
  earthquake: [0xffc070, 'B'], warcry: [0xffd27a, 'B'],
  callwolf: [0xffd27a, 'L'], packtactics: [0xffd27a, 'L'], howl: [0xffe0a0, 'B'],
  poisonvolley: [0x8fe35a, 'R'], toxiccloud: [0x8fe35a, 'L'], plaguearrow: [0x9a5ae0, 'R'],
  aimedshot: [0xfff2c0, 'R'], snipe: [0xfff2c0, 'R'], markedprey: [0xff5a5a, 'L'],
  multishot: [0xffe9b0, 'R'], heartseeker: [0xff4a6a, 'R'], rainofarrows: [0xfff2c0, 'R'], disengage: [0xbfeaff, 'B'],
  venomburst: [0x8fe35a, 'L'], blightstorm: [0x8fe35a, 'L'], callofthewild: [0xffd27a, 'B'], wildhunt: [0xff7a3a, 'B'],
  fireball: [0xff8a1e, 'R'], flamewave: [0xff7a1e, 'B'], meteor: [0xff5a1a, 'B'],
  summonelemental: [0xc9a8ff, 'B'],
  blink: [0x9fd8ff, 'B'], arcanemissiles: [0xb46aff, 'R'], absolutezero: [0xe6f8ff, 'B'],
  frostbolt: [0x9fe0ff, 'R'], icenova: [0xbfeaff, 'B'], glacier: [0x9fe0ff, 'B'],
  spark: [0x8fe8ff, 'R'], chainlightning: [0x8fe8ff, 'R'], thunderclap: [0xb5ecff, 'B'],
  layhands: [0xffe08a, 'B'], smite: [0xfff2c0, 'R'], consecration: [0xffe08a, 'B'],
  crusader: [0xffd27a, 'R'], judgment: [0xfff2c0, 'B'], divinestorm: [0xffe08a, 'B'],
  faithshield: [0x9fd8ff, 'L'], avengershield: [0xffe08a, 'L'], divineprotection: [0xfff6c4, 'B'],
  hammerofjustice: [0xffe08a, 'R'], hammerofwrath: [0xffb040, 'R'], holynova: [0xfff6c4, 'B'], retribution: [0xffb040, 'R'],
  blessingofmight: [0xffc04a, 'R'], divineascension: [0xfffef6, 'B'], lightbringer: [0xfff2c0, 'R'], guardianoflight: [0xffe9a0, 'B'],
  stealth: [0x6a5a9c, 'B'], sinisterstrike: [0xc9b8ff, 'R'], gouge: [0xffd866, 'R'], ambush: [0xe2495f, 'R'],
  evasion: [0xc9b8ff, 'B'], kidneyshot: [0xffb040, 'R'], shadowstep: [0x8a7bd8, 'B'], fanofknives: [0xe8ecff, 'B'],
  cripplingpoison: [0x8fe35a, 'R'], sprint: [0xffd866, 'B'], eviscerate: [0xe2495f, 'R'], smokebomb: [0x6a5a9c, 'L'],
  bladeflurry: [0xe8ecff, 'B'], vanish: [0x6a5a9c, 'B'], deathmark: [0xe2495f, 'R'], thousandcuts: [0xffd866, 'B'], shadowdance: [0x8a7bd8, 'B'],
};

/** The colour a skill's cast glows in, or null for anything that is not one. */
export function skillColor(id) {
  const skill = SKILLS[id];
  const spec = FLOURISH[id] || FLOURISH[skill?.look?.[0]];
  if (spec) return spec[0];
  return skill?.color ? new THREE.Color(skill.color).getHex() : null;
}

/** World position of a hand: the right grip, or the left wrist. */
function handWorld(p, side) {
  const m = p.model;
  const node = side === 'L' ? m?.wristL || m?.offhand : m?.heldSlot;
  if (!node) return handPos(p);
  node.getWorldPosition(tmpV);
  return { x: tmpV.x, y: tmpV.y, z: tmpV.z };
}

/**
 * Shared launch layer for shots, bolts and commands: a sigil at the caster's
 * feet, staggered muzzle rings down the line of fire, a forward cone of sparks
 * and a flash, plus an elemental extra.
 */
function launch(game, p, color, kind) {
  const v = game.vfx;
  const f = p.facing;
  const h = shotPoint(p) ? bowPos(p) : focusPos(p);
  const gy = p.pos.y + 0.08;
  v.ring(p.pos.x, gy, p.pos.z, { color, r0: 0.3, r1: 1.9, life: 0.36, thick: 0.1, fill: 0.1 });
  for (let i = 0; i < 3; i++) {
    const d = 0.5 + i * 0.45;
    v.ring(h.x + f.x * d, h.y, h.z + f.z * d, { axis: f, color: i ? color : 0xffffff, r0: 0.1, r1: 0.55 + i * 0.25, life: 0.2 + i * 0.05, thick: 0.16, delay: i * 0.035 });
  }
  for (let i = 0; i < v.n(12); i++) {
    const a = R(-0.35, 0.35);
    const sp = R(5, 10);
    const dx = f.x * Math.cos(a) - f.z * Math.sin(a);
    const dz = f.x * Math.sin(a) + f.z * Math.cos(a);
    v.spark(h.x, h.y + R(-0.1, 0.1), h.z, dx * sp, R(-0.5, 1.5), dz * sp, i % 3 ? color : 0xffffff, 0.05, 0.3, 2, 1);
  }
  v.flash(h.x, h.y, h.z, color, 2.6, 0.18);
  if (kind === 'fire') {
    v.prism(h.x, h.y - 0.3, h.z, { w: 0.22, h: 0.9, segs: 4, color: 0xff6a1a, core: 0xffd070, rise: 0.06, hold: 0.06, fall: 0.22, flicker: true });
    for (let i = 0; i < v.n(8); i++) v.spark(h.x + R(-0.2, 0.2), h.y, h.z + R(-0.2, 0.2), R(-0.6, 0.6), R(1.5, 3.2), R(-0.6, 0.6), i % 2 ? 0xffb040 : 0xff5a1a, 0.04, R(0.6, 1.1), -1.5, 0.6);
  } else if (kind === 'ice') {
    for (let i = 0; i < v.n(5); i++) v.puff?.(h.x + f.x * R(0.2, 1.2), h.y + R(-0.2, 0.2), h.z + f.z * R(0.2, 1.2), f.x * R(0.4, 1.4), R(0, 0.3), f.z * R(0.4, 1.4), 0xe4f6ff, R(0.25, 0.45), R(0.6, 1), { grow: 2.4, alpha: 0.3, lift: -0.15, curl: 0.3 });
  } else if (kind === 'zap') {
    for (let i = 0; i < 2; i++) {
      const a = R(-0.9, 0.9);
      const dx = f.x * Math.cos(a) - f.z * Math.sin(a);
      const dz = f.x * Math.sin(a) + f.z * Math.cos(a);
      v.bolt(h, { x: h.x + dx * R(0.9, 1.6), y: h.y + R(-0.4, 0.4), z: h.z + dz * R(0.9, 1.6) }, { seg: 4, width: 0.06, jag: 0.25, life: 0.14, branches: 1, color: 0xb5ecff });
    }
  } else if (kind === 'toxin') {
    toxinPuff(game, h.x + f.x * 0.6, h.y, h.z + f.z * 0.6, 0.55);
  } else if (kind === 'wind') {
    for (const off of [-0.35, 0.35]) {
      const ox = -f.z * off;
      const oz = f.x * off;
      v.streak({ x: h.x + ox, y: h.y + off * 0.3, z: h.z + oz }, { x: h.x + ox + f.x * 3.2, y: h.y + off * 0.3, z: h.z + oz + f.z * 3.2 }, { color: 0xfff6e0, width: 0.05, life: 0.18 });
    }
  }
}

/**
 * The heroic layer under every skill: a circle of power drawn at the caster's feet in the class's
 * energy, power gathering in to the body, motes rising through the cast and a burst as it goes off.
 * The great skills (long cooldowns) also raise a ring of light pillars and shake the ground.
 */
function legendCast(game, p, id, color, dur) {
  const v = game.vfx;
  const au = classAura(game);
  const sk = SKILLS[id] || {};
  const great = (sk.cd || sk.cooldown || 0) >= 20 || !!sk.ult;
  const x = p.pos.x;
  const z = p.pos.z;
  const gy = p.pos.y + 0.07;
  const R0 = great ? 2.3 : 1.55;
  const hold = Math.max(0.42, dur + 0.15);
  const at = (dy) => () => ({ x: p.pos.x, y: p.pos.y + 0.07 + dy, z: p.pos.z });
  // The class's own mark is drawn out over the ground in the skill's colour, power is drawn in along it to the body,
  // and it breaks outward as the skill goes off.
  const kind = CLASS_AURA[game.progress?.classId] ? game.progress.classId : 'warrior';
  v.sigil?.(x, gy, z, { kind, color, hot: au.hot, r: R0, life: hold + 0.3, follow: at(0), spin: great ? 2.2 : 1.6, gain: great ? 1 : 0.9 });
  v.ring(x, gy + 0.02, z, { color, r0: R0 * 1.15, r1: 0.25, life: Math.min(0.34, hold * 0.7), thick: 0.08, ease: 'in', follow: at(0.02), gain: 0.4 });
  v.ring(x, gy + 0.03, z, { color, r0: 0.25, r1: R0 * 1.5, life: 0.34, thick: 0.1, delay: Math.min(0.3, hold * 0.6), gain: 0.8 });
  v.flash(x, p.pos.y + 1.1, z, color, great ? 4 : 2.4, 0.22);
  if (great) {
    // A great skill draws a second, wider mark turning the other way, and shafts of light stand on its rim.
    v.sigil?.(x, gy, z, { kind, color: au.c, hot: au.hot, r: R0 * 1.5, life: hold + 0.45, follow: at(0), spin: -1.1, gain: 0.45, delay: 0.08, draw: 0.34 });
    const marks = v.n(6);
    const a0 = R(0, TAU);
    // A rogue's are shafts of shadow, low and violet, with none in the middle to give them away.
    const dark = kind === 'rogue';
    for (let i = 0; i < marks; i++) {
      const a = a0 + (i / marks) * TAU;
      v.prism(x + Math.cos(a) * R0, gy, z + Math.sin(a) * R0, { w: dark ? 0.3 : 0.2, h: dark ? 1.7 : 2.4, segs: 5, color: dark ? 0x5a2cc8 : i % 2 ? color : au.c, core: dark ? 0xa88aff : au.hot, rise: 0.08 + i * 0.02, hold: hold * 0.4, fall: 0.34, taper: 0.3, alpha: dark ? 0.34 : 0.42, kind: 'light' });
    }
    if (!dark) v.prism(x, gy, z, { w: 0.9, h: 5, segs: 6, color, core: au.hot, rise: 0.1, hold: 0.12, fall: 0.4, taper: 0.3, alpha: 0.26, kind: 'light' });
    game.shake?.(0.22);
  }
  // Motes climb off the circle for as long as the cast lasts.
  v.add({
    update: (dt, self) => {
      if (self.t > hold || p.dead) return false;
      D.each(actorEvents(p, self, great ? 70 : 40, `motes:${id}`, v.density), () => {
        const a = R(0, TAU);
        const r = R0 * R(0.55, 1);
        const c = D.roll();
        v.spark(p.pos.x + Math.cos(a) * r, p.pos.y + 0.1, p.pos.z + Math.sin(a) * r, -Math.cos(a) * 0.6, R(1.6, 3.8), -Math.sin(a) * 0.6, c < 0.3 ? au.hot : c < 0.65 ? color : au.c, R(0.04, 0.08), R(0.45, 0.85), -1.2, 0.3);
      });
      return true;
    },
  });
}

export const SKILLFX = {
  /** Charge burst at the casting hand, then a trail that follows the hand through the skill's body animation. */
  castFlourish(game, p, id) {
    const skill = SKILLS[id];
    const spec = FLOURISH[id] || FLOURISH[skill?.look?.[0]] ||
      (skill && skill.kind !== 'passive' ? [new THREE.Color(skill.color || '#ffdf9a').getHex(), 'B'] : null);
    if (!spec || !p?.model) return;
    const [color, hands] = spec;
    const v = game.vfx;
    const dur = Math.max(0.3, (p.castDur || 0.5) * 0.8);
    p.obj?.updateMatrixWorld(true);
    legendCast(game, p, id, color, dur);
    castMotion(v, p, skill, color, dur);
    // A staff or wand is the casting hand: the light gathers on its head and follows it through the cast.
    const sides = holdsFocus(p) ? ['F'] : hands === 'B' ? ['R', 'L'] : [hands];
    const at = (side) => (side === 'F' ? focusPos(p) : handWorld(p, side));
    fragments(v, 'charge', () => at(sides[0]), 1, color, Math.min(.42, dur));
    const trails = sides.map((side) => {
      const h = at(side);
      v.glow(h.x, h.y, h.z, 0xffffff, 0.9, 0.12, { grow: 0.6 });
      v.glow(h.x, h.y, h.z, color, 1.8, 0.28, { grow: 0.7 });
      // Light is thrown off the hand in short needles, all ways, rather than a plain hoop.
      for (let i = 0; i < v.n(7); i++) {
        const a = R(0, TAU);
        const up = R(-0.5, 0.9);
        const l = R(0.35, 0.75);
        const at0 = (d) => ({ x: h.x + Math.cos(a) * d, y: h.y + up * d, z: h.z + Math.sin(a) * d });
        v.streak?.(at0(0.12), at0(l), { color: i % 3 ? color : 0xffffff, width: 0.045, life: R(0.14, 0.24) });
      }
      v.sparks(h.x, h.y, h.z, [0xffffff, color], 8, 3, 0.05, 0.35, 2);
      return { side, tr: v.trail(color, { width: 0.3, life: 0.3, pts: 22, white: 0.45 }) };
    });
    v.add({
      update: (dt, self) => {
        if (self.t > dur || p.dead) {
          for (const t of trails) t.tr.end();
          return false;
        }
        p.obj?.updateMatrixWorld(true);
        for (const t of trails) {
          const h = at(t.side);
          t.tr.add(h.x, h.y, h.z);
          v.glowNow(h.x, h.y, h.z, color, 0.75, 0.75);
          D.each(actorEvents(p, t, 28, `flourish:${t.side}`, v.density), () => v.spark(h.x, h.y, h.z, R(-0.8, 0.8), R(0.4, 1.6), R(-0.8, 0.8), D.roll() < 0.4 ? 0xffffff : color, 0.045, 0.4, -0.5, 0.3));
        }
        return true;
      },
    });
  },

  shieldbash(game, p, hits, reach) {
    const v = game.vfx;
    const f = p.facing;
    const y = p.pos.y + 1.0;
    const yaw = yawOf(f);
    v.slashArc(p.pos.x, y, p.pos.z, yaw, { radius: reach * 0.9, thick: 1.0, sweep: 1.7, color: 0x9fd8ff, hot: 0xffffff, life: 0.24, sweepT: 0.1, tail: 0.9 });
    const cx = p.pos.x + f.x * 1.3;
    const cz = p.pos.z + f.z * 1.3;
    v.ring(cx, y, cz, { axis: f, color: 0xbfe6ff, r0: 0.15, r1: 1.7, life: 0.3, thick: 0.2, fill: 0.2 });
    v.ring(cx, y, cz, { axis: f, color: 0xffffff, r0: 0.1, r1: 1.1, life: 0.2, thick: 0.3, delay: 0.04 });
    v.glow(cx, y, cz, 0xffffff, 2, 0.16, { grow: 0.5 });
    v.glow(cx, y, cz, 0x7fc8ff, 3.2, 0.3, { grow: 0.6 });
    for (let i = 0; i < v.n(12); i++) {
      const a = R(-0.7, 0.7);
      const sp = R(4, 9);
      const dx = f.x * Math.cos(a) - f.z * Math.sin(a);
      const dz = f.x * Math.sin(a) + f.z * Math.cos(a);
      v.spark(cx, y + R(-0.3, 0.3), cz, dx * sp, R(0, 2), dz * sp, i % 2 ? 0xffffff : 0x9fd8ff, 0.08, 0.35, 6, 1);
    }
    if (hits) v.flash(cx, y, cz, 0x9fd8ff, 3, 0.2);
    // The shield's rush drives a breath of dust off the ground ahead of it.
    v.plume(cx, game.world.heightAt(cx, cz) + 0.1, cz, { color: DUST, count: 4, spread: 0.3, out: 0.6, up: 0.3, size: 0.4, grow: 2.4, life: 1, alpha: 0.38, lift: 0.08, drag: 2.2, dir: { x: f.x * 2.2, z: f.z * 2.2 } });
  },

  bulwark(game, p, dur) {
    const v = game.vfx;
    v.dome(() => p.pos, { radius: 1.45, color: 0x9fd8ff, life: dur, lift: 0.95 });
    v.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0x9fd8ff, r0: 0.3, r1: 2.2, life: 0.5, thick: 0.12, fill: 0.2 });
    v.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0xffffff, r0: 0.2, r1: 1.6, life: 0.35, thick: 0.2, delay: 0.08 });
    v.sparks(p.pos.x, p.pos.y + 0.2, p.pos.z, [0xffffff, 0x9fd8ff], 14, 3, 0.07, 0.6, -2, 2, 1);
    v.glow(p.pos.x, p.pos.y + 1, p.pos.z, 0x9fd8ff, 3.4, 0.35, { grow: 0.5 });
  },

  ironcitadel(game, p, dur) {
    const v = game.vfx;
    v.dome(() => p.pos, { radius: 1.65, color: 0xffd98a, life: dur, lift: 0.95 });
    v.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0xffd98a, r0: 0.3, r1: 2.6, life: 0.5, thick: 0.12, fill: 0.2 });
    v.glow(p.pos.x, p.pos.y + 1, p.pos.z, 0xffd98a, 3.6, 0.35, { grow: 0.5 });
    v.prism(p.pos.x, p.pos.y, p.pos.z, { w: 1.1, h: 3.4, segs: 6, color: 0xffd98a, core: 0xfff0c0, rise: 0.12, hold: 0.1, fall: 0.35, taper: 0.4, alpha: 0.3, flicker: true });
    const t0 = game.time;
    v.add({
      update: (dt, self) => {
        if (self.t > dur || p.ironT <= 0 || p.ironHits <= 0) return false;
        for (let i = 0; i < p.ironHits; i++) {
          const a = (game.time - t0) * 2.4 + (i / 3) * TAU;
          v.glowNow(p.pos.x + Math.cos(a) * 1.35, p.pos.y + 1.0 + Math.sin(a * 1.5) * 0.12, p.pos.z + Math.sin(a) * 1.35, 0xffe9b0, 1.0, 0.95);
          v.glowNow(p.pos.x + Math.cos(a) * 1.35, p.pos.y + 1.0 + Math.sin(a * 1.5) * 0.12, p.pos.z + Math.sin(a) * 1.35, 0xffffff, 0.4, 0.9);
        }
        return true;
      },
    });
  },

  whirlwind(game, p, radius, color = 0xffb347, hot = 0xfff0b0) {
    const v = game.vfx;
    const y = p.pos.y;
    v.slashArc(p.pos.x, y + 0.9, p.pos.z, yawOf(p.facing) - 1.5, { radius: radius * 0.92, thick: radius * 0.4, sweep: 5.6, color, hot, life: 0.4, sweepT: 0.24, tail: 0.95, grow: 0.08, follow: () => p.pos, lift: 0.9 });
    v.slashArc(p.pos.x, y + 0.55, p.pos.z, yawOf(p.facing) + 1.2, { radius: radius * 0.78, thick: radius * 0.3, sweep: 5.2, color: hot, hot: 0xffffff, life: 0.34, sweepT: 0.2, flip: -1, tail: 0.9, tilt: 0.12, follow: () => p.pos, lift: 0.55 });
    v.ring(p.pos.x, y + 0.1, p.pos.z, { color, r0: 0.4, r1: radius * 1.15, life: 0.4, thick: 0.1, fill: 0.15 });
    v.ring(p.pos.x, y + 0.12, p.pos.z, { color: hot, r0: 0.3, r1: radius * 0.9, life: 0.3, thick: 0.14, delay: 0.06 });
    const t0 = game.time;
    v.add({
      update: (dt, self) => {
        if (self.t > 0.42) return false;
        const a = self.t * 15;
        // The two blade-ends glow every frame; their sparks leave on World 1's clock, with its dice.
        for (let k = 0; k < 2; k++) {
          const aa = a + k * Math.PI;
          v.glow(p.pos.x + Math.cos(aa) * radius * 0.85, p.pos.y + 0.8, p.pos.z + Math.sin(aa) * radius * 0.85, color, 1.1, 0.22, { grow: 0.4 });
        }
        D.each(actorEvents(p, self, 60, 'whirl'), () => {
          for (let k = 0; k < 2; k++) {
            const aa = a + k * Math.PI;
            v.spark(p.pos.x + Math.cos(aa) * radius * 0.9, p.pos.y + 0.8, p.pos.z + Math.sin(aa) * radius * 0.9, -Math.sin(aa) * 4, R(0.5, 2), Math.cos(aa) * 4, hot, 0.07, 0.35, 4, 1);
          }
        });
        return true;
      },
    });
    game.fx.dust(p.pos.x, p.pos.y, p.pos.z, 8, radius * 1.3, 0xd9c9a0);
    // The spin drags the dust round with it and flings it out low.
    v.plume(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: DUST, count: 9, ring: true, spread: radius * 0.6, out: radius * 1.4, up: 0.35, size: 0.45, grow: 2.6, life: 1.2, alpha: 0.4, lift: 0.1, drag: 2.2, curl: 0.9 });
    ghostRun(v, p, { every: 0.1, time: 0.4, count: 3, color, hot, life: 0.2, gain: 0.3 });
    void t0;
  },

  bloodstorm(game, p, radius) {
    const v = game.vfx;
    SKILLFX.whirlwind(game, p, radius, 0xff3a3a, 0xffd0a0);
    v.slashArc(p.pos.x, p.pos.y + 1.4, p.pos.z, yawOf(p.facing), { radius: radius * 0.85, thick: radius * 0.35, sweep: 5.8, color: 0xc01818, hot: 0xff9a7a, life: 0.46, sweepT: 0.28, tilt: 0.5, follow: () => p.pos, lift: 1.4, flip: -1 });
    const n = v.n(7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const d = radius * 0.8;
      v.prism(p.pos.x + Math.cos(a) * d, p.pos.y, p.pos.z + Math.sin(a) * d, { w: 0.34, h: R(1.4, 2.2), segs: 5, color: 0xc01818, core: 0xff9a7a, delay: i * 0.03, rise: 0.12, hold: 0.1, fall: 0.35, flicker: true, tilt: 0.2 });
    }
    v.glow(p.pos.x, p.pos.y + 1, p.pos.z, 0xff3a3a, radius * 1.8, 0.4, { grow: 0.5, gain: 0.8 });
    v.sparks(p.pos.x, p.pos.y + 0.5, p.pos.z, [0xff3a3a, 0xff9a7a, 0xffffff], 22, 6, 0.09, 0.7, 4, 1.5, 0.5);
    v.flash(p.pos.x, p.pos.y + 1, p.pos.z, 0xff2a2a, 4, 0.35);
  },

  execute(game, p, finisher, hits) {
    const v = game.vfx;
    const f = p.facing;
    const yaw = yawOf(f);
    const col = finisher ? 0xff3a2a : 0xff7a5a;
    v.slashArc(p.pos.x, p.pos.y + 1.2, p.pos.z, yaw, { radius: 2.5, thick: 1.5, sweep: 2.6, color: col, hot: 0xffffff, tilt: 1.2, life: 0.36, sweepT: 0.17, tail: 0.9, grow: 0.15 });
    v.slashArc(p.pos.x, p.pos.y + 1.1, p.pos.z, yaw, { radius: 2.3, thick: 0.8, sweep: 2.4, color: 0xffd0b0, hot: 0xffffff, tilt: 1.2, life: 0.28, sweepT: 0.13 });
    const gx = p.pos.x + f.x * 2.3;
    const gz = p.pos.z + f.z * 2.3;
    const gy = game.world.heightAt(gx, gz);
    for (let i = 0; i < 7; i++) {
      const d = 0.6 + i * 0.55;
      v.glow(p.pos.x + f.x * d, gy + 0.2, p.pos.z + f.z * d, 0xff5a3a, 1.4, 0.4, { delay: i * 0.025, grow: 0.5 });
    }
    v.streak({ x: p.pos.x + f.x * 0.8, y: gy + 0.1, z: p.pos.z + f.z * 0.8 }, { x: p.pos.x + f.x * 4, y: gy + 0.1, z: p.pos.z + f.z * 4 }, { color: col, width: 0.35, life: 0.4, flat: true });
    v.scorch(gx, gz, 1.1, 0x1a0a08, 0.45, 4);
    v.sparks(gx, gy + 0.2, gz, [0xff5a3a, 0xffd0b0, 0xffffff], 16, 6, 0.08, 0.5, 8);
    // The blade bites the ground at the end of the stroke: earth thrown on along the line.
    earthBlow(game, gx, gy, gz, finisher ? 1.3 : 0.9, { chunks: finisher ? 9 : 5, dir: f });
    if (finisher) {
      v.ring(gx, gy + 1, gz, { axis: 'cam', color: 0xff3a2a, r0: 0.2, r1: 2.4, life: 0.35, thick: 0.14 });
      v.glow(gx, gy + 1, gz, 0xffffff, 3.6, 0.2, { grow: 0.7 });
      v.flash(gx, gy + 1, gz, 0xff3a2a, 5, 0.3);
    } else if (hits) v.flash(gx, gy + 1, gz, 0xff7a5a, 2.5, 0.2);
  },

  leapStart(game, p) {
    const v = game.vfx;
    v.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0xd9c9a0, r0: 0.3, r1: 1.8, life: 0.35, thick: 0.16, fill: 0.2 });
    game.fx.dust(p.pos.x, p.pos.y, p.pos.z, 8, 1.8);
    v.plume(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: DUST, count: 7, ring: true, spread: 0.4, out: 1.8, up: 0.4, size: 0.45, grow: 2.6, life: 1.2, alpha: 0.42, lift: 0.1, drag: 2.4 });
    v.sparks(p.pos.x, p.pos.y + 0.3, p.pos.z, [0xffd27a, 0xffffff], 8, 3, 0.07, 0.4, 5);
    ghostRun(v, p, { gap: 1.1, time: 0.5, count: 4, color: 0xffa840, hot: 0xfff0c0, life: 0.3, gain: 0.6 });
    const tr = v.trail(0xffe0a0, { width: 0.55, life: 0.4, pts: 24, white: 0.4 });
    v.add({
      update: (dt, self) => {
        tr.add(p.pos.x, p.pos.y + 0.9, p.pos.z);
        if (self.t > 0.5 || p.dead) {
          tr.end();
          return false;
        }
        return true;
      },
    });
  },

  leapImpact(game, x, y, z, r) {
    const v = game.vfx;
    v.glow(x, y + 0.3, z, 0xffffff, r * 1.6, 0.12, { grow: 0.5 });
    v.glow(x, y + 0.3, z, 0xffd27a, r * 2.4, 0.3, { grow: 0.6 });
    v.ring(x, y + 0.12, z, { color: 0xffe0a0, r0: 0.3, r1: r * 1.6, life: 0.4, thick: 0.15, fill: 0.25 });
    v.ring(x, y + 0.14, z, { color: 0xd9c9a0, r0: 0.2, r1: r * 2.2, life: 0.55, thick: 0.08, delay: 0.06 });
    const n = v.n(9);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R(-0.2, 0.2);
      const d = r * R(0.55, 0.9);
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      v.prism(px, game.world.heightAt(px, pz) - 0.1, pz, { w: R(0.28, 0.42), h: R(0.7, 1.3), segs: 3, color: 0x7a6248, core: 0xd9c9a0, solid: true, taper: 0.5, tilt: 0.35, delay: i * 0.012, rise: 0.1, hold: 0.18, fall: 0.3, onShatter: (sx, sy, sz) => game.fx.dust(sx, sy, sz, 2, 0.8, 0xb8a890) });
      v.streak({ x, y: y + 0.1, z }, { x: x + Math.cos(a) * r * 1.2, y: y + 0.1, z: z + Math.sin(a) * r * 1.2 }, { color: 0xffd27a, width: 0.14, life: 0.45, flat: true });
    }
    v.sparks(x, y + 0.2, z, [0xffd27a, 0xffffff, 0xd9c9a0], 20, 7, 0.09, 0.6, 9);
    game.fx.dust(x, y, z, 14, r * 1.2);
    earthBlow(game, x, y, z, r);
    v.scorch(x, z, r * 0.9, 0x2a1e14, 0.4, 4);
    faultLines(game, x, z, r);
    v.flash(x, y + 0.5, z, 0xffd27a, 4, 0.3, 18);
    game.shake?.(0.18);
  },

  earthquake(game, p, r) {
    const v = game.vfx;
    const x = p.pos.x;
    const z = p.pos.z;
    const y = p.pos.y;
    v.glow(x, y + 0.3, z, 0xffffff, r * 1.4, 0.12, { grow: 0.5 });
    v.glow(x, y + 0.3, z, 0xe8a850, r * 2.4, 0.4, { grow: 0.6, gain: 0.8 });
    for (let i = 0; i < 3; i++) v.ring(x, y + 0.12 + i * 0.01, z, { color: i === 1 ? 0xffffff : 0xe8a850, r0: 0.3, r1: r * (1.3 + i * 0.3), life: 0.4 + i * 0.12, thick: 0.1 + i * 0.03, delay: i * 0.1, fill: i === 0 ? 0.25 : 0 });
    const n = v.n(14);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R(-0.15, 0.15);
      const d = R(0.7, r * 0.95);
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      v.prism(px, game.world.heightAt(px, pz) - 0.15, pz, { w: R(0.3, 0.55), h: R(0.9, 2.0), segs: 4, color: 0x6e5a42, core: 0xc9b89a, solid: true, taper: 0.45, tilt: 0.3, delay: (d / r) * 0.15, rise: 0.12, hold: 0.3, fall: 0.35, onShatter: (sx, sy, sz) => {
        game.fx.dust(sx, sy, sz, 2, 1, 0xb8a890);
        v.debris(sx, sy, sz, { color: EARTH, count: 3, speed: 2.5, up: 3, size: [0.07, 0.15], life: 2, dust: DUST[0] });
      } });
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + 0.2;
      v.streak({ x, y: y + 0.12, z }, { x: x + Math.cos(a) * r * 1.15, y: y + 0.12, z: z + Math.sin(a) * r * 1.15 }, { color: 0xffc070, width: 0.22, life: 0.6, flat: true });
    }
    v.sparks(x, y + 0.2, z, [0xffc070, 0xffffff, 0xd9c9a0], 24, 8, 0.09, 0.7, 9);
    game.fx.dust(x, y, z, 16, r * 1.3);
    earthBlow(game, x, y, z, r * 1.1);
    v.scorch(x, z, r, 0x1a120a, 0.33, 6);
    faultLines(game, x, z, r);
    v.flash(x, y + 0.5, z, 0xe8a850, 4, 0.3, 20);
    game.shake?.(0.22);
  },

  warcry(game, p, radius, dur) {
    const v = game.vfx;
    const x = p.pos.x;
    const z = p.pos.z;
    const y = p.pos.y;
    for (let i = 0; i < 3; i++) {
      v.ring(x, y + 0.12, z, { color: i === 1 ? 0xffd0a0 : 0xff4a3a, r0: 0.4, r1: radius * (0.9 + i * 0.15), life: 0.5 + i * 0.1, thick: 0.1, delay: i * 0.11, fill: i === 0 ? 0.2 : 0 });
      v.ring(x, y + 1.3, z, { axis: 'cam', color: 0xff6a4a, r0: 0.2, r1: 1.6 + i * 0.8, life: 0.4, thick: 0.1, delay: i * 0.1 });
    }
    v.prism(x, y, z, { w: 1.3, h: 5.5, segs: 7, color: 0xff3a2a, core: 0xffb090, rise: 0.14, hold: 0.2, fall: 0.5, taper: 0.4, alpha: 0.3, flicker: true });
    v.glow(x, y + 1.2, z, 0xffffff, 3, 0.14, { grow: 0.6 });
    v.glow(x, y + 1.2, z, 0xff5a3a, 6, 0.5, { grow: 0.7, gain: 0.7 });
    v.sparks(x, y + 0.8, z, [0xffe0c0, 0xff5a3a, 0xff2a1a], 30, 7, 0.1, 0.9, 3, 1, 0.5);
    v.flash(x, y + 1, z, 0xff4a3a, 4, 0.4);
    game.fx.dust(x, y, z, 10, radius * 0.7);
    // The roar blows the dust flat away from the warrior.
    v.plume(x, y + 0.1, z, { color: DUST, count: 10, ring: true, spread: 0.6, out: radius * 1.2, up: 0.3, size: 0.45, grow: 2.8, life: 1.3, alpha: 0.38, lift: 0.08, drag: 2.2 });
    aura(game, 'warcry', WARCRY_AURA, () => game.player.warcryT > 0);
    void dur;
  },

  callwolf(game, x, y, z) {
    const v = game.vfx;
    v.ring(x, y + 0.1, z, { color: 0x9fe8ff, r0: 0.3, r1: 1.6, life: 0.6, thick: 0.1, fill: 0.2 });
    v.ring(x, y + 0.12, z, { color: 0xffffff, r0: 0.2, r1: 1.0, life: 0.4, thick: 0.16, delay: 0.1 });
    v.prism(x, y, z, { w: 0.8, h: 3, segs: 6, color: 0x6fc8ff, core: 0xd0f0ff, rise: 0.15, hold: 0.25, fall: 0.4, taper: 0.4, alpha: 0.3, flicker: true });
    v.glow(x, y + 0.7, z, 0x9fe8ff, 3.2, 0.5, { grow: 0.6 });
    v.sparks(x, y + 0.3, z, [0xffffff, 0x9fe8ff, 0xd2b48c], 18, 3, 0.07, 0.8, -1, 2, 1);
  },

  packtactics(game, p, wolf, dur) {
    const v = game.vfx;
    v.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0xd2b48c, r0: 0.3, r1: 3.2, life: 0.45, thick: 0.1, fill: 0.15 });
    v.glow(p.pos.x, p.pos.y + 1, p.pos.z, 0xffa850, 3.2, 0.3, { grow: 0.5 });
    if (wolf) {
      v.ring(wolf.x, wolf.y + 0.1, wolf.z, { color: 0xffa850, r0: 0.3, r1: 2, life: 0.4, thick: 0.12 });
      v.glow(wolf.x, wolf.y + 0.7, wolf.z, 0xffa850, 3, 0.3, { grow: 0.5 });
    }
    aura(game, 'pack', PACK_AURA, () => game.player.packT > 0);
    void dur;
  },

  howl(game, p, wolf, radius) {
    const v = game.vfx;
    const f = p.facing;
    const y = p.pos.y + 1.55;
    const go = (x, yy, z, fx2, fz2) => {
      for (let i = 0; i < 4; i++) {
        v.ring(x + fx2 * (0.4 + i * 0.35), yy, z + fz2 * (0.4 + i * 0.35), { axis: { x: fx2, y: 0.2, z: fz2 }, color: 0xf0d9a0, r0: 0.25, r1: 2.4 + i * 0.5, life: 0.5, thick: 0.1, delay: i * 0.1 });
      }
    };
    go(p.pos.x, y, p.pos.z, f.x, f.z);
    if (wolf) go(wolf.x, wolf.y + 0.9, wolf.z, f.x, f.z);
    v.ring(p.pos.x, p.pos.y + 0.12, p.pos.z, { color: 0xf0d9a0, r0: 0.4, r1: radius * 1.1, life: 0.5, thick: 0.08 });
    v.glow(p.pos.x, y, p.pos.z, 0xfff0c0, 2.4, 0.4, { grow: 0.7 });
    v.sparks(p.pos.x, y, p.pos.z, [0xfff0c0, 0xf0d9a0], 12, 4, 0.07, 0.6, 0, 0, 0.8);
  },

  poisonvolley(game, p) {
    const v = game.vfx;
    const h = bowPos(p);
    v.glow(h.x, h.y, h.z, 0x8fe35a, 2.2, 0.2, { grow: 0.6 });
    v.ring(h.x + p.facing.x * 0.4, h.y, h.z + p.facing.z * 0.4, { axis: p.facing, color: 0x8fe35a, r0: 0.1, r1: 1.0, life: 0.22, thick: 0.2 });
    v.sparks(h.x, h.y, h.z, TOXIN, 8, 3, 0.07, 0.5, 2);
    launch(game, p, 0x8fe35a, 'toxin');
  },

  aimedshot(game, p) {
    const v = game.vfx;
    const h = bowPos(p);
    const f = p.facing;
    v.ring(h.x + f.x * 0.5, h.y, h.z + f.z * 0.5, { axis: f, color: 0xffd23f, r0: 1.1, r1: 0.1, life: 0.22, thick: 0.18, ease: 'lin' });
    v.ring(h.x + f.x * 0.5, h.y, h.z + f.z * 0.5, { axis: f, color: 0xffffff, r0: 0.1, r1: 1.4, life: 0.25, thick: 0.15, delay: 0.1 });
    v.glow(h.x, h.y, h.z, 0xffd23f, 2.4, 0.22, { grow: 0.6 });
    v.sparks(h.x, h.y, h.z, [0xffffff, 0xffd23f], 8, 5, 0.06, 0.4, 3);
    launch(game, p, 0xffd23f, 'wind');
  },

  snipe(game, p) {
    const v = game.vfx;
    const h = bowPos(p);
    const f = p.facing;
    v.ring(h.x + f.x * 0.5, h.y, h.z + f.z * 0.5, { axis: f, color: 0xaee9ff, r0: 1.4, r1: 0.1, life: 0.26, thick: 0.18, ease: 'lin' });
    v.ring(h.x + f.x * 0.6, h.y, h.z + f.z * 0.6, { axis: f, color: 0xffffff, r0: 0.1, r1: 2.0, life: 0.3, thick: 0.12, delay: 0.12 });
    v.glow(h.x, h.y, h.z, 0xffffff, 2.2, 0.14, { grow: 0.6 });
    v.glow(h.x, h.y, h.z, 0x8fe4ff, 3.4, 0.3, { grow: 0.6 });
    v.streak({ x: h.x, y: h.y, z: h.z }, { x: h.x + f.x * 16, y: h.y, z: h.z + f.z * 16 }, { color: 0xaee9ff, width: 0.18, life: 0.25 });
    v.sparks(h.x, h.y, h.z, [0xffffff, 0x8fe4ff], 10, 6, 0.06, 0.4, 3);
    launch(game, p, 0x8fe4ff, 'wind');
  },

  plaguearrow(game, p) {
    const v = game.vfx;
    const h = bowPos(p);
    v.glow(h.x, h.y, h.z, 0x9a5ae0, 2.6, 0.26, { grow: 0.6 });
    v.glow(h.x, h.y, h.z, 0x8fe35a, 1.6, 0.2, { grow: 0.5 });
    v.sparks(h.x, h.y, h.z, [0xd7ffb0, 0x9a5ae0, 0x6dce4a], 10, 3, 0.07, 0.6, -1);
    launch(game, p, 0x9a5ae0, 'toxin');
  },

  multishot(game, p) {
    const v = game.vfx;
    const h = bowPos(p);
    const f = p.facing;
    const base = Math.atan2(f.x, f.z);
    // A flat fan of five flashes off the bow, one down each arrow's line.
    for (let i = -2; i <= 2; i++) {
      const a = base + i * 0.2;
      const dx = Math.sin(a);
      const dz = Math.cos(a);
      v.streak({ x: h.x, y: h.y, z: h.z }, { x: h.x + dx * 3.2, y: h.y, z: h.z + dz * 3.2 }, { color: i ? 0xffe9b0 : 0xffffff, width: 0.07, life: 0.16 });
      v.spark(h.x, h.y, h.z, dx * 9, R(0, 1), dz * 9, 0xfff2c0, 0.05, 0.3, 2, 1);
    }
    v.ring(h.x + f.x * 0.3, h.y, h.z + f.z * 0.3, { color: 0xffe9b0, r0: 0.2, r1: 1.6, life: 0.24, thick: 0.1 });
    v.glow(h.x, h.y, h.z, 0xffe9b0, 2.4, 0.2, { grow: 0.6 });
    launch(game, p, 0xffe9b0, 'wind');
  },

  heartseeker(game, p) {
    const v = game.vfx;
    const h = bowPos(p);
    const f = p.facing;
    // The air folds in on the arrowhead, then tears open down the whole line of the shot.
    for (let i = 0; i < 3; i++) v.ring(h.x + f.x * (0.4 + i * 0.5), h.y, h.z + f.z * (0.4 + i * 0.5), { axis: f, color: i === 1 ? 0xffffff : 0xff4a6a, r0: 1.6 - i * 0.3, r1: 0.08, life: 0.2, thick: 0.16, ease: 'lin', delay: i * 0.02 });
    for (let i = 0; i < 4; i++) v.ring(h.x + f.x * (1 + i * 1.6), h.y, h.z + f.z * (1 + i * 1.6), { axis: f, color: i % 2 ? 0xffd0d8 : 0xff4a6a, r0: 0.1, r1: 1.5 + i * 0.3, life: 0.3, thick: 0.1, delay: 0.1 + i * 0.03 });
    v.streak({ x: h.x, y: h.y, z: h.z }, { x: h.x + f.x * 22, y: h.y, z: h.z + f.z * 22 }, { color: 0xffffff, width: 0.24, life: 0.22 });
    v.streak({ x: h.x, y: h.y, z: h.z }, { x: h.x + f.x * 22, y: h.y, z: h.z + f.z * 22 }, { color: 0xff4a6a, width: 0.5, life: 0.36 });
    v.glow(h.x, h.y, h.z, 0xffffff, 2.6, 0.16, { grow: 0.6 });
    v.glow(h.x, h.y, h.z, 0xff4a6a, 4.2, 0.4, { grow: 0.6 });
    v.sparks(h.x, h.y, h.z, [0xffffff, 0xff8aa0, 0xff4a6a], 16, 7, 0.06, 0.5, 3);
    // The release kicks dust back past the archer.
    v.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0xffd0d8, r0: 0.4, r1: 2.6, life: 0.4, thick: 0.1, fill: 0.12 });
    for (let i = 0; i < v.n(8); i++) v.spark(p.pos.x + R(-0.3, 0.3), p.pos.y + 0.15, p.pos.z + R(-0.3, 0.3), -f.x * R(2, 5) + R(-1, 1), R(0.4, 1.6), -f.z * R(2, 5) + R(-1, 1), 0xd9c9a0, 0.06, 0.5, 3, 0.8);
    launch(game, p, 0xff4a6a, 'wind');
  },

  /** The signal shaft goes up off the bow; the sky answers over `at` a moment later. */
  rainofarrows(game, p, at, radius) {
    const v = game.vfx;
    const h = bowPos(p);
    const f = p.facing;
    const top = { x: h.x + f.x * 2.4, y: h.y + 9, z: h.z + f.z * 2.4 };
    v.streak({ x: h.x, y: h.y, z: h.z }, top, { color: 0xfff2c0, width: 0.1, life: 0.3 });
    v.streak({ x: h.x, y: h.y, z: h.z }, top, { color: 0xffffff, width: 0.04, life: 0.4 });
    v.ring(h.x, h.y + 0.5, h.z, { color: 0xfff2c0, r0: 0.1, r1: 0.8, life: 0.22, thick: 0.14 });
    v.glow(h.x, h.y, h.z, 0xfff2c0, 2.2, 0.2, { grow: 0.6 });
    v.sparks(h.x, h.y, h.z, [0xffffff, 0xfff2c0], 8, 4, 0.06, 0.4, 2);
    // Over the target: the mark closes on the ground and the first flight comes down inside it.
    v.ring(at.x, at.y + 0.1, at.z, { color: 0xfff2c0, r0: radius * 1.5, r1: radius, life: 0.4, thick: 0.1, ease: 'lin' });
    v.ring(at.x, at.y + 0.12, at.z, { color: 0xffffff, r0: 0.3, r1: radius, life: 0.5, thick: 0.08, fill: 0.14, delay: 0.3 });
    v.glow(at.x, at.y + 6, at.z, 0xfff2c0, radius * 1.6, 0.5, { grow: 0.4, delay: 0.15 });
    for (let i = 0; i < v.n(14); i++) {
      const a = R(0, Math.PI * 2);
      const d = Math.sqrt(R(0, 1)) * radius;
      const x = at.x + Math.cos(a) * d;
      const z = at.z + Math.sin(a) * d;
      later(game, 0.3 + i * 0.02, () => v.streak({ x: x - f.x * 1.2, y: at.y + 7, z: z - f.z * 1.2 }, { x, y: at.y + 0.15, z }, { color: i % 3 ? 0xfff2c0 : 0xffffff, width: 0.06, life: 0.2 }));
      // Each shaft punches a puff of dirt where it lands.
      later(game, 0.4 + i * 0.02, () => v.plume(x, game.world.heightAt(x, z) + 0.05, z, { color: DUST, count: 2, spread: 0.1, out: 0.5, up: 0.5, size: 0.26, grow: 2.4, life: 0.9, alpha: 0.38, lift: 0.05, drag: 2.4 }));
    }
  },

  /** A slide of dust where the ranger stood and a pale wake back along the spring. */
  disengage(game, p, radius) {
    const v = game.vfx;
    const f = p.facing;
    const x = p.pos.x;
    const y = p.pos.y;
    const z = p.pos.z;
    v.ring(x, y + 0.1, z, { color: 0xbfeaff, r0: 0.3, r1: radius, life: 0.4, thick: 0.1, fill: 0.15 });
    v.ring(x, y + 0.12, z, { color: 0xffffff, r0: 0.2, r1: radius * 0.6, life: 0.26, thick: 0.14 });
    for (let i = 0; i < 3; i++) v.ring(x - f.x * (0.5 + i * 0.8), y + 1 + i * 0.25, z - f.z * (0.5 + i * 0.8), { axis: f, color: i ? 0xbfeaff : 0xffffff, r0: 0.9 - i * 0.15, r1: 0.2, life: 0.3, thick: 0.08, delay: i * 0.06 });
    for (let i = 0; i < v.n(12); i++) v.spark(x + R(-0.4, 0.4), y + 0.12, z + R(-0.4, 0.4), f.x * R(1.5, 4) + R(-1.2, 1.2), R(0.5, 2), f.z * R(1.5, 4) + R(-1.2, 1.2), i % 3 ? 0xd9c9a0 : 0xbfeaff, 0.06, 0.5, 3, 0.8);
    // The spring kicks the dust forward off the ground the ranger left.
    v.plume(x, y + 0.1, z, { color: DUST, count: 5, spread: 0.3, out: 0.5, up: 0.4, size: 0.4, grow: 2.6, life: 1.2, alpha: 0.4, lift: 0.08, drag: 2.2, dir: { x: f.x * 2.4, z: f.z * 2.4 } });
    v.glow(x, y + 0.5, z, 0xbfeaff, 2.4, 0.3, { grow: 0.6 });
    ghostRun(v, p, { gap: 1.1, time: 0.5, count: 4, color: 0x7fd8c0, hot: 0xf0fff4, life: 0.32, gain: 0.6 });
  },

  /** Threads of venom are pulled out of each poisoned foe toward the ranger's closing hand, and the foe bursts. */
  venomburst(game, p, mons) {
    const v = game.vfx;
    const h = handWorld(p, 'L');
    v.glow(h.x, h.y, h.z, 0x8fe35a, 2.2, 0.36, { grow: 0.5 });
    v.ring(h.x, h.y, h.z, { axis: 'cam', color: 0xd7ffb0, r0: 0.9, r1: 0.1, life: 0.24, thick: 0.1, ease: 'lin' });
    for (const mon of mons) {
      const my = mon.y + (mon.hover || 0) + 0.9;
      v.streak({ x: mon.x, y: my, z: mon.z }, { x: h.x, y: h.y, z: h.z }, { color: 0x8fe35a, width: 0.12, life: 0.28 });
      v.streak({ x: mon.x, y: my, z: mon.z }, { x: h.x, y: h.y, z: h.z }, { color: 0x9a5ae0, width: 0.05, life: 0.4 });
      v.ring(mon.x, mon.y + 0.2, mon.z, { color: 0x8fe35a, r0: 0.2, r1: 2.0, life: 0.4, thick: 0.12, fill: 0.2 });
      v.ring(mon.x, my, mon.z, { axis: 'cam', color: 0xd7ffb0, r0: 0.2, r1: 1.5, life: 0.3, thick: 0.14, delay: 0.05 });
      v.prism(mon.x, mon.y, mon.z, { w: 0.5, h: 2.2, segs: 5, color: 0x6dce4a, core: 0xd7ffb0, rise: 0.06, hold: 0.08, fall: 0.3, taper: 0.5, alpha: 0.4, flicker: true });
      v.glow(mon.x, my, mon.z, 0x8fe35a, 3, 0.3, { grow: 0.6 });
      v.sparks(mon.x, my, mon.z, [0xd7ffb0, 0x8fe35a, 0x9a5ae0], 18, 5, 0.08, 0.7, 4, 1);
      gasCloud(game, mon.x, mon.y, mon.z, 0.9);
    }
  },

  /** The storm is thrown down: a green column drops on `at`, the ground splits in rings and spores boil up. */
  blightstorm(game, p, at, radius) {
    const v = game.vfx;
    const h = handWorld(p, 'L');
    v.glow(h.x, h.y, h.z, 0x8fe35a, 2.6, 0.4, { grow: 0.5 });
    v.streak({ x: h.x, y: h.y, z: h.z }, { x: at.x, y: at.y + 7, z: at.z }, { color: 0x8fe35a, width: 0.14, life: 0.3 });
    later(game, .12, () => v.plume(at.x, at.y, at.z, { color: GAS, count: 18, spread: radius*.22,
      out: .4, up: 2.4, size: 1.2, grow: 1.7, life: 1.8, alpha: .6, lift: 1.3, curl: .8 }));
    for (let i = 0; i < 3; i++) v.ring(at.x, at.y + 0.1 + i * 0.02, at.z, { color: i === 1 ? 0x9a5ae0 : 0x8fe35a, r0: 0.3, r1: radius * (1.25 - i * 0.2), life: 0.6, thick: 0.14, fill: i ? 0 : 0.25, delay: 0.12 + i * 0.1 });
    v.glow(at.x, at.y + 0.8, at.z, 0x8fe35a, radius * 2.8, 0.7, { grow: 0.5, gain: 0.7, delay: 0.12 });
    v.sparks(at.x, at.y + 0.3, at.z, [0xd7ffb0, 0x8fe35a, 0x9a5ae0, 0x4aa83a], 30, 5, 0.09, 1.0, -0.6, 1.5, 1);
    for (let i = 0; i < v.n(10); i++) {
      const a = R(0, Math.PI * 2);
      const d = R(0.3, 1) * radius;
      game.fx.emit(at.x + Math.cos(a) * d, at.y + 0.2, at.z + Math.sin(a) * d, R(-0.3, 0.3), R(0.6, 1.4), R(-0.3, 0.3), i % 2 ? 0x4aa83a : 0x2c4a2a, R(0.04, 0.085), R(0.9, 1.5), -0.3);
    }
    // The blight boils up out of the split ground and hangs over it.
    later(game, 0.15, () => {
      gasCloud(game, at.x, at.y, at.z, radius * 0.6);
      v.plume(at.x, at.y + 0.1, at.z, { color: GAS, count: 10, ring: true, spread: radius * 0.5, out: radius * 0.8, up: 0.3, size: 0.6, grow: 3, life: 3, alpha: 0.38, lift: 0.1, drag: 2, curl: 0.5 });
    });
  },

  /** The rallying cry: the raised bow flares, and a wave runs along the ground from ranger to pet. */
  callofthewild(game, p, wolf, radius) {
    const v = game.vfx;
    const h = bowPos(p);
    v.glow(h.x, h.y, h.z, 0xffd27a, 2.8, 0.4, { grow: 0.6 });
    v.ring(h.x, h.y, h.z, { axis: 'cam', color: 0xffe9b0, r0: 0.2, r1: 1.6, life: 0.4, thick: 0.1 });
    v.ring(p.pos.x, p.pos.y + 0.12, p.pos.z, { color: 0xffd27a, r0: 0.4, r1: radius, life: 0.5, thick: 0.1, fill: 0.14 });
    if (wolf) {
      v.streak({ x: p.pos.x, y: p.pos.y + 0.2, z: p.pos.z }, { x: wolf.x, y: wolf.y + 0.3, z: wolf.z }, { color: 0xffd27a, width: 0.18, life: 0.35 });
      later(game, 0.1, () => v.prism(wolf.x, wolf.y, wolf.z, { w: 0.9, h: 2.6, segs: 6, color: 0xffa850, core: 0xfff0c0, rise: 0.1, hold: 0.2, fall: 0.4, taper: 0.4, alpha: 0.32, flicker: true }));
      v.ring(wolf.x, wolf.y + 0.1, wolf.z, { color: 0xffa850, r0: 0.3, r1: 2.2, life: 0.45, thick: 0.14, delay: 0.1 });
      v.sparks(wolf.x, wolf.y + 0.6, wolf.z, [0xffffff, 0xffd27a, 0xffa850], 16, 4, 0.07, 0.7, -1, 2, 1);
    }
  },

  /** The Hunt is loosed: a red-gold shockwave off the ranger and spectral streaks racing out past the pet. */
  wildhunt(game, p, wolf, radius) {
    const v = game.vfx;
    const f = p.facing;
    const y = p.pos.y;
    for (let i = 0; i < 3; i++) v.ring(p.pos.x, y + 0.1 + i * 0.03, p.pos.z, { color: i === 1 ? 0xffffff : 0xff7a3a, r0: 0.4, r1: radius * (1.1 - i * 0.2), life: 0.55, thick: 0.14, fill: i ? 0 : 0.16, delay: i * 0.08 });
    v.prism(p.pos.x, y, p.pos.z, { w: 1.1, h: 4, segs: 6, color: 0xff7a3a, core: 0xfff0c0, rise: 0.12, hold: 0.3, fall: 0.5, taper: 0.4, alpha: 0.28, flicker: true });
    v.glow(p.pos.x, y + 1.2, p.pos.z, 0xff9a4a, radius * 1.6, 0.5, { grow: 0.6 });
    for (let i = -2; i <= 2; i++) {
      const sx = p.pos.x + f.z * i * 0.8;
      const sz = p.pos.z - f.x * i * 0.8;
      later(game, 0.5 + Math.abs(i) * 0.04, () => v.streak({ x: sx, y: y + 0.5, z: sz }, { x: sx + f.x * (radius + 3), y: y + 0.5, z: sz + f.z * (radius + 3) }, { color: i % 2 ? 0xffd27a : 0xff7a3a, width: 0.16, life: 0.4 }));
    }
    if (wolf) {
      v.prism(wolf.x, wolf.y, wolf.z, { w: 1.0, h: 3.2, segs: 6, color: 0xff5a3a, core: 0xffe0a0, rise: 0.1, hold: 0.3, fall: 0.5, taper: 0.4, alpha: 0.36, flicker: true });
      v.ring(wolf.x, wolf.y + 0.1, wolf.z, { color: 0xff5a3a, r0: 0.3, r1: 2.6, life: 0.5, thick: 0.16 });
      v.sparks(wolf.x, wolf.y + 0.6, wolf.z, [0xffffff, 0xffd27a, 0xff5a3a], 22, 5, 0.08, 0.8, -1, 2, 1);
    }
  },

  markedprey(game, p, mon) {
    const v = game.vfx;
    const h = handPos(p);
    const y = mon.y + (mon.hover || 0) + 0.9;
    v.streak({ x: h.x, y: h.y, z: h.z }, { x: mon.x, y, z: mon.z }, { color: 0xffd23f, width: 0.12, life: 0.3 });
    for (let i = 0; i < 3; i++) v.ring(mon.x, y, mon.z, { axis: 'cam', color: 0xffd23f, r0: 2.2 - i * 0.3, r1: 0.7, life: 0.35, thick: 0.08, delay: i * 0.07, ease: 'lin' });
    v.glow(mon.x, y, mon.z, 0xffd23f, 3, 0.3, { grow: 0.5 });
    v.sparks(mon.x, y, mon.z, [0xffffff, 0xffd23f], 10, 3, 0.07, 0.5, -1);
  },

  fireball(game, p) {
    const v = game.vfx;
    const h = focusPos(p);
    v.glow(h.x, h.y, h.z, 0xfff0b0, 1.6, 0.14, { grow: 0.6 });
    v.glow(h.x, h.y, h.z, 0xff7a1a, 3, 0.3, { grow: 0.6 });
    v.ring(h.x + p.facing.x * 0.4, h.y, h.z + p.facing.z * 0.4, { axis: p.facing, color: 0xff9a3a, r0: 0.1, r1: 1.0, life: 0.22, thick: 0.22 });
    v.sparks(h.x, h.y, h.z, FIRE, 12, 4, 0.08, 0.45, 5);
    v.flash(h.x, h.y, h.z, 0xff8a2a, 3, 0.2);
    launch(game, p, 0xff8a1e, 'fire');
  },

  flamewave(game, p, reach) {
    const v = game.vfx;
    const f = p.facing;
    const rx = f.z;
    const rz = -f.x;
    const gh = (x, z) => game.world.heightAt(x, z);
    v.slashArc(p.pos.x, p.pos.y + 0.55, p.pos.z, yawOf(f), { radius: reach * 0.92, thick: reach * 0.55, sweep: 1.55, color: 0xff7a1a, hot: 0xffe9a0, life: 0.45, sweepT: 0.22, tail: 0.95, grow: 0.12 });
    const rows = 5;
    for (let i = 0; i < rows; i++) {
      const d = 0.9 + i * (reach / rows) * 0.9;
      const half = d * 0.55;
      const cols = i < 2 ? 2 : 3;
      for (let k = 0; k < cols; k++) {
        const lat = cols === 1 ? 0 : (k / (cols - 1) - 0.5) * 2 * half;
        const px = p.pos.x + f.x * d + rx * lat;
        const pz = p.pos.z + f.z * d + rz * lat;
        const floor = gh(px,pz);
        const plumeHeight = R(1.0, 1.6) + i * .1;
        const delay = i * .05 + R(0,.03);
        // Swap the stack for a moving tongue when the frame budget allows it.
        later(game, delay, () => {
          if (canDetail(v)) flame(v, px, floor, pz, plumeHeight*.61);
          else v.prism(px, floor, pz, { alpha: .42, w: .42+i*.04, h: plumeHeight, segs: 3, color: 0xff6a1a, core: 0xfff2b0, rise: .12, hold: .14, fall: .4, flicker: true, tilt: .12 });
        });
        v.glow(px, gh(px, pz) + 0.6, pz, 0xff8a2a, 2.2, 0.4, { delay: i * 0.05, grow: 0.5, gain: 0.7 });
      }
    }
    const hx = p.pos.x + f.x * 1.3;
    const hz = p.pos.z + f.z * 1.3;
    v.sparks(hx, p.pos.y + 0.9, hz, FIRE, 22, 6, 0.1, 0.7, 2, 1.5, 0.4);
    v.flash(hx, p.pos.y + 1, hz, 0xff8a2a, 4, 0.4, 18);
    // Smoke climbs off the burning rows as they die down.
    for (let i = 1; i < 4; i++) {
      const d = 0.9 + i * reach * 0.22;
      const sx = p.pos.x + f.x * d;
      const sz = p.pos.z + f.z * d;
      later(game, 0.15 + i * 0.06, () => fireSmoke(game, sx, gh(sx, sz), sz, 0.55 + i * 0.12));
    }
  },

  frostbolt(game, p) {
    const v = game.vfx;
    const h = focusPos(p);
    v.glow(h.x, h.y, h.z, 0xffffff, 1.4, 0.14, { grow: 0.6 });
    v.glow(h.x, h.y, h.z, 0x7fd0ff, 2.8, 0.3, { grow: 0.6 });
    v.ring(h.x + p.facing.x * 0.4, h.y, h.z + p.facing.z * 0.4, { axis: p.facing, color: 0x9fdcff, r0: 0.1, r1: 0.9, life: 0.22, thick: 0.22 });
    v.sparks(h.x, h.y, h.z, ICE, 10, 3.5, 0.07, 0.5, 4);
    launch(game, p, 0x9fe0ff, 'ice');
  },

  icenova(game, p, radius) {
    const v = game.vfx;
    const x = p.pos.x;
    const z = p.pos.z;
    const y = p.pos.y;
    v.glow(x, y + 0.5, z, 0xffffff, radius * 1.2, 0.14, { grow: 0.6 });
    v.glow(x, y + 0.5, z, 0x7fd0ff, radius * 2, 0.45, { grow: 0.8, gain: 0.8 });
    v.ring(x, y + 0.12, z, { color: 0xbfeaff, r0: 0.3, r1: radius * 1.35, life: 0.45, thick: 0.16, fill: 0.3 });
    v.ring(x, y + 0.14, z, { color: 0xffffff, r0: 0.2, r1: radius * 1.1, life: 0.3, thick: 0.1, delay: 0.05 });
    v.ring(x, y + 0.9, z, { axis: 'cam', color: 0xd7f4ff, r0: 0.2, r1: radius * 0.8, life: 0.3, thick: 0.1 });
    const ringSpec = [
      [radius * 0.92, 11, 1.3],
      [radius * 0.55, 7, 1.0],
    ];
    ringSpec.forEach(([rad, n, h], layer) => {
      const cnt = v.n(n);
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * TAU + layer * 0.4 + R(-0.1, 0.1);
        const px = x + Math.cos(a) * rad;
        const pz = z + Math.sin(a) * rad;
        v.prism(px, game.world.heightAt(px, pz) - 0.1, pz, { w: R(0.3, 0.45), h: h * R(0.8, 1.4), segs: 4, color: 0x8fd4ff, core: 0xffffff, solid: true, taper: 0.1, tilt: 0.35, delay: layer * 0.07 + (i % 3) * 0.02, rise: 0.1, hold: 0.45, fall: 0.35, onShatter: (sx, sy, sz) => {
          v.sparks(sx, sy, sz, ICE, 5, 3, 0.08, 0.5, 9);
          iceShards(game, sx, sy, sz, 3, 2.5);
        } });
      }
    });
    v.sparks(x, y + 0.5, z, ICE, 24, 7, 0.08, 0.8, 3, 1, 0.6);
    coldMist(game, x, y, z, radius * 0.7);
    v.scorch(x, z, radius * 0.9, 0xcfeeff, 0.5, 3);
    v.flash(x, y + 0.7, z, 0x8fd4ff, 4, 0.35, 18);
  },

  glacier(game, p, reach) {
    const v = game.vfx;
    const f = p.facing;
    const rx = f.z;
    const rz = -f.x;
    v.slashArc(p.pos.x, p.pos.y + 0.5, p.pos.z, yawOf(f), { radius: reach * 0.9, thick: reach * 0.5, sweep: 1.6, color: 0x8fd4ff, hot: 0xffffff, life: 0.45, sweepT: 0.2, tail: 0.95 });
    const rows = 5;
    for (let i = 0; i < rows; i++) {
      const d = 0.9 + i * (reach / rows) * 0.85;
      const half = d * 0.5;
      const cols = i === 0 ? 2 : 3;
      for (let k = 0; k < cols; k++) {
        const lat = (k / (cols - 1) - 0.5) * 2 * half + R(-0.15, 0.15);
        const px = p.pos.x + f.x * d + rx * lat;
        const pz = p.pos.z + f.z * d + rz * lat;
        v.prism(px, game.world.heightAt(px, pz) - 0.1, pz, { w: R(0.4, 0.55), h: R(1.3, 2.1) + i * 0.15, segs: 5, color: 0x7fc8ff, core: 0xffffff, solid: true, taper: 0.08, tilt: 0.28, delay: i * 0.055, rise: 0.11, hold: 0.45, fall: 0.35, onShatter: (sx, sy, sz) => {
          v.sparks(sx, sy, sz, ICE, 5, 3, 0.08, 0.5, 9);
          iceShards(game, sx, sy, sz, 3, 2.5);
        } });
      }
      // Mist pours off the ice along the line.
      const mx = p.pos.x + f.x * (0.9 + i * reach * 0.17);
      const mz = p.pos.z + f.z * (0.9 + i * reach * 0.17);
      later(game, i * 0.055 + 0.1, () => coldMist(game, mx, game.world.heightAt(mx, mz), mz, 0.7));
    }
    v.sparks(p.pos.x + f.x * 1.5, p.pos.y + 0.8, p.pos.z + f.z * 1.5, ICE, 20, 6, 0.08, 0.7, 3, 1, 0.5);
    v.flash(p.pos.x + f.x * 2, p.pos.y + 1, p.pos.z + f.z * 2, 0x8fd4ff, 3.5, 0.35);
  },

  spark(game, p) {
    const v = game.vfx;
    const h = focusPos(p);
    v.glow(h.x, h.y, h.z, 0xffffff, 1.2, 0.1, { grow: 0.5 });
    v.glow(h.x, h.y, h.z, 0x4ad0ff, 2.2, 0.2, { grow: 0.6 });
    v.bolt(h, { x: h.x + p.facing.x * 1.3, y: h.y + 0.05, z: h.z + p.facing.z * 1.3 }, { seg: 4, width: 0.1, jag: 0.2, life: 0.12, branches: 0, color: 0xc5f0ff });
    v.sparks(h.x, h.y, h.z, ZAP, 6, 4, 0.06, 0.3, 0);
    launch(game, p, 0x4ad0ff, 'zap');
  },

  /** One missile of the volley leaving the focus: a violet snap and a ring down the line. */
  arcanemissile(game, p, i = 0) {
    const v = game.vfx;
    const h = focusPos(p);
    const f = p.facing;
    v.glow(h.x, h.y, h.z, 0xffffff, 1.1, 0.1, { grow: 0.5 });
    v.glow(h.x, h.y, h.z, 0xb46aff, 2.2, 0.22, { grow: 0.6 });
    v.ring(h.x + f.x * 0.35, h.y, h.z + f.z * 0.35, { axis: f, color: i % 2 ? 0xe6c8ff : 0xb46aff, r0: 0.08, r1: 0.7, life: 0.2, thick: 0.2 });
    v.sparks(h.x, h.y, h.z, ARCANE, 7, 4, 0.06, 0.35, 1);
    v.flash(h.x, h.y, h.z, 0xb46aff, 2.4, 0.14);
  },

  /** Blink: the hunter folds into light where they stood, a streak crosses the gap, and they unfold at the far end. */
  blink(game, p, x0, y0, z0) {
    const v = game.vfx;
    const x1 = p.pos.x;
    const y1 = p.pos.y;
    const z1 = p.pos.z;
    for (const [x, y, z, out] of [[x0, y0, z0, false], [x1, y1, z1, true]]) {
      v.glow(x, y + 1, z, 0xffffff, 1.6, 0.14, { grow: 0.6 });
      v.glow(x, y + 1, z, 0x9fd8ff, 3, 0.4, { grow: 0.5 });
      v.ring(x, y + 0.1, z, { color: 0x9fd8ff, r0: out ? 0.2 : 1.7, r1: out ? 1.7 : 0.2, life: 0.35, thick: 0.1, fill: 0.2, ease: out ? undefined : 'in' });
      v.prism(x, y, z, { w: 0.55, h: 2.4, segs: 5, color: 0x9fd8ff, core: 0xffffff, rise: 0.05, hold: 0.06, fall: 0.3, taper: 0.3, alpha: 0.5 });
      v.sparks(x, y + 1, z, [0xffffff, 0x9fd8ff, 0x6a8aff], 16, out ? 4 : 2.5, 0.08, 0.5, 0, 1);
    }
    for (const dy of [0.5, 1.0, 1.5]) v.streak({ x: x0, y: y0 + dy, z: z0 }, { x: x1, y: y1 + dy, z: z1 }, { color: dy === 1.0 ? 0xffffff : 0x9fd8ff, width: dy === 1.0 ? 0.16 : 0.07, life: 0.28 });
    const steps = v.n(8);
    for (let i = 1; i < steps; i++) {
      const k = i / steps;
      v.glow(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + 1, z0 + (z1 - z0) * k, 0x8fc8ff, 1.3, 0.22 + k * 0.2, { grow: 0.3, gain: 0.6 });
    }
    v.flash(x1, y1 + 1, z1, 0x9fd8ff, 3, 0.25);
    // The mage's own likeness is left where they stood, and thinner along the way they went.
    ghostLine(v, p, { x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 }, { count: 3, color: 0x5ab4ff, hot: 0xffffff, life: 0.42, gain: 0.8 });
  },

  /** A line of power from the focus into the sky: the call that brings a meteor, a storm or a blizzard down. */
  skycall(game, p, color, hot = 0xffffff) {
    const v = game.vfx;
    const h = focusPos(p);
    v.streak(h, { x: h.x, y: h.y + 14, z: h.z }, { color, width: 0.22, life: 0.4 });
    v.streak(h, { x: h.x, y: h.y + 14, z: h.z }, { color: hot, width: 0.08, life: 0.3 });
    v.glow(h.x, h.y, h.z, hot, 1.6, 0.16, { grow: 0.6 });
    v.glow(h.x, h.y, h.z, color, 3.4, 0.45, { grow: 0.6 });
    v.ring(h.x, h.y + 0.5, h.z, { color, r0: 0.1, r1: 1.1, life: 0.3, thick: 0.14 });
    v.ring(h.x, h.y + 1.6, h.z, { color: hot, r0: 0.1, r1: 0.8, life: 0.3, thick: 0.1, delay: 0.06 });
    v.sparks(h.x, h.y, h.z, [hot, color], 12, 5, 0.07, 0.5, -2, 2);
    v.flash(h.x, h.y, h.z, color, 3.2, 0.25);
  },

  /** Inferno: fire bursts from the caster's feet and a wall of flame stands on the rim for a breath. */
  inferno(game, p, radius) {
    const v = game.vfx;
    const x = p.pos.x;
    const z = p.pos.z;
    const y = p.pos.y;
    fireExplosion(game, x, y, z, radius);
    const n = v.n(14);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const px = x + Math.cos(a) * radius * 0.95;
      const pz = z + Math.sin(a) * radius * 0.95;
      v.prism(px, game.world.heightAt(px, pz), pz, { w: 0.5, h: R(1.8, 2.8), segs: 5, color: 0xff5a12, core: 0xffe9a0, delay: 0.1 + (i % 4) * 0.02, rise: 0.12, hold: 0.3, fall: 0.45, flicker: true, tilt: 0.1 });
    }
    v.ring(x, y + 0.16, z, { color: 0xffe9a0, r0: 0.3, r1: radius, life: 0.3, thick: 0.3, fill: 0.25 });
    v.prism(x, y, z, { w: 1.2, h: 4.5, segs: 6, color: 0xff6a1a, core: 0xffffff, rise: 0.08, hold: 0.1, fall: 0.4, taper: 0.2, alpha: 0.4, flicker: true });
    for (let i = 0; i < v.n(20); i++) {
      const a = R(0, TAU);
      const d = radius * R(0.2, 0.95);
      v.spark(x + Math.cos(a) * d, y + 0.2, z + Math.sin(a) * d, -Math.sin(a) * 2.5, R(3, 6.5), Math.cos(a) * 2.5, D.pick(FIRE), R(0.06, 0.1), R(0.6, 1.1), -2, 0.4);
    }
  },

  /** Blizzard: the focus calls the sky, and the cold arrives over the ground it will fall on. */
  blizzard(game, p, at, radius) {
    const v = game.vfx;
    SKILLFX.skycall(game, p, 0x9fe0ff);
    v.ring(at.x, at.y + 0.1, at.z, { color: 0xbfeaff, r0: 0.3, r1: radius, life: 0.6, thick: 0.12, fill: 0.2 });
    v.ring(at.x, at.y + 0.12, at.z, { color: 0xffffff, r0: radius * 1.3, r1: radius * 0.96, life: 0.5, thick: 0.06, ease: 'in' });
    v.glow(at.x, at.y + 6, at.z, 0xdff6ff, radius * 2.4, 0.7, { grow: 0.4, gain: 0.5 });
    const n = v.n(9);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R(-0.15, 0.15);
      const px = at.x + Math.cos(a) * radius * 0.96;
      const pz = at.z + Math.sin(a) * radius * 0.96;
      v.prism(px, game.world.heightAt(px, pz) - 0.1, pz, { w: R(0.25, 0.4), h: R(0.7, 1.3), segs: 4, color: 0x8fd4ff, core: 0xffffff, solid: true, taper: 0.1, tilt: 0.3, delay: 0.15 + (i % 3) * 0.04, rise: 0.12, hold: 0.9, fall: 0.4 });
    }
    for (let i = 0; i < v.n(16); i++) {
      const a = R(0, TAU);
      const d = radius * R(0, 1);
      v.streak({ x: at.x + Math.cos(a) * d + 1.2, y: at.y + R(6, 9), z: at.z + Math.sin(a) * d - 0.8 }, { x: at.x + Math.cos(a) * d, y: at.y + 0.1, z: at.z + Math.sin(a) * d }, { color: i % 3 ? 0xbfeaff : 0xffffff, width: 0.05, life: R(0.25, 0.45) });
    }
    // A whiteout settles over the ground it falls on.
    later(game, 0.2, () => coldMist(game, at.x, at.y, at.z, radius * 0.75));
  },

  /** Absolute Zero: the air locks white around the caster, then a field of standing ice breaks out to the rim. */
  absolutezero(game, p, radius) {
    const v = game.vfx;
    const x = p.pos.x;
    const z = p.pos.z;
    const y = p.pos.y;
    SKILLFX.icenova(game, p, radius * 0.55);
    v.glow(x, y + 1, z, 0xffffff, radius * 2.2, 0.3, { grow: 0.9, gain: 0.7 });
    v.ring(x, y + 0.1, z, { color: 0xe6f8ff, r0: 0.4, r1: radius * 1.1, life: 0.8, thick: 0.2, fill: 0.3 });
    v.ring(x, y + 1.2, z, { axis: 'cam', color: 0xffffff, r0: 0.3, r1: radius * 1.1, life: 0.5, thick: 0.08 });
    v.ring(x, y + 0.14, z, { color: 0xffffff, r0: radius * 1.4, r1: 0.3, life: 0.5, thick: 0.1, ease: 'in', delay: 0.35 });
    [[0.95, 16, 2.6, 0.18], [0.68, 11, 1.9, 0.1], [0.4, 7, 1.3, 0.04]].forEach(([k, cnt, h, delay], layer) => {
      const n = v.n(cnt);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU + layer * 0.5 + R(-0.1, 0.1);
        const px = x + Math.cos(a) * radius * k;
        const pz = z + Math.sin(a) * radius * k;
        v.prism(px, game.world.heightAt(px, pz) - 0.1, pz, { w: R(0.35, 0.55), h: h * R(0.8, 1.3), segs: 5, color: 0x8fd4ff, core: 0xffffff, solid: true, taper: 0.08, tilt: 0.3, delay: delay + (i % 4) * 0.02, rise: 0.1, hold: 1.4, fall: 0.4, onShatter: (sx, sy, sz) => {
          v.sparks(sx, sy, sz, ICE, 5, 3, 0.08, 0.5, 9);
          iceShards(game, sx, sy, sz, 3, 3);
        } });
      }
    });
    v.prism(x, y, z, { w: 1.3, h: 6, segs: 6, color: 0xbfeaff, core: 0xffffff, rise: 0.1, hold: 0.5, fall: 0.5, taper: 0.15, alpha: 0.3 });
    for (let i = 0; i < v.n(30); i++) {
      const a = R(0, TAU);
      const d = radius * R(0.1, 1);
      v.spark(x + Math.cos(a) * d, y + R(0.2, 2.4), z + Math.sin(a) * d, 0, R(-0.3, 0.3), 0, D.pick(ICE), R(0.05, 0.1), R(0.9, 1.6), 0.4, 0.2);
    }
    v.scorch(x, z, radius * 0.95, 0xcfeeff, 0.55, 5);
    coldMist(game, x, y, z, radius * 0.9);
    v.flash(x, y + 1.5, z, 0xcfeeff, 8, 0.5, 24);
  },

  thunderclap(game, p, radius) {
    const v = game.vfx;
    const x = p.pos.x;
    const z = p.pos.z;
    const y = p.pos.y;
    // Ground discharges arrive just after the primary channel.
    for (let i = 0; i < 5; i++) {
      const a = TAU * (i + .33)/5;
      const px = x + radius*.8*Math.cos(a), pz = z + radius*.8*Math.sin(a);
      later(game, .12+.016*i, () => v.bolt({x,y:y+.55,z}, {x:px,y:game.world.heightAt(px,pz)+.08,z:pz},
        {seg: 9, width: .085, jag: .28, life: .22, branches: 1, color: 0x81caff}));
    }
    v.bolt({ x: x + R(-0.4, 0.4), y: y + 13, z: z + R(-0.4, 0.4) }, { x, y: y + 0.1, z }, { seg: 14, width: 0.42, jag: 0.55, life: 0.34, branches: 3, color: 0xc5ecff });
    v.glow(x, y + 0.6, z, 0xffffff, radius * 1.6, 0.14, { grow: 0.6 });
    v.glow(x, y + 0.6, z, 0x6fd8ff, radius * 2.8, 0.4, { grow: 0.7, gain: 0.8 });
    const n = v.n(7);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R(-0.2, 0.2);
      const px = x + Math.cos(a) * radius * R(0.8, 1.15);
      const pz = z + Math.sin(a) * radius * R(0.8, 1.15);
      v.bolt({ x, y: y + 0.4, z }, { x: px, y: game.world.heightAt(px, pz) + 0.15, z: pz }, { seg: 8, width: 0.16, jag: 0.5, life: 0.26, branches: 1, color: 0xb5e3ff });
    }
    v.ring(x, y + 0.12, z, { color: 0xd7e4ff, r0: 0.4, r1: radius * 1.35, life: 0.4, thick: 0.14, fill: 0.3 });
    v.ring(x, y + 0.14, z, { color: 0xffffff, r0: 0.3, r1: radius * 1.0, life: 0.28, thick: 0.1, delay: 0.04 });
    v.ring(x, y + 1, z, { axis: 'cam', color: 0xb5e3ff, r0: 0.3, r1: radius * 0.9, life: 0.3, thick: 0.12 });
    v.sparks(x, y + 0.5, z, ZAP, 28, 8, 0.08, 0.6, 4, 1, 0.5);
    v.scorch(x, z, radius * 0.8, 0x101018, 0.5, 5);
    // The strike blasts the ground: earth thrown out, and scorched smoke curling off the burn.
    earthBlow(game, x, y, z, radius * 0.7, { chunks: 8 });
    v.plume(x, y + 0.2, z, { color: [0x4a4a52, 0x5a5a64, 0x3a3a42], count: 6, spread: radius * 0.3, out: 0.6, up: 1.4, size: 0.5, grow: 2.8, life: 1.8, alpha: 0.45, lift: 0.7, drag: 1.4, curl: 0.4 });
    v.flash(x, y + 2, z, 0xaee4ff, 9, 0.4, 28);
  },

  layhands(game, p) {
    const v = game.vfx;
    const x = p.pos.x;
    const y = p.pos.y;
    const z = p.pos.z;
    v.prism(x, y, z, { w: 0.7, h: 3.2, segs: 6, color: 0xffe08a, core: 0xfffef6, rise: 0.16, hold: 0.18, fall: 0.45, taper: 0.35, alpha: 0.55, flicker: true });
    v.ring(x, y + 0.12, z, { color: 0xfff6c4, r0: 0.2, r1: 1.8, life: 0.45, thick: 0.14, fill: 0.35 });
    v.ring(x, y + 0.9, z, { axis: 'cam', color: 0xffffff, r0: 0.15, r1: 1.15, life: 0.35, thick: 0.16 });
    v.glow(x, y + 1.2, z, 0xffe08a, 3.2, 0.4, { grow: 0.6 });
    v.glow(x, y + 1.6, z, 0xffffff, 1.6, 0.22, { grow: 0.4 });
    for (let i = 0; i < v.n(14); i++) {
      const a = (i / 14) * TAU;
      v.spark(x + Math.cos(a) * 0.45, y + 0.2, z + Math.sin(a) * 0.45, Math.cos(a) * 0.4, R(2.2, 4.2), Math.sin(a) * 0.4, i % 2 ? 0xfffef6 : 0xffe08a, 0.08, 0.7, -0.4, 1);
    }
  },

  smite(game, p) {
    const v = game.vfx;
    const h = weaponTip(p);
    const f = p.facing;
    v.glow(h.x, h.y, h.z, 0xfffef6, 1.5, 0.12, { grow: 0.5 });
    v.glow(h.x, h.y, h.z, 0xffe08a, 2.6, 0.26, { grow: 0.6 });
    v.streak({ x: h.x, y: h.y, z: h.z }, { x: h.x + f.x * 14, y: h.y, z: h.z + f.z * 14 }, { color: 0xfff6c4, width: 0.16, life: 0.22 });
    v.ring(h.x + f.x * 0.45, h.y, h.z + f.z * 0.45, { axis: f, color: 0xffe08a, r0: 0.08, r1: 0.9, life: 0.2, thick: 0.2 });
    v.sparks(h.x, h.y, h.z, HOLY, 12, 5, 0.07, 0.4, 4);
    v.flash(h.x, h.y, h.z, 0xfff6c4, 2.4, 0.16);
  },

  consecration(game, p, radius) {
    const v = game.vfx;
    const x = p.pos.x;
    const y = p.pos.y;
    const z = p.pos.z;
    v.ring(x, y + 0.12, z, { color: 0xffe08a, r0: 0.3, r1: radius * 1.15, life: 0.5, thick: 0.12, fill: 0.25 });
    v.ring(x, y + 0.16, z, { color: 0xfffef6, r0: 0.2, r1: radius * 0.72, life: 0.4, thick: 0.1, delay: 0.06 });
    v.prism(x, y, z, { w: 0.45, h: 2.6, segs: 5, color: 0xffe08a, core: 0xfffef6, rise: 0.14, hold: 0.12, fall: 0.4, taper: 0.45, alpha: 0.4 });
    v.glow(x, y + 0.4, z, 0xffe08a, radius * 1.6, 0.45, { grow: 0.4, gain: 0.7 });
    v.sparks(x, y + 0.2, z, HOLY, 18, 3.5, 0.08, 0.8, -0.2, 2, 0.6);
    // A sunlit haze lifts off the hallowed ground.
    v.plume(x, y + 0.1, z, { color: HALO_DUST, count: 8, ring: true, spread: radius * 0.6, out: 0.4, up: 0.5, size: 0.5, grow: 2.6, life: 1.8, alpha: 0.22, lift: 0.35, drag: 1.6, curl: 0.3 });
  },

  crusader(game, p, reach, heavy) {
    const v = game.vfx;
    const f = p.facing;
    const yaw = yawOf(f);
    const y = p.pos.y + 1.05;
    v.slashArc(p.pos.x, y, p.pos.z, yaw, { radius: reach * 0.92, thick: heavy ? 0.85 : 0.55, sweep: heavy ? 2.6 : 2.15, color: 0xffe08a, hot: 0xfffef6, life: 0.28, sweepT: 0.14, tail: 0.9, tilt: heavy ? 0.35 : 0.1 });
    v.slashArc(p.pos.x, y - 0.15, p.pos.z, yaw, { radius: reach * 0.78, thick: 0.28, sweep: 2.0, color: 0xfff6c4, hot: 0xffffff, life: 0.22, sweepT: 0.12, delay: 0.02 });
    const gx = p.pos.x + f.x * reach * 0.7;
    const gz = p.pos.z + f.z * reach * 0.7;
    v.glow(gx, y, gz, 0xffe08a, heavy ? 2.4 : 1.6, 0.22, { grow: 0.45 });
    v.sparks(gx, p.pos.y + 0.4, gz, HOLY, heavy ? 16 : 10, 5, 0.07, 0.4, 6);
    if (heavy) v.ring(gx, game.world.heightAt(gx, gz) + 0.1, gz, { color: 0xffe08a, r0: 0.15, r1: 1.5, life: 0.28, thick: 0.14, fill: 0.2 });
  },

  judgment(game, p, reach, heavy) {
    const v = game.vfx;
    const f = p.facing;
    const y = p.pos.y;
    v.slashArc(p.pos.x, y + 1.2, p.pos.z, yawOf(f), { radius: reach * 0.72, thick: 0.42, sweep: 0.9, color: 0xfff6c4, hot: 0xffffff, life: 0.26, sweepT: 0.12, tilt: 1.15, tail: 0.85 });
    const steps = heavy ? 6 : 4;
    for (let i = 1; i <= steps; i++) {
      const d = (reach / steps) * i;
      const px = p.pos.x + f.x * d;
      const pz = p.pos.z + f.z * d;
      const gy = game.world.heightAt(px, pz);
      v.prism(px, gy, pz, { w: 0.28 + i * 0.03, h: 1.1 + i * 0.18, segs: 4, color: 0xffe08a, core: 0xfffef6, delay: i * 0.035, rise: 0.08, hold: 0.08, fall: 0.28, flicker: true });
      v.glow(px, gy + 0.5, pz, 0xffe08a, 1.4, 0.22, { delay: i * 0.035, grow: 0.4 });
      // Each blade of light bursts up through the ground and throws it.
      later(game, i * 0.035, () => v.plume(px, gy + 0.05, pz, { color: DUST, count: 3, spread: 0.15, out: 0.8, up: 0.6, size: 0.32, grow: 2.4, life: 1, alpha: 0.38, lift: 0.1, drag: 2.4 }));
      if (heavy) later(game, i * 0.035, () => v.debris(px, gy + 0.1, pz, { color: EARTH, count: 2, speed: 2, up: 4, size: [0.06, 0.12], life: 1.6, dust: DUST[0] }));
    }
    v.flash(p.pos.x + f.x * reach * 0.6, y + 1.1, p.pos.z + f.z * reach * 0.6, 0xfff6c4, heavy ? 3.2 : 2.2, 0.18);
  },

  divinestorm(game, p, radius) {
    SKILLFX.whirlwind(game, p, radius, 0xffe08a, 0xfffef6);
    const v = game.vfx;
    v.slashArc(p.pos.x, p.pos.y + 1.35, p.pos.z, yawOf(p.facing), { radius: radius * 0.88, thick: radius * 0.28, sweep: 5.4, color: 0xfff6c4, hot: 0xffffff, life: 0.4, sweepT: 0.24, tilt: 0.45, follow: () => p.pos, lift: 1.35 });
    v.prism(p.pos.x, p.pos.y, p.pos.z, { w: 0.35, h: 2.8, segs: 6, color: 0xffe08a, core: 0xfffef6, rise: 0.12, hold: 0.1, fall: 0.35, alpha: 0.35 });
    v.sparks(p.pos.x, p.pos.y + 0.8, p.pos.z, HOLY, 20, 6, 0.07, 0.5, 3);
  },

  faithshield(game, p, dur) {
    const v = game.vfx;
    v.dome(() => p.pos, { radius: 1.5, color: 0xffe08a, life: dur, lift: 0.95 });
    v.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0xffe08a, r0: 0.25, r1: 2.1, life: 0.45, thick: 0.12, fill: 0.22 });
    v.glow(p.pos.x, p.pos.y + 1, p.pos.z, 0xfff6c4, 3.1, 0.32, { grow: 0.5 });
    v.sparks(p.pos.x, p.pos.y + 0.3, p.pos.z, HOLY, 12, 3, 0.07, 0.55, -1, 2, 1);
  },

  avengershield(game, p) {
    const v = game.vfx;
    const f = p.facing;
    const h = handWorld(p, 'L');
    v.glow(h.x, h.y, h.z, 0xffe08a, 2.2, 0.18, { grow: 0.5 });
    v.ring(h.x, h.y, h.z, { axis: f, color: 0xfff6c4, r0: 0.1, r1: 1.15, life: 0.22, thick: 0.22 });
    v.streak({ x: h.x, y: h.y, z: h.z }, { x: h.x + f.x * 10, y: h.y, z: h.z + f.z * 10 }, { color: 0xffe08a, width: 0.22, life: 0.2 });
    v.sparks(h.x, h.y, h.z, HOLY, 8, 4, 0.06, 0.35, 5);
  },

  /** A thrown hammer leaves the weapon: a flash on its head and rings down the line; `wrath` is the heavier throw. */
  hammerthrow(game, p, wrath) {
    const v = game.vfx;
    const h = weaponTip(p);
    const f = p.facing;
    const col = wrath ? 0xffb040 : 0xffe08a;
    v.glow(h.x, h.y, h.z, 0xfffef6, wrath ? 2.0 : 1.4, 0.12, { grow: 0.5 });
    v.glow(h.x, h.y, h.z, col, wrath ? 3.4 : 2.4, 0.26, { grow: 0.6 });
    for (let i = 0; i < (wrath ? 3 : 2); i++) v.ring(h.x + f.x * (0.4 + i * 0.5), h.y, h.z + f.z * (0.4 + i * 0.5), { axis: f, color: i ? col : 0xfffef6, r0: 0.1, r1: 0.7 + i * 0.3, life: 0.2 + i * 0.04, thick: 0.18, delay: i * 0.03 });
    v.sparks(h.x, h.y, h.z, wrath ? [0xfffef6, 0xffb040, 0xff7a2a] : HOLY, wrath ? 16 : 10, 5, 0.07, 0.4, 4);
    v.flash(h.x, h.y, h.z, col, wrath ? 3 : 2.2, 0.16);
    if (wrath) {
      v.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0xffb040, r0: 0.3, r1: 2.2, life: 0.4, thick: 0.12, fill: 0.16 });
      v.streak({ x: h.x, y: h.y, z: h.z }, { x: h.x + f.x * 12, y: h.y, z: h.z + f.z * 12 }, { color: 0xffc860, width: 0.26, life: 0.24 });
    }
  },

  /** Light bursts out from the chest: a sphere of rings at heart height, rays along the ground, motes falling back. */
  holynova(game, p, radius) {
    const v = game.vfx;
    const x = p.pos.x;
    const y = p.pos.y;
    const z = p.pos.z;
    v.glow(x, y + 1.2, z, 0xffffff, 2.4, 0.16, { grow: 0.7 });
    v.glow(x, y + 1.2, z, 0xffe08a, radius * 2.2, 0.45, { grow: 0.7, gain: 0.8 });
    v.ring(x, y + 1.2, z, { color: 0xfffef6, r0: 0.2, r1: radius * 1.15, life: 0.36, thick: 0.2 });
    v.ring(x, y + 1.2, z, { axis: 'cam', color: 0xfff2c0, r0: 0.2, r1: radius * 0.9, life: 0.4, thick: 0.14, delay: 0.04 });
    v.ring(x, y + 0.12, z, { color: 0xffe08a, r0: 0.3, r1: radius * 1.1, life: 0.5, thick: 0.12, fill: 0.22, delay: 0.06 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU;
      v.streak({ x: x + Math.cos(a) * 0.4, y: y + 1.2, z: z + Math.sin(a) * 0.4 }, { x: x + Math.cos(a) * radius, y: y + 0.5, z: z + Math.sin(a) * radius }, { color: i % 2 ? 0xfffef6 : 0xffe08a, width: 0.1, life: 0.26 });
    }
    v.sparks(x, y + 1.2, z, HOLY, 26, 6, 0.08, 0.7, 2, 0.6, 1);
    v.flash(x, y + 1.2, z, 0xfff6c4, 3, 0.2);
  },

  /** Thorns of light: a ring of upright blades snaps up around the paladin and circles while the aura lasts. */
  retribution(game, p, dur) {
    const v = game.vfx;
    const h = weaponTip(p);
    v.glow(h.x, h.y, h.z, 0xffb040, 2.4, 0.4, { grow: 0.5 });
    v.ring(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: 0xffb040, r0: 0.3, r1: 2.2, life: 0.45, thick: 0.14, fill: 0.18 });
    v.ring(p.pos.x, p.pos.y + 0.14, p.pos.z, { color: 0xfffef6, r0: 2.2, r1: 1.3, life: 0.4, thick: 0.08, ease: 'lin', delay: 0.2 });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const bx = p.pos.x + Math.cos(a) * 1.3;
      const bz = p.pos.z + Math.sin(a) * 1.3;
      later(game, 0.22 + i * 0.025, () => v.prism(bx, p.pos.y, bz, { w: 0.12, h: 1.5, segs: 3, color: 0xffb040, core: 0xfffef6, rise: 0.08, hold: 0.25, fall: 0.3, taper: 0.9, alpha: 0.6 }));
    }
    const t0 = game.time || 0;
    v.add({
      update: (dt, self) => {
        if (self.t > dur || p.dead) return false;
        const a = ((game.time || t0) - t0) * -2.6;
        for (let i = 0; i < 4; i++) {
          const aa = a + (i / 4) * TAU;
          v.glowNow(p.pos.x + Math.cos(aa) * 1.3, p.pos.y + 0.9, p.pos.z + Math.sin(aa) * 1.3, i % 2 ? 0xffb040 : 0xff7a2a, 0.7, 0.9);
        }
        return true;
      },
    });
  },

  /** Strength comes down the raised weapon: a beam onto its point, a flare down the arm, a red-gold ring at the feet. */
  blessingofmight(game, p) {
    const v = game.vfx;
    const x = p.pos.x;
    const y = p.pos.y;
    const z = p.pos.z;
    v.ring(x, y + 0.1, z, { color: 0xffc04a, r0: 0.3, r1: 2.4, life: 0.5, thick: 0.14, fill: 0.2 });
    v.glow(x, y + 1.4, z, 0xffd27a, 2.6, 0.5, { grow: 0.5 });
    later(game, 0.16, () => {
      const h = weaponTip(p);
      v.streak({ x: h.x, y: h.y + 7, z: h.z }, { x: h.x, y: h.y, z: h.z }, { color: 0xfffef6, width: 0.16, life: 0.3 });
      v.streak({ x: h.x, y: h.y + 7, z: h.z }, { x: h.x, y: h.y, z: h.z }, { color: 0xffa030, width: 0.4, life: 0.45 });
      v.glow(h.x, h.y, h.z, 0xffffff, 1.8, 0.2, { grow: 0.6 });
      v.glow(h.x, h.y, h.z, 0xffa030, 3.2, 0.5, { grow: 0.6 });
      v.ring(h.x, h.y, h.z, { axis: 'cam', color: 0xffc04a, r0: 0.1, r1: 1.4, life: 0.3, thick: 0.16 });
      v.sparks(h.x, h.y, h.z, [0xfffef6, 0xffc04a, 0xff7a2a], 18, 4, 0.07, 0.7, 3, 0.4, 1);
    });
    later(game, 0.6, () => {
      v.ring(x, y + 0.9, z, { color: 0xffa030, r0: 1.6, r1: 0.3, life: 0.3, thick: 0.12, ease: 'lin' });
      v.prism(x, y, z, { w: 0.8, h: 2.4, segs: 6, color: 0xffa030, core: 0xfff0c0, rise: 0.08, hold: 0.1, fall: 0.35, taper: 0.4, alpha: 0.3, flicker: true });
    });
  },

  /** The ascension: a pillar from the sky, wings of light at the shoulders while the paladin hangs in it, a ring on landing. */
  divineascension(game, p, radius) {
    const v = game.vfx;
    const x = p.pos.x;
    const y = p.pos.y;
    const z = p.pos.z;
    const f = p.facing;
    v.prism(x, y, z, { w: 1.5, h: 9, segs: 8, color: 0xffe08a, core: 0xfffef6, rise: 0.2, hold: 0.6, fall: 0.6, taper: 0.2, alpha: 0.4, flicker: true });
    v.ring(x, y + 0.12, z, { color: 0xfffef6, r0: 0.3, r1: radius * 1.2, life: 0.6, thick: 0.16, fill: 0.25 });
    v.ring(x, y + 1.6, z, { color: 0xfff2c0, r0: 0.3, r1: radius * 1.3, life: 0.5, thick: 0.18 });
    v.glow(x, y + 2, z, 0xfff2c0, 5, 0.9, { grow: 0.7 });
    v.flash(x, y + 2, z, 0xfff6c4, 3.6, 0.3);
    // Wings: feathers of light fanned out behind each shoulder.
    for (const side of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const out = 0.5 + i * 0.42;
        const wx = x - f.x * 0.3 + f.z * side * out;
        const wz = z - f.z * 0.3 - f.x * side * out;
        later(game, 0.2 + i * 0.03, () => v.streak({ x: x - f.x * 0.25 + f.z * side * 0.2, y: y + 2.2, z: z - f.z * 0.25 - f.x * side * 0.2 }, { x: wx, y: y + 3.1 - i * i * 0.07, z: wz }, { color: i % 2 ? 0xfffef6 : 0xffe9a0, width: 0.24 - i * 0.03, life: 0.6 }));
      }
    }
    for (let i = 0; i < v.n(20); i++) {
      const a = R(0, TAU);
      v.spark(x + Math.cos(a) * R(0.2, 1), y + R(0.2, 1), z + Math.sin(a) * R(0.2, 1), 0, R(3, 6), 0, i % 2 ? 0xfffef6 : 0xffe08a, 0.08, R(0.7, 1.1), -0.5, 0.6);
    }
    later(game, 0.95, () => {
      v.ring(x, y + 0.12, z, { color: 0xffe08a, r0: 0.3, r1: radius, life: 0.45, thick: 0.14, fill: 0.2 });
      v.sparks(x, y + 0.2, z, HOLY, 16, 4, 0.08, 0.6, 3, 1, 0.6);
      // The landing drives the dust out in a ring.
      earthBlow(game, x, y, z, radius * 0.6, { chunks: 0 });
    });
  },

  /** The verdict: a blade of light as tall as a tower falls along the line and splits the ground under it. */
  lightbringer(game, p, reach) {
    const v = game.vfx;
    const f = p.facing;
    const y = p.pos.y;
    v.slashArc(p.pos.x, y + 1.4, p.pos.z, yawOf(f), { radius: reach * 0.8, thick: 0.9, sweep: 1.3, color: 0xfff6c4, hot: 0xffffff, life: 0.32, sweepT: 0.12, tilt: 1.2, tail: 0.9 });
    const ex = p.pos.x + f.x * reach;
    const ez = p.pos.z + f.z * reach;
    v.streak({ x: p.pos.x + f.x * 0.6, y: y + 7, z: p.pos.z + f.z * 0.6 }, { x: ex, y: game.world.heightAt(ex, ez) + 0.1, z: ez }, { color: 0xffffff, width: 0.5, life: 0.26 });
    v.streak({ x: p.pos.x + f.x * 0.6, y: y + 7, z: p.pos.z + f.z * 0.6 }, { x: ex, y: game.world.heightAt(ex, ez) + 0.1, z: ez }, { color: 0xffe08a, width: 1.1, life: 0.4 });
    for (let i = 1; i <= 7; i++) {
      const d = (reach / 7) * i;
      const px = p.pos.x + f.x * d;
      const pz = p.pos.z + f.z * d;
      const gy = game.world.heightAt(px, pz);
      later(game, i * 0.03, () => v.prism(px, gy, pz, { w: 0.34 + i * 0.05, h: 1.6 + i * 0.32, segs: 4, color: 0xffe08a, core: 0xfffef6, rise: 0.08, hold: 0.1, fall: 0.34, flicker: true }));
      // The ground splits under the blade: earth thrown out of the cut, all along it.
      later(game, i * 0.03, () => earthBlow(game, px, gy, pz, 0.5 + i * 0.08, { chunks: 3 }));
      v.glow(px, gy + 0.6, pz, 0xffe08a, 1.8, 0.26, { delay: i * 0.03, grow: 0.4 });
      v.ring(px, gy + 0.1, pz, { color: i % 2 ? 0xfffef6 : 0xffe08a, r0: 0.1, r1: 1.0 + i * 0.12, life: 0.3, thick: 0.1, delay: i * 0.03 });
    }
    v.glow(p.pos.x + f.x * reach * 0.5, y + 1.4, p.pos.z + f.z * reach * 0.5, 0xfff2c0, 4.2, 0.5, { grow: 0.6 });
    v.sparks(ex, y + 0.4, ez, HOLY, 24, 7, 0.08, 0.6, 6);
    v.flash(p.pos.x + f.x * reach * 0.6, y + 1.2, p.pos.z + f.z * reach * 0.6, 0xfff6c4, 4, 0.22, 22);
  },

  /** The guardian: a tall figure of light stands up behind the paladin and opens its wings over them for `dur`. */
  guardianoflight(game, p, dur) {
    const v = game.vfx;
    const f = p.facing;
    v.dome(() => p.pos, { radius: 1.9, color: 0xffe9a0, life: dur, lift: 1.1 });
    v.ring(p.pos.x, p.pos.y + 0.12, p.pos.z, { color: 0xfffef6, r0: 0.3, r1: 2.8, life: 0.55, thick: 0.14, fill: 0.2 });
    v.glow(p.pos.x, p.pos.y + 2.2, p.pos.z, 0xffe9a0, 3.6, 0.6, { grow: 0.6 });
    later(game, 0.6, () => {
      const bx = p.pos.x - f.x * 0.7;
      const bz = p.pos.z - f.z * 0.7;
      v.prism(bx, p.pos.y, bz, { w: 0.7, h: 4.2, segs: 6, color: 0xffe9a0, core: 0xfffef6, rise: 0.2, hold: 0.5, fall: 0.6, taper: 0.3, alpha: 0.42, flicker: true });
      v.glow(bx, p.pos.y + 3.9, bz, 0xfffef6, 1.6, 0.9, { grow: 0.3 });
      for (const side of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
          const out = 0.5 + i * 0.5;
          v.streak({ x: bx + f.z * side * 0.2, y: p.pos.y + 3.2, z: bz - f.x * side * 0.2 }, { x: bx + f.z * side * out + f.x * 0.5, y: p.pos.y + 3.9 - i * i * 0.1, z: bz - f.x * side * out + f.z * 0.5 }, { color: i % 2 ? 0xfffef6 : 0xffe9a0, width: 0.3 - i * 0.03, life: 0.9 });
        }
      }
    });
    const t0 = game.time || 0;
    v.add({
      update: (dt, self) => {
        if (self.t > dur || p.dead) return false;
        const a = ((game.time || t0) - t0) * 1.2;
        for (const side of [-1, 1]) v.glowNow(p.pos.x - p.facing.x * 0.5 + p.facing.z * side * (1 + Math.sin(a) * 0.15), p.pos.y + 1.9 + Math.sin(a * 2) * 0.1, p.pos.z - p.facing.z * 0.5 - p.facing.x * side * (1 + Math.sin(a) * 0.15), 0xffe9a0, 1.1, 0.8);
        return true;
      },
    });
  },

  divineprotection(game, p, dur) {
    const v = game.vfx;
    v.dome(() => p.pos, { radius: 1.7, color: 0xfff6c4, life: dur, lift: 1.05 });
    v.prism(p.pos.x, p.pos.y, p.pos.z, { w: 1.15, h: 3.6, segs: 6, color: 0xffe08a, core: 0xfffef6, rise: 0.16, hold: 0.12, fall: 0.4, taper: 0.35, alpha: 0.35, flicker: true });
    v.ring(p.pos.x, p.pos.y + 0.12, p.pos.z, { color: 0xfffef6, r0: 0.3, r1: 2.5, life: 0.5, thick: 0.12, fill: 0.2 });
    v.glow(p.pos.x, p.pos.y + 1.1, p.pos.z, 0xffe08a, 3.6, 0.4, { grow: 0.55 });
    const t0 = game.time || 0;
    v.add({
      update: (dt, self) => {
        if (self.t > dur || (p.faithT || 0) <= 0) return false;
        const a = ((game.time || t0) - t0) * 1.8;
        for (let i = 0; i < 3; i++) {
          const aa = a + (i / 3) * TAU;
          v.glowNow(p.pos.x + Math.cos(aa) * 1.25, p.pos.y + 1.15 + Math.sin(aa * 1.4) * 0.15, p.pos.z + Math.sin(aa) * 1.25, i === 0 ? 0xfffef6 : 0xffe08a, 0.85, 0.9);
        }
        return true;
      },
    });
  },

  /* ------------------------------ rogue ------------------------------ */

  stealth(game, p) {
    shadowPuff(game, p.pos.x, p.pos.y, p.pos.z, false);
  },

  /** A backstab landing: two quick crossed cuts on the foe and a burst out of its back. */
  stab(game, p, mon) {
    const v = game.vfx;
    const y = mon.y + (mon.hover || 0) + 1;
    const dx = mon.x - p.pos.x;
    const dz = mon.z - p.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    const yaw = Math.atan2(dx, dz);
    const r = (mon.radius || 0.5) + 0.5;
    v.slashArc(mon.x, y, mon.z, yaw + Math.PI, { radius: r, thick: 0.5, sweep: 1.5, color: 0xe2495f, hot: 0xffffff, tilt: 0.9, life: 0.22, sweepT: 0.08, tail: 0.9 });
    v.slashArc(mon.x, y, mon.z, yaw + Math.PI, { radius: r, thick: 0.4, sweep: 1.5, color: 0xa98bff, hot: 0xffffff, tilt: -0.9, flip: -1, life: 0.22, sweepT: 0.08, tail: 0.9 });
    v.ring(mon.x, y, mon.z, { axis: 'cam', color: 0xe2495f, r0: 0.15, r1: 1.2, life: 0.22, thick: 0.14 });
    v.glow(mon.x, y, mon.z, 0xffffff, 1.5, 0.1, { grow: 0.5 });
    v.glow(mon.x, y, mon.z, 0xe2495f, 2.4, 0.26, { grow: 0.6 });
    for (let i = 0; i < v.n(9); i++) v.spark(mon.x, y + R(-0.2, 0.3), mon.z, (dx / d) * R(2, 6) + R(-1, 1), R(0.5, 2.5), (dz / d) * R(2, 6) + R(-1, 1), D.pick(BLOOD), 0.07, 0.4, 7, 1);
  },

  sinisterstrike(game, p, hits, reach) {
    const v = game.vfx;
    const f = p.facing;
    const y = p.pos.y + 1.1;
    const a = { x: p.pos.x + f.x * 0.5, y, z: p.pos.z + f.z * 0.5 };
    const b = { x: p.pos.x + f.x * (reach + 0.4), y, z: p.pos.z + f.z * (reach + 0.4) };
    v.streak(a, b, { color: 0xffffff, width: 0.1, life: 0.16 });
    v.streak(a, b, { color: 0xa98bff, width: 0.26, life: 0.24 });
    v.slashArc(p.pos.x, y, p.pos.z, yawOf(f), { radius: reach * 0.85, thick: 0.6, sweep: 1.3, color: 0xc9b8ff, hot: 0xffffff, tilt: 0.5, life: 0.2, sweepT: 0.08, tail: 0.9 });
    v.glow(b.x, y, b.z, 0xc9b8ff, 1.6, 0.2, { grow: 0.5 });
    if (hits) {
      v.sparks(b.x, y, b.z, STEEL, 8, 5, 0.06, 0.35, 6);
      v.flash(b.x, y, b.z, 0xa98bff, 2, 0.16);
    }
  },

  /** Gouge, and (low) the Kidney Shot: a short raking blow that leaves stars. */
  gouge(game, p, hits, reach, low = false) {
    const v = game.vfx;
    const f = p.facing;
    const y = p.pos.y + (low ? 0.75 : 1.45);
    const col = low ? 0xffb040 : 0xffd866;
    const cx = p.pos.x + f.x * reach * 0.7;
    const cz = p.pos.z + f.z * reach * 0.7;
    v.slashArc(p.pos.x, y, p.pos.z, yawOf(f), { radius: reach * 0.8, thick: 0.7, sweep: low ? 1.9 : 1.4, color: col, hot: 0xffffff, tilt: low ? -0.35 : 0.2, life: 0.22, sweepT: 0.09, tail: 0.9 });
    v.ring(cx, y, cz, { axis: f, color: col, r0: 0.1, r1: low ? 1.3 : 0.9, life: 0.24, thick: 0.18, fill: 0.2 });
    v.glow(cx, y, cz, 0xffffff, 1.4, 0.12, { grow: 0.5 });
    if (hits) {
      v.sparks(cx, y, cz, [0xffffff, col, 0xfff6c4], low ? 14 : 9, 5, 0.07, 0.4, 6);
      v.flash(cx, y, cz, col, 2.5, 0.18);
    }
  },

  ambush(game, p, prime, hits) {
    const v = game.vfx;
    const f = p.facing;
    const yaw = yawOf(f);
    const col = prime ? 0xe2495f : 0xa98bff;
    v.slashArc(p.pos.x, p.pos.y + 1.3, p.pos.z, yaw, { radius: 2.4, thick: 1.2, sweep: 2.2, color: col, hot: 0xffffff, tilt: 1.25, life: 0.3, sweepT: 0.13, tail: 0.9, grow: 0.12 });
    v.slashArc(p.pos.x, p.pos.y + 1.2, p.pos.z, yaw, { radius: 2.2, thick: 0.6, sweep: 2.0, color: 0x2a1c44, hot: col, tilt: 1.25, life: 0.36, sweepT: 0.16 });
    const gx = p.pos.x + f.x * 2.1;
    const gz = p.pos.z + f.z * 2.1;
    const gy = game.world.heightAt(gx, gz);
    v.plume(gx, gy + 0.15, gz, { color: VOID_SMOKE, count: 4, spread: 0.3, out: 0.7, up: 0.5, size: 0.5, grow: 2, life: 0.9, alpha: 0.5, lift: 0.15, drag: 2, dir: { x: f.x * 1.6, z: f.z * 1.6 } });
    if (prime) {
      v.ring(gx, gy + 1, gz, { axis: 'cam', color: 0xe2495f, r0: 0.2, r1: 2, life: 0.3, thick: 0.13 });
      v.glow(gx, gy + 1, gz, 0xffffff, 2.8, 0.16, { grow: 0.7 });
      v.sparks(gx, gy + 1, gz, BLOOD, 16, 6, 0.08, 0.5, 7);
      v.flash(gx, gy + 1, gz, 0xe2495f, 4, 0.26);
    } else if (hits) v.flash(gx, gy + 1, gz, 0xa98bff, 2.2, 0.18);
  },

  evasion(game, p, dur) {
    const v = game.vfx;
    for (let i = 0; i < 3; i++) v.ring(p.pos.x, p.pos.y + 0.5 + i * 0.55, p.pos.z, { color: i === 1 ? 0xffffff : 0xc9b8ff, r0: 1.3, r1: 0.5, life: 0.3, thick: 0.07, delay: i * 0.05, ease: 'in' });
    v.glow(p.pos.x, p.pos.y + 1.1, p.pos.z, 0xc9b8ff, 2.8, 0.3, { grow: 0.5 });
    v.sparks(p.pos.x, p.pos.y + 1, p.pos.z, SHADE, 12, 3, 0.06, 0.5, 0, 1);
    rogueAura(game, 'evasion');
    // Three of them for a breath: which one is real?
    const f = p.facing;
    for (const side of [-1, 1]) leaveGhost(v, p, { color: 0x8a7bd8, hot: 0xf0ecff, life: 0.55, gain: 0.8, drift: { x: -f.z * side * 2.7, z: f.x * side * 2.7 } });
    void dur;
  },

  /** Gone from one place in smoke, out of smoke at another, with a dark thread drawn between the two. */
  shadowstep(game, p, from, to) {
    const v = game.vfx;
    shadowPuff(game, from.x, from.y, from.z, false);
    shadowPuff(game, to.x, to.y, to.z, true);
    for (const dy of [0.5, 1.0, 1.5]) v.streak({ x: from.x, y: from.y + dy, z: from.z }, { x: to.x, y: to.y + dy, z: to.z }, { color: dy === 1.0 ? 0xc9b8ff : 0x4a2c6a, width: dy === 1.0 ? 0.12 : 0.07, life: 0.26 });
    v.flash(to.x, to.y + 1, to.z, 0x8a7bd8, 2.4, 0.22);
    ghostLine(v, p, from, to, { count: 4, color: 0x6a4ac8, hot: 0xd8c8ff, life: 0.5, gain: 0.75 });
  },

  fanofknives(game, p, radius) {
    const v = game.vfx;
    const y = p.pos.y + 1.05;
    const n = v.n(14);
    const a0 = yawOf(p.facing);
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * TAU;
      const sx = Math.sin(a);
      const sz = Math.cos(a);
      const from = { x: p.pos.x + sx * 0.5, y, z: p.pos.z + sz * 0.5 };
      const to = { x: p.pos.x + sx * radius, y: y - 0.25, z: p.pos.z + sz * radius };
      v.streak(from, to, { color: i % 2 ? 0xffffff : 0xe8ecff, width: 0.07, life: 0.2 });
      v.glow(to.x, to.y, to.z, 0xe8ecff, 0.7, 0.2, { delay: 0.08, grow: 0.4 });
      v.spark(to.x, to.y, to.z, sx * 2, R(0.5, 1.5), sz * 2, 0xffffff, 0.06, 0.3, 6, 1);
    }
    v.slashArc(p.pos.x, y, p.pos.z, a0, { radius: 1.3, thick: 0.5, sweep: 6, color: 0xa98bff, hot: 0xffffff, life: 0.26, sweepT: 0.16, tail: 0.9, follow: () => p.pos, lift: 1.05 });
    v.ring(p.pos.x, p.pos.y + 0.12, p.pos.z, { color: 0xc9b8ff, r0: 0.4, r1: radius, life: 0.3, thick: 0.08 });
  },

  cripplingpoison(game, p, dur) {
    const v = game.vfx;
    const h = handPos(p);
    v.glow(h.x, h.y, h.z, 0xd7ffb0, 1.2, 0.16, { grow: 0.5 });
    v.glow(h.x, h.y, h.z, 0x8fe35a, 2.2, 0.4, { grow: 0.5 });
    v.ring(h.x, h.y, h.z, { axis: 'cam', color: 0x8fe35a, r0: 0.1, r1: 0.9, life: 0.3, thick: 0.14 });
    v.sparks(h.x, h.y, h.z, TOXIN, 12, 2.5, 0.06, 0.6, 2, 1);
    v.plume(p.pos.x, p.pos.y + 0.2, p.pos.z, { color: [0x2f5a2a, 0x3f6a34], count: 4, ring: true, spread: 0.4, out: 0.6, up: 0.7, size: 0.4, grow: 1.8, life: 1, alpha: 0.4, lift: 0.3, drag: 1.6 });
    rogueAura(game, 'crip');
    void dur;
  },

  sprint(game, p, dur) {
    const v = game.vfx;
    const f = p.facing;
    for (let i = 0; i < 4; i++) {
      const side = (i - 1.5) * 0.3;
      const ox = -f.z * side;
      const oz = f.x * side;
      v.streak({ x: p.pos.x + ox, y: p.pos.y + 0.5 + (i % 2) * 0.6, z: p.pos.z + oz }, { x: p.pos.x + ox - f.x * 2.2, y: p.pos.y + 0.5 + (i % 2) * 0.6, z: p.pos.z + oz - f.z * 2.2 }, { color: i % 2 ? 0xffffff : 0xffd866, width: 0.06, life: 0.3 });
    }
    v.ring(p.pos.x, p.pos.y + 0.12, p.pos.z, { color: 0xffd866, r0: 0.3, r1: 1.8, life: 0.3, thick: 0.09 });
    v.plume(p.pos.x - f.x * 0.4, p.pos.y + 0.1, p.pos.z - f.z * 0.4, { color: DUST, count: 5, spread: 0.3, out: 0.8, up: 0.3, size: 0.4, grow: 2.4, life: 1, alpha: 0.4, lift: 0.08, drag: 2.2, dir: { x: -f.x * 2, z: -f.z * 2 } });
    rogueAura(game, 'sprint');
    ghostRun(v, p, { gap: 1.3, time: 1.1, count: 5, color: 0xe0a820, hot: 0xfff4c0, life: 0.34, gain: 0.55 });
    void dur;
  },

  eviscerate(game, p, prime, hits) {
    const v = game.vfx;
    const f = p.facing;
    const yaw = yawOf(f);
    const col = prime ? 0xff3a4a : 0xe2495f;
    v.slashArc(p.pos.x, p.pos.y + 1.1, p.pos.z, yaw, { radius: 2.4, thick: 1.1, sweep: 2.4, color: col, hot: 0xffffff, tilt: 0.7, life: 0.3, sweepT: 0.12, tail: 0.9, grow: 0.12 });
    v.slashArc(p.pos.x, p.pos.y + 1.1, p.pos.z, yaw, { radius: 2.4, thick: 1.1, sweep: 2.4, color: col, hot: 0xffffff, tilt: -0.7, flip: -1, life: 0.3, sweepT: 0.12, tail: 0.9, grow: 0.12, delay: 0.05 });
    const cx = p.pos.x + f.x * 2;
    const cz = p.pos.z + f.z * 2;
    const y = p.pos.y + 1.1;
    v.glow(cx, y, cz, col, 2.2, 0.26, { grow: 0.6 });
    if (hits) v.sparks(cx, y, cz, BLOOD, prime ? 20 : 10, 6, 0.08, 0.5, 8);
    if (prime) {
      v.ring(cx, y, cz, { axis: 'cam', color: 0xff3a4a, r0: 0.2, r1: 2.2, life: 0.32, thick: 0.14 });
      v.glow(cx, y, cz, 0xffffff, 3, 0.16, { grow: 0.7 });
      v.flash(cx, y, cz, 0xff3a4a, 4.5, 0.28);
    }
  },

  smokebomb(game, p, radius) {
    const v = game.vfx;
    const x = p.pos.x;
    const z = p.pos.z;
    const y = game.world.heightAt(x, z);
    v.glow(x, y + 0.4, z, 0xffffff, 1.6, 0.1, { grow: 0.6 });
    v.flash(x, y + 0.5, z, 0x8a7bd8, 2.5, 0.2);
    v.ring(x, y + 0.1, z, { color: 0x8a7bd8, r0: 0.3, r1: radius, life: 0.4, thick: 0.1, fill: 0.2 });
    v.plume(x, y + 0.2, z, { color: [0x2a2630, 0x3a3444, 0x4c4658], count: 14, ring: true, spread: 0.4, out: radius * 1.1, up: 0.8, size: 1.0, grow: 2, life: 1.6, alpha: 0.65, lift: 0.25, drag: 1.8, curl: 0.8 });
    v.plume(x, y + 0.3, z, { color: VOID_SMOKE, count: 8, spread: radius * 0.5, out: 0.5, up: 1.2, size: 1.1, grow: 1.6, life: 1.8, alpha: 0.6, lift: 0.3, drag: 1.4, curl: 0.6 });
    v.sparks(x, y + 0.3, z, [0xffffff, 0xc9b8ff], 10, 4, 0.06, 0.4, 4);
  },

  bladeflurry(game, p, dur) {
    const v = game.vfx;
    const y = p.pos.y + 1.0;
    const yaw = yawOf(p.facing);
    v.slashArc(p.pos.x, y, p.pos.z, yaw - 1.2, { radius: 1.7, thick: 0.5, sweep: 4.6, color: 0xe8ecff, hot: 0xffffff, life: 0.3, sweepT: 0.16, tail: 0.9, follow: () => p.pos, lift: 1.0 });
    v.slashArc(p.pos.x, y + 0.3, p.pos.z, yaw + 1.4, { radius: 1.4, thick: 0.4, sweep: 4.2, color: 0xa98bff, hot: 0xffffff, life: 0.3, sweepT: 0.16, flip: -1, tail: 0.9, tilt: 0.2, follow: () => p.pos, lift: 1.3 });
    v.ring(p.pos.x, p.pos.y + 0.12, p.pos.z, { color: 0xe8ecff, r0: 0.3, r1: 2, life: 0.3, thick: 0.08 });
    v.sparks(p.pos.x, y, p.pos.z, STEEL, 14, 5, 0.06, 0.4, 4, 0.6);
    rogueAura(game, 'flurry');
    ghostRun(v, p, { every: 0.09, time: 0.4, count: 3, color: 0x8a6bff, hot: 0xffffff, life: 0.22, gain: 0.35 });
    void dur;
  },

  /** Blade Flurry carrying a cut from the foe struck into the one beside it. */
  flurryCut(game, p, a, b) {
    const v = game.vfx;
    const ya = a.y + (a.hover || 0) + 1;
    const yb = b.y + (b.hover || 0) + 1;
    v.streak({ x: a.x, y: ya, z: a.z }, { x: b.x, y: yb, z: b.z }, { color: 0xffffff, width: 0.08, life: 0.16 });
    v.streak({ x: a.x, y: ya, z: a.z }, { x: b.x, y: yb, z: b.z }, { color: 0xa98bff, width: 0.2, life: 0.24 });
    v.slashArc(b.x, yb, b.z, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI, { radius: (b.radius || 0.5) + 0.4, thick: 0.4, sweep: 1.6, color: 0xe8ecff, hot: 0xffffff, tilt: 0.6, life: 0.2, sweepT: 0.08 });
    v.sparks(b.x, yb, b.z, STEEL, 6, 4, 0.06, 0.3, 6);
  },

  vanish(game, p) {
    const v = game.vfx;
    shadowPuff(game, p.pos.x, p.pos.y, p.pos.z, false, 1.5);
    v.prism(p.pos.x, p.pos.y, p.pos.z, { w: 0.8, h: 2.4, segs: 5, color: 0x4a1c9a, core: 0x9a78ff, rise: 0.04, hold: 0.05, fall: 0.3, taper: 0.3, alpha: 0.45 });
    v.flash(p.pos.x, p.pos.y + 1, p.pos.z, 0x8a7bd8, 3, 0.2);
    leaveGhost(v, p, { color: 0x4a2c8a, hot: 0xc9b8ff, life: 0.7, gain: 0.8, drift: { x: 0, y: 0.7, z: 0 } });
  },

  deathmark(game, p, mon, from, to) {
    const v = game.vfx;
    shadowPuff(game, from.x, from.y, from.z, false);
    shadowPuff(game, to.x, to.y, to.z, true);
    const y = mon.y + (mon.hover || 0) + 1;
    for (let i = 0; i < 3; i++) v.ring(mon.x, y, mon.z, { axis: 'cam', color: i === 1 ? 0xffffff : 0xe2495f, r0: 2.6 - i * 0.4, r1: 0.5, life: 0.36, thick: 0.09, delay: i * 0.07, ease: 'lin' });
    v.streak({ x: mon.x, y: y + 6, z: mon.z }, { x: mon.x, y: y - 0.6, z: mon.z }, { color: 0xe2495f, width: 0.3, life: 0.3 });
    v.streak({ x: mon.x, y: y + 6, z: mon.z }, { x: mon.x, y: y - 0.6, z: mon.z }, { color: 0xffffff, width: 0.1, life: 0.2 });
    v.slashArc(to.x, to.y + 1.2, to.z, Math.atan2(mon.x - to.x, mon.z - to.z), { radius: 2.2, thick: 1.2, sweep: 2.4, color: 0xe2495f, hot: 0xffffff, tilt: 1.1, life: 0.3, sweepT: 0.12, tail: 0.9 });
    v.glow(mon.x, y, mon.z, 0xffffff, 3.2, 0.16, { grow: 0.7 });
    v.glow(mon.x, y, mon.z, 0xe2495f, 4.4, 0.4, { grow: 0.6 });
    v.sparks(mon.x, y, mon.z, BLOOD, 22, 6, 0.08, 0.6, 6);
    v.flash(mon.x, y, mon.z, 0xe2495f, 5, 0.3);
    ghostLine(v, p, from, to, { count: 4, color: 0xc02a48, hot: 0xffc8d0, life: 0.5, gain: 0.75 });
  },

  thousandcuts(game, p, radius, dur) {
    const v = game.vfx;
    v.ring(p.pos.x, p.pos.y + 0.12, p.pos.z, { color: 0xffd866, r0: 0.3, r1: radius * 1.1, life: 0.35, thick: 0.1, fill: 0.15 });
    v.glow(p.pos.x, p.pos.y + 1, p.pos.z, 0xffffff, 2.6, 0.14, { grow: 0.6 });
    v.glow(p.pos.x, p.pos.y + 1, p.pos.z, 0xffd866, 4, 0.36, { grow: 0.6 });
    v.plume(p.pos.x, p.pos.y + 0.1, p.pos.z, { color: DUST, count: 8, ring: true, spread: radius * 0.5, out: radius, up: 0.3, size: 0.4, grow: 2.4, life: 1.1, alpha: 0.38, lift: 0.1, drag: 2.2, curl: 0.9 });
    rogueAura(game, 'blur');
    ghostRun(v, p, { every: 0.22, time: Math.min(2.5, dur || 1), count: 10, color: 0xe0a030, hot: 0xfff0c0, life: 0.3, gain: 0.45 });
  },

  /** One beat of A Thousand Cuts: three cuts thrown from nowhere around the blur. */
  thousandcutsTick(game, p, radius) {
    const v = game.vfx;
    for (let i = 0; i < 3; i++) {
      const a = R(0, TAU);
      const d = radius * R(0.35, 0.75);
      const x = p.pos.x + Math.sin(a) * d;
      const z = p.pos.z + Math.cos(a) * d;
      const y = p.pos.y + R(0.6, 1.5);
      v.slashArc(x, y, z, a + R(-1, 1), { radius: R(0.9, 1.4), thick: 0.45, sweep: R(1.6, 2.4), color: i === 1 ? 0xa98bff : 0xffd866, hot: 0xffffff, tilt: R(-1.2, 1.2), flip: i % 2 ? -1 : 1, life: 0.2, sweepT: 0.07, tail: 0.9, delay: i * 0.05 });
      v.spark(x, y, z, R(-2, 2), R(0.5, 2), R(-2, 2), 0xffffff, 0.06, 0.3, 5, 1);
    }
  },

  shadowdance(game, p, dur) {
    const v = game.vfx;
    shadowPuff(game, p.pos.x, p.pos.y, p.pos.z, true, 1.4);
    v.prism(p.pos.x, p.pos.y, p.pos.z, { w: 1.0, h: 3.4, segs: 6, color: 0x4a1c9a, core: 0x9a78ff, rise: 0.12, hold: 0.16, fall: 0.45, taper: 0.35, alpha: 0.4, flicker: true });
    for (let i = 0; i < 3; i++) v.ring(p.pos.x, p.pos.y + 0.12, p.pos.z, { color: i === 1 ? 0xc9b8ff : 0x8a7bd8, r0: 0.3, r1: 1.6 + i * 0.7, life: 0.45, thick: 0.09, delay: i * 0.09 });
    v.flash(p.pos.x, p.pos.y + 1, p.pos.z, 0x8a7bd8, 3.5, 0.3);
    rogueAura(game, 'dance');
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU;
      leaveGhost(v, p, { color: 0x6a3ac8, hot: 0xe0d0ff, life: 0.75, gain: 0.8, drift: { x: Math.sin(a) * 1.9, z: Math.cos(a) * 1.9 } });
    }
    void dur;
  },
};

// Each skill effect rolls the dice of its caster's cast (actorDice with the cast number the cast is relayed with,
// p.fxSeq), or, for one that starts at a spot (a wolf called, a leap landing), the dice of that spot.
for (const [name, fn] of Object.entries(SKILLFX)) {
  SKILLFX[name] = function skillFx(game, p, ...rest) {
    const dice = p && typeof p === 'object' ? actorDice(p, `fx:${name}`, p.fxSeq | 0) : sparkDice(p, rest[1], `fx:${name}`);
    return D.use(dice, () => fn.call(this, game, p, ...rest));
  };
}

/* ------------------------------------------------------------------ */
/* chain lightning and meteors                                         */
/* ------------------------------------------------------------------ */

export function lightningArc(game, a, b, o = {}) {
  // A thin return stroke follows the ionized path after the leader.
  const start = { x: a.x, y: a.y, z: a.z }, end = { x: b.x, y: b.y, z: b.z };
  later(game, .085, () => game.vfx.bolt(start, end, {
    seg: 15, width: (o.width ?? .2) * .39, jag: .21, life: .105, branches: 3, color: 0xe8fcff,
  }));
  const v = game.vfx;
  v.bolt(a, b, { seg: 9, width: o.width ?? 0.2, jag: 0.45, life: 0.3, branches: 2, color: 0xc5ecff });
  v.glow(b.x, b.y, b.z, 0xffffff, 1.5, 0.12, { grow: 0.5 });
  v.glow(b.x, b.y, b.z, 0x4ad0ff, 3, 0.3, { grow: 0.8 });
  v.ring(b.x, b.y, b.z, { axis: 'cam', color: 0x9fe8ff, r0: 0.1, r1: 1.2, life: 0.22, thick: 0.18 });
  v.sparks(b.x, b.y, b.z, ZAP, 10, 6, 0.07, 0.4, 5);
  v.flash(b.x, b.y, b.z, 0x6fd8ff, 3.5, 0.2);
}

export function summonMeteor(game, tx, tz, onImpact) {
  const v = game.vfx;
  const gy = game.world.heightAt(tx, tz);
  const fall = 0.85;
  const start = { x: tx + 7, y: gy + 24, z: tz - 5 };
  const key = spotKey(tx, tz);
  game.fx.telegraph(tx, gy, tz, 0, 'circle', 3.3, 0, 0xff5a1a, fall + 0.1);
  v.ring(tx, gy + 0.12, tz, { color: 0xff5a1a, r0: 4, r1: 0.6, life: fall, thick: 0.05, ease: 'lin', gain: 0.8 });
  const tr = v.trail(0xff6a1a, { width: 1.1, life: 0.5, pts: 30, white: 0.6, step: 0.2 });
  let done = false;
  v.add({
    update: (dt, self) => {
      const k = Math.min(1, self.t / fall);
      const e = Math.pow(k, 1.7);
      const x = start.x + (tx - start.x) * e;
      const y = start.y + (gy + 0.6 - start.y) * e;
      const z = start.z + (tz - start.z) * e;
      tr.add(x, y, z);
      v.glowNow(x, y, z, 0xff7a1a, 5.2, 0.9);
      v.glowNow(x, y, z, 0xfff0b0, 2.6, 0.9);
      v.glowNow(x, y, z, 0xffffff, 1.2, 1);
      // Sparks and smoke leave on World 1's clock, keyed by where it falls: the same on every screen.
      D.each(clockEvents((self.sp = self.sp || {}), 60, `meteor:${key}:spark`, v.density), () => v.spark(x, y, z, R(-1, 1), R(-1, 2), R(-1, 1), D.pick(FIRE), R(0.1, 0.2), R(0.4, 0.8), 3, 1));
      D.each(clockEvents((self.sm = self.sm || {}), 40, `meteor:${key}:smoke`), () => game.fx.emit(x, y, z, R(-0.5, 0.5), R(0, 1), R(-0.5, 0.5), 0x3a3030, R(0.2, 0.34), R(0.6, 1), -0.5));
      // A thick trail of smoke hangs behind the falling rock, lit by its fire.
      D.each(clockEvents((self.sw = self.sw || {}), 30, `meteor:${key}:wake`), () => v.puff(x + R(-0.3, 0.3), y + R(-0.3, 0.3), z + R(-0.3, 0.3), R(-0.3, 0.3), R(0, 0.4), R(-0.3, 0.3), D.pick(SMOKE), R(0.6, 0.9), R(1.6, 2.2), { grow: 2.6, alpha: 0.55, lift: 0.4, drag: 1.4, curl: 0.4, hot: 0.4 }));
      v.flash(x, y, z, 0xff8a2a, 4, 0.12);
      if (k >= 1 && !done) {
        done = true;
        tr.end();
        fireExplosion(game, tx, gy + 0.7, tz, 3.4);
        earthBlow(game, tx, gy, tz, 3, { chunks: 16, chunk: [0x2a1e16, 0x3a2a1e, 0x5a4a36, 0x6e5a42] });
        v.ring(tx, gy + 0.9, tz, { axis: 'cam', color: 0xffffff, r0: 0.3, r1: 5, life: 0.3, thick: 0.1 });
        D.use(sparkDice(tx, tz, 'meteor', 14), () => {
          for (let i = 0; i < v.n(14); i++) {
            const a = R(0, TAU);
            const sp = R(3, 8);
            game.fx.emit(tx, gy + 0.5, tz, Math.cos(a) * sp, R(4, 9), Math.sin(a) * sp, i % 2 ? 0x5a4636 : 0x2a2220, R(0.14, 0.26), R(0.7, 1.2), 14);
          }
        });
        onImpact();
        return false;
      }
      return true;
    },
  });
}

/* ------------------------------------------------------------------ */
/* monster status visuals                                              */
/* ------------------------------------------------------------------ */

export function statusFx(game, mon, dt) {
  const v = game.vfx;
  if (!v || mon.dead) return;
  const cy = mon.y + (mon.hover || 0);
  // A hunter (in the Colosseum) is taller than they are broad.
  const h = mon.tall || Math.max(0.9, (mon.radius || 0.5) * 2.1);
  const r = mon.radius || 0.5;
  // Flames, poison and frost leave the monster on World 1's clock with its dice (by the monster's World 1 id).
  const ev = (mon.statusEv = mon.statusEv || { burn: {}, poison: {}, slow: {} });
  if (mon.burnT > 0) D.each(actorEvents(mon, ev.burn, 28, 'burn', v.density), () => {
    const a = R(0, TAU);
    const d = R(0, r * 0.9);
    const px = mon.x + Math.cos(a) * d;
    const pz = mon.z + Math.sin(a) * d;
    const py = cy + R(0.2, h);
    v.glow(px, py, pz, i2c(), R(0.7, 1.2), R(0.35, 0.6), { vy: R(1, 2), grow: -0.3, gain: 0.8 });
    v.spark(px, py, pz, R(-0.3, 0.3), R(1.2, 2.5), R(-0.3, 0.3), D.pick(FIRE), 0.06, 0.6, -1, 0.3);
    if (D.roll() < 0.3) game.fx.emit(px, py + 0.2, pz, 0, 1, 0, 0x3a3434, 0.12, 0.6, -1);
  });
  if (mon.poisonT > 0) D.each(actorEvents(mon, ev.poison, 14, 'poison', v.density), () => {
    const a = R(0, TAU);
    const px = mon.x + Math.cos(a) * r * R(0.3, 1);
    const pz = mon.z + Math.sin(a) * r * R(0.3, 1);
    const py = cy + R(0.2, h);
    v.glow(px, py, pz, 0x6dce4a, R(0.5, 0.9), R(0.5, 0.9), { vy: R(0.4, 1), gain: 0.8 });
    v.spark(px, py, pz, 0, R(0.6, 1.2), 0, 0xb8ff7a, 0.06, 0.8, -0.5, 0.2);
  });
  // Somebody a blade's finisher has opened up (in the Colosseum): bright red sparks that fall.
  if (mon.bleedT > 0) D.each(actorEvents(mon, (ev.bleed ||= {}), 13, 'bleed', v.density), () => {
    const a = R(0, TAU);
    v.spark(mon.x + Math.cos(a) * r * 0.5, cy + R(h * 0.35, h * 0.75), mon.z + Math.sin(a) * r * 0.5, Math.cos(a) * 0.7, R(0.2, 0.9), Math.sin(a) * 0.7, D.roll() < 0.4 ? 0xff9a8a : 0xe0323c, 0.075, 0.55, 7, 0.2);
  });
  if (mon.slowT > 0) D.each(actorEvents(mon, ev.slow, 12, 'slow', v.density), () => {
    const a = R(0, TAU);
    const px = mon.x + Math.cos(a) * r * R(0.4, 1);
    const pz = mon.z + Math.sin(a) * r * R(0.4, 1);
    v.spark(px, cy + R(0.1, h), pz, 0, R(0.3, 0.8), 0, 0xd7f4ff, 0.07, 0.8, -0.2, 0.2);
    v.glow(mon.x, cy + 0.1, mon.z, 0x8fd4ff, r * 3.2, 0.1, { gain: 0.35, grow: 0 });
  });
  // The mark and the stars of a stun turn on World 1's clock, at the same angle on every screen.
  const wt = worldSeconds() % 3600;
  if (mon.markT > 0) {
    const t = wt * 3;
    const y = cy + h + 0.7;
    for (let i = 0; i < 4; i++) {
      const a = t + (i / 4) * TAU;
      v.glowNow(mon.x + Math.cos(a) * 0.5, y, mon.z + Math.sin(a) * 0.5, 0xffd23f, 0.5, 0.9);
    }
    v.glowNow(mon.x, y - 0.35 + Math.sin(wt * 6) * 0.08, mon.z, 0xffe27a, 0.6, 1);
    v.glowNow(mon.x, y - 0.6 + Math.sin(wt * 6) * 0.08, mon.z, 0xffd23f, 0.4, 0.9);
  }
  if (mon.stun > 0.05) {
    const t = wt * 5;
    const y = cy + h + 0.35;
    for (let i = 0; i < 3; i++) {
      const a = t + (i / 3) * TAU;
      v.glowNow(mon.x + Math.cos(a) * 0.55, y + Math.sin(a * 2) * 0.05, mon.z + Math.sin(a) * 0.55, 0xffe27a, 0.55, 1);
    }
  }
}

/**
 * A shrine's power on a hunter in the Colosseum (src/data/arenaSkills.js), as every screen sees it: blades of light that
 * turn about them for might, a ring of shields for warding, gold running up from the feet for haste, green for renewal.
 */
export function boonFx(game, mon, left) {
  const v = game.vfx;
  if (!v || mon.dead) return;
  const wt = worldSeconds() % 3600;
  const ev = (mon.boonEv = mon.boonEv || { might: {}, guard: {}, rush: {}, renew: {} });
  // It gutters before it goes, so whoever is against them can tell.
  const life = (t) => (t > 2.5 ? 1 : 0.45 + 0.55 * Math.abs(Math.sin(wt * 7)));
  if (left.might > 0) {
    const k = life(left.might);
    v.glowNow(mon.x, mon.y + 0.15, mon.z, 0xff4a2a, 2.1, 0.4 * k);
    for (let i = 0; i < 2; i++) {
      const a = wt * 3.4 + i * Math.PI;
      for (let q = 0; q < 5; q++) v.glowNow(mon.x + Math.cos(a - q * 0.13) * 0.72, mon.y + 0.55 + q * 0.2, mon.z + Math.sin(a - q * 0.13) * 0.72, q > 2 ? 0xffc890 : 0xff5a3a, 0.36 - q * 0.02, 0.85 * k);
    }
    D.each(actorEvents(mon, ev.might, 16, 'might', v.density), () => {
      const a = R(0, TAU);
      v.spark(mon.x + Math.cos(a) * 0.4, mon.y + R(0.1, 0.8), mon.z + Math.sin(a) * 0.4, 0, R(1.2, 2.4), 0, D.pick(FIRE), R(0.05, 0.09), R(0.4, 0.8), -0.5, 0.2);
    });
  }
  if (left.guard > 0) {
    const k = life(left.guard);
    v.glowNow(mon.x, mon.y + 0.15, mon.z, 0x3f9cff, 2.1, 0.35 * k);
    for (let i = 0; i < 6; i++) {
      const a = wt * 1.5 + (i / 6) * TAU;
      const [cx, cz] = [mon.x + Math.cos(a) * 0.8, mon.z + Math.sin(a) * 0.8];
      v.glowNow(cx, mon.y + 0.95, cz, 0x5ab8ff, 0.62, 0.7 * k);
      v.glowNow(cx, mon.y + 0.95, cz, 0xe8f6ff, 0.24, 0.9 * k);
      v.glowNow(cx, mon.y + 0.72, cz, 0x2f7fe0, 0.36, 0.7 * k);
    }
  }
  if (left.rush > 0) {
    const k = life(left.rush);
    v.glowNow(mon.x, mon.y + 0.12, mon.z, 0xffc020, 1.8, 0.45 * k);
    D.each(actorEvents(mon, ev.rush, 34, 'rush', v.density), () => {
      const a = R(0, TAU);
      const r = R(0.25, 0.6);
      v.spark(mon.x + Math.cos(a) * r, mon.y + R(0.05, 0.4), mon.z + Math.sin(a) * r, -Math.sin(a) * 1.6, R(1.4, 3), Math.cos(a) * 1.6, D.pick([0xfff6c4, 0xffd23f, 0xe8a020]), R(0.05, 0.09), R(0.3, 0.6), -0.5, 0.2);
    });
  }
  if (left.renew > 0) {
    v.glowNow(mon.x, mon.y + 0.15, mon.z, 0x3fd070, 2, 0.4 * life(left.renew));
    D.each(actorEvents(mon, ev.renew, 18, 'renew', v.density), () => {
      const a = R(0, TAU);
      const r = R(0.3, 0.8);
      const [px, pz] = [mon.x + Math.cos(a) * r, mon.z + Math.sin(a) * r];
      v.glow(px, mon.y + R(0.1, 0.9), pz, 0x7dff9a, R(0.3, 0.5), R(0.7, 1.1), { vy: R(0.8, 1.6), gain: 0.9 });
      v.spark(px, mon.y + 0.2, pz, 0, R(1, 2), 0, 0xd8ffe0, 0.06, 0.8, -0.4, 0.2);
    });
  }
}

function i2c() {
  return D.roll() < 0.5 ? 0xff8a1e : 0xffd25a;
}
