import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface Scene1SolarProps {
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
  
  // The '1' shape
  float distLine = sdSegment(uv, vec2(0.5, 0.2), vec2(0.5, 0.8));
  float distTick = sdSegment(uv, vec2(0.5, 0.8), vec2(0.4, 0.7));
  
  float dist1 = min(distLine, distTick);
  
  // Solar surface bubbling
  float surface = snoise(uv * 20.0 + time * 0.2) * 2.0;
  surface += snoise(uv * 50.0 - time * 0.5) * 1.0;
  
  // Flare height
  float oneMask = 1.0 - smoothstep(0.02, 0.08, dist1);
  // Add intense turbulence to the flare
  float flareNoise = snoise(uv * 100.0 - time * 2.0) * 0.05;
  oneMask += flareNoise;
  
  float heightBase = surface * 0.5;
  
  // The '1' rises up as a massive plasma arc
  float finalHeight = heightBase + max(0.0, oneMask) * 15.0 * phaseTransition;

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
  vec3 sunDark = vec3(0.8, 0.2, 0.0);
  vec3 sunMid = vec3(1.0, 0.5, 0.0);
  vec3 sunLight = vec3(1.0, 0.9, 0.4);
  vec3 flareWhite = vec3(1.0, 1.0, 1.0);
  
  vec3 color = sunDark;
  
  color = mix(color, sunMid, smoothstep(-2.0, 0.0, vElevation));
  color = mix(color, sunLight, smoothstep(0.0, 5.0, vElevation));
  
  // The intense flare of the 1
  color = mix(color, flareWhite, smoothstep(5.0, 12.0, vElevation) * phaseTransition);

  gl_FragColor = vec4(color, 1.0);
}
`;

export function Scene1Solar({ phase }: Scene1SolarProps) {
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
