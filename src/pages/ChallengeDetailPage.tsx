import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ChallengeCover from '@/components/challenge/ChallengeCover'
import ChallengeProgressText from '@/components/challenge/ChallengeProgressText'
import JoinChallengeDialog from '@/components/challenge/JoinChallengeDialog'
import EditChallengeDialog from '@/components/challenge/EditChallengeDialog'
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
import { useExecutionSaveStore } from '@/stores/executionSaveStore'
import type { ChallengeDetail } from '@/types/challenge'
import type { Routine } from '@/types/routine'
import { formatShortDate } from '@/utils/calendar'
import {
  challengeTotalDays,
  detailAction,
  leaderEditMode,
  leaveVariant,
  type LeaderEditMode,
  type LeaveVariant,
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
  onVerify,
}: {
  challenge: ChallengeDetail
  routine: Routine
  today: string
  /** `date`는 버튼이 가리키는 날짜 — 클릭 시각이 아니다(자정을 넘겨 눌러도 그 날로 연다) */
  onVerify: (date: string) => void
}) => {
  const { action, date } = useTodayVerification(challenge, routine, today)
  return <TodayVerify action={action} onVerify={() => onVerify(date)} />
}

// ─── 방장 설정 ─────────────────────────────────────────────────────────

/**
 * 방장 설정 — 무엇을 바꿀 수 있는지를 열기 전에 보인다(잠긴 필드는 이유 표시 · 이슈 #15 방장 수정 표).
 * 시작 뒤에는 수정 버튼 없이 한 줄 안내만 둔다 (WORKPLAN P4-2)
 */
const LeaderSettings = ({ mode, onEdit }: { mode: LeaderEditMode; onEdit: () => void }) => (
  <section className={styles.leader} aria-labelledby="leader-settings">
    <h2 id="leader-settings" className={styles.asideTitle}>
      방장 설정
    </h2>
    {mode === 'locked' ? (
      <p className={styles.leaderNote}>
        <span aria-hidden="true">🔒</span> 시작한 뒤에는 <b>어떤 항목도 수정할 수 없어요.</b>
      </p>
    ) : (
      <>
        {mode === 'full' ? (
          <p className={styles.leaderNote}>
            아직 혼자예요. <b>제목·설명·정원·기간·루틴 제목</b>을 모두 바꿀 수 있어요.
          </p>
        ) : (
          <ul className={styles.leaderList}>
            <li>✏️ 설명 — 바꿀 수 있어요</li>
            <li>✏️ 정원 — 늘리는 것만</li>
            <li className={styles.leaderLocked}>🔒 기간 — 멤버가 참여한 뒤에는 바꿀 수 없어요</li>
            <li className={styles.leaderLocked}>
              🔒 카테고리 · 반복 주기 · 목표 횟수 — 언제나 변경 불가
            </li>
          </ul>
        )}
        <button
          type="button"
          className={cn(shared.btn, shared.btnOutline, shared.btnSm, styles.wide)}
          onClick={onEdit}
        >
          챌린지 수정
        </button>
      </>
    )}
  </section>
)

// ─── 화면 ──────────────────────────────────────────────────────────────

interface VerifyTarget {
  routine: Routine
  /** 버튼이 가리키던 날짜 — 열어 둔 채 자정을 넘겨도 바뀌지 않는다 */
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
  const editMode = leaderEditMode(challenge)
  const left = seatsLeft(challenge)

  const [joining, setJoining] = useState(false)
  // 연 순간의 탈퇴 안내 — 창이 열린 동안 상세가 다시 받아져 안내가 바뀌어도 창은 남아 바뀐 것을 알린다
  const [leaving, setLeaving] = useState<LeaveVariant | null>(null)
  const [editing, setEditing] = useState(false)
  const [verify, setVerify] = useState<VerifyTarget | null>(null)
  // 방금 인증한 루틴 — 화면을 떠났다 와도 남는 전역 UI 상태(PR ② 리뷰 4)
  const markSaved = useExecutionSaveStore((state) => state.markSaved)

