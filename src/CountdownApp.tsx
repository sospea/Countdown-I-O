import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import { motion, AnimatePresence } from 'motion/react';
import { Scene9River } from './scenes/Scene9River';
import { Scene8Atoll } from './scenes/Scene8Atoll';
import { Scene7Desert } from './scenes/Scene7Desert';
import { Scene6Cyclone } from './scenes/Scene6Cyclone';
import { Scene5Grid } from './scenes/Scene5Grid';
import { Scene4Satellite } from './scenes/Scene4Satellite';
import { Scene3Kessler } from './scenes/Scene3Kessler';
import { Scene2Constructor } from './scenes/Scene2Constructor';
import { Scene1Solar } from './scenes/Scene1Solar';
import { Scene0Dyson } from './scenes/Scene0Dyson';

type PhaseState = 'idle' | 'revealing' | 'revealed';

const COUNTDOWN_SEQUENCE = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0];

const STAGE_DESCRIPTIONS = {
  9: "Stage 9: River landscape. Earth as the starting point of all systems.",
  8: "Stage 8: Ocean atoll. Ecosystems as cycles and delicate equilibria.",
  7: "Stage 7: Desert formation. Nature as constraint, erosion and exposure.",
  6: "Stage 6: Cyclone. Climate dynamics, instability and force.",
  5: "Stage 5: Energy infrastructure. Power, dependency and coordination.",
  4: "Stage 4: Satellite network. Data, communication and orbital dependency.",
  3: "Stage 3: Kessler cascade. Cascade failure, congestion and loss of control.",
  2: "Stage 2: Orbital construction. Technology as construction, repair and coordination.",
  1: "Stage 1: Solar megastructure. Alignment, concentration and directed capability.",
  0: "Stage 0: Dyson swarm. Energy abundance, technological maturity and stewardship."
};

const STAGE_SCALES = {
  9: 'PLANETARY', 8: 'PLANETARY', 7: 'PLANETARY', 6: 'ATMOSPHERIC',
  5: 'INFRASTRUCTURE', 4: 'ORBITAL', 3: 'ORBITAL', 2: 'ORBITAL',
  1: 'STELLAR', 0: 'COSMIC'
};

function CameraRig({ isTransitioning, seqIndex, phase }: { isTransitioning: boolean, seqIndex: number, phase: PhaseState }) {
  const { camera } = useThree();
  const prevSeqIndex = useRef(seqIndex);
  const driftOffset = useRef(new THREE.Vector3());

  useEffect(() => {
    if (prevSeqIndex.current !== seqIndex) {
      camera.position.set(0, 0, 0);
      camera.rotation.set(0, 0, 0);
      driftOffset.current.set(0, 0, 0);
      prevSeqIndex.current = seqIndex;
    }
  }, [seqIndex, camera]);

  useFrame((state, delta) => {
    // Just a slow, organic float around origin
    const time = state.clock.elapsedTime;
    const targetX = Math.sin(time * 0.2) * 5.0;
    const targetY = Math.cos(time * 0.3) * 5.0;
    
    // Add forward jolt during transition
    const targetZ = isTransitioning ? -50.0 : 0.0;

    driftOffset.current.x = THREE.MathUtils.lerp(driftOffset.current.x, targetX, delta * 0.5);
    driftOffset.current.y = THREE.MathUtils.lerp(driftOffset.current.y, targetY, delta * 0.5);
    driftOffset.current.z = THREE.MathUtils.lerp(driftOffset.current.z, targetZ, delta * (isTransitioning ? 5.0 : 0.5));

    camera.position.copy(driftOffset.current);
    camera.lookAt(0, 0, -100);
  });
  
  return null;
}

