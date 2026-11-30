import Dialog from '@/components/common/Dialog'
import { CHALLENGE_BACKFILL_DAYS } from '@/components/execution/ExecutionDialog'
import shared from '@/components/routine/routine.module.css'
import { useJoinChallenge } from '@/hooks/useChallenges'
import type { ChallengeSummary } from '@/types/challenge'
import { formatShortDate } from '@/utils/calendar'
import { challengeTotalDays, daysUntilStart } from '@/utils/challenge'
import { cn } from '@/utils/cn'
import { scheduleLabel } from '@/utils/routine'
import { joinErrorMessage } from './challengeErrors'
import styles from './challenge.module.css'

interface JoinChallengeDialogProps {
  challenge: ChallengeSummary
  today: string
  onClose: () => void
  onJoined: () => void
}

/**
 * 참여 확인 — 둘러보기 카드 · 상세 페이지가 같은 창을 쓴다(screens.md §8-2).
 * 되돌리기 어려워서가 아니라(시작 전이라 그냥 나가면 된다) 챌린지 루틴이 개인 루틴과 할 수 있는 일이 달라서 묻는다.
 * 확인 전에는 아무것도 바뀌지 않는다
 */
const JoinChallengeDialog = ({ challenge, today, onClose, onJoined }: JoinChallengeDialogProps) => {
  const { mutate, isPending, error } = useJoinChallenge(challenge.challengeId)
  const startsIn = daysUntilStart(challenge, today)

  return (
    <Dialog
      title={`‘${challenge.title}’에 참여할까요?`}
      onClose={onClose}
      isPending={isPending}
      // 입력이 없는 확인창이다 — 바깥을 눌러 닫아도 잃을 것이 없다(§17-3 규칙 4)
      closeOnBackdrop
      error={error && joinErrorMessage(error)}
      actions={
        <>
          <button
            type="button"
            className={cn(shared.btn, shared.btnOutline, shared.btnSm)}
            onClick={onClose}
            disabled={isPending}
            // 확인창은 [취소]에 포커스 — Enter 한 번에 참여되지 않게(§17-3 규칙 5)
            autoFocus
          >
            취소
          </button>
          <button
            type="button"
            className={cn(shared.btn, shared.btnPrimary, shared.btnSm)}
            onClick={() => mutate(undefined, { onSuccess: onJoined })}
            disabled={isPending}
          >
            {isPending ? '참여하는 중...' : '참여하기'}
          </button>
        </>
      }
    >
      <p className={styles.joinSub}>
        <span className={styles.num}>
          {challenge.currentMembers}/{challenge.maxMembers}명
        </span>{' '}
        · {startsIn === 0 ? '오늘 시작' : `${startsIn}일 뒤 시작`}
      </p>

      <ul className={styles.joinList}>
        <li className={styles.joinItem}>
          <span aria-hidden="true">🎯</span>
          <b>{challenge.routineTitle}</b>
          {/* 요일 지정이면 "월·수·금"으로 요일을 밝힌다 */}
          <span className={styles.joinItemSub}>
            {scheduleLabel(challenge)} · 멤버 전원이 같은 루틴을 해요
          </span>
        </li>
        <li className={styles.joinItem}>
          <span aria-hidden="true">📅</span>
          <b>
            {formatShortDate(challenge.startedAt, today)} ~{' '}
            {formatShortDate(challenge.endedAt, today)}
          </b>
          <span className={styles.joinItemSub}>
            {challengeTotalDays(challenge)}일 동안 이어져요
          </span>
        </li>
        <li className={styles.joinItem}>
          <span aria-hidden="true">🔁</span>
          <span>시작하면 내 루틴에 자동으로 생겨요</span>
        </li>
      </ul>

      <div className={cn(styles.joinNote, styles.joinWarn)}>
        <span aria-hidden="true">⚠️</span>
        <div>
          <p>챌린지 루틴은 개별로 중단할 수 없어요. 그만두려면 챌린지에서 나가야 해요.</p>
          <p>
            지난 날짜 인증도 {CHALLENGE_BACKFILL_DAYS}일 안에만 채울 수 있어요 — 개인 루틴과 달라요.
          </p>
        </div>
      </div>
      <div className={cn(styles.joinNote, styles.joinOk)}>
        <span aria-hidden="true">✅</span>
        <div>
          <p>시작 전까지는 언제든 나갈 수 있어요.</p>
          <p>다만 시작한 뒤에 나가면 다시 참여할 수 없어요.</p>
        </div>
      </div>
    </Dialog>
  )
}

export default JoinChallengeDialog
