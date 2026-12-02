import { useExecutionSaveStore } from '@/stores/executionSaveStore'
import type { ChallengeSummary } from '@/types/challenge'
import type { Routine } from '@/types/routine'
import { monthOf } from '@/utils/calendar'
import { todayAction, type TodayAction } from '@/utils/challenge'
import { isStaleSince, useMonthExecutions } from './useExecutions'

export interface TodayVerification {
  action: TodayAction
  /**
   * 이 버튼이 가리키는 날짜 — 버튼을 그린 실행 기록의 날짜다. 모달은 클릭 시각이 아니라 이 날짜로 연다:
   * 자정 전에 그려진 버튼을 자정 뒤에 누르면 그 날의 백필로 열린다(수행일이 아닌 날로 열리지 않게 — PR ② 리뷰 5)
   */
  date: string
}

/**
 * 챌린지의 오늘 인증 상태 — 목록 카드와 상세의 루틴 블록이 같은 판정을 쓴다(같은 행동에 라벨이 둘이면 안 된다).
 * 오늘 행은 이번 달 조회에서 찾는다 — 루틴 상세의 달력 · "오늘 인증하기"와 같은 캐시다.
 * 방금 저장했는데 다시 받지 못한 쿼리면 버튼을 감춘다(저장 시각은 화면을 떠나도 남는 전역 UI 상태).
 * `routine`이 있을 때만 부른다(훅을 조건부로 부르지 않게 부르는 쪽이 컴포넌트를 나눈다)
 */
export function useTodayVerification(
  challenge: Pick<ChallengeSummary, 'status'>,
  routine: Routine,
  today: string
): TodayVerification {
  const query = useMonthExecutions(routine.routineId, monthOf(today))
  const savedAt = useExecutionSaveStore((state) => state.savedAt[routine.routineId])
  const execution = query.data?.find((e) => e.scheduledDate === today)
  return {
    action: todayAction(challenge, routine, execution, isStaleSince(savedAt, query.dataUpdatedAt)),
    date: execution?.scheduledDate ?? today,
  }
}
