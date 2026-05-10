import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface Scene9RiverProps {
  phase: 'idle' | 'revealing' | 'revealed';
}

const vertexShader = `
uniform float time;
uniform float phaseTransition;

varying vec2 vUv;
varying float vElevation;
varying float vIsRiver;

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
  
  // The '9' shape in uv space
  // A circle for the top of the 9
  vec2 circleCenter = vec2(0.5, 0.65);
  float distCircle = abs(length(uv - circleCenter) - 0.12);
  
  // A curve down (approximate with 2 segments)
  float distLine1 = sdSegment(uv, vec2(0.62, 0.65), vec2(0.62, 0.45));
  float distLine2 = sdSegment(uv, vec2(0.62, 0.45), vec2(0.45, 0.25));
  
  float dist9 = min(distCircle, min(distLine1, distLine2));
  
  // Noise to roughen the river banks
  float riverNoise = snoise(uv * 40.0) * 0.02 + snoise(uv * 100.0) * 0.01;
  float riverMask = 1.0 - smoothstep(0.02, 0.04, dist9 + riverNoise);
  
  // Set vIsRiver BEFORE calculating final pos.z so the fragment shader knows
  vIsRiver = riverMask;

  // Base terrain
  float terrain = snoise(uv * 5.0) * 4.0;
  terrain += snoise(uv * 15.0) * 2.0;
  terrain += snoise(uv * 30.0) * 0.5;
  // keep terrain above 0 mostly
  terrain = max(0.0, terrain + 2.0);
  
  // Dig out the river
  // When hidden (0), it's just terrain. When revealed (1), the river appears.
  float depthMultiplier = mix(1.0, 1.0 - riverMask, phaseTransition);
  
  float finalHeight = terrain * depthMultiplier;
  
  // Ensure the river itself is very low and flat
  if (riverMask > 0.5 && phaseTransition > 0.5) {
      finalHeight = -1.0;
      // slight water ripples
      finalHeight += snoise(uv * 50.0 - time * 0.5) * 0.05;
  }
  
  pos.z += finalHeight;
  vElevation = pos.z;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const fragmentShader = `
uniform float phaseTransition;
uniform float time;
varying vec2 vUv;
varying float vElevation;
varying float vIsRiver;

void main() {
  vec3 waterColorDepth = vec3(0.0, 0.3, 0.4);
  vec3 waterColorShallow = vec3(0.2, 0.6, 0.5);
  vec3 forestDark = vec3(0.1, 0.25, 0.1);
  vec3 forestLight = vec3(0.2, 0.4, 0.15);
  vec3 rock = vec3(0.4, 0.4, 0.4);
  
  vec3 color = mix(forestDark, forestLight, clamp(vElevation / 3.0, 0.0, 1.0));
  color = mix(color, rock, smoothstep(3.0, 6.0, vElevation));
  
  // Is this the water?
  if (vIsRiver > 0.5 && phaseTransition > 0.5) {
      float edge = smoothstep(-1.0, -0.8, vElevation); // shallow near borders
      color = mix(waterColorDepth, waterColorShallow, edge);
      
      // Foam edge
      float foam = smoothstep(0.8, 1.0, edge) * smoothstep(1.2, 1.0, edge);
      color += vec3(0.9) * foam;
  }
  
  // Shadows based on elevation (fake ambient occlusion)
  color *= mix(0.5, 1.0, clamp((vElevation + 1.0) / 4.0, 0.0, 1.0));

  gl_FragColor = vec4(color, 1.0);
}
`;

export function Scene9River({ phase }: Scene9RiverProps) {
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
