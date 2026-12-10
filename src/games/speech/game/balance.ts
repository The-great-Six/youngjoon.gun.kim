/** 박자 칸 정중앙에서 이만큼(ms) 안이면 딱! */
export const PERFECT_MS = 60
/** 이만큼 안이면 좋아 */
export const GOOD_MS = 140

/** 판정별 위엄 변화. 놓치면 영준이가 멀쩡히 말해서 위엄이 조금 돌아온다 */
export const DIGNITY = { perfect: -10, good: -6, miss: 3 } as const
export const SCORE = { perfect: 200, good: 100, miss: 0 } as const

/** 헛방이 이만큼 쌓이면 들킨다 */
export const MAX_SUSPICION = 3

export type EndReason = 'done' | 'collapse' | 'caught'

/** 남은 위엄이 낮을수록 별이 많다. 들키면 0개, 위엄 붕괴는 바로 3개 */
export function starsFor(dignity: number, reason: EndReason): number {
  if (reason === 'caught') return 0
  if (reason === 'collapse' || dignity <= 0) return 3
  if (dignity < 40) return 2
  if (dignity < 70) return 1
  return 0
}

export function dignityState(dignity: number): string {
  if (dignity <= 0) return '위엄 붕괴'
  if (dignity < 40) return '일병 같은 상병'
  if (dignity < 70) return '흔들리는 상병'
  return '각 잡힌 상병'
}

export const END_LINES: Record<number, string> = {
  0: '봤냐? 이게 상병의 품격이다.',
  1: '…목이 좀 잠겼네. 다시 한다.',
  2: '…목이 좀 잠겼네. 다시 한다.',
  3: '…나 그냥 일병 할래.',
}

export const LINES_WHIFF = ['…누구야?', '방금 뭐였지?', '누가 웃었냐?', '거기 뒤에 누구냐?']
export const LINE_CAUGHT = '야!! 너였냐!!'
export const LINE_COLLAPSE = '…나 상병인데.'
