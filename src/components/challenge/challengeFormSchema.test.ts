import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  challengeFormDefaults,
  challengeFormSchema,
  toCreateChallengeRequest,
  type ChallengeFormValues,
} from './challengeFormSchema'

const TODAY = '2026-11-30'

const values = (overrides: Partial<ChallengeFormValues> = {}): ChallengeFormValues => ({
  ...challengeFormDefaults(),
  title: '아침 러닝 21일',
  categoryCode: 'EXERCISE',
  routineTitle: '러닝 30분',
  maxMembers: '10',
  startedAt: '2026-12-01',
  endedAt: '2026-12-21',
  ...overrides,
})

/** 오류가 난 필드 → 첫 문구 */
const errorsOf = (input: ChallengeFormValues) => {
  const result = challengeFormSchema.safeParse(input)
  if (result.success) return {}
  return Object.fromEntries(result.error.issues.map((i) => [i.path.join('.'), i.message]))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T03:00:00Z`))
})
afterEach(() => vi.useRealTimers())

describe('challengeFormSchema', () => {
  it('기본 값이 채워지면 통과', () => {
    expect(errorsOf(values())).toEqual({})
  })

  it('시작일은 내일부터 — 오늘은 서버가 받아도 막는다(P3-2)', () => {
    expect(errorsOf(values({ startedAt: TODAY }))).toEqual({
      startedAt: '시작일은 내일부터 정할 수 있어요.',
    })
  })

  it('기간은 양 끝 포함 100일까지 — 101일은 막는다', () => {
    expect(errorsOf(values({ startedAt: '2026-12-01', endedAt: '2027-03-10' }))).toEqual({})
    expect(errorsOf(values({ startedAt: '2026-12-01', endedAt: '2027-03-11' }))).toEqual({
      endedAt: '기간은 최대 100일까지 정할 수 있어요.',
    })
  })

  it('두 날짜가 다 비었으면 첫 제출에서 둘 다 알린다 — PR ③ 리뷰 4', () => {
    expect(errorsOf(values({ startedAt: '', endedAt: '' }))).toEqual({
      startedAt: '시작일을 선택해 주세요.',
      endedAt: '종료일을 선택해 주세요.',
    })
  })

  it('종료일은 시작일과 같거나 뒤 · 필수', () => {
    expect(errorsOf(values({ endedAt: '2026-12-01' }))).toEqual({})
    expect(errorsOf(values({ endedAt: '2026-11-30' })).endedAt).toBe(
      '종료일은 시작일과 같거나 그 이후여야 해요.'
    )
    expect(errorsOf(values({ endedAt: '' })).endedAt).toBe('종료일을 선택해 주세요.')
  })

  it('인원은 2~20 정수', () => {
    for (const bad of ['', '1', '21', '2.5', '-3']) {
      expect(errorsOf(values({ maxMembers: bad })).maxMembers).toBe(
        '최대 인원은 2~20명 사이로 입력해 주세요.'
      )
    }
    expect(errorsOf(values({ maxMembers: '2' }))).toEqual({})
    expect(errorsOf(values({ maxMembers: '20' }))).toEqual({})
  })

  it('이름 · 루틴 이름 · 카테고리는 필수, 설명은 선택', () => {
    const errors = errorsOf(values({ title: '  ', routineTitle: '', categoryCode: '' }))
    expect(Object.keys(errors).sort()).toEqual(['categoryCode', 'routineTitle', 'title'])
    expect(errorsOf(values({ description: '' }))).toEqual({})
  })

  it('주기 검증은 루틴 폼과 같다 — 요일 지정이면 요일 1개 이상, 월 N회는 1~28', () => {
    expect(errorsOf(values({ scheduleType: 'SPECIFIC_DAYS', daysOfWeek: [] })).daysOfWeek).toBe(
      '요일을 하나 이상 선택해 주세요.'
    )
    expect(
      errorsOf(values({ scheduleType: 'MONTHLY_COUNT', monthlyCount: '29' })).monthlyCount
    ).toBeDefined()
  })
})

describe('toCreateChallengeRequest', () => {
  it('공개로 · 숫자로 · 고른 주기에 딸린 값만 · 요일은 월→일 순으로', () => {
    expect(
      toCreateChallengeRequest(
        values({
          title: ' 아침 러닝 ',
          description: '  ',
          scheduleType: 'SPECIFIC_DAYS',
          daysOfWeek: ['FRI', 'MON'],
        })
      )
    ).toEqual({
      title: '아침 러닝',
      description: null,
      isPublic: true,
      maxMembers: 10,
      categoryCode: 'EXERCISE',
      startedAt: '2026-12-01',
      endedAt: '2026-12-21',
      routineTitle: '러닝 30분',
      scheduleType: 'SPECIFIC_DAYS',
      daysOfWeek: ['MON', 'FRI'],
      targetCount: null,
    })
  })

  it('주 N회는 횟수만 싣는다', () => {
    const body = toCreateChallengeRequest(
      values({ scheduleType: 'WEEKLY_COUNT', weeklyCount: 3, daysOfWeek: ['MON'] })
    )
    expect(body).toMatchObject({ scheduleType: 'WEEKLY_COUNT', targetCount: 3, daysOfWeek: null })
  })
})
