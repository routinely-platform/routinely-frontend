import { describe, expect, it } from 'vitest'
import { flattenChallengePages } from '@/hooks/useChallenges'
import type { ChallengePage, ChallengeSummary } from '@/types/challenge'
import type { Execution } from '@/types/execution'
import type { Routine } from '@/types/routine'
import {
  browseAction,
  challengeProgress,
  challengeTotalDays,
  daysUntilStart,
  detailAction,
  leaderEditMode,
  leaveVariant,
  routinesByChallenge,
  seatsLeft,
  todayAction,
} from './challenge'

const challenge = (overrides: Partial<ChallengeSummary> = {}): ChallengeSummary => ({
  challengeId: 1,
  title: '아침 러닝',
  description: '',
  categoryCode: 'EXERCISE',
  imageUrl: null,
  status: 'ACTIVE',
  startedAt: '2026-11-21',
  endedAt: '2026-12-11',
  currentMembers: 5,
  maxMembers: 10,
  routineTitle: '러닝',
  scheduleType: 'DAILY',
  daysOfWeek: null,
  targetCount: null,
  myRole: 'MEMBER',
  ...overrides,
})

const routine = (overrides: Partial<Routine> = {}): Routine => ({
  routineId: 9,
  routineTemplateId: null,
  title: '러닝',
  challengeId: 1,
  startedAt: '2026-11-21',
  endedAt: '2026-12-11',
  isActive: true,
  categoryCode: 'EXERCISE',
  scheduleType: 'DAILY',
  daysOfWeek: null,
  targetCount: null,
  ...overrides,
})

const execution = (overrides: Partial<Execution> = {}): Execution => ({
  executionId: null,
  routineId: 9,
  title: '러닝',
  scheduledDate: '2026-11-30',
  status: 'PENDING',
  completedAt: null,
  photoUrl: null,
  memo: null,
  feedCardId: null,
  backfillable: true,
  ...overrides,
})

describe('기간', () => {
  it('일수는 양 끝 포함 — 11/21 ~ 12/11은 21일', () => {
    expect(challengeTotalDays(challenge())).toBe(21)
  })

  it('10일차 / 21일 · D-11', () => {
    expect(challengeProgress(challenge(), '2026-11-30')).toEqual({ day: 10, total: 21, dDay: 11 })
  })

  it('상태 전이가 늦어 날짜가 기간 밖이어도 0일차 · 음수 D-day가 나오지 않는다', () => {
    expect(challengeProgress(challenge(), '2026-11-20')).toMatchObject({ day: 1 })
    expect(challengeProgress(challenge(), '2026-12-12')).toMatchObject({ day: 21, dDay: 0 })
  })

  it('시작까지 남은 날 — 오늘 시작이면 0, 지났으면 0', () => {
    expect(daysUntilStart(challenge(), '2026-11-19')).toBe(2)
    expect(daysUntilStart(challenge(), '2026-11-21')).toBe(0)
    expect(daysUntilStart(challenge(), '2026-11-25')).toBe(0)
  })
})

describe('둘러보기 카드 분기', () => {
  it('자리가 있으면 참여하기', () => {
    expect(browseAction(challenge({ myRole: null }))).toBe('join')
    expect(seatsLeft(challenge({ myRole: null }))).toBe(5)
  })

  it('정원이 차면 full — 초과로 와도 음수 자리가 나오지 않는다', () => {
    expect(browseAction(challenge({ myRole: null, currentMembers: 10 }))).toBe('full')
    expect(seatsLeft(challenge({ currentMembers: 11 }))).toBe(0)
  })

  it('내 역할이 실려 오면 참여함 — 정원보다 앞선다', () => {
    expect(browseAction(challenge({ myRole: 'MEMBER', currentMembers: 10 }))).toBe('joined')
  })
})

describe('내 챌린지 카드 — 오늘 인증 자리', () => {
  const active = challenge()

  it('오늘 행이 아직 인증 전이면 verify', () => {
    expect(todayAction(active, routine(), execution(), false)).toBe('verify')
  })

  it('인증했으면 done', () => {
    expect(todayAction(active, routine(), execution({ status: 'COMPLETED' }), false)).toBe('done')
  })

  it('진행 중이 아니면 none — 시작 전 · 종료', () => {
    expect(todayAction(challenge({ status: 'WAITING' }), routine(), execution(), false)).toBe(
      'none'
    )
    expect(todayAction(challenge({ status: 'ENDED' }), routine(), execution(), false)).toBe('none')
  })

  it('루틴이 아직 없거나(시작 이벤트 전) 오늘 행이 없으면(쉬는 요일) none', () => {
    expect(todayAction(active, undefined, execution(), false)).toBe('none')
    expect(todayAction(active, routine(), undefined, false)).toBe('none')
  })

  it('서버가 인증할 수 없다고 하면 none', () => {
    expect(todayAction(active, routine(), execution({ backfillable: false }), false)).toBe('none')
  })

  it('방금 인증했는데 다시 받지 못했으면 none — 낡은 버튼으로 다시 보내지 않는다', () => {
    expect(todayAction(active, routine(), execution(), true)).toBe('none')
  })
})

