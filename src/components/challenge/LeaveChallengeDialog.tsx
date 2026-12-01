import Dialog from '@/components/common/Dialog'
import dialogStyles from '@/components/common/Dialog.module.css'
import shared from '@/components/routine/routine.module.css'
import { useLeaveChallenge, useMyChallengeRank } from '@/hooks/useChallenges'
import type { ChallengeDetail } from '@/types/challenge'
import type { LeaveVariant } from '@/utils/challenge'
import { cn } from '@/utils/cn'
import { leaveErrorMessage } from './challengeErrors'
import styles from './challenge.module.css'

interface LeaveChallengeDialogProps {
  challenge: ChallengeDetail
  variant: LeaveVariant
  onClose: () => void
  onLeft: () => void
}

/** 시작 전 · 방장 혼자는 한 문장으로 충분하다 — 겁줄 필요가 없거나, 무엇이 사라지는지가 전부다 */
const ONE_LINE: Record<Exclude<LeaveVariant, 'activeMember'>, string> = {
  waitingMember: '지금 나가면 다시 참여할 수 있어요. 시작 전까지는 언제든 돌아올 수 있습니다.',
  soloLeaderWaiting: '나가면 이 챌린지가 삭제됩니다. 아직 아무도 참여하지 않았어요.',
  soloLeaderActive: '나가면 챌린지가 종료됩니다.',
}

/**
 * 진행 중인 챌린지에서 나가면 다시 못 들어온다 — 재참여 불가 문구가 유일한 보호 장치다.
 * 인증 횟수는 랭킹의 내 줄(`acceptedCount`)에서 온다. 아직 못 받았으면 횟수 없이 적는다
 */
const ActiveMemberBody = ({ challenge }: { challenge: ChallengeDetail }) => {
  const { data } = useMyChallengeRank(challenge.challengeId, true)
  const count = data?.myRanking?.acceptedCount

  return (
    <>
      <div className={cn(styles.joinNote, styles.joinWarn)}>
        <span aria-hidden="true">⚠️</span>
        <p>진행 중인 챌린지는 다시 참여할 수 없습니다.</p>
      </div>
      <ul className={styles.joinList}>
        <li className={styles.joinItem}>
          <span aria-hidden="true">🔥</span>
          <b className={styles.num}>{count === undefined ? '인증 기록' : `인증 ${count}회`}</b>
          <span className={styles.joinItemSub}>기록은 남지만 랭킹에서 빠집니다</span>
        </li>
        <li className={styles.joinItem}>
          <span aria-hidden="true">📋</span>
          <b>{challenge.routineTitle}</b>
          <span className={styles.joinItemSub}>오늘 할 일에서 사라집니다</span>
        </li>
      </ul>
    </>
  )
}

/** 탈퇴 확인 — 문구는 상태 × 역할 × 남은 멤버 수로 갈린다(`leaveVariant`). 방장 · 멤버 2+의 승계 선택(③)은 PR ⑤ */
const LeaveChallengeDialog = ({
  challenge,
  variant,
  onClose,
  onLeft,
}: LeaveChallengeDialogProps) => {
  const { mutate, isPending, error } = useLeaveChallenge(challenge.challengeId)

  return (
    <Dialog
      title="정말 나가시겠어요?"
      onClose={onClose}
      isPending={isPending}
      closeOnBackdrop
      error={error && leaveErrorMessage(error)}
      actions={
        <>
          <button
            type="button"
            className={cn(shared.btn, shared.btnOutline, shared.btnSm)}
            onClick={onClose}
            disabled={isPending}
            // 되돌릴 수 없는 행동이다 — Enter 한 번에 나가지 않게 [취소]에 포커스
            autoFocus
          >
            취소
          </button>
          <button
            type="button"
            className={cn(shared.btn, shared.btnDanger, shared.btnSm)}
            onClick={() => mutate(undefined, { onSuccess: onLeft })}
            disabled={isPending}
          >
            {isPending ? '나가는 중...' : '나가기'}
          </button>
        </>
      }
    >
      {variant === 'activeMember' ? (
        <ActiveMemberBody challenge={challenge} />
      ) : (
        <p className={dialogStyles.description}>{ONE_LINE[variant]}</p>
      )}
    </Dialog>
  )
}

export default LeaveChallengeDialog
