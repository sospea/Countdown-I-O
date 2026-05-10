import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { Sphere } from '@react-three/drei';

interface Scene0DysonProps {
  phase: 'idle' | 'revealing' | 'revealed';
}

const PANEL_COUNT = 800;

const sunVertexShader = `
varying vec2 vUv;
varying vec3 vPosition;
void main() {
  vUv = uv;
  vPosition = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const sunFragmentShader = `
uniform float time;
varying vec2 vUv;
varying vec3 vPosition;

// Classic Perlin 3D Noise 
// by Stefan Gustavson
vec4 permute(vec4 x) { return mod(((x*34.0)+1.0)*x, 289.0); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
vec3 fade(vec3 t) { return t*t*t*(t*(t*6.0-15.0)+10.0); }

float cnoise(vec3 P) {
  vec3 Pi0 = floor(P); // Integer part for indexing
  vec3 Pi1 = Pi0 + vec3(1.0); // Integer part + 1
  Pi0 = mod(Pi0, 289.0);
  Pi1 = mod(Pi1, 289.0);
  vec3 Pf0 = fract(P); // Fractional part for interpolation
  vec3 Pf1 = Pf0 - vec3(1.0); // Fractional part - 1.0
  vec4 ix = vec4(Pi0.x, Pi1.x, Pi0.x, Pi1.x);
  vec4 iy = vec4(Pi0.y, Pi0.y, Pi1.y, Pi1.y);
  vec4 iz0 = Pi0.z * vec4(1.0);
  vec4 iz1 = Pi1.z * vec4(1.0);

  vec4 ixy = permute(permute(ix) + iy);
  vec4 ixy0 = permute(ixy + iz0);
  vec4 ixy1 = permute(ixy + iz1);

  vec4 gx0 = ixy0 / 7.0;
  vec4 gy0 = fract(floor(gx0) / 7.0) - 0.5;
  gx0 = fract(gx0);
  vec4 gz0 = vec4(0.5) - abs(gx0) - abs(gy0);
  vec4 sz0 = step(gz0, vec4(0.0));
  gx0 -= sz0 * (step(0.0, gx0) - 0.5);
  gy0 -= sz0 * (step(0.0, gy0) - 0.5);

  vec4 gx1 = ixy1 / 7.0;
  vec4 gy1 = fract(floor(gx1) / 7.0) - 0.5;
  gx1 = fract(gx1);
  vec4 gz1 = vec4(0.5) - abs(gx1) - abs(gy1);
  vec4 sz1 = step(gz1, vec4(0.0));
  gx1 -= sz1 * (step(0.0, gx1) - 0.5);
  gy1 -= sz1 * (step(0.0, gy1) - 0.5);

  vec3 g000 = vec3(gx0.x,gy0.x,gz0.x);
  vec3 g100 = vec3(gx0.y,gy0.y,gz0.y);
  vec3 g010 = vec3(gx0.z,gy0.z,gz0.z);
  vec3 g110 = vec3(gx0.w,gy0.w,gz0.w);
  vec3 g001 = vec3(gx1.x,gy1.x,gz1.x);
  vec3 g101 = vec3(gx1.y,gy1.y,gz1.y);
  vec3 g011 = vec3(gx1.z,gy1.z,gz1.z);
  vec3 g111 = vec3(gx1.w,gy1.w,gz1.w);

  vec4 norm0 = taylorInvSqrt(vec4(dot(g000, g000), dot(g010, g010), dot(g100, g100), dot(g110, g110)));
  g000 *= norm0.x;
  g010 *= norm0.y;
  g100 *= norm0.z;
  g110 *= norm0.w;
  vec4 norm1 = taylorInvSqrt(vec4(dot(g001, g001), dot(g011, g011), dot(g101, g101), dot(g111, g111)));
  g001 *= norm1.x;
  g011 *= norm1.y;
  g101 *= norm1.z;
  g111 *= norm1.w;

  float n000 = dot(g000, Pf0);
  float n100 = dot(g100, vec3(Pf1.x, Pf0.y, Pf0.z));
  float n010 = dot(g010, vec3(Pf0.x, Pf1.y, Pf0.z));
  float n110 = dot(g110, vec3(Pf1.x, Pf1.y, Pf0.z));
  float n001 = dot(g001, vec3(Pf0.x, Pf0.y, Pf1.z));
  float n101 = dot(g101, vec3(Pf1.x, Pf0.y, Pf1.z));
  float n011 = dot(g011, vec3(Pf0.x, Pf1.y, Pf1.z));
  float n111 = dot(g111, Pf1);

  vec3 fade_xyz = fade(Pf0);
  vec4 n_z = mix(vec4(n000, n100, n010, n110), vec4(n001, n101, n011, n111), fade_xyz.z);
  vec2 n_yz = mix(n_z.xy, n_z.zw, fade_xyz.y);
  float n_xyz = mix(n_yz.x, n_yz.y, fade_xyz.x); 
  return 2.2 * n_xyz;
}

float fbm(vec3 x) {
  float v = 0.0;
  float a = 0.5;
  vec3 shift = vec3(100);
  for (int i = 0; i < 5; ++i) {
    v += a * cnoise(x);
    x = x * 2.0 + shift;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 pos = normalize(vPosition) * 4.0;
  
  // Create flowing plasma effect
  float q = fbm(pos + time * 0.2);
  vec3 p = pos + vec3(q);
  float noiseVal = fbm(p + time * 0.4);
  
  // Color mapping based on noise
  vec3 colorDark = vec3(0.8, 0.2, 0.0); // Deep red/orange
  vec3 colorMid = vec3(1.0, 0.6, 0.0);  // Bright orange
  vec3 colorLight = vec3(1.0, 1.0, 0.8); // White-hot
  
  vec3 finalColor = mix(colorDark, colorMid, smoothstep(0.0, 0.5, noiseVal));
  finalColor = mix(finalColor, colorLight, smoothstep(0.4, 1.0, noiseVal));
  
  gl_FragColor = vec4(finalColor, 1.0);
}
`;

export function Scene0Dyson({ phase }: Scene0DysonProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const sunMaterialRef = useRef<THREE.ShaderMaterial>(null);
  
  const { originalSpherical, targetRing, scales } = useMemo(() => {
    const originalSpherical = new Float32Array(PANEL_COUNT * 3); // r, theta, phi
    const targetRing = new Float32Array(PANEL_COUNT * 3); // x, y, z
    const scales = new Float32Array(PANEL_COUNT);
    
    for (let i = 0; i < PANEL_COUNT; i++) {
        // Swarm (Idle) setup
        const r = 5 + Math.random() * 3;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        
        originalSpherical[i * 3] = r;
        originalSpherical[i * 3 + 1] = theta;
        originalSpherical[i * 3 + 2] = phi;
        
        // Target (0 shape) setup
        // Create an annular ring facing the camera (Z forward)
        const angle = (i / PANEL_COUNT) * Math.PI * 2 * 4; // Multiple wraps
        const radius = 6 + (Math.random() - 0.5) * 1.5;
        
        // To make a "0" it's just a circle, slightly warped maybe? 
        // We'll keep it as a perfect ring around the sun, viewed from Z
        targetRing[i * 3] = Math.cos(angle) * radius;
        targetRing[i * 3 + 1] = Math.sin(angle) * radius * 1.5; // Stretch Y to make an oval "0"
        targetRing[i * 3 + 2] = (Math.random() - 0.5) * 1.0;
        
        scales[i] = Math.random() * 0.8 + 0.2;
    }
    
    return { originalSpherical, targetRing, scales };
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  // Initialize with initial cartesian positions to prevent jumping
  const initialPositions = useMemo(() => {
    const pos = new Float32Array(PANEL_COUNT * 3);
    for (let i = 0; i < PANEL_COUNT; i++) {
        const r = originalSpherical[i * 3];
        const theta = originalSpherical[i * 3 + 1];
        const phi = originalSpherical[i * 3 + 2];
        pos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
        pos[i * 3 + 1] = r * Math.cos(phi);
        pos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    return pos;
  }, [originalSpherical]);

  const currentPos = useRef(new Float32Array(initialPositions));

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const time = state.clock.elapsedTime;
    
    if (sunMaterialRef.current) {
      sunMaterialRef.current.uniforms.time.value = time;
    }
    
    for (let i = 0; i < PANEL_COUNT; i++) {
      let tx, ty, tz;
      
      if (phase === 'revealing' || phase === 'revealed') {
        tx = targetRing[i * 3];
        ty = targetRing[i * 3 + 1];
        tz = targetRing[i * 3 + 2];
        
        // Adding a slow rotation to the ring
        const angle = time * 0.2;
        const origX = tx;
        const origZ = tz;
        tx = origX * Math.cos(angle) - origZ * Math.sin(angle);
        tz = origX * Math.sin(angle) + origZ * Math.cos(angle);
        
      } else {
        // Swarm logic (orbiting slowly)
        const r = originalSpherical[i * 3];
        const theta = originalSpherical[i * 3 + 1] + time * (i % 2 === 0 ? 0.1 : -0.1);
        const phi = originalSpherical[i * 3 + 2];
        
        tx = r * Math.sin(phi) * Math.cos(theta);
        ty = r * Math.cos(phi);
        tz = r * Math.sin(phi) * Math.sin(theta);
      }
      
      const px = currentPos.current[i * 3];
      const py = currentPos.current[i * 3 + 1];
      const pz = currentPos.current[i * 3 + 2];
      
      // Removed the falsy check which fails on 0.0
      const newX = THREE.MathUtils.lerp(px, tx, delta * 2);
      const newY = THREE.MathUtils.lerp(py, ty, delta * 2);
      const newZ = THREE.MathUtils.lerp(pz, tz, delta * 2);
      
      currentPos.current[i * 3] = newX;
      currentPos.current[i * 3 + 1] = newY;
      currentPos.current[i * 3 + 2] = newZ;
      
      dummy.position.set(newX, newY, newZ);
      
      // Look at center (Sun)
      dummy.lookAt(0, 0, 0);
      dummy.scale.setScalar(scales[i]);
      dummy.updateMatrix();
      
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group position={[0, 0, -35]}>
      {/* Central Sun */}
      <Sphere args={[2, 64, 64]}>
        <shaderMaterial 
          ref={sunMaterialRef}
          vertexShader={sunVertexShader}
          fragmentShader={sunFragmentShader}
          uniforms={{
            time: { value: 0 }
          }}
        />
      </Sphere>
      
      {/* Dyson panels */}
      <instancedMesh ref={meshRef} args={[undefined, undefined, PANEL_COUNT]}>
        {/* Hexagon shape roughly */}
        <cylinderGeometry args={[0.2, 0.2, 0.05, 6]} />
        <meshStandardMaterial 
          color="#ffd700" 
          metalness={0.9} 
          roughness={0.1}
          emissive="#ffcc00"
          emissiveIntensity={phase === 'idle' ? 0.2 : 0.8}
        />
      </instancedMesh>
      
      {/* Light coming from the sun */}
      <pointLight intensity={50} distance={100} color="#ffaa00" />
      <ambientLight intensity={0.1} />
    </group>
  );
}