  /**
   * 닫은 뒤 포커스 — 누른 버튼이 사라지면 포커스가 body로 떨어진다. 그때만 제목으로 옮긴다.
   * - 인증: [오늘 인증하기]는 성공 단계에서 이미 사라졌다 — 닫히면 바로 판정한다
   * - 참여: [참여하기]가 사라지는 재렌더가 창이 닫힌 **뒤에** 올 수 있다(닫히는 순간엔 버튼이 남아 그리로 돌아간다).
   *   그래서 참여했으면 액션이 사라질 때까지 기다렸다가 판정한다
   * 닫힌 대화상자의 정리(연 자리로 포커스)가 끝난 뒤에 돈다
   */
  const titleRef = useRef<HTMLHeadingElement>(null)
  /** 포커스를 잃었나 — body로 떨어졌거나, 남은 요소가 비활성으로 바뀌었다(참여하기 → 정원이 찼어요) */
  const focusTitleIfLost = () => {
    const active = document.activeElement
    const lost = !active || active === document.body || active.matches(':disabled')
    if (lost) titleRef.current?.focus()
    return lost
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

  /**
   * 참여 확인창이 닫힌 뒤 — 성공이든(액션이 사라진다) 실패든(정원이 차 '정원이 찼어요'로 바뀐다) 누른 버튼이
   * 사라지거나 비활성이 될 수 있다(PR ② 리뷰 6). 그 변화가 창이 닫힌 **뒤에** 올 수도 있어, 닫힐 때의 액션을 기억해 두고
   * 액션이 바뀔 때까지 기다렸다가 판정한다. 포커스가 살아 있는 요소에 있으면 건드리지 않는다
   */
  const joinClosed = useRef<{ action: typeof action } | null>(null)
  useEffect(() => {
    const closed = joinClosed.current
    if (joining || closed === null) return
    if (focusTitleIfLost() || action !== closed.action) joinClosed.current = null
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
                onVerify={(date) => setVerify({ routine, date })}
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

      {(leave || editMode) && (
        <aside
          className={cn(shared.card, styles.extras, action === 'none' && styles.extrasOnly)}
          aria-label="부가 정보"
        >
          {editMode && <LeaderSettings mode={editMode} onEdit={() => setEditing(true)} />}
          {/* 되돌릴 수 없는 행동은 부가정보의 맨 아래 — 좁은 화면에서도 위로 올리지 않는다 */}
          {leave && (
            <button type="button" className={styles.leaveButton} onClick={() => setLeaving(leave)}>
              챌린지 나가기
            </button>
          )}
        </aside>
      )}

      {joining && (
        <JoinChallengeDialog
          challenge={challenge}
          today={today}
          onClose={() => {
            joinClosed.current = { action }
            setJoining(false)
          }}
          onJoined={() => {
            joinClosed.current = { action }
            setJoining(false)
          }}
        />
      )}
      {editing && (editMode === 'full' || editMode === 'partial') && (
        <EditChallengeDialog
          challenge={challenge}
          mode={editMode}
          onClose={() => setEditing(false)}
        />
      )}
      {leaving && (
        <LeaveChallengeDialog
          challenge={challenge}
          variant={leaving}
          onClose={() => setLeaving(null)}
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
          onSaved={(_, at) => markSaved(verify.routine.routineId, at)}
        />
      )}
    </div>
  )
}

/** 경로의 id — 앞에 0이 없는 양의 정수만. `Number()`는 "0x5" · "5e0"도 5로 바꿔 다른 챌린지를 부른다(PR ② 리뷰 7) */
const parseChallengeId = (value: string | undefined) =>
  value !== undefined && /^[1-9]\d*$/.test(value) ? Number(value) : null

const ChallengeDetailPage = () => {
  const { id } = useParams()
  const challengeId = parseChallengeId(id)
  const query = useChallengeDetail(challengeId ?? -1)

  if (challengeId === null) return <NotFoundPage />

  /**
   * 오류의 종류로 먼저 가른다.
   * - 멤버 아님(403) · 없음(404)은 일시 오류가 아니라 서버의 확정 답이다 — 데이터가 남아 있어도 그 화면으로 바꾼다.
   *   탈퇴한 뒤 다시 들어오거나 다른 기기에서 나간 경우, 남은 캐시가 "챌린지 나가기"까지 보여 주면 안 된다(PR ② 리뷰 2)
   * - 그 밖의 오류는 데이터가 있으면 화면을 그대로 둔다 — 배경 재조회 실패로 열어 둔 대화상자가 사라지지 않게 (AGENTS §6-1)
   */
  const challenge = query.data
  const kind = query.isError ? detailErrorKind(query.error) : null
  if (kind === 'notFound') return <NotFoundPage />
  let content
  if (kind === 'notMember') {
    content = <MembersOnlyState />
  } else if (challenge) {
    content = <ChallengeDetailView challenge={challenge} />
  } else if (query.isError) {
    content = <ErrorState onRetry={() => void query.refetch()} />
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
