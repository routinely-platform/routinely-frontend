import type { ScheduleDefinition } from './routine'

/** 서버가 저장하는 상태 — 스케줄러가 시작일 · 종료일에 넘긴다 (WAITING → ACTIVE → ENDED) */
export type ChallengeStatus = 'WAITING' | 'ACTIVE' | 'ENDED'

/** 참여하지 않았으면 null */
export type ChallengeRole = 'LEADER' | 'MEMBER'

/** GET /api/v1/challenges · /challenges/me 항목 (`ChallengeSummaryResponse`) */
export interface ChallengeSummary extends ScheduleDefinition {
  challengeId: number
  title: string
  /** 없으면 빈 문자열 */
  description: string
  categoryCode: string
  imageUrl: string | null
  status: ChallengeStatus
  /** YYYY-MM-DD */
  startedAt: string
  /** YYYY-MM-DD — 챌린지는 언제나 종료일이 있다 */
  endedAt: string
  currentMembers: number
  maxMembers: number
  routineTitle: string
  myRole: ChallengeRole | null
}

/**
 * GET /api/v1/challenges/{id} (`ChallengeDetailResponse`) — 목록 항목에 방장 id가 더해진다.
 * 지금은 활성 멤버만 받을 수 있다(아니면 403). 비멤버에게 열리면 `myRole`이 null로 온다 (WORKPLAN P2-2)
 */
export interface ChallengeDetail extends ChallengeSummary {
  creatorUserId: number | null
}

/** 페이지 응답 — `page`는 0부터 */
export interface ChallengePage {
  content: ChallengeSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

/** 랭킹 한 줄 — 닉네임 · 달성률은 응답에 없다 */
export interface RankEntry {
  rank: number
  userId: number
  acceptedCount: number
  isMe: boolean
}

/** GET /api/v1/challenges/{id}/ranking */
export interface ChallengeRanking {
  rankings: RankEntry[]
  /** 상위 목록에 들었는지와 무관하게 온다. 멤버가 아니면 null */
  myRanking: RankEntry | null
  totalMembers: number
}

/** 내 챌린지 탭의 필터 — 서버 쿼리로 바꾸는 규칙은 `myChallengeQuery` */
export type MyChallengeFilter = 'ongoing' | 'ended'
