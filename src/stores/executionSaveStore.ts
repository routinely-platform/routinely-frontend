import { create } from 'zustand'

/**
 * 방금 인증을 저장한 루틴 → 저장 시각 (서버 데이터가 아니라 "저장 뒤 아직 다시 받지 못했나"를 가르는 UI 상태).
 * 화면(목록 · 상세)이 떠났다 돌아와도 남아야 한다 — 다시 받기가 실패한 채 돌아오면 캐시에 저장 전 PENDING이 남아
 * 낡은 '오늘 인증하기'가 되살아난다(FE #15 PR ② 리뷰 4). 쿼리마다 `dataUpdatedAt`과 비교하므로 지우지 않아도 된다
 */
interface ExecutionSaveState {
  savedAt: Record<number, number>
  markSaved: (routineId: number, savedAt: number) => void
}

export const useExecutionSaveStore = create<ExecutionSaveState>((set) => ({
  savedAt: {},
  markSaved: (routineId, savedAt) =>
    set((state) => ({ savedAt: { ...state.savedAt, [routineId]: savedAt } })),
}))
