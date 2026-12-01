import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import BrowseChallengeCard from '@/components/challenge/BrowseChallengeCard'
import JoinChallengeDialog from '@/components/challenge/JoinChallengeDialog'
import MyChallengeCard from '@/components/challenge/MyChallengeCard'
import styles from '@/components/challenge/challenge.module.css'
import Tooltip from '@/components/common/Tooltip'
import ExecutionDialog from '@/components/execution/ExecutionDialog'
import shared from '@/components/routine/routine.module.css'
import { useCategoryLookup } from '@/hooks/useCategories'
import { flattenChallengePages, useMyChallenges, usePublicChallenges } from '@/hooks/useChallenges'
import { useMyRoutines } from '@/hooks/useRoutines'
import type { ChallengePage, ChallengeSummary, MyChallengeFilter } from '@/types/challenge'
import type { Routine } from '@/types/routine'
import { CHALLENGE_DETAIL_ATTR, CHALLENGE_TITLE_ATTR, routinesByChallenge } from '@/utils/challenge'
import { cn } from '@/utils/cn'
import { serverToday } from '@/utils/routine'
import pageStyles from './RoutinesPage.module.css'

type Tab = 'mine' | 'browse'

const FILTERS: { value: MyChallengeFilter; label: string }[] = [
  { value: 'ongoing', label: '진행 중' },
  { value: 'ended', label: '종료됨' },
]

const parseTab = (value: string | null): Tab => (value === 'browse' ? 'browse' : 'mine')
const parseFilter = (value: string | null): MyChallengeFilter =>
  value === 'ended' ? 'ended' : 'ongoing'

// ─── 공통 상태 ─────────────────────────────────────────────────────────

const LoadingState = () => (
  <div className={pageStyles.state} role="status">
    <div className={pageStyles.spinner} />
    <span className={pageStyles.stateText}>불러오는 중...</span>
  </div>
)

const ErrorState = ({ message, onRetry }: { message: string; onRetry: () => void }) => (
  <div className={cn(shared.card, pageStyles.state)} role="alert">
    <p className={pageStyles.stateText}>{message}</p>
    <button
      type="button"
      className={cn(shared.btn, shared.btnOutline, shared.btnSm)}
      onClick={onRetry}
    >
      다시 시도
    </button>
  </div>
)

const EmptyState = ({
  art,
  title,
  children,
}: {
  art: string
  title: string
  children?: ReactNode
}) => (
  <div className={cn(shared.card, pageStyles.empty)}>
    <div className={pageStyles.emptyArt}>{art}</div>
    <h2 className={pageStyles.emptyTitle}>{title}</h2>
    {children}
  </div>
)

interface ListQuery {
  data?: { pages: ChallengePage[] }
  isError: boolean
  refetch: () => unknown
  hasNextPage: boolean
  fetchNextPage: () => unknown
  isFetching: boolean
  isFetchingNextPage: boolean
  isFetchNextPageError: boolean
}

/**
 * 목록 껍데기 — 로딩 · 오류 · 빈 상태 · "더 보기"(WORKPLAN 하위 결정 d).
 * 조기 반환은 data가 없을 때만 한다 — 배경 refetch가 실패해도 보던 목록을 지우지 않는다(AGENTS §6-1)
 */
const ChallengeList = ({
  query,
  errorMessage,
  empty,
  renderCard,
}: {
  query: ListQuery
  errorMessage: string
  empty: ReactNode
  renderCard: (challenge: ChallengeSummary) => ReactNode
}) => {
  if (!query.data) {
    return query.isError ? (
      <ErrorState message={errorMessage} onRetry={() => void query.refetch()} />
    ) : (
      <LoadingState />
    )
  }

  const challenges = flattenChallengePages(query.data.pages)
  if (challenges.length === 0) return <>{empty}</>

  return (
    <>
      <div className={shared.grid}>{challenges.map(renderCard)}</div>
      {query.hasNextPage && (
        <div className={styles.more}>
          {query.isFetchNextPageError && (
            <p className={styles.moreError} role="alert">
              더 불러오지 못했어요. 다시 시도해 주세요.
            </p>
          )}
          <button
            type="button"
            className={cn(shared.btn, shared.btnOutline)}
            onClick={() => void query.fetchNextPage()}
            // 목록이 무엇이든 불러오는 중이면 막는다 — fetchNextPage는 진행 중인 재조회(참여 직후 등)를 취소한다
            disabled={query.isFetching}
          >
            {query.isFetchingNextPage ? '불러오는 중...' : '더 보기'}
          </button>
        </div>
      )}
    </>
  )
}

// ─── 내 챌린지 ─────────────────────────────────────────────────────────

