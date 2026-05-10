import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface Scene4SatelliteProps {
  phase: 'idle' | 'revealing' | 'revealed';
}

const vertexShader = `
attribute float size;
attribute float isFour;
attribute vec3 endPosition;
attribute float speed;
attribute float offset;
attribute vec3 color;

varying vec3 vColor;
varying float vDepth;

uniform float time;
uniform float phaseTransition;

void main() {
  vec3 currentPos = position;
  
  // Orbit motion
  float t = fract(time * speed + offset);
  currentPos = mix(position, endPosition, t);

  vec4 mvPosition = modelViewMatrix * vec4(currentPos, 1.0);
  vDepth = -mvPosition.z;
  
  gl_PointSize = size * (800.0 / vDepth);
  
  // Distance fading
  float fog = smoothstep(10.0, 400.0, vDepth);
  float brightness = mix(1.0, 0.1, fog);
  
  // Phase transition (0 to 1)
  // Non-4 elements fade out
  float presence = mix(1.0, mix(1.0, 0.05, 1.0 - isFour), phaseTransition);
  
  // Boost the 4
  float boost = mix(1.0, 3.0, phaseTransition * isFour);
  
  vColor = color * brightness * presence * boost;
  
  // Shrink out non-4
  gl_PointSize *= mix(1.0, mix(0.1, 1.5, isFour), phaseTransition); 
  gl_PointSize = clamp(gl_PointSize, 0.0, 15.0);
  
  gl_Position = projectionMatrix * mvPosition;
}
`;

const fragmentShader = `
varying vec3 vColor;
varying float vDepth;

void main() {
  vec2 coord = gl_PointCoord - vec2(0.5);
  float dist = length(coord);
  if (dist > 0.5) discard;
  
  float strength = 1.0 - (dist * 2.0);
  strength = pow(strength, 1.5);
  
  gl_FragColor = vec4(vColor * strength, strength); 
}
`;

export function Scene4Satellite({ phase }: Scene4SatelliteProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    
    const maxPoints = 200000;
    const positions = new Float32Array(maxPoints * 3);
    const endPositions = new Float32Array(maxPoints * 3);
    const colors = new Float32Array(maxPoints * 3);
    const sizes = new Float32Array(maxPoints);
    const inFour = new Float32Array(maxPoints);
    const speeds = new Float32Array(maxPoints);
    const offsets = new Float32Array(maxPoints);

    let idx = 0;
    
    const addSatelliteStream = (sx: number, sz: number, ex: number, ez: number, fourFlag: boolean, density: number, streamColor: THREE.Color) => {
        const dist = Math.hypot(ex - sx, ez - sz);
        const satCount = Math.floor(dist * density);
        
        for (let i = 0; i < satCount; i++) {
            if (idx >= maxPoints) return;
            
            const randY = (Math.random() - 0.5) * 5.0; // Altitude variation
            
            positions[idx * 3]     = sx;
            positions[idx * 3 + 1] = randY;
            positions[idx * 3 + 2] = sz;

            endPositions[idx * 3]     = ex;
            endPositions[idx * 3 + 1] = randY;
            endPositions[idx * 3 + 2] = ez;
            
            // Scatter the points around the line
            const scatter = 1.5;
            const ox = (Math.random() - 0.5) * scatter;
            const oz = (Math.random() - 0.5) * scatter;
            positions[idx * 3] += ox;
            positions[idx * 3 + 2] += oz;
            endPositions[idx * 3] += ox;
            endPositions[idx * 3 + 2] += oz;
            
            colors[idx * 3]     = streamColor.r;
            colors[idx * 3 + 1] = streamColor.g;
            colors[idx * 3 + 2] = streamColor.b;
            
            sizes[idx] = 1.0 + Math.random() * 2.0;
            inFour[idx] = fourFlag ? 1.0 : 0.0;
            speeds[idx] = (0.01 + Math.random() * 0.02) / dist; // Normalize speed by dist so visual speed is roughly constant
            offsets[idx] = Math.random(); 
            
            idx++;
        }
    };

    const cyan = new THREE.Color("#00eeff");
    const white = new THREE.Color("#ffffff");
    const dimBlue = new THREE.Color("#113355");

    // The '4' shape in the orbit lines
    // Diagonal line
    addSatelliteStream(15, -90, -10, -50, true, 20, cyan);
    addSatelliteStream(15, -90, -10, -50, true, 10, white);
    
    // Horizontal line
    addSatelliteStream(-15, -50, 15, -50, true, 20, cyan);
    addSatelliteStream(-15, -50, 15, -50, true, 10, white);
    
    // Vertical line
    addSatelliteStream(5, -70, 5, -30, true, 20, cyan);
    addSatelliteStream(5, -70, 5, -30, true, 10, white);

    // Background random orbital trajectories
    for (let i = 0; i < 200; i++) {
        const sx = (Math.random() - 0.5) * 300;
        const sz = -(Math.random() * 300 + 20);
        
        // Random destination
        const ex = sx + (Math.random() - 0.5) * 200;
        const ez = sz + (Math.random() - 0.5) * 200;
        
        addSatelliteStream(sx, sz, ex, ez, false, 2, dimBlue);
        addSatelliteStream(ex, ez, sx, sz, false, 1, cyan); // some reverse
    }

    geo.setDrawRange(0, idx);

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('endPosition', new THREE.BufferAttribute(endPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('isFour', new THREE.BufferAttribute(inFour, 1));
    geo.setAttribute('speed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('offset', new THREE.BufferAttribute(offsets, 1));
    
    return { geometry: geo };
  }, []);

  const targetPos = useMemo(() => new THREE.Vector3(0, -60, -80), []);
  const targetQuat = useMemo(() => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), []);

  useFrame((state, delta) => {
    if (!materialRef.current) return;
    materialRef.current.uniforms.time.value = state.clock.elapsedTime;
    
    let targetPhase = 0;
    if (phase === 'revealing' || phase === 'revealed') targetPhase = 1;

    const currentPhaseTransition = materialRef.current.uniforms.phaseTransition.value;
    materialRef.current.uniforms.phaseTransition.value = THREE.MathUtils.lerp(
      currentPhaseTransition, 
      targetPhase, 
      delta * 1.5
    );

    if (pointsRef.current) {
      if (targetPhase > 0) {
        pointsRef.current.position.lerp(targetPos, delta * 1.5);
        
        const currentQuat = new THREE.Quaternion().setFromEuler(pointsRef.current.rotation);
        currentQuat.slerp(targetQuat, delta * 1.5);
        pointsRef.current.rotation.setFromQuaternion(currentQuat);
      } else {
        pointsRef.current.position.lerp(new THREE.Vector3(0, -20, 0), delta * 0.5);
      }
    }
  });

  return (
    <points ref={pointsRef} geometry={geometry} position={[0, -20, 0]} rotation={[-0.2, 0, 0]}>
      <shaderMaterial 
        ref={materialRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent={true}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{
          time: { value: 0 },
          phaseTransition: { value: 0 }
        }}
      />
    </points>
  );
}
