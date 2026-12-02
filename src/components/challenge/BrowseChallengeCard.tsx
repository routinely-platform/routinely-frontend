import { Link } from 'react-router-dom'
import shared from '@/components/routine/routine.module.css'
import type { ChallengeSummary } from '@/types/challenge'
import type { Category } from '@/types/routine'
import { formatShortDate } from '@/utils/calendar'
import {
  browseAction,
  CHALLENGE_TITLE_ATTR,
  challengeTotalDays,
  seatsLeft,
} from '@/utils/challenge'
import { cn } from '@/utils/cn'
import { scheduleLabel } from '@/utils/routine'
import ChallengeCover from './ChallengeCover'
import styles from './challenge.module.css'

interface BrowseChallengeCardProps {
  challenge: ChallengeSummary
  category: Category | undefined
  today: string
  onJoin: (challenge: ChallengeSummary) => void
}

/**
 * 둘러보기 카드 — "들어갈까?"에 답한다: 무엇을(루틴 · 주기) · 언제부터 언제까지 · 자리가 있나.
 * 방장 닉네임은 목록 응답에 없어 자리를 만들지 않는다(WORKPLAN 하위 결정 a). 내 순위 · 진행은 아직 없다
 */
const BrowseChallengeCard = ({ challenge, category, today, onJoin }: BrowseChallengeCardProps) => {
  const action = browseAction(challenge)
  const left = seatsLeft(challenge)
  const detailPath = `/challenges/${challenge.challengeId}`

  return (
    <article className={cn(shared.card, styles.card)}>
      <ChallengeCover
        imageUrl={challenge.imageUrl}
        status={challenge.status}
        category={category}
        categoryCode={challenge.categoryCode}
        showCategory
      />
      <div className={styles.body}>
        <div>
          <h3 className={styles.title}>
            <Link
              to={detailPath}
              className={styles.titleLink}
              {...{ [CHALLENGE_TITLE_ATTR]: challenge.challengeId }}
            >
              {challenge.title}
            </Link>
          </h3>
          {/* 처음 보는 챌린지라 설명이 결정 재료다 — 두 줄 */}
          {challenge.description && (
            <p className={cn(styles.description, styles.clamp2)}>{challenge.description}</p>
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
              📅
            </span>
            {/* 시작일만 있으면 "얼마나 오래"를 모른다 — 일수까지 */}
            <span>
              {formatShortDate(challenge.startedAt, today)} ~{' '}
              {formatShortDate(challenge.endedAt, today)}{' '}
              <span className={styles.num}>({challengeTotalDays(challenge)}일)</span>
            </span>
          </li>
          <li className={styles.row}>
            <span className={styles.rowIcon} aria-hidden="true">
              👥
            </span>
            {/* 남은 수를 직접 쓴다 — 뺄셈을 시키지 않는다 */}
            <span className={styles.num}>
              {challenge.currentMembers}/{challenge.maxMembers}명
              {left > 0 && (
                <>
                  {' · '}
                  <b className={styles.strong}>{left}자리</b> 남음
                </>
              )}
            </span>
          </li>
        </ul>

        <span className={styles.grow} />
        <div className={styles.actions}>
          {action === 'join' && (
            <button
              type="button"
              className={cn(shared.btn, shared.btnPrimary, shared.btnSm)}
              onClick={() => onJoin(challenge)}
            >
              참여하기
            </button>
          )}
          {action === 'full' && (
            <button type="button" className={cn(shared.btn, shared.btnSm, styles.btnOff)} disabled>
              정원이 찼어요
            </button>
          )}
          {action === 'joined' && <span className={styles.doneText}>✓ 참여함</span>}
          <Link to={detailPath} className={cn(shared.btn, shared.btnOutline, shared.btnSm)}>
            상세 보기
          </Link>
        </div>
      </div>
    </article>
  )
}

export default BrowseChallengeCard
