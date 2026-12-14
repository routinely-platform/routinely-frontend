import { apiClient } from './client'
import { unwrapApiResponse } from './response'
import type { ApiResponse } from '@/types/api'
import type {
  ChallengeDetail,
  ChallengePage,
  ChallengeRanking,
  ChallengeRole,
  ChallengeStatus,
  ChallengeSummary,
  MyChallengeFilter,
  RankEntry,
} from '@/types/challenge'
import type { ScheduleType, Weekday } from '@/types/routine'

// ─── 응답 정규화 ────────────────────────────────────────────────────────

/** 서버가 null을 생략하거나 그대로 보낼 수 있는 필드는 선택으로 받는다 */
interface RawChallengeSummary {
  challengeId: number
  title: string
  description?: string | null
  categoryCode: string
  imageUrl?: string | null
  status: ChallengeStatus
  startedAt: string
  endedAt: string
  currentMembers: number
  maxMembers: number
  routineTitle: string
  scheduleType: ScheduleType
  daysOfWeek?: Weekday[] | null
  targetCount?: number | null
  myRole?: ChallengeRole | null
}

interface RawChallengeDetail extends RawChallengeSummary {
  creatorUserId?: number | null
  // isPublic · inviteCode도 오지만 MVP는 공개만 있고 초대가 v2라 화면에서 쓰지 않는다
}

interface RawChallengePage {
  content?: RawChallengeSummary[] | null
  page: number
  size: number
  totalElements: number
  totalPages: number
}

interface RawRankEntry {
  rank: number
  userId: number
  acceptedCount: number
  // record의 boolean isMe — routine의 isActive와 같은 이유로 "me"로 나가도 받는다
  isMe?: boolean
  me?: boolean
}

interface RawChallengeRanking {
  rankings?: RawRankEntry[] | null
  myRanking?: RawRankEntry | null
  totalMembers: number
}

export function normalizeChallengeSummary(raw: RawChallengeSummary): ChallengeSummary {
  return {
    challengeId: raw.challengeId,
    title: raw.title,
    description: raw.description ?? '',
    categoryCode: raw.categoryCode,
    // 빈 문자열도 "이미지 없음"이다 — <img src="">는 깨진 그림이 된다
    imageUrl: raw.imageUrl || null,
    status: raw.status,
    startedAt: raw.startedAt,
    endedAt: raw.endedAt,
    currentMembers: raw.currentMembers,
    maxMembers: raw.maxMembers,
    routineTitle: raw.routineTitle,
    scheduleType: raw.scheduleType,
    daysOfWeek: raw.daysOfWeek ?? null,
    targetCount: raw.targetCount ?? null,
    myRole: raw.myRole ?? null,
  }
}

export function normalizeChallengeDetail(raw: RawChallengeDetail): ChallengeDetail {
  return { ...normalizeChallengeSummary(raw), creatorUserId: raw.creatorUserId ?? null }
}

export function normalizeChallengePage(raw: RawChallengePage): ChallengePage {
  return {
    content: (raw.content ?? []).map(normalizeChallengeSummary),
    page: raw.page,
    size: raw.size,
    totalElements: raw.totalElements,
    totalPages: raw.totalPages,
  }
}

const normalizeRankEntry = (raw: RawRankEntry): RankEntry => ({
  rank: raw.rank,
  userId: raw.userId,
  acceptedCount: raw.acceptedCount,
  isMe: raw.isMe ?? raw.me ?? false,
})

export function normalizeChallengeRanking(raw: RawChallengeRanking): ChallengeRanking {
  return {
    rankings: (raw.rankings ?? []).map(normalizeRankEntry),
    myRanking: raw.myRanking ? normalizeRankEntry(raw.myRanking) : null,
    totalMembers: raw.totalMembers,
  }
}

// ─── 목록 ──────────────────────────────────────────────────────────────

interface PageParams {
  /** 0부터 */
  page: number
  size: number
}

/**
 * 둘러보기 — 서버가 공개 · `WAITING` · 내가 참여(또는 강퇴)하지 않은 챌린지만 준다.
 * 정원이 찬 챌린지는 빼지 않는다. 검색 · 카테고리 · 정렬 UI는 v2(#54)라 보내지 않는다 — 정렬은 서버 기본(`LATEST`)
 */
export async function getPublicChallenges({ page, size }: PageParams): Promise<ChallengePage> {
  const res = await apiClient.get<ApiResponse<RawChallengePage>>('/challenges', {
    params: { page, size },
  })
  return normalizeChallengePage(unwrapApiResponse(res.data, '챌린지 목록을 불러오지 못했습니다.'))
}

/**
 * 진행 중 · 종료 필터 → 서버 쿼리 (WORKPLAN 선택지 4-A).
 * 서버의 `status`는 값 하나만 받아 "시작 전 + 진행 중"을 표현할 수 없다. 대신 `END_IMMINENT` 정렬이
 * `ENDED`를 서버에서 빼 준다 — 호출 한 번에 페이지 계산이 서버 기준으로 맞는다
 */
