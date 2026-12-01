import shared from '@/components/routine/routine.module.css'
import type { TodayAction } from '@/utils/challenge'
import { cn } from '@/utils/cn'
import styles from './challenge.module.css'

interface TodayVerifyProps {
  action: TodayAction
  onVerify: () => void
}

/**
 * 오늘 인증 자리 — 목록 카드와 상세의 루틴 블록이 같은 컴포넌트를 쓴다.
 * 액션만 알약(코랄)이고, 상태는 조용한 초록 글자다 — 같은 모양이면 무엇이 버튼인지 구분되지 않는다
 */
const TodayVerify = ({ action, onVerify }: TodayVerifyProps) => {
  if (action === 'verify') {
    return (
      <button
        type="button"
        className={cn(shared.btn, shared.btnPrimary, shared.btnSm)}
        onClick={onVerify}
      >
        오늘 인증하기
      </button>
    )
  }
  if (action === 'done') return <span className={styles.doneText}>✓ 오늘 인증함</span>
  return null
}

export default TodayVerify
