import { tone } from '../../../shared/audio'

/** 영준이가 단어 하나를 말한다. 글자마다 낮은 소리를 짧게 낸다. */
export function playWord(text: string, beatMs: number) {
  const syllables = [...text].filter((c) => /[가-힣]/.test(c)).length
  if (syllables === 0) return
  const gap = Math.min(0.11, beatMs / 1000 / syllables)
  for (let i = 0; i < syllables; i++) {
    tone(150 + Math.random() * 45, gap * 0.8, 'square', i * gap, undefined, 0.035)
  }
}

/** 삑사리. 딱!이면 크게 치솟는다. */
export function playCrack(perfect: boolean) {
  if (perfect) {
    tone(380, 0.28, 'square', 0, 1700, 0.08)
    tone(760, 0.22, 'sawtooth', 0.04, 2200, 0.035)
  } else {
    tone(300, 0.18, 'square', 0, 820, 0.07)
  }
}

/** 헛방: 영준이가 두리번거린다 */
export function playWhiff() {
  tone(520, 0.06, 'sine', 0, undefined, 0.06)
  tone(390, 0.09, 'sine', 0.07, undefined, 0.06)
}

export function playTick(last: boolean) {
  tone(last ? 1320 : 880, 0.08, 'triangle', 0, undefined, 0.08)
}

export function playCaught() {
  tone(240, 0.45, 'sawtooth', 0, 80, 0.1)
  tone(180, 0.45, 'square', 0.04, 60, 0.05)
}

/** 위엄 붕괴: 힘없이 내려간다 */
export function playCollapse() {
  ;[523, 466, 392, 311].forEach((f, i) => {
    tone(f, 0.22, 'triangle', i * 0.16, f * 0.94, 0.08)
  })
}

export function playDone(stars: number) {
  const notes = [523, 659, 784, 1047].slice(0, stars + 1)
  notes.forEach((f, i) => tone(f, 0.14, 'triangle', i * 0.1, undefined, 0.08))
}
