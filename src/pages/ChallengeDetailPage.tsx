import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ChallengeCover from '@/components/challenge/ChallengeCover'
import ChallengeProgressText from '@/components/challenge/ChallengeProgressText'
import JoinChallengeDialog from '@/components/challenge/JoinChallengeDialog'
import LeaveChallengeDialog from '@/components/challenge/LeaveChallengeDialog'
import TodayVerify from '@/components/challenge/TodayVerify'
import cardStyles from '@/components/challenge/challenge.module.css'
import { detailErrorKind } from '@/components/challenge/challengeErrors'
import ExecutionDialog from '@/components/execution/ExecutionDialog'
import shared from '@/components/routine/routine.module.css'
import { useCategoryLookup } from '@/hooks/useCategories'
import { useChallengeDetail } from '@/hooks/useChallenges'
import { useMyRoutines } from '@/hooks/useRoutines'
import { useTodayVerification } from '@/hooks/useTodayVerification'
import type { ChallengeDetail } from '@/types/challenge'
import type { Routine } from '@/types/routine'
import { formatShortDate } from '@/utils/calendar'
import {
  challengeTotalDays,
  detailAction,
  leaveVariant,
  routinesByChallenge,
  seatsLeft,
} from '@/utils/challenge'
import { cn } from '@/utils/cn'
import { scheduleLabel, serverToday } from '@/utils/routine'
import NotFoundPage from './NotFoundPage'
import pageStyles from './RoutinesPage.module.css'
import styles from './ChallengeDetailPage.module.css'

// ─── 상태 화면 ─────────────────────────────────────────────────────────

const LoadingState = () => (
  <div className={pageStyles.state} role="status">
    <div className={pageStyles.spinner} />
    <span className={pageStyles.stateText}>불러오는 중...</span>
  </div>
)

const ErrorState = ({ onRetry }: { onRetry: () => void }) => (
  <div className={cn(shared.card, pageStyles.state)} role="alert">
    <p className={pageStyles.stateText}>챌린지를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.</p>
    <button
      type="button"
      className={cn(shared.btn, shared.btnOutline, shared.btnSm)}
      onClick={onRetry}
    >
      다시 시도
    </button>
  </div>
)

/**
 * 서버가 상세를 활성 멤버에게만 준다(403). 비멤버에게 열리면 이 화면 대신 참여 버튼이 있는 상세가 그려진다 (WORKPLAN P2-2)
 */
const MembersOnlyState = () => (
  <div className={cn(shared.card, pageStyles.empty)}>
    <div className={pageStyles.emptyArt}>🔒</div>
    <h1 className={pageStyles.emptyTitle}>참여한 멤버만 볼 수 있어요</h1>
    <div className={pageStyles.emptyActions}>
      <Link to="/challenges?tab=browse" className={cn(shared.btn, shared.btnPrimary)}>
        둘러보기
      </Link>
    </div>
  </div>
)

// ─── 루틴 블록 ─────────────────────────────────────────────────────────

/** 오늘 인증 자리 — 진행 중이고 내 루틴이 있을 때만 그린다(훅을 조건부로 부르지 않게 나눴다) */
const RoutineToday = ({
  challenge,
  routine,
  today,
  savedAt,
  onVerify,
}: {
  challenge: ChallengeDetail
  routine: Routine
  today: string
  savedAt: number | undefined
  onVerify: () => void
}) => (
  <TodayVerify
    action={useTodayVerification(challenge, routine, today, savedAt)}
    onVerify={onVerify}
  />
)

// ─── 화면 ──────────────────────────────────────────────────────────────

interface VerifyTarget {
  routine: Routine
  /** 연 순간의 오늘 — 열어 둔 채 자정을 넘겨도 날짜가 바뀌지 않는다 */
  date: string
}

