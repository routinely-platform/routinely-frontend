import type { ChallengeSummary } from '@/types/challenge'
import type { Execution } from '@/types/execution'
import type { Routine } from '@/types/routine'
import { canCompleteDate } from './calendarCell'
import { daysBetween } from './routine'

/** 카드의 상세 링크에 붙는 속성 — 대화상자를 닫은 뒤 누른 버튼이 사라졌으면 페이지가 이것으로 포커스를 옮긴다 */
export const CHALLENGE_DETAIL_ATTR = 'data-challenge-detail'

/** 둘러보기 카드의 제목 링크 — 참여해서 카드가 사라지면 같은 자리의 다음 카드로 포커스를 옮긴다 */
export const CHALLENGE_TITLE_ATTR = 'data-challenge-title'

type Period = Pick<ChallengeSummary, 'startedAt' | 'endedAt'>

/** 기간 일수 — 양 끝 포함 (9월 1일 ~ 9월 21일 = 21일) */
export const challengeTotalDays = ({ startedAt, endedAt }: Period) =>
  daysBetween(startedAt, endedAt) + 1

/**
 * 진행 중 챌린지의 몇 일차 · D-day. 상태 전이는 서버 스케줄러가 하므로 날짜와 상태가 잠깐 어긋날 수 있다 —
 * 일차는 1 ~ 전체 일수, D-day는 0 이상으로 자른다(“0일차” · “D--1”이 보이지 않게)
 */
export function challengeProgress(period: Period, today: string) {
  const total = challengeTotalDays(period)
  const day = Math.min(Math.max(daysBetween(period.startedAt, today) + 1, 1), total)
  const dDay = Math.max(daysBetween(today, period.endedAt), 0)
  return { day, total, dDay }
}

/** 시작까지 남은 날 — 오늘 시작이면 0 */
export const daysUntilStart = ({ startedAt }: Period, today: string) =>
  Math.max(daysBetween(today, startedAt), 0)

export const seatsLeft = ({ currentMembers, maxMembers }: ChallengeSummary) =>
  Math.max(maxMembers - currentMembers, 0)

// ─── 카드 분기 ─────────────────────────────────────────────────────────

/**
 * 둘러보기 카드의 액션.
 * `joined`는 서버가 참여한 챌린지를 목록에서 빼므로 평소엔 오지 않는다 — 응답에 `myRole`이 실려 오면 그때만 쓴다
 */
export type BrowseAction = 'join' | 'full' | 'joined'

export function browseAction(challenge: ChallengeSummary): BrowseAction {
  if (challenge.myRole !== null) return 'joined'
  if (seatsLeft(challenge) === 0) return 'full'
  return 'join'
}

/**
 * 내 챌린지 카드의 오늘 인증 자리 (WORKPLAN 하위 결정 c — 루틴 목록 + 오늘 실행 기록으로 조립).
 * - `verify` — 코랄 알약 `오늘 인증하기`
 * - `done` — 조용한 초록 글자 `✓ 오늘 인증함`
 * - `none` — 자리를 비운다: 진행 중이 아님 · 내 루틴이 아직 없음(시작 이벤트 전) · 오늘 행이 없음(쉬는 요일) ·
 *   인증할 수 없는 날 · 방금 인증했는데 다시 받지 못함(`stale` — 낡은 버튼으로 다시 보내지 않게)
 */
export type TodayAction = 'verify' | 'done' | 'none'

export function todayAction(
  challenge: Pick<ChallengeSummary, 'status'>,
  routine: Routine | undefined,
  todayExecution: Execution | undefined,
  stale: boolean
): TodayAction {
  if (challenge.status !== 'ACTIVE' || !routine || !todayExecution || stale) return 'none'
  if (todayExecution.status === 'COMPLETED') return 'done'
  return canCompleteDate(routine, todayExecution) ? 'verify' : 'none'
}

/** 챌린지 id → 내 챌린지 루틴. 같은 챌린지에 루틴이 여럿이면(탈퇴 후 재참여 등) 진행 중인 것을 고른다 */
export function routinesByChallenge(routines: Routine[]): Map<number, Routine> {
  const map = new Map<number, Routine>()
  for (const routine of routines) {
    if (routine.challengeId === null) continue
    const existing = map.get(routine.challengeId)
    if (!existing || (!existing.isActive && routine.isActive)) map.set(routine.challengeId, routine)
  }
  return map
}

// ─── 상세 — 액션 · 탈퇴 분기 ───────────────────────────────────────────

type Membership = Pick<ChallengeSummary, 'status' | 'myRole' | 'currentMembers' | 'maxMembers'>

/**
 * 상세의 액션 슬롯 — 채팅이 v2라 지금은 비멤버의 참여뿐이다. 없으면 슬롯을 그리지 않는다.
 * 비멤버 분기는 서버가 비멤버에게 상세를 열면 동작한다(지금은 403 — WORKPLAN P2-2)
 */
export type DetailAction = 'join' | 'full' | 'none'

export function detailAction(challenge: Membership): DetailAction {
  if (challenge.myRole !== null || challenge.status !== 'WAITING') return 'none'
  return challenge.currentMembers >= challenge.maxMembers ? 'full' : 'join'
}

/**
 * 탈퇴 확인창의 문구 — 상태 × 역할 × 남은 멤버 수 (이슈 #15 탈퇴 ①②④).
 * null이면 [챌린지 나가기]를 두지 않는다:
 * - 멤버가 아님
 * - 종료됨 — 이슈에 문구가 없고 나가도 바뀌는 것이 없다 (P2-4)
 * - 방장 · 멤버 2명 이상 — 승계 대상 선택(③)은 PR ⑤ (P2-3)
 */
export type LeaveVariant =
  | 'activeMember'
  | 'waitingMember'
  | 'soloLeaderWaiting'
  | 'soloLeaderActive'

export function leaveVariant(challenge: Membership): LeaveVariant | null {
  if (challenge.myRole === null || challenge.status === 'ENDED') return null
  const waiting = challenge.status === 'WAITING'
  if (challenge.myRole === 'MEMBER') return waiting ? 'waitingMember' : 'activeMember'
  if (challenge.currentMembers > 1) return null
  return waiting ? 'soloLeaderWaiting' : 'soloLeaderActive'
}

// ─── 방장 수정 — 상태 × 멤버 수 (이슈 #15 방장 수정 표) ──────────────────

/**
 * - `full` — 시작 전 · 방장 혼자: 이름 · 설명 · 정원 · 기간 · 루틴 이름
 * - `partial` — 시작 전 · 멤버 2명 이상: 설명 · 정원 늘리기만
 * - `locked` — 시작 뒤(진행 중 · 종료): 아무것도 못 바꾼다
 * - null — 방장이 아니다(카드를 그리지 않는다)
 * 카테고리 · 반복 주기 · 요일 · 목표 횟수는 언제나 바꿀 수 없다(서버 요청에 필드가 없다)
 */
export type LeaderEditMode = 'full' | 'partial' | 'locked'

export function leaderEditMode(
  challenge: Pick<ChallengeSummary, 'status' | 'myRole' | 'currentMembers'>
): LeaderEditMode | null {
  if (challenge.myRole !== 'LEADER') return null
  if (challenge.status !== 'WAITING') return 'locked'
  return challenge.currentMembers > 1 ? 'partial' : 'full'
}
