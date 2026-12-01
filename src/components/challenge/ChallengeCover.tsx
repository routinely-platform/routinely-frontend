import shared from '@/components/routine/routine.module.css'
import type { ChallengeStatus } from '@/types/challenge'
import type { Category } from '@/types/routine'
import { cn } from '@/utils/cn'
import styles from './challenge.module.css'

const CHALLENGE_STATUS_META: Record<ChallengeStatus, { label: string; className: string }> = {
  WAITING: { label: '시작 전', className: styles.badgeWaiting },
  // 진행 중은 살아 있는 상태라 루틴 카드와 같은 코랄 배지(점 포함)
  ACTIVE: { label: '진행 중', className: shared.badgeOngoing },
  ENDED: { label: '종료됨', className: styles.badgeEnded },
}

interface ChallengeCoverProps {
  imageUrl: string | null
  status: ChallengeStatus
  /** 카테고리 목록을 아직 못 받았으면 없다 — 이모지는 기본값, 배지는 코드 */
  category: Category | undefined
  categoryCode: string
  /** 둘러보기만 — 처음 보는 챌린지라 카테고리가 판단 재료다 */
  showCategory: boolean
  /** 상세 머리처럼 크기를 바꿀 때 */
  className?: string
}

/**
 * 대표 이미지가 있으면 커버, 없으면 색면 위에 카테고리 이모지. 두 경우의 높이가 같다.
 * 업로드 · 삭제는 #57 — 여기서는 보여 주기만 한다
 */
const ChallengeCover = ({
  imageUrl,
  status,
  category,
  categoryCode,
  showCategory,
  className,
}: ChallengeCoverProps) => {
  const meta = CHALLENGE_STATUS_META[status]

  return (
    <div className={cn(styles.cover, className)}>
      {imageUrl ? (
        <>
          {/* 장식이다 — 제목이 바로 아래에 있다 */}
          <img className={styles.coverImage} src={imageUrl} alt="" loading="lazy" />
          <span className={styles.scrim} />
        </>
      ) : (
        <span className={styles.coverEmoji} aria-hidden="true">
          {category?.icon ?? '🏆'}
        </span>
      )}
      <div className={styles.coverBadges}>
        <span className={cn(shared.badge, meta.className)}>{meta.label}</span>
        <span className={styles.spacer} />
        {showCategory && (
          <span className={cn(shared.badge, styles.badgeCategory)}>
            {category ? `${category.icon} ${category.name}` : categoryCode}
          </span>
        )}
      </div>
    </div>
  )
}

export default ChallengeCover
