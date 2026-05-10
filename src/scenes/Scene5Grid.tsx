import { useRef, useMemo } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';

interface Scene5GridProps {
  phase: 'idle' | 'revealing' | 'revealed';
}

const vertexShader = `
attribute float size;
attribute float pulseSpeed;
attribute float pulseOffset;
attribute float isFive;
attribute vec3 endPosition;
attribute float carSpeed;
attribute float carOffset;
attribute vec3 color;

varying vec3 vColor;
varying float vDepth;

uniform float time;
uniform float phaseTransition;

void main() {
  vec3 currentPos = position;
  if (carSpeed > 0.0) {
    float t = fract(time * carSpeed + carOffset);
    currentPos = mix(position, endPosition, t);
  }

  vec4 mvPosition = modelViewMatrix * vec4(currentPos, 1.0);
  vDepth = -mvPosition.z;
  
  // Perspective point size - scaled for horizon feeling
  gl_PointSize = size * (800.0 / vDepth);
  
  // Idle pulsing
  float pulse = sin(time * pulseSpeed + pulseOffset) * 0.5 + 0.5;
  float brightness = mix(0.4, 1.2, pulse);
  if (carSpeed > 0.0) {
      brightness = 2.0; // Cars are bright
  }
  
  // Distance fading (atmospheric perspective)
  float fog = smoothstep(10.0, 400.0, vDepth);
  brightness *= mix(1.0, 0.2, fog);
  
  // Phase transition (0 to 1)
  // Non-5 elements completely fade out
  float presence = mix(1.0, mix(1.0, 0.0, 1.0 - isFive), phaseTransition);
  
  // Boost the 5 to keep it glowing when everything else turns off
  float boost = mix(1.0, 1.2, phaseTransition * isFive);
  
  vColor = color * brightness * presence * boost;
  
  // Non-5 lights shrink away
  gl_PointSize *= mix(1.0, mix(0.0, 1.0, isFive), phaseTransition); 
  
  // Clamp point size so it doesn't disappear completely or get too massive
  gl_PointSize = clamp(gl_PointSize, 0.0, 25.0);
  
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
  
  // Glow falloff
  float strength = 1.0 - (dist * 2.0);
  strength = pow(strength, 1.5); // sharper core
  
  gl_FragColor = vec4(vColor * strength, strength); 
}
`;