describe('routinesByChallenge', () => {
  it('개인 루틴은 빼고, 같은 챌린지면 진행 중인 루틴을 고른다', () => {
    const map = routinesByChallenge([
      routine({ routineId: 1, challengeId: null }),
      routine({ routineId: 2, challengeId: 5, isActive: false }),
      routine({ routineId: 3, challengeId: 5, isActive: true }),
      routine({ routineId: 4, challengeId: 5, isActive: false }),
    ])
    expect([...map.keys()]).toEqual([5])
    expect(map.get(5)?.routineId).toBe(3)
  })
})

describe('flattenChallengePages', () => {
  const pageOf = (ids: number[], page: number): ChallengePage => ({
    content: ids.map((challengeId) => challenge({ challengeId })),
    page,
    size: 2,
    totalElements: 4,
    totalPages: 2,
  })

  it('페이지를 이어 붙이고 경계에 걸린 같은 id는 처음 것만 남긴다', () => {
    expect(
      flattenChallengePages([pageOf([1, 2], 0), pageOf([2, 3], 1)]).map((c) => c.challengeId)
    ).toEqual([1, 2, 3])
  })

  it('아직 없으면 빈 배열', () => {
    expect(flattenChallengePages(undefined)).toEqual([])
  })
})

describe('상세 액션 슬롯 — detailAction', () => {
  it('비멤버 · 시작 전이면 참여, 정원이 차면 full', () => {
    expect(detailAction(challenge({ myRole: null, status: 'WAITING' }))).toBe('join')
    expect(detailAction(challenge({ myRole: null, status: 'WAITING', currentMembers: 10 }))).toBe(
      'full'
    )
  })

  it('멤버이거나 시작 뒤면 없다 — 채팅은 v2', () => {
    expect(detailAction(challenge({ myRole: 'MEMBER', status: 'WAITING' }))).toBe('none')
    expect(detailAction(challenge({ myRole: null, status: 'ACTIVE' }))).toBe('none')
  })
})

describe('탈퇴 문구 — leaveVariant (이슈 ①②④)', () => {
  it('일반 멤버 — 진행 중 ①, 시작 전 ②', () => {
    expect(leaveVariant(challenge({ myRole: 'MEMBER', status: 'ACTIVE' }))).toBe('activeMember')
    expect(leaveVariant(challenge({ myRole: 'MEMBER', status: 'WAITING' }))).toBe('waitingMember')
  })

  it('방장 혼자 — 시작 전 삭제 · 진행 중 종료 ④', () => {
    expect(
      leaveVariant(challenge({ myRole: 'LEADER', status: 'WAITING', currentMembers: 1 }))
    ).toBe('soloLeaderWaiting')
    expect(leaveVariant(challenge({ myRole: 'LEADER', status: 'ACTIVE', currentMembers: 1 }))).toBe(
      'soloLeaderActive'
    )
  })

  it('나가기를 두지 않는다 — 방장 · 멤버 2+(③은 PR ⑤) · 종료됨 · 비멤버', () => {
    expect(
      leaveVariant(challenge({ myRole: 'LEADER', status: 'ACTIVE', currentMembers: 2 }))
    ).toBeNull()
    expect(leaveVariant(challenge({ myRole: 'MEMBER', status: 'ENDED' }))).toBeNull()
    expect(leaveVariant(challenge({ myRole: null, status: 'WAITING' }))).toBeNull()
  })
})

describe('방장 수정 모드 — leaderEditMode', () => {
  it('시작 전 · 혼자 full, 2명 이상 partial, 시작 뒤 locked, 방장이 아니면 null', () => {
    expect(
      leaderEditMode(challenge({ myRole: 'LEADER', status: 'WAITING', currentMembers: 1 }))
    ).toBe('full')
    expect(
      leaderEditMode(challenge({ myRole: 'LEADER', status: 'WAITING', currentMembers: 2 }))
    ).toBe('partial')
    expect(leaderEditMode(challenge({ myRole: 'LEADER', status: 'ACTIVE' }))).toBe('locked')
    expect(leaderEditMode(challenge({ myRole: 'LEADER', status: 'ENDED' }))).toBe('locked')
    expect(leaderEditMode(challenge({ myRole: 'MEMBER', status: 'WAITING' }))).toBeNull()
  })
})
