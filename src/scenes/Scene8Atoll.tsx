import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface Scene8AtollProps {
  phase: 'idle' | 'revealing' | 'revealed';
}

const vertexShader = `
uniform float time;
uniform float phaseTransition;

varying vec2 vUv;
varying float vElevation;
varying float vIsAtoll;
varying vec3 vWorldPosition;

// Simplex 2D noise
vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
float snoise(vec2 v){
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
           -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy) );
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
  + i.x + vec3(0.0, i1.x, 1.0 ));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy),
    dot(x12.zw,x12.zw)), 0.0);
  m = m*m;
  m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float fbm(vec2 x) {
    float v = 0.0;
    float a = 0.5;
    vec2 shift = vec2(100.0);
    mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
    for (int i = 0; i < 5; ++i) {
        v += a * snoise(x);
        x = rot * x * 2.0 + shift;
        a *= 0.5;
    }
    return v;
}

void main() {
  vUv = uv;
  vec3 pos = position;
  
  // The '8' shape in uv space
  float topCircle = abs(length(uv - vec2(0.5, 0.65)) - 0.12);
  float botCircle = abs(length(uv - vec2(0.5, 0.35)) - 0.15);
  float dist8 = min(topCircle, botCircle);
  
  // Islands form where dist8 is close to 0
  float islandNoise = fbm(uv * 10.0); // breaks apart the perfect ring
  
  // 1 is land, 0 is sea
  // Make it more gradual to form coral reefs
  float atollMask = smoothstep(0.06, 0.0, dist8 + islandNoise * 0.05);
  vIsAtoll = atollMask;

  // Ocean waves
  float waves = snoise(uv * 30.0 + vec2(time * 0.3, time * 0.15)) * 0.15;
  waves += snoise(uv * 60.0 - vec2(time * 0.2, time * 0.1)) * 0.08;
  waves += snoise(uv * 120.0 + time * 0.5) * 0.04;
  
  // Land height with high detail
  float landHeight = atollMask * (0.8 + fbm(uv * 40.0) * 1.5 + fbm(uv * 100.0) * 0.5);
  
  // Subsurface reef height under water
  float reefBase = smoothstep(0.12, 0.0, dist8 + islandNoise * 0.04) * 0.3;
  
  // Blend from flat ocean to islands based on phase
  float finalHeight = mix(waves, max(waves, max(landHeight, reefBase)), phaseTransition);
  
  pos.z += finalHeight;
  vElevation = pos.z;
  vWorldPosition = pos;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const fragmentShader = `
uniform float phaseTransition;
uniform float time;
varying vec2 vUv;
varying float vElevation;
varying float vIsAtoll;
varying vec3 vWorldPosition;

// Simplex 2D noise
vec3 permute(vec3 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
float snoise(vec2 v){
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
           -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy) );
  vec2 x0 = v -   i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute( permute( i.y + vec3(0.0, i1.y, 1.0 ))
  + i.x + vec3(0.0, i1.x, 1.0 ));
  vec3 m = max(0.5 - vec3(dot(x0,x0), dot(x12.xy,x12.xy),
    dot(x12.zw,x12.zw)), 0.0);
  m = m*m;
  m = m*m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * ( a0*a0 + h*h );
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float fbm(vec2 x) {
    float v = 0.0;
    float a = 0.5;
    vec2 shift = vec2(100.0);
    mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
    for (int i = 0; i < 5; ++i) {
        v += a * snoise(x);
        x = rot * x * 2.1 + shift;
        a *= 0.5;
    }
    return v;
}

