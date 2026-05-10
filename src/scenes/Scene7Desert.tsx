import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface Scene7DesertProps {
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
  
  // The '7' shape in uv space
  vec2 topStart = vec2(0.3, 0.75);
  vec2 topEnd = vec2(0.7, 0.75);
  vec2 botEnd = vec2(0.4, 0.2);
  
  float distTop = sdSegment(uv, topStart, topEnd);
  float distDiag = sdSegment(uv, botEnd, topEnd);
  
  float minDist = min(distTop, distDiag);
  
  // Base dune waves
  float dunes = snoise(uv * 10.0) * 2.0;
  dunes += snoise(uv * 20.0) * 1.0;
  dunes += snoise(uv * 40.0) * 0.5;
  
  // Plateau height for the 7
  // Use a noise field to make the edges jagged
  float edgeNoise = snoise(uv * 30.0) * 0.02 + snoise(uv * 80.0) * 0.01;
  float plateauMask = 1.0 - smoothstep(0.04, 0.05, minDist + edgeNoise);
  
  float plateauHeight = plateauMask * 8.0;
  
  float finalHeight = dunes + plateauHeight;
  
  // Rise up
  pos.z += mix(dunes, finalHeight, phaseTransition);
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
  vec3 sandColor = vec3(0.85, 0.55, 0.35);
  vec3 rockColor = vec3(0.65, 0.35, 0.20);
  vec3 shadowColor = vec3(0.4, 0.2, 0.1);
  vec3 highlightColor = vec3(0.95, 0.75, 0.55);
  
  // Mix based on elevation
  vec3 color = mix(shadowColor, sandColor, smoothstep(-2.0, 1.0, vElevation));
  color = mix(color, rockColor, smoothstep(1.0, 5.0, vElevation));
  color = mix(color, highlightColor, smoothstep(5.0, 8.0, vElevation));
  
  // Add a heat haze / sun glow effect at the top of the plateau based on phase
  float glow = smoothstep(6.0, 9.0, vElevation) * phaseTransition;
  color += vec3(0.2, 0.1, 0.0) * glow;

  gl_FragColor = vec4(color, 1.0);
}
`;

export function Scene7Desert({ phase }: Scene7DesertProps) {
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
      
      {/* Light to give it some extra environment feeling even though it's unlit shader */}
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1.5} color="#ffd4a3" />
    </group>
  );
}
