import { Link } from 'react-router-dom'
import ChallengeForm from '@/components/challenge/ChallengeForm'
import shared from '@/components/routine/routine.module.css'
import { cn } from '@/utils/cn'
import styles from './RoutineNewPage.module.css'

/** 챌린지 만들기 `/challenges/new` — 크기는 루틴 만들기와 같다(폼 최대 폭 880px, screens §17-2) */
export default function ChallengeNewPage() {
  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <Link to="/challenges" className={styles.back}>
          ‹ 챌린지
        </Link>
        <h1 className={styles.title}>챌린지 만들기</h1>
        <div className={cn(shared.card, styles.card)}>
          <ChallengeForm />
        </div>
      </div>
    </div>
  )
}