const ChallengeDetailView = ({ challenge }: { challenge: ChallengeDetail }) => {
  const navigate = useNavigate()
  const today = serverToday()
  const category = useCategoryLookup()(challenge.categoryCode)
  // 오늘 인증을 조립하는 데 쓴다 — 실패해도 상세는 그대로 보이고 인증 자리만 빈다
  const routine = routinesByChallenge(useMyRoutines().data ?? []).get(challenge.challengeId)
  const action = detailAction(challenge)
  const leave = leaveVariant(challenge)
  const left = seatsLeft(challenge)

  const [joining, setJoining] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [verify, setVerify] = useState<VerifyTarget | null>(null)
  const [savedAt, setSavedAt] = useState<number | undefined>(undefined)

  /**
   * 닫은 뒤 포커스 — 누른 버튼이 사라지면 포커스가 body로 떨어진다. 그때만 제목으로 옮긴다.
   * - 인증: [오늘 인증하기]는 성공 단계에서 이미 사라졌다 — 닫히면 바로 판정한다
   * - 참여: [참여하기]가 사라지는 재렌더가 창이 닫힌 **뒤에** 올 수 있다(닫히는 순간엔 버튼이 남아 그리로 돌아간다).
   *   그래서 참여했으면 액션이 사라질 때까지 기다렸다가 판정한다
   * 닫힌 대화상자의 정리(연 자리로 포커스)가 끝난 뒤에 돈다
   */
  const titleRef = useRef<HTMLHeadingElement>(null)
  const focusTitleIfLost = () => {
    if (document.activeElement && document.activeElement !== document.body) return
    titleRef.current?.focus()
  }
  const verifyOpen = verify !== null
  const wasVerifying = useRef(false)
  useEffect(() => {
    if (verifyOpen) {
      wasVerifying.current = true
      return
    }
    if (!wasVerifying.current) return
    wasVerifying.current = false
    focusTitleIfLost()
  }, [verifyOpen])

  const joinedPending = useRef(false)
  useEffect(() => {
    if (joining || !joinedPending.current || action !== 'none') return
    joinedPending.current = false
    focusTitleIfLost()
  }, [joining, action])

  return (
    <div className={styles.layout}>
      <div className={styles.main}>
        <ChallengeCover
          className={styles.hero}
          imageUrl={challenge.imageUrl}
          status={challenge.status}
          category={category}
          categoryCode={challenge.categoryCode}
          showCategory
        />
        <h1 ref={titleRef} tabIndex={-1} className={styles.title}>
          {challenge.title}
        </h1>
        {challenge.description && <p className={styles.description}>{challenge.description}</p>}
        <ul className={styles.meta}>
          <li>
            📅 {formatShortDate(challenge.startedAt, today)} ~{' '}
            {formatShortDate(challenge.endedAt, today)}{' '}
            <span className={cardStyles.num}>({challengeTotalDays(challenge)}일)</span>
          </li>
          <li>
            🏁 <ChallengeProgressText challenge={challenge} today={today} />
          </li>
          <li className={cardStyles.num}>
            👥 {challenge.currentMembers}/{challenge.maxMembers}명
          </li>
        </ul>

        {/* 시작 전에도 보인다 — 참여를 결정하는 정보다 */}
        <section className={styles.section} aria-labelledby="challenge-routine">
          <h2 id="challenge-routine" className={styles.sectionTitle}>
            이 챌린지의 루틴
          </h2>
          <div className={cn(shared.card, styles.routine)}>
            <span className={styles.routineIcon} aria-hidden="true">
              {category?.icon ?? '🎯'}
            </span>
            <div className={styles.routineText}>
              <p className={styles.routineTitle}>{challenge.routineTitle}</p>
              {/* 요일 지정이면 "월·수·금" */}
              <p className={styles.routineSchedule}>{scheduleLabel(challenge)}</p>
            </div>
            {challenge.status === 'ACTIVE' && routine && (
              <RoutineToday
                challenge={challenge}
                routine={routine}
                today={today}
                savedAt={savedAt}
                onVerify={() => setVerify({ routine, date: serverToday() })}
              />
            )}
          </div>
        </section>

        {/* 랭킹 섹션 · 멤버 목록은 PR ⑤(닉네임 조회 · BE #159 뒤), 챌린지 피드는 FE #21에서 이 아래에 붙는다 */}
      </div>

      {action !== 'none' && (
        <aside className={cn(shared.card, styles.actions)} aria-label="참여">
          {action === 'join' ? (
            <button
              type="button"
              className={cn(shared.btn, shared.btnPrimary, styles.wide)}
              onClick={() => setJoining(true)}
            >
              참여하기
            </button>
          ) : (
            <button
              type="button"
              className={cn(shared.btn, cardStyles.btnOff, styles.wide)}
              disabled
            >
              정원이 찼어요
            </button>
          )}
          {left > 0 && (
            <p className={styles.seats}>
              <b className={cardStyles.strong}>{left}자리</b> 남음
            </p>
          )}
        </aside>
      )}

      {leave && (
        <aside
          className={cn(shared.card, styles.extras, action === 'none' && styles.extrasOnly)}
          aria-label="부가 정보"
        >
          <button type="button" className={styles.leaveButton} onClick={() => setLeaving(true)}>
            챌린지 나가기
          </button>
        </aside>
      )}

      {joining && (
        <JoinChallengeDialog
          challenge={challenge}
          today={today}
          onClose={() => setJoining(false)}
          onJoined={() => {
            joinedPending.current = true
            setJoining(false)
          }}
        />
      )}
      {leaving && leave && (
        <LeaveChallengeDialog
          challenge={challenge}
          variant={leave}
          onClose={() => setLeaving(false)}
          onLeft={() => navigate('/challenges', { replace: true })}
        />
      )}
      {verify && (
        <ExecutionDialog
          key={`${verify.routine.routineId}-${verify.date}`}
          routine={verify.routine}
          date={verify.date}
          today={today}
          onClose={() => setVerify(null)}
          onSaved={(_, at) => setSavedAt(at)}
        />
      )}
    </div>
  )
}

const ChallengeDetailPage = () => {
  const { id } = useParams()
  const challengeId = Number(id)
  const valid = Number.isInteger(challengeId) && challengeId > 0
  const query = useChallengeDetail(valid ? challengeId : -1)

  if (!valid) return <NotFoundPage />

  // 데이터가 있으면 배경 재조회가 실패해도 화면을 그대로 둔다 — 열어 둔 대화상자가 사라지지 않게 (AGENTS §6-1)
  const challenge = query.data
  let content
  if (challenge) {
    content = <ChallengeDetailView challenge={challenge} />
  } else if (query.isError) {
    const kind = detailErrorKind(query.error)
    if (kind === 'notFound') return <NotFoundPage />
    content =
      kind === 'notMember' ? (
        <MembersOnlyState />
      ) : (
        <ErrorState onRetry={() => void query.refetch()} />
      )
  } else {
    content = <LoadingState />
  }

  return (
    <div className={styles.page}>
      <div className={styles.inner}>
        <Link to="/challenges" className={styles.crumb}>
          ← 챌린지
        </Link>
        {content}
      </div>
    </div>
  )
}

export default ChallengeDetailPage
