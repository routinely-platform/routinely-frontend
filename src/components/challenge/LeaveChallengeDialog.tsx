import { useState } from 'react'
import Dialog from '@/components/common/Dialog'
import dialogStyles from '@/components/common/Dialog.module.css'
import shared from '@/components/routine/routine.module.css'
import {
  LeaveStatusChangedError,
  useLeaveChallenge,
  useMyChallengeRank,
} from '@/hooks/useChallenges'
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
/** 확인창을 연 뒤 상태가 바뀌었을 때 — 바뀐 안내를 읽고 다시 누르게 한다 */
const CHANGED_NOTICE = '챌린지 상태가 바뀌었어요. 바뀐 안내를 확인하고 다시 눌러 주세요.'
const CANNOT_LEAVE_NOTICE = '챌린지 상태가 바뀌어 지금은 나갈 수 없어요.'

const LeaveChallengeDialog = ({
  challenge,
  variant: openedVariant,
  onClose,
  onLeft,
}: LeaveChallengeDialogProps) => {
  // 연 순간의 안내 — 상태가 바뀌면 여기서 바꾼다. 페이지의 상세가 다시 받아져도 이 창은 보여 준 안내를 기준으로 판정한다
  const [variant, setVariant] = useState<LeaveVariant | null>(openedVariant)
  const [notice, setNotice] = useState<string | null>(null)
  const { mutate, isPending, error, reset } = useLeaveChallenge(challenge.challengeId)

  const leave = () => {
    if (!variant) return
    setNotice(null)
    mutate(variant, {
      onSuccess: onLeft,
      onError: (e) => {
        if (!(e instanceof LeaveStatusChangedError)) return
        // 상태 변경은 오류가 아니라 새 안내다 — 오류 줄 대신 안내를 바꾸고 다시 누르게 한다
        reset()
        setVariant(e.next)
        setNotice(e.next ? CHANGED_NOTICE : CANNOT_LEAVE_NOTICE)
      },
    })
  }

  return (
    <Dialog
      title="정말 나가시겠어요?"
      onClose={onClose}
      isPending={isPending}
      closeOnBackdrop
      error={error && !(error instanceof LeaveStatusChangedError) && leaveErrorMessage(error)}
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
            {variant ? '취소' : '닫기'}
          </button>
          {variant && (
            <button
              type="button"
              className={cn(shared.btn, shared.btnDanger, shared.btnSm)}
              onClick={leave}
              disabled={isPending}
            >
              {isPending ? '나가는 중...' : '나가기'}
            </button>
          )}
        </>
      }
    >
      {notice && (
        <p className={cn(styles.joinNote, styles.joinWarn)} role="status">
          <span aria-hidden="true">⚠️</span>
          <span>{notice}</span>
        </p>
      )}
      {variant === 'activeMember' ? (
        <ActiveMemberBody challenge={challenge} />
      ) : variant ? (
        <p className={dialogStyles.description}>{ONE_LINE[variant]}</p>
      ) : null}
    </Dialog>
  )
}

export default LeaveChallengeDialog
