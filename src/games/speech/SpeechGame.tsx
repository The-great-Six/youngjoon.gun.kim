import { lazy, memo, type RefObject, Suspense, useEffect, useRef, useState } from 'react'
import type { Mood } from '../../shared/youngjoon/types'
import './SpeechGame.css'
import {
  dignityState,
  END_LINES,
  LINE_CAUGHT,
  LINE_COLLAPSE,
  LINES_WHIFF,
  MAX_SUSPICION,
} from './game/balance'
import { playCaught, playCollapse, playDone } from './game/sound'
import { LEAD_BEATS, SPEECHES, type Word } from './game/speeches'
import { type Clock, type Judge, type Phase, type SpeechState, useSpeech } from './game/useSpeech'

const SpeechScene = lazy(() => import('./components/SpeechScene'))

/** 자막 띠에서 한 박이 차지하는 너비(px) */
const PX_PER_BEAT = 96

const JUDGE_TEXT: Record<Judge | 'whiff', string> = {
  perfect: '딱!',
  good: '좋아',
  miss: '놓침',
  whiff: '헛방…',
}

/** 방금 판정에 따라 잠깐 짓는 표정과 그 길이(ms) */
const REACTION: Record<Judge | 'whiff', { mood: Mood; ms: number } | null> = {
  perfect: { mood: 'shock', ms: 520 },
  good: { mood: 'surprised', ms: 400 },
  miss: null,
  whiff: { mood: 'annoyed', ms: 950 },
}

const END_TITLE = {
  done: '연설 끝',
  collapse: '위엄 붕괴!',
  caught: '들켰다!',
} as const

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas')
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'))
  } catch {
    return false
  }
}

function baseMood(s: SpeechState): Mood {
  if (s.phase === 'result') {
    if (s.reason === 'caught') return 'angry'
    if (s.reason === 'collapse') return 'hurt'
    return s.stars === 0 ? 'smug' : 'annoyed'
  }
  if (s.dignity >= 70) return 'smug'
  if (s.dignity >= 40) return 'calm'
  return 'surprised'
}

/**
 * 오른쪽에서 왼쪽으로 흘러가는 자막. 위치는 매 프레임 박자 시계를 읽어
 * 직접 옮기고, React는 판정이 바뀔 때만 다시 그린다.
 */