interface VerifyTarget {
  routine: Routine
  challengeId: number
  /** 연 순간의 오늘 — 열어 둔 채 자정을 넘겨도 쓰던 메모가 다음 날 인증으로 가지 않는다(루틴 상세와 같다) */
  date: string
}

/** 루틴 id → 방금 인증을 저장한 시각 */
type SavedTimes = Map<number, number>

const MineTab = ({
  filter,
  onFilterChange,
  onBrowse,
  saved,
  onSaved,
}: {
  filter: MyChallengeFilter
  onFilterChange: (filter: MyChallengeFilter) => void
  onBrowse: () => void
  saved: SavedTimes
  onSaved: (routineId: number, savedAt: number) => void
}) => {
  const query = useMyChallenges(filter)
  // 오늘 인증을 조립하는 데 쓴다 — 실패해도 목록은 그대로 보이고 인증 버튼만 빠진다
  const routines = routinesByChallenge(useMyRoutines().data ?? [])
  const categoryOf = useCategoryLookup()
  const today = serverToday()
  const [target, setTarget] = useState<VerifyTarget | null>(null)
  const closed = useRef<VerifyTarget | null>(null)

  const close = () => {
    closed.current = target
    setTarget(null)
  }

  // 인증하면 [오늘 인증하기]가 사라져 포커스가 body로 떨어진다 — 같은 카드의 [자세히]로 옮긴다.
  // 닫힌 대화상자의 정리(연 자리로 포커스)가 끝난 뒤에 돈다
  useEffect(() => {
    const last = closed.current
    if (target !== null || last === null) return
    closed.current = null
    if (document.activeElement && document.activeElement !== document.body) return
    document.querySelector<HTMLElement>(`[${CHALLENGE_DETAIL_ATTR}="${last.challengeId}"]`)?.focus()
  }, [target])

  return (
    <>
      <div className={cn(shared.chips, pageStyles.filters)} role="group" aria-label="챌린지 상태">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            aria-pressed={filter === f.value}
            className={cn(shared.chip, filter === f.value && shared.chipOn)}
            onClick={() => onFilterChange(f.value)}
          >
            {f.label}
          </button>
        ))}
      </div>

      <ChallengeList
        query={query}
        errorMessage="참여 중인 챌린지를 불러오지 못했어요. 잠시 후 다시 시도해 주세요."
        empty={
          filter === 'ongoing' ? (
            <EmptyState art="🏁" title="아직 참여 중인 챌린지가 없어요">
              <div className={pageStyles.emptyActions}>
                <button
                  type="button"
                  className={cn(shared.btn, shared.btnPrimary)}
                  onClick={onBrowse}
                >
                  둘러보기
                </button>
              </div>
            </EmptyState>
          ) : (
            <EmptyState art="🏅" title="아직 종료된 챌린지가 없어요" />
          )
        }
        renderCard={(challenge) => {
          const routine = routines.get(challenge.challengeId)
          return (
            <MyChallengeCard
              key={challenge.challengeId}
              challenge={challenge}
              category={categoryOf(challenge.categoryCode)}
              today={today}
              routine={routine}
              savedAt={routine && saved.get(routine.routineId)}
              onVerify={(r, challengeId) =>
                setTarget({ routine: r, challengeId, date: serverToday() })
              }
            />
          )
        }}
      />

      {target && (
        <ExecutionDialog
          key={`${target.routine.routineId}-${target.date}`}
          routine={target.routine}
          date={target.date}
          today={today}
          onClose={close}
          onSaved={(_, savedAt) => onSaved(target.routine.routineId, savedAt)}
        />
      )}
    </>
  )
}

// ─── 둘러보기 ──────────────────────────────────────────────────────────