export function myChallengeQuery(filter: MyChallengeFilter): Record<string, string> {
  return filter === 'ended' ? { status: 'ENDED' } : { sort: 'END_IMMINENT' }
}

export async function getMyChallenges(
  filter: MyChallengeFilter,
  { page, size }: PageParams
): Promise<ChallengePage> {
  const res = await apiClient.get<ApiResponse<RawChallengePage>>('/challenges/me', {
    params: { ...myChallengeQuery(filter), page, size },
  })
  return normalizeChallengePage(
    unwrapApiResponse(res.data, '참여 중인 챌린지를 불러오지 못했습니다.')
  )
}

// ─── 만들기 ────────────────────────────────────────────────────────────

/** POST /challenges — 서버 `CreateChallengeRequest`. 선호 시각은 받지 않는다(알림 시각은 멤버 각자) */
export interface CreateChallengeRequest {
  title: string
  description: string | null
  /** MVP는 공개만 — false면 400 */
  isPublic: true
  maxMembers: number
  categoryCode: string
  /** YYYY-MM-DD */
  startedAt: string
  endedAt: string
  routineTitle: string
  scheduleType: ScheduleType
  daysOfWeek: Weekday[] | null
  targetCount: number | null
}

/** 응답(`ChallengeResponse`)은 상세와 같은 모양이다 — 만든 사람이 방장이라 `myRole: LEADER` */
export async function createChallenge(body: CreateChallengeRequest): Promise<ChallengeDetail> {
  const res = await apiClient.post<ApiResponse<RawChallengeDetail>>('/challenges', body)
  return normalizeChallengeDetail(unwrapApiResponse(res.data, '챌린지를 만들지 못했습니다.'))
}

// ─── 방장 수정 ─────────────────────────────────────────────────────────

/**
 * PATCH /challenges/{id} — 보낸 필드만 바뀐다. 하나도 없으면 400.
 * 시작 전 · 방장만. 멤버가 2명 이상이면 이름 · 루틴 이름 · 기간은 400, 정원은 늘리기만 된다.
 * 카테고리 · 반복 주기는 요청에 필드가 없다(언제나 변경 불가)
 */
export interface UpdateChallengeRequest {
  title?: string
  /** 비우려면 "" */
  description?: string
  maxMembers?: number
  /** YYYY-MM-DD */
  startedAt?: string
  endedAt?: string
  routineTitle?: string
}

export async function updateChallenge(
  challengeId: number,
  body: UpdateChallengeRequest
): Promise<ChallengeDetail> {
  const res = await apiClient.patch<ApiResponse<RawChallengeDetail>>(
    `/challenges/${challengeId}`,
    body
  )
  return normalizeChallengeDetail(unwrapApiResponse(res.data, '챌린지를 수정하지 못했습니다.'))
}

// ─── 상세 ──────────────────────────────────────────────────────────────

/** 활성 멤버만 — 아니면 403 `NOT_CHALLENGE_MEMBER`, 없으면 404 `CHALLENGE_NOT_FOUND` */
export async function getChallengeDetail(challengeId: number): Promise<ChallengeDetail> {
  const res = await apiClient.get<ApiResponse<RawChallengeDetail>>(`/challenges/${challengeId}`)
  return normalizeChallengeDetail(unwrapApiResponse(res.data, '챌린지를 불러오지 못했습니다.'))
}

// ─── 랭킹 · 참여 ────────────────────────────────────────────────────────

/** `limit`은 1~200(0은 400). `myRanking`은 limit과 무관하게 온다 */
export async function getChallengeRanking(
  challengeId: number,
  limit: number
): Promise<ChallengeRanking> {
  const res = await apiClient.get<ApiResponse<RawChallengeRanking>>(
    `/challenges/${challengeId}/ranking`,
    { params: { limit } }
  )
  return normalizeChallengeRanking(unwrapApiResponse(res.data, '랭킹을 불러오지 못했습니다.'))
}

/** 참여 — 본문 없음. 응답(멤버 정보)은 화면에서 쓰지 않는다 */
export async function joinChallenge(challengeId: number): Promise<void> {
  const res = await apiClient.post<ApiResponse<unknown>>(`/challenges/${challengeId}/members`)
  unwrapApiResponse(res.data, '챌린지에 참여하지 못했습니다.')
}

/**
 * 탈퇴 — 본문 없음(승계 지목 `newLeaderUserId`는 BE #159 뒤 PR ⑤).
 * 방장이면 서버가 가장 먼저 참여한 멤버에게 넘기고, 혼자면 챌린지를 끝낸다
 */
export async function leaveChallenge(challengeId: number): Promise<void> {
  const res = await apiClient.post<ApiResponse<unknown>>(
    `/challenges/${challengeId}/members/me/leave`
  )
  // 성공 응답의 data가 null이다 — unwrapApiResponse는 data가 없으면 실패로 보므로 success만 본다
  if (!res.data.success) throw new Error(res.data.message || '챌린지에서 나가지 못했습니다.')
}