void main() {
  // Photorealistic color palette
  vec3 deepOcean = vec3(0.02, 0.08, 0.15); // Dark blue
  vec3 midOcean = vec3(0.04, 0.15, 0.28);  // Mid-depth blue
  vec3 shallowReef = vec3(0.1, 0.65, 0.6); // Vibrant turquoise/cyan lagoon
  vec3 underwaterSand = vec3(0.4, 0.75, 0.65); // Cyan-greenish
  vec3 coralDark = vec3(0.1, 0.25, 0.2); // Dark spots in shallow water
  
  vec3 sand = vec3(0.95, 0.88, 0.7); // Bright white-golden sand
  vec3 drySand = vec3(0.85, 0.78, 0.6); // Drier sand
  vec3 lightJungle = vec3(0.35, 0.6, 0.25);
  vec3 deepJungle = vec3(0.1, 0.3, 0.1);
  
  // Calculate base distance from the '8' shape for global reef masking
  float topCircle = abs(length(vUv - vec2(0.5, 0.65)) - 0.12);
  float botCircle = abs(length(vUv - vec2(0.5, 0.35)) - 0.15);
  float dist8 = min(topCircle, botCircle);

  // Surface texture
  float texNoise = fbm(vUv * 80.0 + vec2(time * 0.05, 0.0));
  float microNoise = fbm(vUv * 250.0);

  // Subsurface depth (fake)
  float depth = smoothstep(0.18, 0.01, dist8 + texNoise * 0.05);

  vec3 color = deepOcean;

  if (phaseTransition > 0.0) {
      // 1. Water gradient
      // Deeper to mid
      color = mix(deepOcean, midOcean, smoothstep(0.0, 0.05, depth));
      // Mid to shallow reef
      color = mix(color, shallowReef, smoothstep(0.05, 0.4, depth));
      
      // Calculate "inside lagoon"
      float dTop = length(vUv - vec2(0.5, 0.65));
      float dBot = length(vUv - vec2(0.5, 0.35));
      float insideCircles = max(1.0 - smoothstep(0.08, 0.15, dTop), 1.0 - smoothstep(0.08, 0.18, dBot));
      
      // Lagoons are brighter and more turquoise
      color = mix(color, shallowReef * 1.2, insideCircles * smoothstep(0.1, 0.3, depth));
      
      // Underwater coral/rock patches
      float coralPattern = fbm(vUv * 40.0 + texNoise);
      if (depth > 0.1 && depth < 0.6) {
          color = mix(color, coralDark, smoothstep(0.4, 0.7, coralPattern) * 0.5);
      }

      // Very shallow sand before land
      color = mix(color, vec3(0.6, 0.85, 0.8), smoothstep(0.5, 0.9, depth));

      // Ocean wave ripples across the shallow and deep waters
      float wavePattern = fbm(vUv * 60.0 + vec2(time * 0.2, -time * 0.1));
      if (vElevation < 0.2) {
          color = mix(color, color * 1.3, smoothstep(0.5, 0.8, wavePattern) * 0.3); // add wave highlights
      }

      // 2. Land
      float landMask = smoothstep(0.2, 0.4, vElevation); // Elevation starts being strictly above water
      if (landMask > 0.0) {
          vec3 landColor = sand;
          
          // Sand variations
          landColor = mix(sand, drySand, microNoise);
          
          // Jungle vegetation based on higher elevation and noise
          float vegMask = smoothstep(0.5, 1.2, vElevation + texNoise * 0.5);
          if (vegMask > 0.0) {
              vec3 vegColor = mix(lightJungle, deepJungle, smoothstep(0.3, 0.7, texNoise + microNoise * 0.5));
              landColor = mix(landColor, vegColor, vegMask);
          }
          
          // Fake shading (slope detection via normal isn't perfect, we use elevation gradient proxy)
          float shadow = 1.0 - smoothstep(0.0, 1.0, texNoise) * 0.3;
          landColor *= shadow;
          
          color = mix(color, landColor, landMask);
      }

      // Foam at the edge of the water/land
      float shoreLine = smoothstep(0.1, 0.18, vElevation) - smoothstep(0.22, 0.3, vElevation);
      if (shoreLine > 0.0) {
          float foamWave = fbm(vUv * 150.0 - vec2(time * 0.5, time * 1.5));
          color = mix(color, vec3(1.0), shoreLine * smoothstep(0.4, 0.8, foamWave) * 0.8);
      }
      
      // Ocean sparkles (sun glare)
      if (landMask == 0.0) {
          float glare = pow(max(0.0, snoise(vUv * 200.0 - vec2(time * 0.4, time * 0.6))), 20.0);
          color += vec3(1.0, 0.95, 0.8) * glare * 0.5;
      }
  }

  // Fade out to deep ocean at edges
  float vignette = smoothstep(0.5, 0.3, distance(vUv, vec2(0.5)));
  color *= vignette * 0.5 + 0.5;

  gl_FragColor = vec4(color, 1.0);
}
`;

export function Scene8Atoll({ phase }: Scene8AtollProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const meshRef = useRef<THREE.Mesh>(null);
  const groupRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (!materialRef.current) return;
    
    materialRef.current.uniforms.time.value = state.clock.elapsedTime;
    
    let targetPhase = 0;
    if (phase === 'revealing' || phase === 'revealed') targetPhase = 1;

    materialRef.current.uniforms.phaseTransition.value = THREE.MathUtils.lerp(
      materialRef.current.uniforms.phaseTransition.value, 
      targetPhase, 
      delta * 1.5
    );

    if (groupRef.current) {
      if (targetPhase > 0) {
        groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, 0, delta * 1.5);
        groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, 0, delta * 1.5);
        groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, -70, delta * 1.5);
      } else {
        groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, -Math.PI / 3, delta * 1.5);
        groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, -5, delta * 1.5);
        groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, -80, delta * 1.5);
      }
    }
  });

  return (
    <group ref={groupRef} rotation={[-Math.PI / 3, 0, 0]} position={[0, -5, -40]}>
      <mesh ref={meshRef} position={[0, 0, 0]}>
        <planeGeometry args={[100, 100, 256, 256]} />
        <shaderMaterial 
          ref={materialRef}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={{
            time: { value: 0 },
            phaseTransition: { value: 0 }
          }}
          wireframe={false}
        />
      </mesh>
    </group>
  );
}
