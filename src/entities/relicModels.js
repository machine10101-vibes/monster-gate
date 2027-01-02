import { VoxelModel } from '../engine/voxel.js';
import { relicById } from '../data/instanceRelics.js';
import { relicArm } from './relicArms.js';
import { lit as glow, met, tone as toned } from './forgeKit.js';

// Enamel, light-catching ridge, eye stone, horn or feather.
const colors = {
  darksycle: [0x34205a, 0x9475d5, 0xff57ee, 0xcbafff],
  budge: [0x34744b, 0x9ac655, 0xffad24, 0xffe7ac],
  sobekar: [0x226963, 0x65c3a3, 0xff812d, 0xe6583c],
  piratecove: [0xe0c59a, 0xfff4cb, 0xff4343, 0x31263a],
  sunlesscourt: [0x604881, 0xb897ef, 0xe257ff, 0xe5e0fc],
  volcano: [0x362732, 0xa03d2e, 0xff6518, 0xffbc43],
  ice: [0x5982ab, 0xc5efff, 0x27eaff, 0xfafcff],
  tide: [0x124f82, 0x48cbcb, 0x5bffea, 0xe2fffd],
  varkarn: [0x893829, 0xe59636, 0xff481d, 0xffd570],
  morrow: [0xb9ab88, 0xf6ecc2, 0x4dffc0, 0xa17957],
  velthra: [0x235844, 0xaac644, 0xff4761, 0xd52c51],
  bellwarden: [0x9c522f, 0xf2ba5e, 0x2fffee, 0xf85036],
  skyrend: [0x284885, 0x88caff, 0x36dbff, 0xffca4e],
  quagmaw: [0x435527, 0x93b542, 0xd5ff34, 0x68c995],
  grimthresh: [0xaf4319, 0xff922d, 0xffd337, 0xd59147],
  sewers: [0x362259, 0x9377be, 0xd15fff, 0x6f65ed],
  mine: [0x924326, 0xfba768, 0x34fce1, 0xf9e5b5],
  deeps: [0x4a3885, 0xab82f7, 0xf073ff, 0x77e6ff],
  blackrock: [0x434051, 0x9a9bb7, 0xff5622, 0xc05226],
  titanfold: [0x975338, 0xe3a361, 0xffbc24, 0xffebbb],
  emberdeep: [0x402b34, 0xa7462c, 0xff5011, 0xffb423],
  hellmaw: [0x8a1c26, 0xd8403a, 0xff4038, 0x3a2a30],
  riddletomb: [0xe2ab36, 0x2d5cc8, 0x5cf0dc, 0xffe9a6],
  dawnthrone: [0xc4cad6, 0xf4f6fb, 0x5ab4ff, 0xe3b23b],
  hellthrone: [0x2a2436, 0x5a4c78, 0xb060ff, 0x8a80a4],
  hollowmere: [0x2c2238, 0x9c2438, 0xff6a30, 0xe4b860],
  loomdeep: [0x261c38, 0x6e5c9c, 0xb8a8ff, 0xd4dcf4],
  orrery: [0x1c2c6c, 0x4f78dc, 0xffe49a, 0xf6cf6a],
  sangrave: [0x5e0c1a, 0x9aa0b6, 0xff2c40, 0xe6eaf6],
  rimewake: [0x543a2a, 0x8cc4dc, 0x2cf0d0, 0xdcf0f8],
  drycistern: [0x8a5a1c, 0xe0ac44, 0x54cffc, 0x2c8068],
  undercap: [0x5a361c, 0xc4a06a, 0x6cc4ff, 0x5c7a30],
  squibworks: [0x7c3e1e, 0xc47c48, 0xffa838, 0xd8a848],
  carnival: [0x2e2436, 0x94202c, 0xffbe4a, 0xe2d8c0],
  storybook: [0x2a2c3c, 0xb2a88e, 0x4a7cf0, 0x9c2420],
};
const metals = { warrior: 0xd99148, ranger: 0xb9c38f, mage: 0xbfc9fe, paladin: 0xffcb63, rogue: 0x9691a2 };
const dark = 0x171327, bone = 0xffebbe, gold = 0xf1af48;
const shade = (c, k) => {
  const ch = n => Math.min(255, ((c >> n) & 255) * k) | 0;
  return ch(16) << 16 | ch(8) << 8 | ch(0);
};
const sides = [-1, 1];

