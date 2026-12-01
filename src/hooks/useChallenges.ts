import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  getChallengeDetail,
  getChallengeRanking,
  getMyChallenges,
  getPublicChallenges,
  joinChallenge,
  leaveChallenge,
} from '@/api/challenge'
import axios from 'axios'
import { getApiErrorPayload } from '@/components/auth/authFormErrors'
import type { ChallengePage, ChallengeSummary, MyChallengeFilter } from '@/types/challenge'
import { MY_ROUTINES_QUERY_KEY } from './useRoutines'

/** 챌린지 쿼리 전부의 접두사 — 참여 · 탈퇴 뒤 이것 하나로 목록 · 랭킹을 다시 받는다 */
export const CHALLENGES_QUERY_KEY = ['challenges'] as const

/** "더 보기" 한 번에 받는 수 — 4열(최대 폭) · 3열 · 2열로 모두 나눠떨어진다 */
export const CHALLENGE_PAGE_SIZE = 12

const nextPageParam = (last: ChallengePage) =>
  last.page + 1 < last.totalPages ? last.page + 1 : undefined

/**
 * 페이지를 이어 붙인다. 오프셋 페이지라 사이에 챌린지가 생기거나 빠지면 경계의 항목이 두 페이지에 걸릴 수 있다 —
 * 같은 id는 처음 것만 남긴다(같은 key가 둘이면 React가 경고하고 카드가 섞인다)
 */
export function flattenChallengePages(pages: ChallengePage[] | undefined): ChallengeSummary[] {
  const seen = new Set<number>()
  const result: ChallengeSummary[] = []
  for (const page of pages ?? []) {
    for (const challenge of page.content) {
      if (seen.has(challenge.challengeId)) continue
      seen.add(challenge.challengeId)
      result.push(challenge)
    }
  }
  return result
}

export function usePublicChallenges() {
  return useInfiniteQuery({
    queryKey: [...CHALLENGES_QUERY_KEY, 'public'],
    queryFn: ({ pageParam }) => getPublicChallenges({ page: pageParam, size: CHALLENGE_PAGE_SIZE }),
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
  })
}

export function useMyChallenges(filter: MyChallengeFilter) {
  return useInfiniteQuery({
    queryKey: [...CHALLENGES_QUERY_KEY, 'mine', filter],
    queryFn: ({ pageParam }) =>
      getMyChallenges(filter, { page: pageParam, size: CHALLENGE_PAGE_SIZE }),
    initialPageParam: 0,
    getNextPageParam: nextPageParam,
  })
}

/** 4xx는 다시 보내도 같은 답이다(403 멤버 아님 · 404 없음) — 네트워크 · 5xx만 한 번 더 */
const retryUnlessClientError = (failureCount: number, error: unknown) => {
  const status = axios.isAxiosError(error) ? error.response?.status : undefined
  if (status !== undefined && status >= 400 && status < 500) return false
  return failureCount < 1
}

export function useChallengeDetail(challengeId: number) {
  return useQuery({
    queryKey: [...CHALLENGES_QUERY_KEY, challengeId, 'detail'],
    queryFn: () => getChallengeDetail(challengeId),
    retry: retryUnlessClientError,
    // 잘못된 id(숫자가 아님 · 0 이하)는 화면이 404로 처리한다 — 요청하지 않는다
    enabled: challengeId > 0,
  })
}

/**
 * 카드의 내 순위 (WORKPLAN 하위 결정 b) — 목록 응답에 순위가 없어 카드마다 랭킹을 부른다.
 * 상위 목록은 쓰지 않아 `limit=1`(0은 서버가 400). `myRanking`은 상위에 들었는지와 무관하게 온다
 */
export function useMyChallengeRank(challengeId: number, enabled: boolean) {
  return useQuery({
    queryKey: [...CHALLENGES_QUERY_KEY, challengeId, 'ranking', 1],
    queryFn: () => getChallengeRanking(challengeId, 1),
    enabled,
  })
}

/** 목록이 낡아서 난 오류 — 다시 받으면 카드가 서버 상태(정원 참 · 시작됨 · 이미 참여)로 돌아온다 */
const STALE_JOIN_CODES = new Set([
  'CHALLENGE_FULL',
  'CHALLENGE_ALREADY_ACTIVE',
  'CHALLENGE_ALREADY_JOINED',
])

export function useJoinChallenge(challengeId: number) {
  const queryClient = useQueryClient()
  const refresh = () => queryClient.invalidateQueries({ queryKey: CHALLENGES_QUERY_KEY })

  return useMutation({
    /**
     * 참여 → 다시 받기를 한 요청처럼 묶는다 — 다시 받기가 끝날 때까지 확인창이 '참여하는 중'으로 남아,
     * 닫힐 때는 카드가 이미 목록에서 빠져 있다(포커스를 옮길 자리를 화면이 알 수 있다).
     * 다시 받기가 실패해도 오류로 바꾸지 않는다 — 참여는 성공했다
     */
    mutationFn: async () => {
      await joinChallenge(challengeId)
      await refresh()
    },
    onError: (error) => {
      const code = getApiErrorPayload(error)?.errorCode
      if (code && STALE_JOIN_CODES.has(code)) void refresh()
    },
  })
}

/**
 * 탈퇴 — 성공하면 화면이 목록으로 떠난다.
 * 챌린지 쿼리는 다시 받지 않고 낡았다고만 표시한다(`refetchType: 'none'`): 지금 보는 상세를 다시 받으면
 * 이미 멤버가 아니라 403이 되어, 목록으로 떠나기 전에 "멤버만 볼 수 있어요"가 잠깐 보인다.
 * 목록은 화면에 다시 붙을 때 낡은 것을 보고 새로 받는다. 챌린지 루틴은 탈퇴 이벤트로 비활성화되므로 루틴 목록도 낡음 처리한다
 */
export function useLeaveChallenge(challengeId: number) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: () => leaveChallenge(challengeId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CHALLENGES_QUERY_KEY, refetchType: 'none' })
      void queryClient.invalidateQueries({ queryKey: MY_ROUTINES_QUERY_KEY, refetchType: 'none' })
    },
  })
}
