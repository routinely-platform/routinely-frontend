import type { ChallengeSummary } from '@/types/challenge'
import type { Routine } from '@/types/routine'
import { monthOf } from '@/utils/calendar'
import { todayAction, type TodayAction } from '@/utils/challenge'
import { isStaleSince, useMonthExecutions } from './useExecutions'

/**
 * 챌린지의 오늘 인증 상태 — 목록 카드와 상세의 루틴 블록이 같은 판정을 쓴다(같은 행동에 라벨이 둘이면 안 된다).
 * 오늘 행은 이번 달 조회에서 찾는다 — 루틴 상세의 달력 · "오늘 인증하기"와 같은 캐시다.
 * `routine`이 있을 때만 부른다(훅을 조건부로 부르지 않게 부르는 쪽이 컴포넌트를 나눈다)
 */
export function useTodayVerification(
  challenge: Pick<ChallengeSummary, 'status'>,
  routine: Routine,
  today: string,
  savedAt: number | undefined
): TodayAction {
  const query = useMonthExecutions(routine.routineId, monthOf(today))
  const execution = query.data?.find((e) => e.scheduledDate === today)
  return todayAction(challenge, routine, execution, isStaleSince(savedAt, query.dataUpdatedAt))
}
