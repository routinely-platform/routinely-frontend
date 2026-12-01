import { Link } from 'react-router-dom'
import shared from '@/components/routine/routine.module.css'
import { useMyChallengeRank } from '@/hooks/useChallenges'
import { useTodayVerification } from '@/hooks/useTodayVerification'
import type { ChallengeSummary } from '@/types/challenge'
import type { Category, Routine } from '@/types/routine'
import { CHALLENGE_DETAIL_ATTR, challengeProgress } from '@/utils/challenge'
import { cn } from '@/utils/cn'
import { scheduleLabel } from '@/utils/routine'
import ChallengeCover from './ChallengeCover'
import ChallengeProgressText from './ChallengeProgressText'
import TodayVerify from './TodayVerify'
import styles from './challenge.module.css'

interface MyChallengeCardProps {
  challenge: ChallengeSummary
  category: Category | undefined
  today: string
  /** 이 챌린지의 내 루틴 — 시작 이벤트가 처리되기 전(시작 전 · 시작 직후)에는 없다 */
  routine: Routine | undefined
  /** 이 루틴을 방금 인증한 시각 — 다시 받기 전이면 버튼을 감춘다 */
  savedAt: number | undefined
  onVerify: (routine: Routine, challengeId: number) => void
}

const detailPath = (challengeId: number) => `/challenges/${challengeId}`

const DetailLink = ({ challengeId, short }: { challengeId: number; short: boolean }) => (
  <Link
    to={detailPath(challengeId)}
    className={cn(shared.btn, shared.btnOutline, shared.btnSm)}
    {...{ [CHALLENGE_DETAIL_ATTR]: challengeId }}
  >
    {short ? '자세히' : '자세히 보기'}
  </Link>
)

interface TodayActionsProps {
  challenge: ChallengeSummary
  routine: Routine
  today: string
  savedAt: number | undefined
  onVerify: MyChallengeCardProps['onVerify']
}

/** 오늘 인증 자리 — 진행 중이고 내 루틴이 있을 때만 그린다(훅을 조건부로 부르지 않으려고 따로 뺐다) */
const TodayActions = ({ challenge, routine, today, savedAt, onVerify }: TodayActionsProps) => {
  const action = useTodayVerification(challenge, routine, today, savedAt)

  return (
    <div className={styles.actions}>
      <TodayVerify action={action} onVerify={() => onVerify(routine, challenge.challengeId)} />
      <DetailLink challengeId={challenge.challengeId} short={action !== 'none'} />
    </div>
  )
}

/**
 * 순위 — 시작 전에는 모두 0회라 의미가 없어 묻지 않는다.
 * 달성률은 서버에 없어 그리지 않는다(WORKPLAN 하위 결정 b). 못 받으면 줄을 비운다 — 카드는 그대로 쓸 수 있다
 */
const RankRow = ({ challengeId }: { challengeId: number }) => {
  const { data } = useMyChallengeRank(challengeId, true)
  const mine = data?.myRanking
  if (!data || !mine) return null

  return (
    <li className={styles.row}>
      <span className={styles.rowIcon} aria-hidden="true">
        🏅
      </span>
      <span className={styles.num}>
        {data.totalMembers}명 중 <b className={styles.rank}>{mine.rank}위</b>
      </span>
    </li>
  )
}

/**
 * 내 챌린지 카드 — "나 지금 어떤가?"에 답한다: 오늘 했나 · 며칠 남았나 · 몇 위인가.
 * 참여 결정용 정보(남은 자리 · 정원)는 이미 끝난 결정이라 뺐다
 */
const MyChallengeCard = ({
  challenge,
  category,
  today,
  routine,
  savedAt,
  onVerify,
}: MyChallengeCardProps) => {
  const active = challenge.status === 'ACTIVE'
  const progress = active ? challengeProgress(challenge, today) : null

  return (
    <article className={cn(shared.card, styles.card, challenge.status === 'ENDED' && styles.ended)}>
      <ChallengeCover
        imageUrl={challenge.imageUrl}
        status={challenge.status}
        category={category}
        categoryCode={challenge.categoryCode}
        showCategory={false}
      />
      <div className={styles.body}>
        <div>
          <h3 className={styles.title}>
            <Link to={detailPath(challenge.challengeId)} className={styles.titleLink}>
              {challenge.title}
            </Link>
          </h3>
          {/* 이미 아는 챌린지라 한 줄 */}
          {challenge.description && (
            <p className={cn(styles.description, styles.clamp1)}>{challenge.description}</p>
          )}
        </div>

        <ul className={styles.rows}>
          <li className={styles.row}>
            <span className={styles.rowIcon} aria-hidden="true">
              🎯
            </span>
            <span>
              <b className={styles.strong}>{challenge.routineTitle}</b> · {scheduleLabel(challenge)}
            </span>
          </li>
          <li className={styles.row}>
            <span className={styles.rowIcon} aria-hidden="true">
              🏁
            </span>
            <ChallengeProgressText challenge={challenge} today={today} />
          </li>
          {challenge.status !== 'WAITING' && <RankRow challengeId={challenge.challengeId} />}
        </ul>

        {progress && (
          <div
            className={styles.bar}
            role="progressbar"
            aria-label="기간 진행"
            aria-valuemin={0}
            aria-valuemax={progress.total}
            aria-valuenow={progress.day}
          >
            <div
              className={styles.barFill}
              style={{ width: `${Math.round((progress.day / progress.total) * 100)}%` }}
            />
          </div>
        )}

        <span className={styles.grow} />
        {active && routine ? (
          <TodayActions
            challenge={challenge}
            routine={routine}
            today={today}
            savedAt={savedAt}
            onVerify={onVerify}
          />
        ) : (
          <div className={styles.actions}>
            <DetailLink challengeId={challenge.challengeId} short={false} />
          </div>
        )}
      </div>
    </article>
  )
}

export default MyChallengeCard
