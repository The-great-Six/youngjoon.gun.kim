export interface Word {
  text: string
  /** 연설 시작부터 몇 박째에 박자 칸에 닿는지 */
  beat: number
  /** 노란 단어: 박자 칸에 닿을 때 탭하면 삑사리가 난다 */
  target: boolean
  /** 삑사리가 났을 때 자막에 바뀌어 나오는 글자 */
  cracked?: string
}

export interface Speech {
  id: string
  title: string
  emoji: string
  bpm: number
  words: Word[]
  /** 마지막 단어 뒤 여유까지 포함한 길이(박) */
  length: number
}

/** 시작 전 카운트다운 박 수 (3, 2, 1, 시작) */
export const LEAD_BEATS = 4

/**
 * 대사를 단어로 나눈다. 띄어쓰기 하나가 한 박이고, [대괄호] 단어가 노란 단어다.
 * 문장 하나가 끝날 때마다 두 박 쉰다.
 */
function build(lines: string[], cracks: Record<string, string>) {
  const words: Word[] = []
  let beat = LEAD_BEATS + 1
  for (const line of lines) {
    for (const token of line.split(' ')) {
      const m = /^\[(.+)\](.*)$/.exec(token)
      if (m) {
        const core = m[1]
        words.push({
          text: core + m[2],
          beat,
          target: true,
          cracked: (cracks[core] ?? `${core}↗`) + m[2],
        })
      } else {
        words.push({ text: token, beat, target: false })
      }
      beat += 1
    }
    beat += 2
  }
  return { words, length: beat }
}

const promotion = build(
  [
    '어, 다들 [주목].',
    '오늘부로 [상병] 이영준이다.',
    '다들 [박수].',
    '일병 때는 내가 [막내] 같았지만',
    '이제는 [짬이] 다르다.',
    '앞으로 [관물대] 정리는 [각] 잡고,',
    '[전투화]는 [광] 내고,',
    '[점호] 때는 [목소리] 크게.',
    '알겠나? [대답].',
    '좋아. 그럼 [상병]으로서 [한마디만] 더 하겠다.',
    '나는... [멋있다].',
    '이상. [해산].',
  ],
  {
    주목: '주모옥?!',
    상병: '상뼝!',
    박수: '박쑤↗',
    막내: '막낶!',
    짬이: '짜앎이',
    관물대: '관물땡!',
    각: '깍!',
    전투화: '전투화아악',
    광: '꽹!',
    점호: '점호오옹',
    목소리: '목쏘리!',
    대답: '대댑!',
    한마디만: '한마디마앙',
    멋있다: '머시따아악!',
    해산: '해싼!',
  },
)

export const SPEECHES: Speech[] = [
  {
    id: 'promotion',
    title: '진급 소감',
    emoji: '🎖️',
    bpm: 104,
    ...promotion,
  },
]