// Sculpt facing +Z, then orient the finished solid about the hand, neck or back.
export function buildRelicModel(id, worn = false, grain = undefined) {
  const g = relicById(id);
  if (!g) return null;
  const key = g.instance;
  const [body, ridge, eye, horn] = colors[key];
  const metal = metals[g.cls];
  const type = g.wtype || g.slot;
  const vox = new Map();
  let reverse = false;
  let X = 0, Y = 0, Z = 0, scale = 1;
  function dot(x,y,z,c,lit = false) {
    x = Math.round(x); y = Math.round(y); z = Math.round(z);
    vox.set((x+200)*160000+(y+200)*400+z+200, [x,y,z,c,lit]);
  }
  // A weapon is drawn on the fine kit instead: { f, k units to one of these, side the likeness faces }.
  let fine = null;
  const place = (x,y,z) => [(X+x*scale)*fine.k, -(Z+z*scale)*fine.k*fine.side, (Y+y*scale)*fine.k];
  const isMetal = c => c===metal || c===gold;
  function oval(x,y,z,a,b,d,c,lit = false, cut = false) {
    if(fine) {
      const least=.55/fine.f.K, [r,q,h]=[a,d,b].map(n=>Math.max(least,n*scale*fine.k)), flag=isMetal(c)?met:n=>n;
      fine.f.orb(...place(x,y,z),r,q,h,(u,w,v)=>{
        const k=cut ? (u<0?1.15:.79)+(v>0?.22:-.09) : .9+.12*v-.06*u;
        return lit ? glow(shade(c,cut?k:1)) : flag(shade(c,Math.round(k*14)/14));
      },cut?1:2);
      return;
    }
    x=X+x*scale; y=Y+y*scale; z=Z+(reverse?-z:z)*scale;
    a=Math.max(.78,a*scale); b=Math.max(.78,b*scale); d=Math.max(.78,d*scale);
    for(let i=Math.ceil(-a+x);i<=a+x;i++) for(let j=Math.ceil(-b+y);j<=b+y;j++) {
      const u=(i-x)/a, v=(j-y)/b;
      const w=cut ? 1-Math.abs(u)-Math.abs(v) : Math.sqrt(1-u*u-v*v);
      if(!(w>=0)) continue;
      const tone=cut ? (u<0?1.15:.79)+(v>0?.22:-.09) : .83+.15*w+.19*v-.12*u;
      const col=shade(c,tone);
      for(let k=Math.round(z-w*d);k<=Math.round(z+w*d);k++) dot(i,j,k,col,lit);
    }
  }
  function line(c,...p) {
    if(fine) {
      const at=p.map(n=>place(n[0],n[1],n[2])), far=[0];
      for(let i=1;i<p.length;i++) far.push(far[i-1]+Math.hypot(...at[i].map((n,j)=>n-at[i-1][j])));
      const total=far[far.length-1]||1, k=scale*fine.k, flag=isMetal(c)?met:n=>n;
      const r=t=>{let i=1;while(i<p.length-1&&far[i]<t*total)i++;const u=(t*total-far[i-1])/(far[i]-far[i-1]||1);return (p[i-1][3]+(p[i][3]-p[i-1][3])*Math.min(1,Math.max(0,u)))*k;};
      const tip=p[p.length-1][3]<1;
      fine.f.tube(at,r,(t,q,x,y,z,side)=>flag(toned(c,tip&&t>.84?1.22:tip&&total>4&&t<.7&&t*total%1.7<.34?.74:side>0?1.05:.93)));
      return;
    }
    for(let i=1;i<p.length;i++) {
      const a=p[i-1], b=p[i];
      const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])*scale*1.15)||1;
      for(let j=0;j<=n;j++) {
        const t=j/n, r=a[3]+(b[3]-a[3])*t;
        oval(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,r,r,r,c);
      }
    }
  }
  function hoop(x,y,z,a,b,r,c,plane='xy') {
    if(fine) {
      const n=36, at=Array.from({length:n+1},(_,j)=>{const u=j*2*Math.PI/n;return place(x+a*Math.cos(u),y+b*Math.sin(u),z);});
      fine.f.tube(at,r*scale*fine.k,t=>(isMetal(c)?met:n=>n)(shade(c,t*24%1<.2?.75:1.06)),{curve:false});
      return;
    }
    const n=Math.ceil(6.4*Math.max(a,b)*scale);
    for(let j=0;j<n;j++) {
      const u=j*2*Math.PI/n, h=a*Math.cos(u), v=b*Math.sin(u);
      oval(x+h,y+(plane==='xy'?v:0),z+(plane==='xy'?0:v),r,r,r,shade(c,1+.21*Math.sin(u*3)));
    }
  }
  function jewel(x,y,z,a,b,c=eye) {
    oval(x,y,z,a+1.4,b+1.5,2,metal,false,true);
    oval(x,y,z+1,a,b,3,c,true,true);
    oval(x-a*.24,y+b*.32,z+3,.8,1,.8,0xfffbe5,true);
  }
  function face(x,y,z,s) {
    X=x;Y=y;Z=z;scale=s;
    const is=(...keys)=>keys.includes(key);
    const skull=is('morrow','piratecove');
    const long=is('darksycle','budge','volcano','tide','sobekar','quagmaw','morrow','skyrend');
    const shell=is('mine','deeps','varkarn');
    const mask=is('bellwarden','sewers','dawnthrone','hellthrone','hollowmere','loomdeep','orrery','sangrave','rimewake','drycistern','undercap','squibworks','carnival','storybook');
    oval(0,0,0,14,14,6,dark);
    oval(0,1,2,13,13,6,body);
    for(const h of sides) {
      const L=(c,...pts)=>line(c,...pts.map(([u,...p])=>[u*h,...p]));
      const O=(u,...p)=>oval(u*h,...p);
      if(is('darksycle','budge','volcano','tide')) {
        const n=is('budge')?15:is('tide')?22:25;
        L(is('volcano')?dark:horn,[8,8,2,4],[15,14,2,3],[17,n-4,3,2],[is('darksycle')?12:20,n,4,.6]);
        for(let i=0;i<3;i++) {
          L(i===1?ridge:body,[10,6-i*5,2,3],[is('tide')?23:18,12-i*7,0,.5]);
          O(9,9-i*4,6,2,2,1,is('volcano')?eye:ridge);
        }
        if(is('budge')) L(bone,[9,9,8,1],[4,-2,10,.5]);
        if(is('tide')) O(0,10,8,4,4,3,horn);
        if(is('volcano')) L(eye,[13,12,5,1],[16,18,5,.6]);
      }
      if(is('sobekar','skyrend','emberdeep','ice')) {
        for(let i=0;i<5;i++){
          const tip=[3+i*4,24-i*3+(i%2)*3,0,.6];
          L(is('sobekar')?horn:i%2?body:ridge,[i*2,8-i*2,0,4],tip);
          L(is('emberdeep')?eye:is('sobekar')?bone:ridge,[i*2,8-i*2,4,1],tip);
        }
      }
      if(is('morrow')) {
        L(horn,[8,8,1,3],[16,13,0,2],[21,24,1,.6]);
        L(bone,[14,12,1,2],[12,24,0,.6]);
        L(horn,[18,17,1,1.5],[25,19,0,.5]);
      }
      if(is('quagmaw')) {
        L(body,[6,-9,-1,4],[18,-4,0,4],[20,11,0,3]);
        O(19,11,1,6,7,5,ridge);O(18,11,6,2,1,1,eye,true);
        O(19,7,5,4,3,3,body);L(bone,[21,6,7,1],[21,2,7,.3]);
      }
      if(shell) {
        for(let i=0;i<3;i++) L(ridge,[7,5-i*5,0,2],[16,9-i*5,0,1.6],[20,6-i*6,1,.5]);
        L(horn,[9,-3,4,3],[14,-11,5,2.5],[7,-18,7,.5]);
        O(6,8,5,5,9,3,ridge); O(6,9,7,4,7,2,body);
        if(is('deeps')) jewel(8*h,15,6,3,9);
        if(is('varkarn')) L(gold,[7,10,3,3],[12,17,4,2],[7,22,5,.6]);
      }
      if(is('velthra','bellwarden')) {
        L(horn,[9,-7,0,2],[18,-1,0,3],[21,9,2,4],[16,18,4,.5]);
        L(horn,[20,7,2,3],[15,11,4,.6]);
        if(is('velthra')) for(let j=0;j<3;j++) O(j*4,15-j*j,4,4,6,3,j%2?horn:eye);
      }
      if(is('sunlesscourt','blackrock','ice','titanfold')) {
        const hair=is('blackrock')?horn:is('ice','sunlesscourt')?bone:body;
        for(let i=0;i<4;i++) L(hair,[10-i*2,is('blackrock')?-6:8,3,3],[15-i*3,-8,4,2.5],[13-i*3,-13-i*2,4,.5]);
        if(is('sunlesscourt')) L(ridge,[10,2,3,3],[23,12,2,.5]);
        if(is('ice','titanfold')) L(bone,[5,-10,8,2],[11,-7,10,2],[11,0,11,.6]);
        if(!is('titanfold')) {
          L(metal,[0,8,8,2],[12,11,6,2],[13,18,5,.5]);
          L(metal,[0,8,8,3],[0,21,5,.6]); jewel(0,12,9,3,5);
        }
      }
      if(is('grimthresh','piratecove')) {
        const hat=is('piratecove')?horn:0x54332d;
        L(hat,[0,11,3,6],[12,10,3,5],[20,is('piratecove')?17:9,3,1]);
        L(gold,[0,7,9,1],[12,7,8,1],[20,is('piratecove')?17:9,4,.7]);
        if(is('grimthresh')) L(horn,[9,3,0,2],[19,-5,0,.6]);
      }
      if(is('hellmaw')) {
        // Black horns swept up from the temples, a brow of iron, tusks.
        L(horn,[9,8,1,4.6],[19,10,1,4],[25,20,1,2.6],[20,32,3,.6]);
        for(const i of [0,1,2]) L(eye,[14+i*4,8+i*3.4,4,.7],[14+i*4,12+i*3.4,4,.5]);
        L(horn,[12,-3,2,3],[20,-7,2,1.6],[23,-2,3,.5]);
        L(dark,[0,4,9,2.2],[7,8,9,2.4],[13,12,6,1.4]);
        L(bone,[8,-12,8,1.8],[12,-8,10,1.4],[12,1,11,.5]);
      }
      if(is('riddletomb')) {
        // The striped headcloth, down either side of the face.
        for(let i=0;i<9;i++) L(i%2?ridge:body,[4,16-i*3.8,1,3],[15+Math.min(i,4)*1.1-Math.max(0,i-4)*.9,11-i*3.8,1,3]);
        for(let i=0;i<4;i++) L(i%2?gold:ridge,[12-i,-17-i*2.6,4,2.6],[15-i,-17-i*2.6,4,2.2]);
        L(ridge,[2.4,3.6,9.6,.9],[6,5,9.4,1.1],[11,3.4,7.4,.8]);
      }
      // The Juggernaut's great helm: a sun of gold rays behind it, gold down its edge.
      if(is('dawnthrone')) {
        for(let i=0;i<5;i++) {
          const a=.2+i*.33, r=i%2?20:26;
          L(horn,[11*Math.sin(a),2+11*Math.cos(a),-2,2.2],[r*Math.sin(a),2+r*Math.cos(a),-2,.5]);
        }
        L(horn,[13,9,4,1.4],[14,-8,5,1.4],[7,-17,7,1]);
        L(ridge,[9,-3,8,2.5],[8,-12,8,2]);
      }
      // The King's crown: spikes leaning out, the middle one tallest, and plates coming to a point at the jaw.
      if(is('hellthrone')) {
        for(let i=1;i<5;i++) L(i%2?body:ridge,[i*3.2,9,2,2.4],[i*5.4,(i%2?27:21)-i*1.6,0,.5]);
        L(horn,[0,11,8,1.4],[13,8,5,1.4]);
        L(body,[12,2,5,3],[11,-10,6,2.6],[3,-20,8,.6]);
      }
      // The Duke's crowned helm before a black sun: rays round the rim of it, bat's wings at the jaw.
      if(is('hollowmere')) {
        for(let i=0;i<6;i++) {
          const a=.26+i*.5, r=i%2?21:27;
          L(i%2?eye:horn,[17*Math.sin(a),3+17*Math.cos(a),-3,2.2],[r*Math.sin(a),3+r*Math.cos(a),-3,.5]);
        }
        for(let i=1;i<4;i++) L(horn,[i*3.6,10,5,1.8],[i*4.4,19-i*1.4,4,.5]);
        L(horn,[0,9.4,9,1.6],[12,7,6,1.6]);
        L(ridge,[11,3,5,2.6],[10,-9,7,2.4],[3,-18,8,.8]);
      }
      // The Loom-Mother: a pale mask, eight silver-ringed legs arched behind it.
      if(is('loomdeep')) {
        for(let i=0;i<4;i++) {
          const y=9-i*6, up=16-i*8;
          L(i%2?ridge:body,[8,y,-1,2.6],[19,up+4,-2,2.2],[25-i,up-9,0,.6]);
          O(19,up+4,-2,2.8,1.4,2.8,horn);
        }
        L(horn,[2,-13,8,2],[5,-18,10,1.6],[2.4,-22,11,.5]);
        L(horn,[0,13,6,1.6],[9,17,3,1.4],[13,24,2,.5]);
      }
      // The sun's twelve rays, a long one to every other hour, and a star between.
      if(is('orrery')) for(let i=0;i<7;i++) {
        const a=i*Math.PI/6, r=i%2?20:28;
        L(i%2?metal:horn,[11*Math.sin(a),11*Math.cos(a),0,2.6],[r*Math.sin(a),r*Math.cos(a),0,.5]);
        if(i<6) O(19*Math.sin(a+.26),19*Math.cos(a+.26),0,1.1,1.1,1,ridge,true);
      }
      // A bat's wing: the arm, the web cut away in scallops between its fingers, and the fingers over it.
      if(is('sangrave')) {
        const tips=[[4,5],[12,2],[21,5],[28,13]];
        for(let i=0;i<3;i++) for(let j=0;j<=6;j++) {
          const t=j/6, up=Math.sin(t*Math.PI)*4;
          L(ridge,[13,20,6,1],[tips[i][0]+(tips[i+1][0]-tips[i][0])*t,tips[i][1]+(tips[i+1][1]-tips[i][1])*t+up,4,.9]);
        }
        for(const [x,y] of tips) L(horn,[13,20,7.6,1],[x,y,6,.6]);
        L(horn,[2,12,10,2.2],[13,20,8,1.6],[29,22,4,.6]);L(horn,[13,20,8,1.2],[15,26,8,.4]);
      }
      // The prow-dragon's mane, cut in curls, and the ice that has grown off every end of it.
      if(is('rimewake')) {
        L(body,[7,8,7,3],[15,15,5,2.8],[22,10,3,2.2],[19,4,4,1.4],[16,7,5,.7]);
        L(shade(body,1.5),[7,1,7,2.6],[16,1,5,2.2],[20,-6,4,1.6],[16,-9,5,.8]);
        L(ridge,[4,12,8,2.8],[10,22,3,2],[7,31,0,.5]);L(horn,[4.6,14,10,1.3],[10,23,5,1],[7.4,30,1.6,.4]);
        L(ridge,[1.4,7,13,1.6],[8,10.4,11,2.2],[14,8,8,.6]);
        O(5.4,5.4,12.4,2.6,1.7,1.2,eye,true);
        L(horn,[9,-7,8,1.6],[10,-20,8,.4]);L(ridge,[14,-2,5,1.6],[15,-16,5,.4]);L(horn,[21,8,4,1.4],[23,-3,4,.4]);
      }
      // The hood: one sheet from the neck down, drawn forward at the hem, a bright rib to every other fold.
      if(is('drycistern')) for(let i=0;i<=24;i++) {
        const y=21-i*1.75, w=25*Math.max(.12,Math.sin(Math.PI*Math.min(1,.16+i/26)))**.75;
        L(i%4===0?ridge:i%4===2?shade(body,.72):body,[0,y-1,2.6,1.5],[w*.6,y-.4,3.4,1.4],[w,y+.6,6.4,1.2]);
        L(i%4===2?horn:ridge,[w,y+.6,6.8,1.5],[w+.8,y+.9,7,1.3]);
        // Its two painted eyes, half hidden by the drop.
        if(i===8) {O(16,y,7,4,4.6,1.4,horn);O(16,y,8,2.4,3,1.2,dark);O(15.6,y+.6,9,1,1.4,.8,ridge);}
      }
      // Thatch, laid from the crown out and cut level over the gills; moss in the ends of it.
      if(is('undercap')) {
        for(let i=0;i<9;i++) {
          const a=i*.19, r=21.6-i%2;
          L(shade(body,i%3===0?1.55:i%3===1?1.1:.8),[1.5*Math.sin(a),20,8.6,1.3],[r*.62*Math.sin(a),16.4-3*Math.sin(a),11.6-a*2,1.8],[r*Math.sin(a),8.4-5.4*Math.sin(a),12-a*5,1.7]);
        }
        for(let i=0;i<10;i++) L(i%2?ridge:shade(ridge,.5),[i*.4+.3,-1,6,.7],[i*2.1+.6,1.8,10-i*.55,.9]);
        O(18,5.4,8,3,1.8,2.4,horn);O(10.4,15.4,9.4,2.6,1.7,2,horn);
        O(14,-9,6,3.4,2.6,2.6,ridge);O(14,-12,5,1.5,3,1.5,bone);O(14,-7.6,7.6,2,1.2,1.2,eye,true);
      }
      // The brim, curled up at the ends of it, and a curl of white moustache or of smoke: it has never been settled which.
      if(is('carnival')) {
        L(shade(body,1.5),[0,3.4,11,2],[12,3.2,8.4,2],[20,5.6,3.4,1.8],[23.4,10,1,.9]);
        L(gold,[0,4.6,13,.8],[12,4.4,10.4,.8],[20.4,7,4.6,.8],[23.8,11,1.4,.5]);
        for(const [y,z] of [[-2,3],[-8,3],[-14,2.4]]) O(15.4-Math.abs(y+6)*.34,y,z,1.9,1.9,1.9,eye,true);
      }
      if(is('sewers')) L(ridge,[0,14,5,2],[11,6,6,2],[17,-15,5,.5]);
      if(!mask && !is('titanfold')) {
        O(5,0,8,4,3,2,dark);
        if(!is('piratecove')||h===1) O(5,0,10,2,1.3,1,eye,true);
        L(skull?ridge:metal,[2,2,9,1.3],[10,5,8,1.8],[14,8,7,.5]);
      }
      if(long && !is('skyrend','morrow')) L(bone,[5,-9,12,1.6],[6,-16,13,.45]);
    }
    if(long) {
      const beak=is('skyrend');
      oval(0,-7,9,beak?4:7,is('sobekar','morrow')?10:6,5,beak?horn:body);
      if(beak) line(horn,[0,-7,12,3],[0,-15,14,.5]);
      else for(const h of sides) oval(3*h,-9,14,1.3,1.7,1,dark);
    } else if(is('titanfold')) {
      oval(0,3,8,10,7,3,bone);oval(0,3,11,5,5,2,eye,true);oval(0,3,13,2,4,1,dark);
    } else if(is('hellmaw')) {
      // A furnace of a mouth, teeth above and below it.
      oval(0,-8,8,8,5,3,eye,true);
      for(let i=-2;i<=2;i++) { line(bone,[i*3.2,-3.6,11,1.3],[i*3.2,-7,12,.4]); if(i<2) line(bone,[i*3.2+1.6,-12.6,11,1.3],[i*3.2+1.6,-9,12,.4]); }
      jewel(0,12,8,2.4,4);
    } else if(is('riddletomb')) {
      line(gold,[0,3,10,1.2],[0,-3,12,1.6]);
      line(dark,[-3,-7,10,.8],[3,-7,10,.8]);
      line(ridge,[0,-12,9,2],[0,-17,10,1.8],[0,-22,11,1.2]);line(horn,[0,-15,11,.8],[0,-19,12,.8]);
      line(gold,[0,14,7,2],[0,17,11,2.2],[0,22,9,2.8],[0,26,12,1.4]);oval(0,21,12,1.6,2.6,1,eye,true);
    } else if(is('bellwarden')) {
      for(let i=-8;i<10;i++) oval(0,i,6,10-i*.4,1,5,i%6===0?ridge:body);
      oval(0,-9,6,16,2,7,ridge);oval(0,-13,6,3,3,3,eye,true);
      hoop(0,12,2,4,5,2,gold);
    } else if(is('dawnthrone')) {
      line(horn,[0,2,-2,2.6],[0,30,-2,.5]);
      oval(0,-2,6,10,13,4,ridge);
      for(const h of sides) for(let i=0;i<3;i++) oval(5*h,-9-i*2.4,9,.8,.8,1,dark);
      // The cross burns where a face would be.
      line(horn,[0,10,9,2.2],[0,-14,9,2]);line(horn,[-10,2,9,2],[10,2,9,2]);
      for(let i=-11;i<=8;i++) oval(0,i,11,1,1,1,eye,true);
      for(let i=-8;i<=8;i++) oval(i,2,11,1,1,1,eye,true);
    } else if(is('hellthrone')) {
      line(ridge,[0,9,2,2.6],[0,31,0,.5]);
      oval(0,-2,7,9,12,3,0x07050c);
      for(const h of sides) line(horn,[2*h,1,10,.8],[8*h,5,9,1.4]);
      for(const h of sides) {oval(4.5*h,1,11,2.6,1,1,eye,true);oval(3.4*h,.6,12,.8,.8,.8,0xf4e4ff,true);}
      for(let i=0;i<4;i++) line(eye,[0,-6-i*2.6,10,.8],[(i%2?2:-2),-8-i*2.6,10,.6]);
      jewel(0,12,9,2.6,4);
    } else if(is('hollowmere')) {
      hoop(0,3,-3,17,17,1.6,eye);
      oval(0,3,-4,17,17,1.5,0x09070d);
      line(horn,[0,10,6,2],[0,24,5,.5]);
      oval(0,-3,7,9.4,11,3,0x120c18);
      for(let i=-2;i<=2;i++) line(i%2?horn:ridge,[i*3.2,3,10,1],[i*2.8,-13+Math.abs(i),11,.9]);
      for(const h of sides) oval(4.4*h,1.4,10.6,3,1.1,1,eye,true);
      jewel(0,11,9,2.6,4);
    } else if(is('loomdeep')) {
      oval(0,-1,7,9,12,3.4,horn);
      for(const h of sides) {
        oval(4*h,1.6,10,2.8,1.5,1,dark);oval(4*h,1.6,11,1.5,.9,1,eye,true);
        oval(5.4*h,6,9.4,1.3,1.1,1,eye,true);oval(2.2*h,7.4,10,1.1,1,1,eye,true);oval(7.2*h,-2,8.6,1,1,1,eye,true);
        line(ridge,[1.5*h,-5,10.4,.7],[3.6*h,-10,9.6,.7]);
      }
      line(dark,[0,-1,11,.8],[0,-4.6,11,.8]);line(dark,[-2.6,-8,10.4,.8],[2.6,-8,10.4,.8]);
      jewel(0,13,8,2.4,4);
    } else if(is('orrery')) {
      // The sun is alight; the wyrm lies round it with its tail in its teeth.
      oval(0,0,6,8,8,4,0xb87828);hoop(0,0,8,7,7,1,horn);oval(0,0,9,5,5,3,eye,true);oval(-1,1,11,2,2,1.4,0xffffff,true);
      for(let i=0;i<=46;i++) {
        const t=i/46, a=2.3+t*5.7, r=13.4+Math.sin(t*Math.PI*9)*.7, w=.9+2.6*Math.min(1,t*1.6);
        oval(r*Math.cos(a),r*Math.sin(a),7+w*.3,w,w,w,i%4===0?0x8a5418:i%4===2?horn:gold);
        if(i%4===0&&t>.2) line(horn,[(r+w)*Math.cos(a),(r+w)*Math.sin(a),7,1],[(r+w+3)*Math.cos(a-.12),(r+w+3)*Math.sin(a-.12),6,.4]);
      }
      const hx=-2.6, hy=14;
      oval(hx,hy,10,4.6,3.8,3.4,gold);oval(hx-5,hy-.6,10.6,3.4,2.6,2.4,horn);line(bone,[hx-6,hy-2.4,12,1],[hx-6.4,hy-5.4,12,.4]);
      for(const h of sides) line(bone,[hx+2.6,hy+2,10+h,1.8],[hx+7,hy+6+h,9,1.2],[hx+11,hy+5+h*2,8,.4]);
      oval(hx-1.6,hy+1,13,1.3,1.1,1,0x4aa8ff,true);
    } else if(is('sangrave')) {
      // A heart of red glass in a silver edge, and the bat stooped over it.
      const cut=(k,c,z,lit)=>{
        for(const h of sides) oval(4.6*h,-3.4,z,5.4*k,5.2*k,3.4*k,c,lit);
        for(let i=0;i<=12;i++) oval(0,-5-i,z,(9.6-i*.74)*k,1.2,(3.6-i*.2)*k,c,lit);
      };
      cut(1.24,horn,6);cut(1,0xb0101e,8,true);
      for(const h of sides) oval(4.2*h,-2.6,10.4,2.6,2.6,1.6,eye,true);
      for(let i=0;i<=7;i++) oval(-.6,-6-i,10.4,(5-i*.6),1,1.4,eye,true);
      line(0xffd0d0,[-7,-2,12,1],[-5.4,-5,12.4,.6]);
      oval(0,10,10,4,6,4,ridge);oval(0,6,12,2.4,3,2.4,horn);
      oval(0,16,12,3.4,3.2,3,horn);
      for(const h of sides) { line(horn,[2*h,18,12,1.6],[3.6*h,24,11,.4]);oval(1.4*h,16.6,14.6,.9,.8,.8,eye,true);line(bone,[1*h,13.8,14,.8],[1.1*h,11.6,14.4,.4]);line(horn,[2*h,2.6,12,1],[2.6*h,.4,13,.5]); }
    } else if(is('rimewake')) {
      // The light first, then the teeth across it, then the jaws.
      oval(0,-9,8.6,7.4,5.6,3,eye,true);oval(0,-9.4,10.4,3.4,2.6,1.6,0xe0fff8,true);
      line(body,[-8,-7,8,2.2],[-5,-16,11,2.4],[0,-18,12.6,2.6],[5,-16,11,2.4],[8,-7,8,2.2]);
      oval(0,1.6,10,6,7.6,4.6,body);oval(0,-2.6,12.6,5.4,2.8,2.8,shade(body,1.4));
      for(const h of sides) {oval(2.6*h,-1.6,15,1.9,1.6,1.4,ridge);oval(2.6*h,-1.8,16.2,.9,.8,.8,dark);}
      for(let i=-2;i<=2;i++) line(bone,[i*2.8,-4.6,13,1],[i*2.7,-8-(i%2?0:1.6),13.4,.4]);
      for(const i of [-1.5,-.5,.5,1.5]) line(bone,[i*2.8,-14.6,12.6,1],[i*2.7,-12,13,.4]);
      line(horn,[0,4,15,1.3],[0,12,12,2.4],[0,20,7,1.8],[0,27,3,.5]);
      for(const h of sides) line(horn,[3*h,-18,12.6,1.2],[3.4*h,-25,12.6,.4]);line(ridge,[0,-19,13,1.3],[0,-28,13,.4]);
    } else if(is('drycistern')) {
      // The drop, in its own hollow, and the head bent over it with its mouth just open.
      for(let i=0;i<=15;i++) {
        const t=i/15, w=t<.42?Math.sin((t/.42)*Math.PI*.5)*7.4:7.4*(1-(t-.42)/.58)**.8;
        oval(0,-14.4+i*1.36,5.4,w+1.9,1.4,2.6,dark);
        if(i<15) oval(0,-14+i*1.3,8,Math.max(.8,w),1.3,2.4+w*.24,i>11?0xbcecff:eye,true);
      }
      line(0xf4ffff,[-3,-9,12.4,1.2],[-3.6,-5.4,12,.9]);
      line(ridge,[0,3,5,2.6],[0,11,8,3]);
      for(let i=0;i<3;i++) line(i%2?body:ridge,[-11+i*2,-20-i*2.6,5+i,2],[0,-23-i*2.6,8+i*.6,2.3],[11-i*2,-20-i*2.6,5+i,2]);
      oval(0,14,10,6.6,4.4,5,ridge);oval(0,12.4,15,4.4,2.8,4,ridge);oval(0,18,8,4,2.4,3.4,body);
      for(const h of sides) {
        oval(4.4*h,15.6,14,1.7,1.4,1.4,dark);oval(4.5*h,15.8,15,1,.9,.9,0x9cff50,true);
        line(horn,[2.4*h,18.4,13,1.1],[6.6*h,17.6,12.6,.7]);
        oval(1.4*h,13.6,18.6,.7,.6,.6,dark);
        line(bone,[2.3*h,10.4,17,1],[2.1*h,6.4,16.4,.35]);
      }
      line(0xc03048,[0,10.6,18,.8],[0,7.6,19,.7]);for(const h of sides) line(0xc03048,[0,7.6,19,.6],[1.8*h,5.2,18.6,.4]);
    } else if(is('undercap')) {
      // The dusk under it, the cap, and the lamp: three panes, a hat, and what is alight in there.
      oval(0,-3,4,13,13,4.4,0x1c2430);
      for(let i=0;i<=15;i++) { const w=21*Math.sqrt(1-(i/16.5)**2); oval(0,2.4+i,3,w,1.3,3+w*.28,i<1?ridge:body); }
      oval(0,20.4,9,2.2,1.8,2.2,horn);
      line(gold,[0,1,12,.9],[1.6,-1.2,12.6,.9],[0,-3,13,1]);
      oval(0,-4.6,12,4.6,1.7,4.2,gold);oval(0,-3.4,12,2.4,1.5,2.4,gold);
      oval(0,-10,12,4.4,5,3.6,0x28507c);oval(0,-9.2,13.2,3.3,2.5,3,eye,true);oval(0,-11.6,13.4,1.1,2.2,1.8,0xe6f6ff,true);
      for(const x of [-4.4,0,4.4]) line(gold,[x,-4.8,x?12.6:16.4,.7],[x,-15,x?12.6:16.4,.7]);
      oval(0,-15.6,12,5,1.5,4.2,gold);oval(0,-17.6,12,1.1,1.1,1.1,metal);
    } else if(is('squibworks')) {
      // A kettle on the boil: belly, hoop and lid; a bail over it; and where it ought to pour, a fuse, lit.
      oval(0,.6,1.6,14.8,14.8,6.4,shade(body,.66));oval(0,-4,8,14.6,11.6,8,body);oval(0,-13.6,7,11,2.4,7,0x1e1614);
      for(let i=-6;i<=6;i++) { const a=i*.22; oval(14.9*Math.sin(a),-3.6,8+8.3*Math.cos(a),1.7,1.5,1.3,ridge); }
      for(let i=-2;i<=2;i++) { const a=i*.44; oval(15*Math.sin(a),-3.6,9.4+8.6*Math.cos(a),.9,.9,.8,bone); }
      oval(0,7.4,8,8.6,2.2,6.4,ridge);oval(0,9.4,8,6.6,2.6,5,body);oval(0,13,8,1.3,2,1.3,metal);oval(0,15.4,8,2.3,2,2.3,gold);
      for(const x of [-3.4,0,3.4]) { line(dark,[x,-12,15.2,1.1],[x,-7,16.4,1.1]);line(eye,[x,-11.4,16.6,.8],[x,-7.8,17.8,.6]); }
      line(body,[11,-7,8,4],[17,-4,9,3.2],[19.6,3,9,2.4]);line(ridge,[19,2.4,9,2.9],[20,4.6,9,2.9]);
      line(0xb09a68,[20,5,9,1],[21.4,9,9,1],[19.8,12.6,9.4,1],[22,16,9.6,1]);
      oval(22.4,17.6,9.8,2,2,2,0xfff0c0,true);
      for(let i=0;i<8;i++) { const a=i*Math.PI/4+.2, r=i%2?4.4:6.6; line(i%2?0xffdc80:eye,[22.4+1.6*Math.cos(a),17.6+1.6*Math.sin(a),9.8,1],[22.4+r*Math.cos(a),17.6+r*Math.sin(a),9.8,.35]); }
      line(metal,[-12,4,8,1.7],[-20,6,8,1.9],[-22.6,-3,8,2.1],[-19.4,-10,8,1.9],[-12,-9.6,8,1.6]);line(horn,[-21.6,1.4,8,2.9],[-21.8,-5,8,2.9]);
    } else if(is('carnival')) {
      // The hat, tall and a little crushed; the moon in the band of it; and under the brim, nobody, smiling.
      for(let i=0;i<=22;i++) oval((i>12?(i-12)**2*.018:0),4.6+i,3,10.4+Math.max(0,i-9)*.17,1.2,7.4,i>=1&&i<=7?(i===1||i===7?gold:ridge):i===22?shade(body,2):i===16?shade(body,.5):body);
      for(let i=0;i<=16;i++) { const a=.62+i*.315, r=2.5*Math.sin(Math.PI*(i+.6)/17.2); oval(1.2+6.2*Math.cos(a),12.6+6.2*Math.sin(a),11.4,.5+r*.72,.5+r*.72,1.5,0xf4eede); }
      oval(0,-5,5,11.4,10.4,4.4,0x0c0910);
      for(const h of sides) for(let i=-3;i<=3;i++) oval(h*5+i*.9,-2.6+(9-i*i)*.2,9.4,.8,.8,.8,eye,true);
      // The smile: lips, and a row of teeth between them.
      for(let i=-9;i<=9;i++) { const x=i*.98, y=-11.4+x*x*.072; oval(x,y-1.5,9.4,.9,.8,.9,ridge);oval(x,y+1.4,9.4,.9,.8,.9,ridge);oval(x,y,9.4,.62,1.3,1,i%2?0xfff4e0:0xd8ccb4); }
    } else if(is('storybook')) {
      // A page with the corner turned down; a quill, black, standing by itself in a drop; and the line that is running off it.
      oval(0,-1,1.6,15,15,3,shade(body,.5));
      for(let i=0;i<=17;i++) { const y=-15+i*1.8, w=Math.sin(i*1.7)*.3; line(i===0?shade(ridge,.6):i%5===0?shade(ridge,1.06):ridge,[-11.8+w,y,5.4,1.35],[i>14?11-(i-14)*2.4:11.8+w,y,5.4,1.35]); }
      line(shade(ridge,1.25),[11.2,10.6,6.8,.9],[4.6,16,6.8,.9]);line(shade(ridge,.7),[4.8,15.4,7,1.6],[5.2,10.8,7.2,1.3],[10.4,10.6,7,.9]);
      for(let i=0;i<4;i++) for(const [a,b] of [[-10.6+i*.3,-6.6],[-5.6,-1.4-i%2*1.6]]) line(0x3a3640,[a+(i===0?3:0),10.6-i*3.6,7.4-Math.abs(a)*.1,.72],[b,10.4-i*3.6,8,.72]);
      line(horn,[-9.4,6.9,8,.66],[-2.4,7.4,8.6,.66]);
      for(const [a,r,k] of [[3.5,8.8,1.5],[2.9,9.4,1.2],[4.3,7.6,1.3],[5.5,8,1.4],[.5,8.6,1.1]]) { line(0x10121c,[5*Math.cos(a),-8+3.6*Math.sin(a),8.4,1.3],[r*Math.cos(a),-8+r*.72*Math.sin(a),8,.7]);oval(r*Math.cos(a),-8+r*.72*Math.sin(a),8,k,k,1.2,0x10121c); }
      oval(0,-8,8.4,7.4,5.6,4.4,0x10121c);
      line(eye,[4.6,-10,11,.5],[6,-8,10.4,.8],[5.4,-6,10.6,.4]);oval(-3.4,-6,11.9,1.7,1,.8,0xe4ecff,true);
      // The quill: a shaft, and barbs off it both ways.
      const at=t=>[.4+t*t*9.6,-7+t*29,13.4-t*2.4];
      for(let i=0;i<=15;i++) { const t=.34+i*.044, [x,y,z]=at(t), w=Math.sin(Math.PI*Math.min(1,(i+1.4)/17))**.6;
        line(i%4===1?shade(body,2.1):body,[x,y,z-.4,1.05],[x-6.4*w,y+2.6,z-1,.62]);line(i%5===2?shade(body,1.8):shade(body,.74),[x,y,z-.4,1.05],[x+4*w,y+4.2,z-1,.6]); }
      line(0x8c93ac,[...at(0),.7],[...at(.3),1.05],[...at(.66),.9],[...at(1),.4]);
      // And away it goes, off the edge of the page.
      const run=Array.from({length:30},(_,i)=>{const t=i/29;return [5+t*20-Math.sin(t*34)*.9,-10.6+Math.cos(t*34)*1.5+t*t*9,10.4-t*7,.78-t*.2];});
      line(0x10121c,...run);oval(25.6,-.6,3.2,1.2,1.2,1.1,0x10121c);
    } else if(is('sewers')) {
      oval(0,0,7,10,12,3,0x100b1c);
      for(const h of sides) oval(4*h,1,10,2,1,1,eye,true);
    } else if(is('grimthresh','piratecove')) {
      if(is('grimthresh')) line(0x4c302b,[0,13,2,7],[3,21,1,4],[11,22,1,.5]);
      else jewel(0,13,8,3,4);
      for(let i=-3;i<=3;i++) oval(i*2,-7+i*i*.25,8,1,i%2?2:1,1,skull?bone:eye,!skull);
    } else if(is('emberdeep')) {
      for(const h of sides) line(eye,[0,-10,7,1],[h*5,-5,8,1],[h*9,-7,7,.6]);
      jewel(0,9,7,3,7);
    } else if(shell||is('velthra')) jewel(0,7,9,3,6);
    else oval(0,-4,8,2,3,2,ridge);
    X=Y=Z=0;scale=1;
  }

  const seed=Object.keys(colors).indexOf(key);
  const style=['warrior','ranger','mage','paladin','rogue'].indexOf(g.cls);
  // The class settings are spikes, flights, prisms, sun rays and hooks.
  function setting(y,z,wide) {
    for(const h of sides) {
      const x=wide*h;
      if(style===0) {
        for(let j=0;j<3;j++) line(metal,[x,y+j*4,z,2.3],[x+h*(5+j*2),y+j*7,z,.6]);
      } else if(style===1) {
        for(let j=0;j<4;j++) line(j%2?metal:ridge,[x,y+j*3,z,2],[x+h*(11-j),y+3+j*5,z+1,.5]);
      } else if(style===2) {
        line(metal,[x,y+7,z,1.5],[x+h*3,y-5,z,1]);
        jewel(x+3*h,y-7,z,2.5,6);
      } else if(style===3) {
        for(let j=-3;j<=3;j++) line(j%2?metal:bone,[x,y+3*j,z,1.5],[x+h*(j%2?5:10),y+5*j,z,.5]);
      } else {
        line(metal,[x,y-6,z,2],[x+h*7,y+4,z,2.3],[x+h*5,y+13,z,1],[x+h*2,y+16,z,.5]);
      }
    }
  }
  if(g.wtype) {
    const C={body,ridge,eye,horn,metal,bone,dark};
    return relicArm(type,key,seed,C,(f,k,side,...at)=>{fine={f,k,side};face(...at);},grain);
  }
  let size=.01, origin=0;
  if(type==='neck') {
    size=.0056;
    const n=worn?26:44;
    for(let j=0;j<n;j++) {
      const a=j*2*Math.PI/n;
      hoop(23*Math.sin(a),worn?23+6*(1-Math.cos(a)):48-28*Math.cos(a),
        worn?-20*(1-Math.cos(a)):0,j%2?2:3.5,j%2?3.5:2,1.15,j%2?metal:shade(metal,.72));
    }
    hoop(0,18,0,4,5,1.7,metal);hoop(0,0,0,17,17,2,metal);
    for(let j=0;j<16;j++) oval(17*Math.cos(j*Math.PI/8),17*Math.sin(j*Math.PI/8),2,1,1,1,j%2?bone:ridge);
    jewel(0,-20,0,4,7);
    setting(0,0,16);
    face(0,0,3,.88);
  } else if(type==='ring') {
    for(const y of [-4,0,4]) hoop(0,y,0,20,20,y?2.1:3,y?metal:body,'xz');
    for(const h of sides) {
      line(metal,[19*h,0,6,3],[15*h,0,17,5],[8*h,0,20,4]);
      jewel(h*14,0,20,3,5);
    }
    setting(-2,16,13);
    face(0,1,21,.7);
  } else if(type==='cape') {
    size=.012;
    reverse=true;
    for(let i=0;i<96;i++) {
      const w=18+Math.min(i,65)*.21;
      for(let j=-Math.floor(w);j<=w;j++) {
        const a=j/w;
        const bottom=84-([12*Math.abs(a),10*Math.cos(6*a),12*(1-Math.abs(a)),10*Math.abs(Math.sin(5*a)),8*Math.cos(a*10)][style]);
        if(i>bottom) continue;
        const fold=Math.sin(14*a+i*.02);
        const depth=-6-i*.21+fold*3;
        const seam=Math.abs(j)>w-2 || i>bottom-2;
        const color=seam?metal:Math.abs(j)>w-5||i>bottom-5?ridge:shade(body,.66+.25*fold);
        for(let z=0;z<3;z++) dot(j,-i,depth+z,color);
      }
    }
    for(const h of sides) {
      for(let j=0;j<10;j++) oval(h*j*2,-3-j*.55,-7,4,5,5,j%2?ridge:metal);
      line(metal,[0,-62,-22,1],[h*21,-36,-19,1],[0,-12,-14,1]);
      jewel(h*18,-9,-12,3,6);
    }
    setting(-38,-19,14);
    face(0,-36,-19,1.04);
    jewel(0,-62,-23,4,8);
  } else if(type==='helm') {
    size=.0096;origin=-20;
    // Open lower face, continuous crown, cheek plates and a raised brow.
    for(let y=-17;y<=24;y++) {
      const r=24*Math.sqrt(1-(Math.max(0,y-4)/21)**2);
      for(let j=0;j<170;j++) {
        const a=j*Math.PI/85, v=Math.cos(a), u=Math.sin(a);
        if(y<5 && v>.62 && Math.abs(u)<.7) continue;
        const k=1+.17*Math.cos(10*a);
        for(let d=0;d<3;d++) dot((r-d)*u,y,(r-d)*v,y===-17||y===5||y===6?metal:shade(body,k));
      }
    }
    // The last ring of the dome is still open in the middle.
    for(let x=-6;x<=6;x++) for(let z=-6;z<=6;z++) if(Math.hypot(x,z)<6.2) for(let y=22;y<25;y++) dot(x,y,z,shade(body,1+.17*Math.cos(10*Math.atan2(x,z))));
    for(const h of sides) {
      line(metal,[0,5,25,1],[17*h,8,18,2],[19*h,-14,17,2]);
      for(let i=0;i<3;i++) line(i===1?metal:ridge,[h*20,5-i*6,9,4],[h*(30-i*2),17-i*9,-5,.6]);
      jewel(20*h,-4,16,3,6);
    }
    setting(6,15,19);
    face(0,14,20,.73);
  }
  const points=Array.from(vox.values());
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const p of points) {
    const [x,y,z]=p;
    if(type==='cape') p[2]=Math.min(z,-1);
    for(let i=0;i<3;i++) {lo[i]=Math.min(lo[i],p[i]);hi[i]=Math.max(hi[i],p[i]);}
  }
  const M=new VoxelModel(...hi.map((n,i)=>n-lo[i]+3));
  for(const [x,y,z,c,lit] of points) M.set(x-lo[0]+1,y-lo[1]+1,z-lo[2]+1,c,lit);
  return {M, ox:1.5-lo[0], oy:1.5-lo[1]+origin, oz:1.5-lo[2], size, greedy:true};
}
