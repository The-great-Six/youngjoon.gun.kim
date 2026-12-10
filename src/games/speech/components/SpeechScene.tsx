import { Canvas } from '@react-three/fiber'
import { type RefObject, useCallback, useMemo } from 'react'
import { MeshToonMaterial } from 'three'
import type { HitInfo, Mood } from '../../../shared/youngjoon/types'
import { Youngjoon } from '../../../shared/youngjoon/Youngjoon'

interface Props {
  mood: Mood
  blush: number
  fever: boolean
  hit: HitInfo
  /** 이 시각(performance.now)까지 두리번거린다 */
  lookUntil: RefObject<number>
}

/** 연단과 마이크. 다리만 가려서 가슴의 상병 계급장은 보이게 한다. */
function Podium() {
  const m = useMemo(
    () => ({
      wood: new MeshToonMaterial({ color: '#8a5a32' }),
      woodDark: new MeshToonMaterial({ color: '#6b4325' }),
      metal: new MeshToonMaterial({ color: '#9aa0a6' }),
      mic: new MeshToonMaterial({ color: '#2b2b2b' }),
    }),
    [],
  )
  return (
    <group>
      <mesh material={m.wood} position={[0, -1.42, 0.85]}>
        <boxGeometry args={[1.35, 0.76, 0.5]} />
      </mesh>
      <mesh material={m.woodDark} position={[0, -1.02, 0.85]}>
        <boxGeometry args={[1.5, 0.07, 0.6]} />
      </mesh>
      {/* 마이크 */}
      <mesh material={m.metal} position={[0.42, -0.5, 1.0]} rotation={[0.18, 0, 0.12]}>
        <cylinderGeometry args={[0.022, 0.022, 1.05, 8]} />
      </mesh>
      <mesh material={m.mic} position={[0.36, 0.04, 1.08]} rotation={[0.9, 0, 0.3]}>
        <capsuleGeometry args={[0.07, 0.12, 6, 12]} />
      </mesh>
    </group>
  )
}

export default function SpeechScene({ lookUntil, ...rest }: Props) {
  // 헛방이 나면 잠깐 좌우로 두리번거리고, 평소엔 정면을 본다
  const facing = useCallback(() => {
    const now = performance.now()
    if (now < (lookUntil.current ?? 0)) return { yaw: Math.sin(now / 140) * 0.6, rate: 12 }
    return { yaw: 0, rate: 8 }
  }, [lookUntil])

  return (
    <Canvas
      flat
      dpr={[1, 2]}
      camera={{ position: [0, 0.45, 7.6], fov: 31 }}
      gl={{ antialias: true, alpha: true }}
      style={{ position: 'absolute', inset: 0, touchAction: 'manipulation' }}
    >
      <hemisphereLight args={['#ffffff', '#c9c2a8', 2.1]} />
      <directionalLight position={[2.5, 4, 5]} intensity={1.7} />
      <Youngjoon {...rest} rank="cpl" facing={facing} followPointer={false} />
      <Podium />
    </Canvas>
  )
}