const Subtitles = memo(function Subtitles({
  words,
  marks,
  clock,
  phase,
  run,
}: {
  words: Word[]
  marks: Record<number, Judge>
  clock: RefObject<Clock>
  phase: Phase
  run: number
}) {
  const track = useRef<HTMLDivElement>(null)
  const count = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const place = (beat: number) => {
      if (track.current) track.current.style.transform = `translateX(${-beat * PX_PER_BEAT}px)`
    }
    if (phase !== 'play') {
      // 시작 전에는 첫 단어들을 미리 보여 주고, 끝난 뒤에는 멈춘 자리 그대로 둔다
      if (phase === 'ready') place(LEAD_BEATS + 1 - 2.2)
      if (count.current) count.current.textContent = ''
      return
    }
    let raf = 0
    const frame = () => {
      const { startAt, beatMs } = clock.current
      const beat = (performance.now() - startAt) / beatMs
      place(beat)
      if (count.current) {
        const b = Math.floor(beat)
        const text = b < 0 || b >= LEAD_BEATS ? '' : b === LEAD_BEATS - 1 ? '시작!' : String(LEAD_BEATS - 1 - b)
        if (count.current.textContent !== text) count.current.textContent = text
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [phase, run, clock])

  return (
    <div className="speech-subs" aria-hidden="true">
      <span ref={count} className="speech-count" />
      <div className="speech-zone" />
      <div ref={track} className="speech-track">
        {words.map((w, i) => {
          const mark = marks[i]
          const cls = w.target ? `speech-word is-target${mark ? ` is-${mark}` : ''}` : 'speech-word'
          const text = mark === 'perfect' || mark === 'good' ? w.cracked : w.text
          return (
            <span key={i} className={cls} style={{ left: w.beat * PX_PER_BEAT }}>
              {text}
            </span>
          )
        })}
      </div>
    </div>
  )
})

export default function SpeechGame() {
  const speech = SPEECHES[0]
  const { s, clock, start, tap, toggleMute } = useSpeech(speech)
  const [webgl] = useState(hasWebGL)
  /** 표정과 말풍선을 거둔 마지막 판정 번호. 시간이 지나면 올라간다 */
  const [moodDone, setMoodDone] = useState(0)
  const [bubbleDone, setBubbleDone] = useState(0)
  const lookUntil = useRef(0)
  const playing = s.phase === 'play'

  // 판정이 날 때마다 잠깐 표정을 짓고, 헛방이면 두리번거린다
  const { kind, seq } = s.last
  useEffect(() => {
    if (seq === 0) return
    if (kind === 'whiff') lookUntil.current = performance.now() + 900
    const ms = REACTION[kind]?.ms ?? 0
    const a = window.setTimeout(() => setMoodDone(seq), ms)
    const b = window.setTimeout(() => setBubbleDone(seq), 1300)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
    }
  }, [kind, seq])

  // 연설이 끝났을 때 소리. 판마다 한 번만
  const endedRun = useRef(0)
  useEffect(() => {
    if (s.phase !== 'result' || endedRun.current === s.run) return
    endedRun.current = s.run
    lookUntil.current = 0
    if (s.muted) return
    if (s.reason === 'caught') playCaught()
    else if (s.reason === 'collapse') playCollapse()
    else playDone(s.stars)
  }, [s.phase, s.run, s.reason, s.stars, s.muted])

  const reaction = playing && seq > moodDone ? REACTION[kind] : null
  const bubble =
    playing && kind === 'whiff' && seq > bubbleDone ? LINES_WHIFF[seq % LINES_WHIFF.length] : null
  const endLine =
    s.reason === 'caught'
      ? LINE_CAUGHT
      : s.reason === 'collapse'
        ? `${LINE_COLLAPSE} ${END_LINES[3]}`
        : END_LINES[s.stars]

  // Space, Enter로도 탭
  useEffect(() => {
    if (!playing) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== ' ' && e.key !== 'Enter') return
      e.preventDefault()
      if (!e.repeat) tap()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [playing, tap])

  const mood = reaction ? reaction.mood : baseMood(s)
  const blush = Math.min(1, (100 - s.dignity) / 110)
  const dignityTone = s.dignity >= 70 ? 'high' : s.dignity >= 40 ? 'mid' : 'low'

  return (
    <div className={`speech${s.reason === 'caught' && s.phase === 'result' ? ' is-caught' : ''}`}>
      <header className="speech-top">
        <div>
          <a className="speech-back" href="#/">
            ← 게임 목록
          </a>
          <span className="eyebrow">게임 3</span>
          <h1>이영준 상병 괴롭히기</h1>
        </div>
        <dl className="speech-stats">
          <div>
            <dt>점수</dt>
            <dd className="big">{s.score.toLocaleString()}</dd>
          </div>
          <div>
            <dt>콤보</dt>
            <dd>{s.combo}</dd>
          </div>
          <div>
            <dt>최고 기록</dt>
            <dd>
              {s.best.toLocaleString()}
              <small> {'★'.repeat(s.bestStars)}</small>
            </dd>
          </div>
        </dl>
      </header>

      <main>
        <section
          className="speech-stage"
          aria-label="연단 앞 이영준 상병"
          onPointerDown={(e) => {
            if (playing && e.button === 0) tap()
          }}
        >
          {webgl ? (
            <Suspense fallback={<span className="speech-msg">연단 준비 중…</span>}>
              <SpeechScene
                mood={mood}
                blush={blush}
                fever={s.phase === 'result' && s.reason === 'caught'}
                hit={s.hit}
                lookUntil={lookUntil}
              />
            </Suspense>
          ) : (
            <span className="speech-msg">이 브라우저는 3D(WebGL)를 지원하지 않아요.</span>
          )}

          <div className="speech-hud">
            <div className="speech-dignity">
              <span className="speech-hud-label">
                위엄 <b>{s.dignity}</b> · {dignityState(s.dignity)}
              </span>
              <span className="speech-bar">
                <span className={`is-${dignityTone}`} style={{ width: `${s.dignity}%` }} />
              </span>
            </div>
            <div
              className="speech-suspicion"
              aria-label={`의심 ${s.suspicion} / ${MAX_SUSPICION}`}
            >
              <span className="speech-hud-label">의심</span>
              <span>
                {Array.from({ length: MAX_SUSPICION }, (_, i) => (
                  <span key={i} className={i < s.suspicion ? 'is-on' : ''}>
                    👀
                  </span>
                ))}
              </span>
            </div>
          </div>

          {bubble && (
            <span key={`bubble-${seq}`} className="speech-bubble">
              {bubble}
            </span>
          )}

          {playing && s.last.seq > 0 && (
            <span key={`judge-${s.last.seq}`} className={`speech-judge is-${s.last.kind}`}>
              {JUDGE_TEXT[s.last.kind]}
            </span>
          )}

          <Subtitles
            words={speech.words}
            marks={s.marks}
            clock={clock}
            phase={s.phase}
            run={s.run}
          />

          {s.phase === 'ready' && (
            <div className="speech-card">
              <span className="speech-card-emoji" aria-hidden="true">
                {speech.emoji}
              </span>
              <span className="speech-card-sub">연설 1</span>
              <h2>{speech.title}</h2>
              <p>
                상병을 단 영준이가 한마디 하려고 합니다. 자막의 <mark>노란 단어</mark>가 왼쪽{' '}
                <b>박자 칸</b>에 닿는 순간 탭하세요. 목소리가 삑사리 납니다.
              </p>
              <p>
                노란 단어가 없을 때 누르면 영준이가 눈치챕니다. <b>세 번</b> 의심받으면 들켜요.
              </p>
              <button type="button" className="speech-primary" onClick={start}>
                연설 시작
              </button>
            </div>
          )}

          {s.phase === 'result' && s.reason && (
            <div className="speech-card">
              <span className="speech-stars" aria-label={`별 ${s.stars}개`}>
                {'★'.repeat(s.stars)}
                <span className="is-empty">{'★'.repeat(3 - s.stars)}</span>
              </span>
              <h2>{END_TITLE[s.reason]}</h2>
              <p className="speech-quote">
                “{endLine}”
              </p>
              <p>
                점수 <b>{s.score.toLocaleString()}</b>
                {s.newBest && <span className="speech-new">최고 기록</span>}
              </p>
              <p>
                딱! <b>{s.counts.perfect}</b> · 좋아 <b>{s.counts.good}</b> · 놓침{' '}
                <b>{s.counts.miss}</b> · 최대 콤보 <b>{s.maxCombo}</b>
              </p>
              <button type="button" className="speech-primary" onClick={start}>
                다시
              </button>
            </div>
          )}
        </section>

        <div className="speech-controls">
          <button
            type="button"
            className="speech-tap"
            disabled={!playing}
            onPointerDown={(e) => {
              if (e.button === 0) tap()
            }}
          >
            삑사리 내기 <small>탭 · Space</small>
          </button>
          <button
            type="button"
            className="speech-ghost"
            onClick={toggleMute}
            aria-pressed={s.muted}
          >
            {s.muted ? '🔇 소리 꺼짐' : '🔊 소리 켜짐'}
          </button>
        </div>
      </main>
    </div>
  )
}