export function Scene5Grid({ phase }: Scene5GridProps) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  const pointsRef = useRef<THREE.Points>(null);

  const { geometry } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    
    // Increased max points for higher density
    const maxPoints = 400000;
    const positions = new Float32Array(maxPoints * 3);
    const endPositions = new Float32Array(maxPoints * 3);
    const colors = new Float32Array(maxPoints * 3);
    const sizes = new Float32Array(maxPoints);
    const pulseSpeeds = new Float32Array(maxPoints);
    const pulseOffsets = new Float32Array(maxPoints);
    const inFive = new Float32Array(maxPoints);
    const carSpeeds = new Float32Array(maxPoints);
    const carOffsets = new Float32Array(maxPoints);

    let idx = 0;
    
    const addStaticPoint = (x: number, y: number, z: number, r: number, g: number, b: number, size: number, fiveFlag: boolean) => {
      if (idx >= maxPoints) return;
      
      positions[idx * 3] = x;
      positions[idx * 3 + 1] = y;
      positions[idx * 3 + 2] = z;

      endPositions[idx * 3] = x;
      endPositions[idx * 3 + 1] = y;
      endPositions[idx * 3 + 2] = z;
      
      colors[idx * 3] = r;
      colors[idx * 3 + 1] = g;
      colors[idx * 3 + 2] = b;
      
      sizes[idx] = size;
      pulseSpeeds[idx] = 0.5 + Math.random() * 2.0;
      pulseOffsets[idx] = Math.random() * Math.PI * 2;
      inFive[idx] = fiveFlag ? 1.0 : 0.0;
      carSpeeds[idx] = 0.0;
      carOffsets[idx] = 0.0;
      
      idx++;
    };

    const addCar = (sx: number, sy: number, sz: number, ex: number, ey: number, ez: number, r: number, g: number, b: number, size: number, fiveFlag: boolean, speed: number) => {
      if (idx >= maxPoints) return;
      
      positions[idx * 3] = sx;
      positions[idx * 3 + 1] = sy;
      positions[idx * 3 + 2] = sz;

      endPositions[idx * 3] = ex;
      endPositions[idx * 3 + 1] = ey;
      endPositions[idx * 3 + 2] = ez;
      
      colors[idx * 3] = r;
      colors[idx * 3 + 1] = g;
      colors[idx * 3 + 2] = b;
      
      sizes[idx] = size;
      pulseSpeeds[idx] = 0.0; 
      pulseOffsets[idx] = 0.0;
      inFive[idx] = fiveFlag ? 1.0 : 0.0;
      carSpeeds[idx] = speed;
      carOffsets[idx] = Math.random(); 
      
      idx++;
    };

    const addRoadSegment = (startX: number, startZ: number, endX: number, endZ: number, fiveFlag: boolean, density: number, roadColor: THREE.Color, isHighway: boolean) => {
        const dist = Math.hypot(endX - startX, endZ - startZ);
        const streetLightCount = Math.floor(dist * density * 10);
        const carCount = Math.floor(dist * density * (isHighway ? 10 : 3));
        
        const sy = (Math.random() - 0.5) * 0.4;
        const ey = sy + (Math.random() - 0.5) * 0.2;
        
        // Streetlights
        for (let i = 0; i < streetLightCount; i++) {
            const t = Math.random();
            let lx = THREE.MathUtils.lerp(startX, endX, t);
            let lz = THREE.MathUtils.lerp(startZ, endZ, t);
            let ly = THREE.MathUtils.lerp(sy, ey, t);
            
            lx += (Math.random() - 0.5) * 0.4;
            lz += (Math.random() - 0.5) * 0.4;
            
            const size = 0.8 + Math.random() * 1.5;
            const hsl = { h: 0, s: 0, l: 0 };
            roadColor.getHSL(hsl);
            const c = new THREE.Color().setHSL(hsl.h, hsl.s * (0.8 + Math.random() * 0.4), hsl.l * (0.8 + Math.random() * 0.4));
            
            // Randomly make some bright white
            if (Math.random() > 0.8) c.setHex(0xffffff);
            else if (Math.random() > 0.6) c.setHex(0xff3333); // red taillights

            addStaticPoint(lx, ly, lz, c.r, c.g, c.b, size, fiveFlag);
        }
        
        // Cars
        for (let i = 0; i < carCount; i++) {
            const speed = (0.02 + Math.random() * 0.05) / dist; // Normalize speed by distance
            const isReverse = Math.random() > 0.5;
            
            let s_x = startX, s_y = sy, s_z = startZ;
            let e_x = endX, e_y = ey, e_z = endZ;
            
            if (isReverse) {
                s_x = endX; s_y = ey; s_z = endZ;
                e_x = startX; e_y = sy; e_z = startZ;
            }
            
            const perpX = -(endZ - startZ) / dist;
            const perpZ = (endX - startX) / dist;
            const laneOffset = (isReverse ? 1 : -1) * (0.1 + Math.random() * 0.3);
            
            s_x += perpX * laneOffset;
            s_z += perpZ * laneOffset;
            e_x += perpX * laneOffset;
            e_z += perpZ * laneOffset;
            
            const isRed = isReverse; // Taillights in one direction, headlights in another
            const c = isRed ? new THREE.Color("#ff2222") : new THREE.Color("#ffffff");
            
            addCar(s_x, s_y, s_z, e_x, e_y, e_z, c.r, c.g, c.b, 2.0 + Math.random() * 2.0, fiveFlag, speed);
        }
    };

    const addVillage = (cx: number, cz: number, radius: number, density: number, baseColor: THREE.Color, checkFive: boolean) => {
        const points = Math.floor(radius * radius * density);
        for(let i = 0; i < points; i++) {
            const r = Math.random() * Math.random() * radius; 
            const theta = Math.random() * Math.PI * 2;
            let px = cx + Math.cos(theta) * r;
            let pz = cz + Math.sin(theta) * r;
            
            if (Math.random() > 0.2) {
                px = cx + (Math.round((Math.cos(theta) * r) / 0.8) * 0.8);
                pz = cz + (Math.round((Math.sin(theta) * r) / 0.8) * 0.8);
            }
            
            const py = (Math.random() - 0.5) * 0.5;
            const size = 0.5 + Math.random() * 1.5;
            
            const hsl = { h: 0, s: 0, l: 0 };
            baseColor.getHSL(hsl);
            const c = new THREE.Color().setHSL(hsl.h, hsl.s * Math.random(), hsl.l * (0.6 + Math.random() * 0.4));

            addStaticPoint(px, py, pz, c.r, c.g, c.b, size, false); // Villages are never part of the 5
        }
    };

    const amber = new THREE.Color("#ffaa00");
    const white = new THREE.Color("#ffffff");
    const blueish = new THREE.Color("#88aaff");

    // 5 Highway Trunks - explicitly part of the 5
    // Top horizontal
    addRoadSegment(8, -85, -8, -85, true, 4, white, true);
    addRoadSegment(8, -85.2, -8, -85.2, true, 4, amber, true);
    
    // Left vertical down to mid
    addRoadSegment(-8, -85, -8, -65, true, 4, white, true);
    addRoadSegment(-7.8, -85, -7.8, -65, true, 4, amber, true);

    // Mid horizontal
    addRoadSegment(-8, -65, 8, -65, true, 4, white, true);
    addRoadSegment(-8, -64.8, 8, -64.8, true, 4, amber, true);

    // Right vertical down to bottom
    addRoadSegment(8, -65, 8, -45, true, 4, white, true);
    addRoadSegment(7.8, -65, 7.8, -45, true, 4, amber, true);

    // Bottom horizontal
    addRoadSegment(8, -45, -8, -45, true, 4, white, true);
    addRoadSegment(8, -44.8, -8, -44.8, true, 4, amber, true);

    // Fake structural highways to camouflage the 5
    for (let i = 0; i < 40; i++) {
        const sx = (Math.random() - 0.5) * 300;
        const sz = -(Math.random() * 300 + 40); // range -40 to -340
        const ex = (Math.random() - 0.5) * 300;
        const ez = -(Math.random() * 300 + 40);
        addRoadSegment(sx, sz, ex, ez, false, 5, amber, true);
    }

    // Huge City Grid serving as a background
    addVillage(0, -60, 100, 5, amber, false);

    // Villages and suburbs scattered around
    const clusterCount = 150;
    for (let c = 0; c < clusterCount; c++) {
      const cx = (Math.random() - 0.5) * 400;
      const cz = -Math.pow(Math.random(), 0.5) * 300 - 50; 
      const radius = 2 + Math.random() * 20;
      const density = 2 + Math.random() * 8;
      const clusterColor = Math.random() > 0.7 ? blueish : amber;
      
      addVillage(cx, cz, radius, density, clusterColor, false);
    }

    // Network of connecting roads between villages and the main highways
    const roadNodes: {x: number, z: number}[] = [];
    for(let i=0; i<60; i++) {
        roadNodes.push({
            x: (Math.random() - 0.5) * 120,
            z: (Math.random() - 0.5) * 120
        });
    }

    for (let i = 0; i < roadNodes.length; i++) {
        // Connect to a few nearby nodes
        for (let j = i + 1; j < roadNodes.length; j++) {
            const dx = roadNodes[i].x - roadNodes[j].x;
            const dz = roadNodes[i].z - roadNodes[j].z;
            const dist = Math.hypot(dx, dz);
            
            if (dist < 35 && Math.random() > 0.6) {
                addRoadSegment(roadNodes[i].x, roadNodes[i].z, roadNodes[j].x, roadNodes[j].z, false, 5, amber, false);
            }
        }
    }

    geo.setDrawRange(0, idx);

    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('endPosition', new THREE.BufferAttribute(endPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geo.setAttribute('pulseSpeed', new THREE.BufferAttribute(pulseSpeeds, 1));
    geo.setAttribute('pulseOffset', new THREE.BufferAttribute(pulseOffsets, 1));
    geo.setAttribute('isFive', new THREE.BufferAttribute(inFive, 1));
    geo.setAttribute('carSpeed', new THREE.BufferAttribute(carSpeeds, 1));
    geo.setAttribute('carOffset', new THREE.BufferAttribute(carOffsets, 1));
    
    return { geometry: geo };
  }, []);

  const targetPos = useMemo(() => new THREE.Vector3(0, -65, -80), []);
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
        // Smoothly move the camera above by moving the scene down, centered, and rotated to flat
        pointsRef.current.position.lerp(targetPos, delta * 1.5);
        
        const currentQuat = new THREE.Quaternion().setFromEuler(pointsRef.current.rotation);
        currentQuat.slerp(targetQuat, delta * 1.5);
        pointsRef.current.rotation.setFromQuaternion(currentQuat);
      } else {
        pointsRef.current.position.lerp(new THREE.Vector3(0, -25, -20), delta * 0.5);
      }
    }
  });

  // Flat view to emulate airplane window initially
  return (
    <points ref={pointsRef} geometry={geometry} position={[0, -25, 0]} rotation={[-0.15, 0, 0]}>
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

