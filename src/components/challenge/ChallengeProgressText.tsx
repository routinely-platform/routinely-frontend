import type { ChallengeSummary } from '@/types/challenge'
import { formatShortDate } from '@/utils/calendar'
import { challengeProgress, daysUntilStart } from '@/utils/challenge'
import styles from './challenge.module.css'

interface ChallengeProgressTextProps {
  challenge: Pick<ChallengeSummary, 'status' | 'startedAt' | 'endedAt'>
  today: string
}

/**
 * 진행 · 끝 — 목록 카드와 상세가 같은 문구를 쓴다.
 * 진행 중이면 일차와 D-day, 시작 전이면 남은 날, 종료면 기간과 일수
 */
const ChallengeProgressText = ({ challenge, today }: ChallengeProgressTextProps) => {
  if (challenge.status === 'ACTIVE') {
    const { day, total, dDay } = challengeProgress(challenge, today)
    return (
      <span className={styles.num}>
        <b className={styles.strong}>{day}일차</b> / {total}일 · <b>D-{dDay}</b>
      </span>
    )
  }
  if (challenge.status === 'WAITING') {
    const days = daysUntilStart(challenge, today)
    return <span className={styles.num}>{days === 0 ? '오늘 시작' : `${days}일 뒤 시작`}</span>
  }
  return (
    <span className={styles.num}>
      {formatShortDate(challenge.startedAt, today)} ~ {formatShortDate(challenge.endedAt, today)} ·{' '}
      <b className={styles.strong}>{challengeProgress(challenge, today).total}일 완주</b>
    </span>
  )
}

export default ChallengeProgressText
