import { useCallback, useEffect, useReducer, useRef } from 'react'
import type { HitInfo } from '../../../shared/youngjoon/types'
import {
  DIGNITY,
  type EndReason,
  GOOD_MS,
  MAX_SUSPICION,
  PERFECT_MS,
  SCORE,
  starsFor,
} from './balance'
import { playCrack, playTick, playWhiff, playWord } from './sound'
import { LEAD_BEATS, type Speech } from './speeches'

const STORAGE_KEY = 'youngjoon-speech-v1'

export type Phase = 'ready' | 'play' | 'result'
export type Judge = 'perfect' | 'good' | 'miss'

export interface SpeechState {
  phase: Phase
  dignity: number
  suspicion: number
  score: number
  combo: number
  maxCombo: number
  /** 단어 번호별 판정 */
  marks: Record<number, Judge>
  counts: Record<Judge, number>
  /** 방금 일어난 일. seq가 바뀔 때마다 화면이 반응한다 */
  last: { kind: Judge | 'whiff'; seq: number }
  /** 삑사리가 날 때마다 영준이가 하는 몸짓 */
  hit: HitInfo
  reason: EndReason | null
  stars: number
  best: number
  bestStars: number
  newBest: boolean
  muted: boolean
  /** 판마다 하나씩 늘어난다 */
  run: number
}

type Action =
  | { type: 'start' }
  | { type: 'judge'; index: number; kind: Judge; side: number }
  | { type: 'whiff' }
  | { type: 'finish' }
  | { type: 'abort' }
  | { type: 'toggleMute' }

function load(): Pick<SpeechState, 'best' | 'bestStars' | 'muted'> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const d = JSON.parse(raw) as Partial<SpeechState>
      return {
        best: Number(d.best) || 0,
        bestStars: Number(d.bestStars) || 0,
        muted: Boolean(d.muted),
      }
    }
  } catch {
    // 저장된 게 깨졌으면 처음부터
  }
  return { best: 0, bestStars: 0, muted: false }
}

function init(): SpeechState {
  return {
    phase: 'ready',
    dignity: 100,
    suspicion: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    marks: {},
    counts: { perfect: 0, good: 0, miss: 0 },
    last: { kind: 'miss', seq: 0 },
    hit: { seq: 0, tool: 'poke', part: 'face', side: 0 },
    reason: null,
    stars: 0,
    newBest: false,
    run: 0,
    ...load(),
  }
}

function end(s: SpeechState, reason: EndReason): SpeechState {
  const stars = starsFor(s.dignity, reason)
  return {
    ...s,
    phase: 'result',
    reason,
    stars,
    newBest: s.score > s.best,
    best: Math.max(s.best, s.score),
    bestStars: Math.max(s.bestStars, stars),
  }
}

function reducer(s: SpeechState, a: Action): SpeechState {
  switch (a.type) {
    case 'start':
      return {
        ...init(),
        best: s.best,
        bestStars: s.bestStars,
        muted: s.muted,
        phase: 'play',
        run: s.run + 1,
      }
    case 'judge': {
      if (s.phase !== 'play' || s.marks[a.index]) return s
      const hit = a.kind !== 'miss'
      const combo = hit ? s.combo + 1 : 0
      const next: SpeechState = {
        ...s,
        dignity: Math.max(0, Math.min(100, s.dignity + DIGNITY[a.kind])),
        score: s.score + SCORE[a.kind],
        combo,
        maxCombo: Math.max(s.maxCombo, combo),
        marks: { ...s.marks, [a.index]: a.kind },
        counts: { ...s.counts, [a.kind]: s.counts[a.kind] + 1 },
        last: { kind: a.kind, seq: s.last.seq + 1 },
        hit: hit
          ? {
              seq: s.hit.seq + 1,
              tool: a.kind === 'perfect' ? 'bugle' : 'pinch',
              part: a.kind === 'perfect' ? 'hat' : 'cheek',
              side: a.side,
            }
          : s.hit,
      }
      return next.dignity <= 0 ? end(next, 'collapse') : next
    }
    case 'whiff': {
      if (s.phase !== 'play') return s
      const next: SpeechState = {
        ...s,
        suspicion: s.suspicion + 1,
        combo: 0,
        last: { kind: 'whiff', seq: s.last.seq + 1 },
      }
      return next.suspicion >= MAX_SUSPICION ? end(next, 'caught') : next
    }
    case 'finish':
      return s.phase === 'play' ? end(s, 'done') : s
    case 'abort':
      return s.phase === 'play' ? { ...s, phase: 'ready' } : s
    case 'toggleMute':
      return { ...s, muted: !s.muted }
  }
}

