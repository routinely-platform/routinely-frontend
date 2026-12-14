import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChallengeDetail } from '@/types/challenge'
import {
  challengeEditDefaults,
  challengeEditSchema,
  toUpdateChallengeRequest,
  type ChallengeEditFormValues,
  type EditableMode,
} from './challengeEditSchema'

const TODAY = '2026-11-30'

const CHALLENGE: ChallengeDetail = {
  challengeId: 5,
  title: '아침 러닝 21일',
  description: '같이 달려요',
  categoryCode: 'EXERCISE',
  imageUrl: null,
  status: 'WAITING',
  startedAt: '2026-12-05',
  endedAt: '2026-12-25',
  currentMembers: 1,
  maxMembers: 10,
  routineTitle: '러닝 30분',
  scheduleType: 'DAILY',
  daysOfWeek: null,
  targetCount: null,
  myRole: 'LEADER',
  creatorUserId: 1,
}

const values = (overrides: Partial<ChallengeEditFormValues> = {}) => ({
  ...challengeEditDefaults(CHALLENGE),
  ...overrides,
})

const errorsOf = (mode: EditableMode, input: ChallengeEditFormValues) => {
  const result = challengeEditSchema(CHALLENGE, mode).safeParse(input)
  if (result.success) return {}
  return Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T03:00:00Z`))
})
afterEach(() => vi.useRealTimers())

describe('challengeEditSchema — 방장 혼자(full)', () => {
  it('바꾸지 않은 지금 값은 통과', () => {
    expect(errorsOf('full', values())).toEqual({})
  })

  it('시작일은 바꿨을 때만 내일 이후인지 본다', () => {
    expect(errorsOf('full', values({ startedAt: TODAY })).startedAt).toBe(
      '시작일은 내일부터 정할 수 있어요.'
    )
    expect(errorsOf('full', values({ startedAt: '2026-12-01' }))).toEqual({})
  })

  it('기간 100일 · 종료 ≥ 시작 · 인원 2~20 · 이름 필수', () => {
    expect(errorsOf('full', values({ endedAt: '2027-03-15' })).endedAt).toBe(
      '기간은 최대 100일까지 정할 수 있어요.'
    )
    expect(errorsOf('full', values({ endedAt: '2026-12-04' })).endedAt).toBe(
      '종료일은 시작일과 같거나 그 이후여야 해요.'
    )
    expect(errorsOf('full', values({ maxMembers: '1' })).maxMembers).toBe(
      '최대 인원은 2~20명 사이로 입력해 주세요.'
    )
    expect(Object.keys(errorsOf('full', values({ title: ' ', routineTitle: '' }))).sort()).toEqual([
      'routineTitle',
      'title',
    ])
  })
})

describe('challengeEditSchema — 두 날짜 (PR ③ 리뷰 4와 같게)', () => {
  it('두 날짜가 다 비었으면 첫 제출에서 둘 다 알린다', () => {
    expect(errorsOf('full', values({ startedAt: '', endedAt: '' }))).toEqual({
      startedAt: '시작일을 선택해 주세요.',
      endedAt: '종료일을 선택해 주세요.',
    })
  })
})

describe('challengeEditSchema — 멤버 2명 이상(partial)', () => {
  it('정원은 지금보다 줄일 수 없다 · 20명까지', () => {
    expect(errorsOf('partial', values({ maxMembers: '9' })).maxMembers).toBe(
      '정원은 지금(10명)보다 줄일 수 없어요. 20명까지 늘릴 수 있어요.'
    )
    expect(errorsOf('partial', values({ maxMembers: '21' })).maxMembers).toBeDefined()
    expect(errorsOf('partial', values({ maxMembers: '12' }))).toEqual({})
  })

  it('잠긴 칸은 검증하지 않는다 — 화면에서 바꿀 수 없다', () => {
    expect(errorsOf('partial', values({ title: '', startedAt: TODAY }))).toEqual({})
  })
})

describe('toUpdateChallengeRequest — 바뀐 필드만', () => {
  it('아무것도 안 바꾸면 빈 요청', () => {
    expect(toUpdateChallengeRequest(values(), CHALLENGE, 'full')).toEqual({})
  })

  it('full — 바꾼 필드만, 공백은 잘라서', () => {
    expect(
      toUpdateChallengeRequest(
        values({ title: ' 새벽 러닝 ', maxMembers: '12', endedAt: '2026-12-31' }),
        CHALLENGE,
        'full'
      )
    ).toEqual({ title: '새벽 러닝', maxMembers: 12, endedAt: '2026-12-31' })
  })

  it('설명을 지우면 빈 문자열을 보낸다', () => {
    expect(toUpdateChallengeRequest(values({ description: '  ' }), CHALLENGE, 'full')).toEqual({
      description: '',
    })
  })

  it('partial — 잠긴 필드는 값이 달라도 싣지 않는다(실으면 400)', () => {
    expect(
      toUpdateChallengeRequest(
        values({
          title: '바뀜',
          startedAt: '2026-12-06',
          maxMembers: '15',
          description: '새 설명',
        }),
        CHALLENGE,
        'partial'
      )
    ).toEqual({ maxMembers: 15, description: '새 설명' })
  })
})
