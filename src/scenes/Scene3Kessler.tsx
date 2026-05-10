import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { generateThreePoints } from '../utils/mathUtils';

interface Scene3KesslerProps {
  phase: 'idle' | 'revealing' | 'revealed';
}

const DEBRIS_COUNT = 400;

export function Scene3Kessler({ phase }: Scene3KesslerProps) {
  const meshRef = useRef<THREE.InstancedMesh>(null);

  const { originalPos, targetPos, velocities, scales } = useMemo(() => {
    const originalPos = new Float32Array(DEBRIS_COUNT * 3);
    const targetPos = generateThreePoints(DEBRIS_COUNT);
    const velocities = new Float32Array(DEBRIS_COUNT * 3);
    const scales = new Float32Array(DEBRIS_COUNT);

    for (let i = 0; i < DEBRIS_COUNT; i++) {
      // Start in a wider chaotic field
      originalPos[i * 3] = (Math.random() - 0.5) * 30;
      originalPos[i * 3 + 1] = (Math.random() - 0.5) * 30;
      originalPos[i * 3 + 2] = (Math.random() - 0.5) * 30 - 10; // pushed back

      velocities[i * 3] = (Math.random() - 0.5) * 2;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 2;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 2;
      
      scales[i] = Math.random() * 0.5 + 0.1;
    }

    return { originalPos, targetPos, velocities, scales };
  }, []);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  
  // Track current positions for Lerping rather than jumping back
  const currentPosRef = useRef<Float32Array>(new Float32Array(originalPos));

  useFrame((state, delta) => {
    if (!meshRef.current) return;

    const time = state.clock.elapsedTime;
    const currentPos = currentPosRef.current;

    for (let i = 0; i < DEBRIS_COUNT; i++) {
      let tx = 0, ty = 0, tz = 0;

      if (phase === 'revealing' || phase === 'revealed') {
        const target = targetPos[i];
        // Attract to "3" shape with slight floating
        tx = target.x + Math.sin(time + i) * 0.1;
        ty = target.y + Math.cos(time + i) * 0.1;
        tz = target.z;
        
        // Fast lerp to target
        currentPos[i * 3] = THREE.MathUtils.lerp(currentPos[i * 3], tx, delta * 3);
        currentPos[i * 3 + 1] = THREE.MathUtils.lerp(currentPos[i * 3 + 1], ty, delta * 3);
        currentPos[i * 3 + 2] = THREE.MathUtils.lerp(currentPos[i * 3 + 2], tz, delta * 3);
      } else {
        // Chaotic orbital movement
        const speed = 1;
        currentPos[i * 3] += velocities[i * 3] * speed * delta;
        currentPos[i * 3 + 1] += velocities[i * 3 + 1] * speed * delta;
        currentPos[i * 3 + 2] += velocities[i * 3 + 2] * speed * delta;
        
        // Wrap around bounds
        if (currentPos[i * 3] > 15) currentPos[i * 3] = -15;
        if (currentPos[i * 3] < -15) currentPos[i * 3] = 15;
        if (currentPos[i * 3 + 1] > 15) currentPos[i * 3 + 1] = -15;
        if (currentPos[i * 3 + 1] < -15) currentPos[i * 3 + 1] = 15;
      }

      dummy.position.set(currentPos[i * 3], currentPos[i * 3 + 1], currentPos[i * 3 + 2]);
      
      // Add rotation
      dummy.rotation.x = time * velocities[i * 3] * 2;
      dummy.rotation.y = time * velocities[i * 3 + 1] * 2;
      
      dummy.scale.setScalar(scales[i]);
      dummy.updateMatrix();
      
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, DEBRIS_COUNT]}
      position={[0, 0, -30]}
    >
      <octahedronGeometry args={[0.2, 0]} />
      <meshStandardMaterial color="#888888" metalness={0.8} roughness={0.2} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[10, 10, 5]} intensity={1.5} />
    </instancedMesh>
  );
}
