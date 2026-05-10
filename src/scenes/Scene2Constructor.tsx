import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface Scene2ConstructorProps {
  phase: 'idle' | 'revealing' | 'revealed';
}

const vertexShader = `
attribute float size;
attribute float isTwo;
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
  
  // Builder bots motion
  if (speed > 0.0) {
    float t = fract(time * speed + offset);
    currentPos = mix(position, endPosition, t);
  }

  vec4 mvPosition = modelViewMatrix * vec4(currentPos, 1.0);
  vDepth = -mvPosition.z;
  
  gl_PointSize = size * (800.0 / vDepth);
  
  float fog = smoothstep(10.0, 400.0, vDepth);
  float brightness = mix(1.0, 0.1, fog);
  
  // Non-2 elements fade out
  float presence = mix(1.0, mix(1.0, 0.05, 1.0 - isTwo), phaseTransition);
  
  // Boost the 2
  float boost = mix(1.0, 2.5, phaseTransition * isTwo);
  
  // Pulsing on bots
  if (speed > 0.0) {
      brightness *= 1.5 + sin(time * 10.0 + offset * 100.0) * 0.5;
  }
  
  vColor = color * brightness * presence * boost;
  
  gl_PointSize *= mix(1.0, mix(0.1, 1.2, isTwo), phaseTransition); 
  gl_PointSize = clamp(gl_PointSize, 0.0, 20.0);
  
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

export function Scene2Constructor({ phase }: Scene2ConstructorProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    
    const maxPoints = 250000;
    const positions = new Float32Array(maxPoints * 3);
    const endPositions = new Float32Array(maxPoints * 3);
    const colors = new Float32Array(maxPoints * 3);
    const sizes = new Float32Array(maxPoints);
    const inTwo = new Float32Array(maxPoints);
    const speeds = new Float32Array(maxPoints);
    const offsets = new Float32Array(maxPoints);

    let idx = 0;
    
    const addStructureFlow = (sx: number, sz: number, ex: number, ez: number, twoFlag: boolean, density: number, streamColor: THREE.Color, speedBase: number) => {
        const dist = Math.hypot(ex - sx, ez - sz);
        const pointCount = Math.floor(dist * density);
        
        for (let i = 0; i < pointCount; i++) {
            if (idx >= maxPoints) return;
            
            const randY = (Math.random() - 0.5) * 8.0; 
            
            positions[idx * 3]     = sx;
            positions[idx * 3 + 1] = randY;
            positions[idx * 3 + 2] = sz;

            endPositions[idx * 3]     = ex;
            endPositions[idx * 3 + 1] = randY;
            endPositions[idx * 3 + 2] = ez;
            
            const scatter = 2.0;
            const ox = (Math.random() - 0.5) * scatter;
            const oz = (Math.random() - 0.5) * scatter;
            positions[idx * 3] += ox;
            positions[idx * 3 + 2] += oz;
            endPositions[idx * 3] += ox;
            endPositions[idx * 3 + 2] += oz;
            
            colors[idx * 3]     = streamColor.r;
            colors[idx * 3 + 1] = streamColor.g;
            colors[idx * 3 + 2] = streamColor.b;
            
            sizes[idx] = 1.0 + Math.random() * 3.0;
            inTwo[idx] = twoFlag ? 1.0 : 0.0;
            
            // Some static scaffolding, some moving bots
            if (Math.random() > 0.3) {
                speeds[idx] = 0.0;
            } else {
                speeds[idx] = (speedBase + Math.random() * 0.05) / dist; 
            }
            offsets[idx] = Math.random(); 
            
            idx++;
        }
    };

    const amber = new THREE.Color("#ffaa00");
    const yellow = new THREE.Color("#ffee88");
    const gray = new THREE.Color("#666666");

    // The '2' shape
    // Top horizontal
    addStructureFlow(-10, -85, 10, -85, true, 20, yellow, 0.05);
    addStructureFlow(-10, -85, 10, -85, true, 30, amber, 0.02);
    
    // Right vertical down to mid
    addStructureFlow(10, -85, 10, -70, true, 20, yellow, 0.05);
    addStructureFlow(10, -85, 10, -70, true, 30, amber, 0.02);

    // Mid horizontal
    addStructureFlow(10, -70, -10, -70, true, 20, yellow, 0.05);
    addStructureFlow(10, -70, -10, -70, true, 30, amber, 0.02);

    // Left vertical down
    addStructureFlow(-10, -70, -10, -55, true, 20, yellow, 0.05);
    addStructureFlow(-10, -70, -10, -55, true, 30, amber, 0.02);

    // Bottom horizontal
    addStructureFlow(-10, -55, 10, -55, true, 20, yellow, 0.05);
    addStructureFlow(-10, -55, 10, -55, true, 30, amber, 0.02);


    // Background random orbital megastructures forming
    for (let i = 0; i < 200; i++) {
        const sx = (Math.random() - 0.5) * 300;
        const sz = -(Math.random() * 300 + 30);
        
        const ex = sx + (Math.random() - 0.5) * 100;
        const ez = sz + (Math.random() - 0.5) * 100;
        
        addStructureFlow(sx, sz, ex, ez, false, 5, gray, 0.01);
        addStructureFlow(ex, ez, sx, sz, false, 2, amber, 0.05); 
    }

    geo.setDrawRange(0, idx);

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('endPosition', new THREE.BufferAttribute(endPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('isTwo', new THREE.BufferAttribute(inTwo, 1));
    geo.setAttribute('speed', new THREE.BufferAttribute(speeds, 1));
    geo.setAttribute('offset', new THREE.BufferAttribute(offsets, 1));
    
    return { geometry: geo };
  }, []);

  const targetPos = useMemo(() => new THREE.Vector3(0, -70, -80), []);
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