export default function CountdownApp() {
  const [seqIndex, setSeqIndex] = useState(0);
  const [phase, setPhase] = useState<PhaseState>('idle');
  const [hasStarted, setHasStarted] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const currentDigit = COUNTDOWN_SEQUENCE[seqIndex];

  const handleTrigger = useCallback(() => {
    if (!hasStarted) {
      setHasStarted(true);
      return;
    }

    if (isTransitioning) return;

    if (phase === 'idle') {
      setPhase('revealing');
      
      setTimeout(() => {
        setPhase('revealed');
      }, 2000);
    } else if (phase === 'revealed') {
      if (seqIndex < COUNTDOWN_SEQUENCE.length - 1) {
        setIsTransitioning(true);
        setTimeout(() => {
          setSeqIndex(prev => prev + 1);
          setPhase('idle');
        }, 400);
        setTimeout(() => {
          setIsTransitioning(false);
        }, 1000);
      }
    }
  }, [hasStarted, phase, seqIndex, isTransitioning]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        e.preventDefault();
        handleTrigger();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTrigger]);

  return (
    <div className="relative w-full h-screen bg-[#020203] text-white font-sans overflow-hidden select-none">
      
      {hasStarted && (
        <div className="absolute inset-0 z-0">
          <Canvas camera={{ position: [0, 0, 0], fov: 60 }}>
            <color attach="background" args={['#020203']} />
            <CameraRig isTransitioning={isTransitioning} seqIndex={seqIndex} phase={phase} />
            
            {currentDigit === 9 && <Scene9River phase={phase} />}
            {currentDigit === 8 && <Scene8Atoll phase={phase} />}
            {currentDigit === 7 && <Scene7Desert phase={phase} />}
            {currentDigit === 6 && <Scene6Cyclone phase={phase} />}
            {currentDigit === 5 && <Scene5Grid phase={phase} />}
            {currentDigit === 4 && <Scene4Satellite phase={phase} />}
            {currentDigit === 3 && <Scene3Kessler phase={phase} />}
            {currentDigit === 2 && <Scene2Constructor phase={phase} />}
            {currentDigit === 1 && <Scene1Solar phase={phase} />}
            {currentDigit === 0 && <Scene0Dyson phase={phase} />}

            <EffectComposer>
              <Bloom luminanceThreshold={0.2} luminanceSmoothing={0.9} height={300} opacity={1.5} />
              <Vignette eskil={false} offset={0.1} darkness={1.1} />
            </EffectComposer>
          </Canvas>
        </div>
      )}

      {/* TRANSITION OVERLAY */}
      <div 
        className={`absolute inset-0 z-20 bg-white pointer-events-none transition-opacity duration-[800ms] flex items-center justify-center mix-blend-screen ${isTransitioning ? 'opacity-100' : 'opacity-0'}`}
      >
        <div className={`w-full h-full bg-[#e8f4ff] blur-2xl transform origin-center transition-transform duration-1000 ${isTransitioning ? 'scale-[2.0]' : 'scale-50'}`} />
      </div>

      {hasStarted && (
        <div className="absolute inset-0 z-10 pointer-events-none mix-blend-overlay opacity-30 flex items-center justify-center">
            {/* Cinematic crop lines */}
            <div className="absolute top-[10%] left-0 right-0 h-[1px] bg-white/20" />
            <div className="absolute bottom-[10%] left-0 right-0 h-[1px] bg-white/20" />
            
            {/* Crosshair */}
            <div className="w-[10vw] h-[10vw] border border-white/10 rounded-full flex items-center justify-center">
              <div className="w-[200%] h-[1px] bg-white/10 absolute" />
              <div className="h-[200%] w-[1px] bg-white/10 absolute" />
            </div>
        </div>
      )}

      {/* HTML OVERLAYS */}
      <AnimatePresence>
      <div className="absolute inset-0 z-30 pointer-events-none flex flex-col justify-between p-8 md:p-12">
        
        {!hasStarted ? (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex-1 flex flex-col items-center justify-center pointer-events-auto"
          >
            <h1 className="text-4xl md:text-6xl font-light tracking-tighter mb-4">
              Google I/O <span className="font-bold">Countdown</span>
            </h1>
            <p className="text-sm font-light tracking-[0.4em] opacity-50 mb-12 uppercase text-center max-w-md">
              From Earth to the Sun: A Countdown of Systems
            </p>
            <button 
              onClick={handleTrigger}
              className="px-12 py-4 border border-white/20 uppercase tracking-[0.3em] text-[10px] hover:bg-white hover:text-black transition-colors rounded-full"
            >
              Press Space to Begin
            </button>
          </motion.div>
        ) : (
          <>
            <header className="flex justify-between items-start opacity-80">
              <div className="flex items-center gap-3 bg-black/20 p-2 pl-3 pr-4 rounded-sm backdrop-blur-md border border-white/5">
                <div className={`w-1.5 h-1.5 rounded-full ${phase === 'revealing' ? 'bg-red-500 animate-pulse' : 'bg-green-400'}`} />
                <span className="font-mono text-[10px] tracking-widest uppercase">
                  Sys_Status: {phase === 'idle' ? 'NOMINAL' : phase === 'revealing' ? 'SYNCING...' : 'LOCKED'}
                </span>
              </div>
              <div className="text-right font-mono text-[10px] space-y-1 bg-black/20 p-2 pr-3 pl-4 rounded-sm backdrop-blur-md border border-white/5 tracking-widest">
                <p className="text-white/50">SIM_SCALE: <span className="text-white">{(STAGE_SCALES as any)[currentDigit]}</span></p>
                <p className="text-white/50">TARGET: <span className="text-white">STAGE {currentDigit}</span></p>
              </div>
            </header>

            <main className="flex-1 flex items-center justify-center border-x border-white/5 my-4">
              <AnimatePresence mode="wait">
                {currentDigit === 0 && phase === 'revealed' && (
                  <motion.div 
                    initial={{ scale: 0.8, opacity: 0, filter: 'blur(10px)' }}
                    animate={{ scale: 1, opacity: 1, filter: 'blur(0px)' }}
                    transition={{ duration: 2, ease: "easeOut" }}
                    className="text-center"
                  >
                    <h2 className="text-6xl md:text-8xl tracking-tighter font-light mb-2">GOOGLE I/O</h2>
                    <p className="tracking-[1.5em] ml-[0.75em] uppercase text-amber-500 text-sm font-bold">2026</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </main>

            <footer className="flex justify-between items-end">
              <div className="font-mono text-[10px] tracking-widest opacity-60 uppercase max-w-sm bg-black/20 p-3 rounded-sm backdrop-blur-md border border-white/5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentDigit}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5 }}
                  >
                    {(STAGE_DESCRIPTIONS as any)[currentDigit]}
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="flex items-center gap-4 bg-white border border-white/10 px-6 py-3 rounded-full shadow-[0_0_20px_rgba(255,255,255,0.2)] pointer-events-auto cursor-pointer" onClick={handleTrigger}>
                <span className="font-sans font-bold text-[10px] text-black uppercase tracking-widest">
                  {phase === 'idle' ? "Press [SPACE] to sync stage" : phase === 'revealing' ? "Processing transition..." : "Press [SPACE] to advance"}
                </span>
              </div>
            </footer>
          </>
        )}
      </div>
      </AnimatePresence>
    </div>
  );
}
