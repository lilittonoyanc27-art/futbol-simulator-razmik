// Escena 3D de conversación: RAZ (naranja, n.º 7) frente a su interlocutor, con labios que se mueven al hablar.
import { useMemo } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PlayerModel } from '../game/PlayerModel';
import { boardTexture } from '../game/textures';
import { getKit, useGame } from '../store';

export type TalkChar = { name: string; shirt: string; shorts: string; skin: string; hair: string; coach?: boolean };
export type Speaker = 'npc' | 'raz' | null;

function Backdrop({ sign, bg, floor }: { sign: string; bg: string; floor: string }) {
  const mats = useMemo(
    () => ({
      floor: new THREE.MeshLambertMaterial({ color: floor }),
      wall: new THREE.MeshLambertMaterial({ color: bg }),
      sign: new THREE.MeshBasicMaterial({ map: boardTexture(sign, '#0b1d3a', '#ffffff') }),
      orange: new THREE.MeshLambertMaterial({ color: '#ff7a00' }),
    }),
    [sign, bg, floor],
  );
  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} material={mats.floor} receiveShadow>
        <planeGeometry args={[30, 30]} />
      </mesh>
      <mesh position={[0, 3, -3]} material={mats.wall}>
        <boxGeometry args={[16, 6, 0.2]} />
      </mesh>
      <mesh position={[0, 3.3, -2.85]} material={mats.sign}>
        <planeGeometry args={[6.4, 0.8]} />
      </mesh>
      <mesh position={[0, 0.01, -2.8]} material={mats.orange}>
        <boxGeometry args={[16, 0.3, 0.1]} />
      </mesh>
    </group>
  );
}

function LookAt() {
  useFrame(({ camera }) => camera.lookAt(0, 1.25, 0));
  return null;
}

export function Talk3D({ char, sign, bg, floor, speaking, others = [] }: { char: TalkChar; sign: string; bg: string; floor: string; speaking: () => Speaker | number; others?: TalkChar[] }) {
  const kit = getKit(useGame((s) => s.kit));
  return (
    <Canvas shadows dpr={[1, 1.75]} camera={{ position: [0, 2.3, 6.4], fov: 42 }}>
      <color attach="background" args={[bg]} />
      <hemisphereLight args={['#ffffff', '#335533', 0.9]} />
      <directionalLight position={[3, 6, 5]} intensity={2.2} castShadow />
      <Backdrop sign={sign} bg={bg} floor={floor} />
      <PlayerModel
        look={{ shirt: kit.shirt, shorts: kit.shorts, socks: kit.socks, numberColor: kit.number, number: 7, name: 'RAZ', hair: '#1a0f08', skin: '#e3b18c' }}
        pose={() => ({ x: -1.2, y: 0, z: 0.5, yaw: 0.85, speed: 0, kick: 0, tackle: 0, dive: 0, diveDir: 0, celebrate: 0, talking: speaking() === 'raz' })}
      />
      <PlayerModel
        look={{ shirt: char.shirt, shorts: char.shorts, socks: char.shorts, numberColor: '#fff', skin: char.skin, hair: char.hair, coach: char.coach }}
        pose={() => ({ x: 1.2, y: 0, z: 0.3, yaw: -0.85, speed: 0, kick: 0, tackle: 0, dive: 0, diveDir: 0, celebrate: 0, talking: speaking() === 'npc' || speaking() === 0 })}
      />
      {others.map((o, i) => (
        <PlayerModel
          key={o.name}
          look={{ shirt: o.shirt, shorts: o.shorts, socks: o.shorts, numberColor: '#fff', skin: o.skin, hair: o.hair, coach: o.coach }}
          pose={() => ({ x: 2.6 + i * 1.2, y: 0, z: -0.6 - i * 0.4, yaw: -0.6, speed: 0, kick: 0, tackle: 0, dive: 0, diveDir: 0, celebrate: 0, talking: speaking() === i + 1 })}
        />
      ))}
      <LookAt />
    </Canvas>
  );
}

/** ¿Está sonando la voz sintética ahora mismo? */
export const ttsSpeaking = () => typeof window !== 'undefined' && 'speechSynthesis' in window && window.speechSynthesis.speaking;
