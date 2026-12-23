import * as THREE from 'three';

// Pack all tongues, the diffuse aura and drifting cinders into one draw.
// Anchors rotate with the fuel. Only the wisps face the camera, so a steep
// overhead view never sees the edge of a crossed plane.
const vertexShader = `
  uniform float time;
  uniform float strength;
  attribute vec4 shape;
  varying vec2 vUv;
  varying float phase;
  varying float mode;
  varying float intensity;
  void main() {
    vUv = uv;
    phase = shape.z;
    mode = shape.w;
    float t = time + phase;
    vec3 anchor = position;
    vec2 size = shape.xy;
    intensity = strength;
    if (mode < 0.5) {
      size.y *= strength * (0.93 + 0.12*sin(7.1*t) + 0.09*sin(11.6*t));
    } else if (mode > 1.5) {
      float age = fract(time * (0.64 + 0.17 * sin(phase)) + phase);
      anchor.y += age * (1.08 + 0.42 * cos(phase));
      anchor.xz += age * vec2(0.21 + 0.13*sin(5.0*t), 0.16*cos(4.0*t));
      intensity *= smoothstep(0.0, 0.2, age) * (1.0 - smoothstep(0.48, 1.0, age));
    }
    vec4 view = modelViewMatrix * vec4(anchor, 1.0);
    vec2 offset = uv - vec2(0.5, mode < 0.5 ? 0.0 : 0.5);
    if (mode < 0.5) {
      // Follow projected world-up, retaining some height at bird's-eye angles.
      float upright = clamp(normalize(modelViewMatrix[1].xyz).y, 0.0, 1.0);
      offset.y *= mix(0.48, 1.0, upright);
      view.z += uv.y * size.y * modelViewMatrix[1].z;
    }
    // The anchors already include the model scale. Match the billboard to it.
    view.xy += offset * size * length(modelViewMatrix[1].xyz);
    gl_Position = projectionMatrix * view;
  }
`;

const fragmentShader = `
  uniform float time;
  varying vec2 vUv;
  varying float phase;
  varying float mode;
  varying float intensity;

  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
               mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
  }
  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    vec3 color;
    float alpha;
    if (mode > 0.5) {
      float d = dot(p,p);
      if (d >= 1.0) discard;
      float falloff = max(1.0 - d, 0.0);
      alpha = mode > 1.5 ? falloff : 0.21 * falloff * falloff * falloff;
      color = mode > 1.5 ? vec3(1.0,0.39,0.034) : vec3(1.0,0.12,0.008);
    } else {
      float y = vUv.y;
      vec2 flow = vec2(p.x*2.3 + phase, y*3.7 - time*3.25);
      float curl = noise(flow * 0.61 + phase) - 0.5;
      float x = p.x + y * (0.86*curl + 0.19*sin(time*4.0 + phase - y*6.0));
      flow.x += curl*1.25;
      float turbulent = noise(flow) * 0.64 + noise(flow*2.17)*0.25 + noise(flow*4.65)*0.11;
      float heat = 1.05 - abs(x)*1.32 - y*1.12 + (turbulent - 0.5)*(0.76 + y*0.62);
      if (heat <= 0.0) discard;
      alpha = smoothstep(0.0,0.26,heat) * smoothstep(0.0,0.095,y)
            * (1.0-smoothstep(0.74,1.0,y)) * (1.0-smoothstep(0.81,1.0,abs(p.x)));
      color = mix(vec3(0.87,0.032,0.002),vec3(1.0,0.32,0.012),smoothstep(0.1,0.54,heat));
      color = mix(color,vec3(1.0,0.88,0.39),smoothstep(0.49,0.92,heat));
    }
    gl_FragColor = vec4(color, alpha * intensity);
    #include <colorspace_fragment>
  }
`;

export function campfireFlame() {
  const positions = [], uvs = [], shapes = [], indices = [];
  function sheet(x, y, z, width, height, phase, mode) {
    const i = positions.length / 3;
    for (let j = 0; j < 4; j++) {
      positions.push(x, y, z);
      shapes.push(width, height, phase, mode);
    }
    uvs.push(0,0, 1,0, 1,1, 0,1);
    indices.push(i,i+1,i+2, i,i+2,i+3);
  }
  sheet(0, .43, 0, 1.7, 1.45, 0, 1);
  sheet(0, .13, 0, .51, 1.12, 0, 0);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const r = i % 2 ? .31 : .19;
    sheet(r*Math.cos(a), .17, r*Math.sin(a), .27 + .05*Math.cos(i), i % 2 ? .51 : .84, i*3.71 + 1, 0);
  }
  for (let i = 0; i < 13; i++) {
    sheet(.23*Math.sin(i*4), .25, .22*Math.cos(i*4), .009 + .004*Math.sin(i), .032, i*2.618, 2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute('shape', new THREE.Float32BufferAttribute(shapes, 4));
  geometry.setIndex(indices);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .8, 0), 1.45);
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, toneMapped: false,
    uniforms: { time: { value: 0 }, strength: { value: 1 } },
  });
  return new THREE.Mesh(geometry, material);
}

export function animateCampfire(fire, seconds) {
  const t = (seconds % 3600) + fire.x * 1.3 + fire.z * .7;
  const fade = THREE.MathUtils.smoothstep(fire.life, 0, 3.5);
  const strength = (.32 + .68 * THREE.MathUtils.smoothstep(fire.t, 0, .75)) * fade;
  const uniforms = fire.flame.material.uniforms;
  uniforms.time.value = t;
  uniforms.strength.value = strength;
  fire.light.intensity = strength * (1.75 + .19 * Math.sin(t*7.1) + .14 * Math.sin(t*11.6) + .09 * Math.sin(t*17));
}