const BrowseTab = () => {
  const query = usePublicChallenges()
  const categoryOf = useCategoryLookup()
  const today = serverToday()
  const [joining, setJoining] = useState<ChallengeSummary | null>(null)
  // 참여 확인창을 연 카드의 자리 — 참여하면 닫힌 뒤 같은 자리에 온 다음 카드로 포커스를 옮긴다.
  // 연 순간에 잰다: 참여가 끝나면 다시 받은 목록에는 그 카드가 없다
  const openedIndex = useRef(-1)
  const joinedIndex = useRef<number | null>(null)

  const openJoin = (challenge: ChallengeSummary) => {
    openedIndex.current = flattenChallengePages(query.data?.pages).findIndex(
      (c) => c.challengeId === challenge.challengeId
    )
    setJoining(challenge)
  }

  const handleJoined = () => {
    joinedIndex.current = openedIndex.current
    joinedId.current = joining?.challengeId ?? null
    setJoining(null)
  }

  // 참여한 카드가 목록에서 빠지면 버튼이 사라져 포커스가 body로 떨어진다. 같은 자리의 다음 카드 제목으로,
  // 카드가 없으면 '둘러보기' 탭으로 옮긴다. 카드가 빠지는 재렌더는 창이 닫힌 뒤에 올 수 있다 — 그때는 닫히는 순간
  // 아직 남은 [참여하기]로 포커스가 돌아갔다가 사라진다. 그래서 목록에서 빠진 것을 확인한 뒤에 판정한다
  const joinedId = useRef<number | null>(null)
  const pages = query.data?.pages
  useEffect(() => {
    const index = joinedIndex.current
    if (joining !== null || index === null) return
    if (flattenChallengePages(pages).some((c) => c.challengeId === joinedId.current)) return
    joinedIndex.current = null
    joinedId.current = null
    if (document.activeElement && document.activeElement !== document.body) return
    const titles = document.querySelectorAll<HTMLElement>(`[${CHALLENGE_TITLE_ATTR}]`)
    // 마지막 카드였으면 같은 자리에 올 카드가 없다 — 탭으로
    const next = index >= 0 ? titles[index] : undefined
    ;(next ?? document.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]'))?.focus()
  }, [joining, pages])

  return (
    <>
      {/* "왜 이것밖에 없지?"가 되지 않게 이유를 한 줄로 */}
      <div className={styles.notice}>
        <span>
          <b>진행 중인 챌린지는 참여할 수 없어요.</b> 곧 시작하는 챌린지를 찾아보세요.
        </span>
        <Tooltip
          label="참여 제한 이유"
          content="시작 뒤에 들어오면 남은 기간이 사람마다 달라져 랭킹 분모가 어긋나요."
        />
      </div>

      <ChallengeList
        query={query}
        errorMessage="챌린지 목록을 불러오지 못했어요. 잠시 후 다시 시도해 주세요."
        empty={<EmptyState art="🔍" title="지금 참여할 수 있는 챌린지가 없어요" />}
        renderCard={(challenge) => (
          <BrowseChallengeCard
            key={challenge.challengeId}
            challenge={challenge}
            category={categoryOf(challenge.categoryCode)}
            today={today}
            onJoin={openJoin}
          />
        )}
      />

      {joining && (
        <JoinChallengeDialog
          challenge={joining}
          today={today}
          onClose={() => setJoining(null)}
          // 참여하면 서버가 둘러보기에서 뺀다 — 다시 받은 목록에서 카드가 사라진다
          onJoined={handleJoined}
        />
      )}
    </>
  )
}

// ─── 화면 ──────────────────────────────────────────────────────────────

export default function ChallengesPage() {
  // 탭 · 필터는 URL에 둔다 — 상세에서 뒤로가기 해도 보던 자리로 돌아온다
  const [params, setParams] = useSearchParams()
  const tab = parseTab(params.get('tab'))
  const filter = parseFilter(params.get('filter'))

  // 방금 인증한 루틴 — 탭을 오가도 남게 페이지가 갖는다. 다시 받기에 실패한 낡은 '오늘 인증하기'를 계속 막는다
  const [saved, setSaved] = useState<SavedTimes>(new Map())
  const markSaved = (routineId: number, savedAt: number) =>
    setSaved((prev) => new Map(prev).set(routineId, savedAt))

  const showTab = (next: Tab) => setParams(next === 'browse' ? { tab: 'browse' } : {})
  const showFilter = (next: MyChallengeFilter) =>
    setParams(next === 'ended' ? { filter: 'ended' } : {})

  return (
    <div className={pageStyles.page}>
      <div className={pageStyles.inner}>
        <div className={pageStyles.heading}>
          <h1 className={pageStyles.title}>챌린지</h1>
          {/* "챌린지 만들기"는 만들기 화면(/challenges/new)과 함께 붙인다 — WORKPLAN PR ③ */}
        </div>

        <div className={pageStyles.tabs} role="tablist" aria-label="챌린지">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'mine'}
            className={cn(pageStyles.tab, tab === 'mine' && pageStyles.tabOn)}
            onClick={() => showTab('mine')}
          >
            내 챌린지
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'browse'}
            className={cn(pageStyles.tab, tab === 'browse' && pageStyles.tabOn)}
            onClick={() => showTab('browse')}
          >
            둘러보기
          </button>
        </div>

        {tab === 'mine' ? (
          <MineTab
            filter={filter}
            onFilterChange={showFilter}
            onBrowse={() => showTab('browse')}
            saved={saved}
            onSaved={markSaved}
          />
        ) : (
          <BrowseTab />
        )}
      </div>
    </div>
  )
}
