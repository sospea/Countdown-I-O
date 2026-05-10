import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface Scene6CycloneProps {
  phase: 'idle' | 'revealing' | 'revealed';
}

const vertexShader = `
uniform float time;
uniform float phaseTransition;

varying vec2 vUv;
varying float vElevation;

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

// Distance to a line segment
float sdSegment( vec2 p, vec2 a, vec2 b ) {
    vec2 pa = p-a, ba = b-a;
    float h = clamp( dot(pa,ba)/dot(ba,ba), 0.0, 1.0 );
    return length( pa - ba*h );
}

void main() {
  vUv = uv;
  vec3 pos = position;
  
  // Vortex / 6 shape
  vec2 center = vec2(0.5, 0.4);
  float distCircle = abs(length(uv - center) - 0.15);
  
  // Curve up
  float distTail = sdSegment(uv, vec2(0.35, 0.4), vec2(0.6, 0.8));
  
  float dist6 = min(distCircle, distTail);
  
  // Rotate the uv space to create a simple vortex effect based on distance to center
  vec2 toCenter = uv - vec2(0.5, 0.5);
  float radius = length(toCenter);
  float angle = atan(toCenter.y, toCenter.x);
  
  // Swirl factor
  float swirl = 2.0 / (radius + 0.1);
  angle += swirl * time * -0.5 * phaseTransition; // only swirl when revealing
  
  vec2 swirledUv = vec2(0.5) + vec2(cos(angle), sin(angle)) * radius;

  // Cloud height
  float clouds = snoise(swirledUv * 15.0 + time * 0.1) * 2.0;
  clouds += snoise(swirledUv * 30.0 + time * 0.2) * 1.0;
  
  // Highlight the 6
  float sixMask = 1.0 - smoothstep(0.05, 0.1, dist6);
  
  float heightBase = clouds * 0.5;
  // Rise strongly on the 6 shape
  float finalHeight = heightBase + sixMask * 15.0 * phaseTransition;

  // The center of the cyclone dips down
  float eyeMask = 1.0 - smoothstep(0.0, 0.1, length(uv - center));
  finalHeight -= eyeMask * 10.0 * phaseTransition;

  pos.z += mix(heightBase, finalHeight, phaseTransition);
  vElevation = pos.z;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const fragmentShader = `
uniform float phaseTransition;
uniform float time;
varying vec2 vUv;
varying float vElevation;

void main() {
  vec3 stormDark = vec3(0.1, 0.15, 0.2);
  vec3 stormLight = vec3(0.6, 0.7, 0.8);
  vec3 oceanDark = vec3(0.0, 0.05, 0.1);
  
  // Background ocean
  vec3 color = oceanDark;
  
  // Mix in clouds based on elevation
  color = mix(color, stormDark, smoothstep(-2.0, 0.0, vElevation));
  color = mix(color, stormLight, smoothstep(2.0, 10.0, vElevation));
  
  // Fake lightning
  float lightning = step(0.98, fract(sin(time * 10.0) * 43758.5453));
  vec2 toCenter = vUv - vec2(0.5, 0.4);
  float distToEye = length(toCenter);
  float lightningMask = smoothstep(0.1, 0.15, distToEye) * smoothstep(0.3, 0.25, distToEye);
  
  color += vec3(0.8, 0.9, 1.0) * lightning * lightningMask * phaseTransition;

  gl_FragColor = vec4(color, 1.0);
}
`;

export function Scene6Cyclone({ phase }: Scene6CycloneProps) {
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