/** 박자 시계. 자막 띠가 매 프레임 읽어서 위치를 잡는다. */
export interface Clock {
  startAt: number
  beatMs: number
}

export function useSpeech(speech: Speech) {
  const [s, dispatch] = useReducer(reducer, undefined, init)
  const clock = useRef<Clock>({ startAt: 0, beatMs: 60000 / speech.bpm })
  /** 판정이 끝난 단어. 리듀서보다 먼저 막아야 한 단어가 두 번 판정되지 않는다 */
  const judged = useRef(new Set<number>())
  const phaseRef = useRef(s.phase)
  const mutedRef = useRef(s.muted)
  useEffect(() => {
    phaseRef.current = s.phase
    mutedRef.current = s.muted
  })

  // 기록과 소리 설정 저장
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ best: s.best, bestStars: s.bestStars, muted: s.muted }),
      )
    } catch {
      // 저장 못 해도 게임은 계속
    }
  }, [s.best, s.bestStars, s.muted])

  const start = useCallback(() => {
    judged.current = new Set()
    clock.current = { startAt: performance.now() + 120, beatMs: 60000 / speech.bpm }
    dispatch({ type: 'start' })
  }, [speech.bpm])

  // 연설이 흘러가는 동안 매 프레임: 카운트다운 소리, 영준이 목소리, 놓친 단어, 끝
  useEffect(() => {
    if (s.phase !== 'play') return
    const { startAt, beatMs } = clock.current
    let voiced = 0
    let missCursor = 0
    let lastTick = -1
    let raf = 0
    const frame = () => {
      const t = performance.now() - startAt
      const beat = t / beatMs
      const muted = mutedRef.current

      const b = Math.floor(beat)
      if (b !== lastTick && b >= 0 && b < LEAD_BEATS) {
        lastTick = b
        if (!muted) playTick(b === LEAD_BEATS - 1)
      }

      const words = speech.words
      while (voiced < words.length && words[voiced].beat * beatMs <= t) {
        if (!muted && !judged.current.has(voiced)) playWord(words[voiced].text, beatMs)
        voiced++
      }

      while (missCursor < words.length && words[missCursor].beat * beatMs + GOOD_MS < t) {
        const i = missCursor++
        if (words[i].target && !judged.current.has(i)) {
          judged.current.add(i)
          dispatch({ type: 'judge', index: i, kind: 'miss', side: 0 })
        }
      }

      if (beat > speech.length) {
        dispatch({ type: 'finish' })
        return
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [s.phase, s.run, speech])

  // 다른 탭으로 가면 시계가 어긋나므로 연설을 멈추고 처음으로
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) dispatch({ type: 'abort' })
    }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  /** 탭 한 번. 가장 가까운 노란 단어를 찾아 판정한다. */
  const tap = useCallback(() => {
    if (phaseRef.current !== 'play') return
    const { startAt, beatMs } = clock.current
    const t = performance.now() - startAt
    // 카운트다운 중에는 아무 일도 없다
    if (t < (LEAD_BEATS - 0.5) * beatMs) return

    let best = -1
    let bestD = Infinity
    speech.words.forEach((w, i) => {
      if (!w.target || judged.current.has(i)) return
      const d = Math.abs(t - w.beat * beatMs)
      if (d < bestD) {
        bestD = d
        best = i
      }
    })

    const muted = mutedRef.current
    if (best >= 0 && bestD <= GOOD_MS) {
      const perfect = bestD <= PERFECT_MS
      judged.current.add(best)
      dispatch({
        type: 'judge',
        index: best,
        kind: perfect ? 'perfect' : 'good',
        side: Math.random() * 2 - 1,
      })
      if (!muted) playCrack(perfect)
    } else {
      dispatch({ type: 'whiff' })
      if (!muted) playWhiff()
    }
  }, [speech])

  const toggleMute = useCallback(() => dispatch({ type: 'toggleMute' }), [])

  return { s, clock, start, tap, toggleMute }
}
