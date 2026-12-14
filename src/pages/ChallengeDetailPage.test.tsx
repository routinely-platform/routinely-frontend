import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { getCategories } from '@/api/category'
import {
  getChallengeDetail,
  getChallengeRanking,
  joinChallenge,
  leaveChallenge,
  updateChallenge,
} from '@/api/challenge'
import { completeExecution, getExecutions } from '@/api/execution'
import { getMyRoutines } from '@/api/routine'
import { apiError } from '@/test/axiosError'
import type { ChallengeDetail } from '@/types/challenge'
import type { Category, Routine } from '@/types/routine'
import ChallengeDetailPage from './ChallengeDetailPage'

vi.mock('@/api/challenge', () => ({
  getChallengeDetail: vi.fn(),
  getChallengeRanking: vi.fn(),
  joinChallenge: vi.fn(),
  leaveChallenge: vi.fn(),
  updateChallenge: vi.fn(),
}))
vi.mock('@/api/routine', () => ({ getMyRoutines: vi.fn() }))
vi.mock('@/api/execution', () => ({ getExecutions: vi.fn(), completeExecution: vi.fn() }))
vi.mock('@/api/category', () => ({ getCategories: vi.fn() }))

const mockedDetail = vi.mocked(getChallengeDetail)
const mockedRanking = vi.mocked(getChallengeRanking)
const mockedJoin = vi.mocked(joinChallenge)
const mockedLeave = vi.mocked(leaveChallenge)
const mockedUpdate = vi.mocked(updateChallenge)
const mockedRoutines = vi.mocked(getMyRoutines)
const mockedExecutions = vi.mocked(getExecutions)

const TODAY = '2026-11-30'
const CATEGORIES: Category[] = [{ code: 'EXERCISE', name: '운동', icon: '🏃', displayOrder: 1 }]

const detail = (overrides: Partial<ChallengeDetail> = {}): ChallengeDetail => ({
  challengeId: 5,
  title: '매일 영어 10분',
  description: '출퇴근길 10분',
  categoryCode: 'EXERCISE',
  imageUrl: null,
  status: 'ACTIVE',
  startedAt: '2026-11-21',
  endedAt: '2026-12-11',
  currentMembers: 4,
  maxMembers: 10,
  routineTitle: '영어 공부 10분',
  scheduleType: 'SPECIFIC_DAYS',
  daysOfWeek: ['FRI', 'MON', 'WED'],
  targetCount: null,
  myRole: 'MEMBER',
  creatorUserId: 1,
  ...overrides,
})

const routine: Routine = {
  routineId: 50,
  routineTemplateId: null,
  title: '영어 공부 10분',
  challengeId: 5,
  startedAt: '2026-11-21',
  endedAt: '2026-12-11',
  isActive: true,
  categoryCode: 'EXERCISE',
  scheduleType: 'SPECIFIC_DAYS',
  daysOfWeek: ['MON', 'WED', 'FRI'],
  targetCount: null,
}

const LocationProbe = () => {
  const location = useLocation()
  return <div data-testid="location">{location.pathname + location.search}</div>
}

const renderPage = (path = '/challenges/5') => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/challenges/:id" element={<ChallengeDetailPage />} />
          <Route
            path="/challenges"
            element={
              <>
                <div>목록 화면</div>
                <Link to="/challenges/5">다시 상세</Link>
              </>
            }
          />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return queryClient
}

const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T03:00:00Z`))
  vi.mocked(getCategories).mockResolvedValue(CATEGORIES)
  mockedRoutines.mockResolvedValue([])
  mockedExecutions.mockResolvedValue([])
  mockedRanking.mockResolvedValue({ rankings: [], myRanking: null, totalMembers: 4 })
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('챌린지 상세 — 멤버', () => {
  it('제목 · 기간 · 진행 · 인원 · 루틴(요일 월·수·금)', async () => {
    mockedDetail.mockResolvedValue(detail())
    renderPage()

    expect(await screen.findByRole('heading', { level: 1, name: '매일 영어 10분' })).toBeVisible()
    expect(screen.getByText('(21일)')).toBeInTheDocument()
    expect(screen.getByText('10일차')).toBeInTheDocument()
    expect(screen.getByText('4/10명', { exact: false })).toBeInTheDocument()
    const routineSection = screen.getByRole('region', { name: '이 챌린지의 루틴' })
    expect(within(routineSection).getByText('영어 공부 10분')).toBeInTheDocument()
    expect(within(routineSection).getByText('월·수·금')).toBeInTheDocument()
    expect(mockedDetail).toHaveBeenCalledWith(5)
  })

  it('루틴 블록에 목록 카드와 같은 오늘 인증하기 — 모달은 연 날짜로', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(detail())
    mockedRoutines.mockResolvedValue([routine])
    mockedExecutions.mockResolvedValue([
      {
        executionId: null,
        routineId: 50,
        title: '영어 공부 10분',
        scheduledDate: TODAY,
        status: 'PENDING',
        completedAt: null,
        photoUrl: null,
        memo: null,
        feedCardId: null,
        backfillable: true,
      },
    ])
    renderPage()

    const section = await screen.findByRole('region', { name: '이 챌린지의 루틴' })
    await u.click(await within(section).findByRole('button', { name: '오늘 인증하기' }))

    expect(screen.getByRole('dialog', { name: '영어 공부 10분' })).toBeInTheDocument()
  })

  it('멤버에게는 참여 액션 슬롯이 없다(채팅은 v2)', async () => {
    mockedDetail.mockResolvedValue(detail())
    renderPage()

    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('complementary', { name: '참여' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '챌린지 나가기' })).toBeInTheDocument()
  })
})

describe('탈퇴 — 문구 분기', () => {
  const openLeave = async (overrides: Partial<ChallengeDetail>) => {
    const u = user()
    mockedDetail.mockResolvedValue(detail(overrides))
    renderPage()
    await u.click(await screen.findByRole('button', { name: '챌린지 나가기' }))
    return { u, dialog: screen.getByRole('dialog', { name: '정말 나가시겠어요?' }) }
  }

  it('① 진행 중 멤버 — 재참여 불가 · 인증 횟수 · 루틴, [취소]에 포커스', async () => {
    mockedRanking.mockResolvedValue({
      rankings: [],
      myRanking: { rank: 2, userId: 9, acceptedCount: 12, isMe: true },
      totalMembers: 4,
    })
    const { dialog } = await openLeave({ status: 'ACTIVE', myRole: 'MEMBER' })

    expect(within(dialog).getByText('진행 중인 챌린지는 다시 참여할 수 없습니다.')).toBeVisible()
    expect(await within(dialog).findByText('인증 12회')).toBeInTheDocument()
    expect(within(dialog).getByText('기록은 남지만 랭킹에서 빠집니다')).toBeInTheDocument()
    expect(within(dialog).getByText('영어 공부 10분')).toBeInTheDocument()
    expect(within(dialog).getByText('오늘 할 일에서 사라집니다')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '취소' })).toHaveFocus()
    expect(mockedLeave).not.toHaveBeenCalled()
  })

  it('② 시작 전 멤버 — 다시 참여할 수 있다', async () => {
    const { dialog } = await openLeave({ status: 'WAITING', myRole: 'MEMBER' })
    expect(
      within(dialog).getByText(
        '지금 나가면 다시 참여할 수 있어요. 시작 전까지는 언제든 돌아올 수 있습니다.'
      )
    ).toBeInTheDocument()
  })

  it('④ 방장 혼자 — 시작 전 삭제 · 진행 중 종료', async () => {
    const waiting = await openLeave({ status: 'WAITING', myRole: 'LEADER', currentMembers: 1 })
    expect(
      within(waiting.dialog).getByText(
        '나가면 이 챌린지가 삭제됩니다. 아직 아무도 참여하지 않았어요.'
      )
    ).toBeInTheDocument()
  })

  it('④ 방장 혼자 · 진행 중 — 종료된다', async () => {
    const { dialog } = await openLeave({ status: 'ACTIVE', myRole: 'LEADER', currentMembers: 1 })
    expect(within(dialog).getByText('나가면 챌린지가 종료됩니다.')).toBeInTheDocument()
  })

  it('나가면 목록으로 간다', async () => {
    mockedLeave.mockResolvedValue()
    const { u, dialog } = await openLeave({ status: 'WAITING', myRole: 'MEMBER' })

    await u.click(within(dialog).getByRole('button', { name: '나가기' }))

    expect(await screen.findByText('목록 화면')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/challenges')
    expect(mockedLeave).toHaveBeenCalledWith(5)
  })

  it('실패하면 창에 이유를 보인다', async () => {
    mockedLeave.mockRejectedValue(
      apiError(403, { success: false, message: '', errorCode: 'NOT_CHALLENGE_MEMBER' })
    )
    const { u, dialog } = await openLeave({ status: 'WAITING', myRole: 'MEMBER' })

    await u.click(within(dialog).getByRole('button', { name: '나가기' }))

    expect(await within(dialog).findByText('이미 나간 챌린지예요.')).toBeInTheDocument()
  })

  it('나가기를 두지 않는다 — 방장 · 멤버 2+, 종료됨', async () => {
    mockedDetail.mockResolvedValueOnce(detail({ myRole: 'LEADER', currentMembers: 3 }))
    renderPage()
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('button', { name: '챌린지 나가기' })).not.toBeInTheDocument()
  })

  it('종료된 챌린지에도 나가기가 없다', async () => {
    mockedDetail.mockResolvedValueOnce(
      detail({ status: 'ENDED', startedAt: '2026-10-01', endedAt: '2026-10-21' })
    )
    renderPage()
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('button', { name: '챌린지 나가기' })).not.toBeInTheDocument()
    expect(screen.getByText('21일 완주')).toBeInTheDocument()
  })
})

describe('비멤버 — 서버가 상세를 열면 (응답 myRole: null)', () => {
  it('시작 전이면 액션 슬롯에 참여하기 · 남은 자리, 참여 확인창은 목록과 같다', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(
      detail({ status: 'WAITING', myRole: null, startedAt: '2026-12-02', endedAt: '2026-12-31' })
    )
    mockedJoin.mockResolvedValue()
    renderPage()

    const actions = await screen.findByRole('complementary', { name: '참여' })
    expect(within(actions).getByText('6자리')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '챌린지 나가기' })).not.toBeInTheDocument()

    await u.click(within(actions).getByRole('button', { name: '참여하기' }))
    const dialog = screen.getByRole('dialog', { name: '‘매일 영어 10분’에 참여할까요?' })
    expect(within(dialog).getByText('월·수·금 · 멤버 전원이 같은 루틴을 해요')).toBeInTheDocument()

    mockedDetail.mockResolvedValue(detail({ status: 'WAITING', myRole: 'MEMBER' }))
    await u.click(within(dialog).getByRole('button', { name: '참여하기' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedJoin).toHaveBeenCalledWith(5)
    // 참여하면 [참여하기]가 사라진다 — 포커스는 제목으로
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
    expect(screen.queryByRole('complementary', { name: '참여' })).not.toBeInTheDocument()
  })

  it('정원이 차면 비활성', async () => {
    mockedDetail.mockResolvedValue(detail({ status: 'WAITING', myRole: null, currentMembers: 10 }))
    renderPage()

    const actions = await screen.findByRole('complementary', { name: '참여' })
    expect(within(actions).getByRole('button', { name: '정원이 찼어요' })).toBeDisabled()
  })
})

describe('상세를 볼 수 없을 때', () => {
  it('멤버가 아니면(현재 서버 403) 안내 + 둘러보기', async () => {
    mockedDetail.mockRejectedValue(
      apiError(403, { success: false, message: '', errorCode: 'NOT_CHALLENGE_MEMBER' })
    )
    renderPage()

    expect(await screen.findByText('참여한 멤버만 볼 수 있어요')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '둘러보기' })).toHaveAttribute(
      'href',
      '/challenges?tab=browse'
    )
  })

  it('없는 챌린지 · 잘못된 id는 404 화면 — 잘못된 id는 요청하지 않는다', async () => {
    mockedDetail.mockRejectedValue(
      apiError(404, { success: false, message: '', errorCode: 'CHALLENGE_NOT_FOUND' })
    )
    renderPage()
    expect(await screen.findByText('404')).toBeInTheDocument()
  })

  it('잘못된 id', () => {
    renderPage('/challenges/abc')
    expect(screen.getByText('404')).toBeInTheDocument()
    expect(mockedDetail).not.toHaveBeenCalled()
  })

  it('그 밖의 오류는 다시 시도', async () => {
    const u = user()
    // 5xx는 한 번 더 보낸다(4xx만 바로 멈춘다) — 두 번 다 실패해야 오류 화면이다
    mockedDetail.mockRejectedValueOnce(apiError(500, { success: false, message: '' }))
    mockedDetail.mockRejectedValueOnce(apiError(500, { success: false, message: '' }))
    mockedDetail.mockResolvedValueOnce(detail())
    renderPage()

    // 재시도 간격이 1초라 기본 대기(1초)보다 길게 기다린다
    await u.click(await screen.findByRole('button', { name: '다시 시도' }, { timeout: 3000 }))
    expect(await screen.findByRole('heading', { level: 1, name: '매일 영어 10분' })).toBeVisible()
  })
})

describe('리뷰 반영 (Codex PR ② 리뷰)', () => {
  const pendingRow = (date: string) => ({
    executionId: null,
    routineId: 50,
    title: '영어 공부 10분',
    scheduledDate: date,
    status: 'PENDING' as const,
    completedAt: null,
    photoUrl: null,
    memo: null,
    feedCardId: null,
    backfillable: true,
  })

  it('1 · 확인창을 연 뒤 시작됐으면 보내지 않고 바뀐 안내로 바꾼다 — 다시 누르면 그때 나간다', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(detail({ status: 'WAITING', myRole: 'MEMBER' }))
    mockedLeave.mockResolvedValue()
    renderPage()

    await u.click(await screen.findByRole('button', { name: '챌린지 나가기' }))
    const dialog = screen.getByRole('dialog', { name: '정말 나가시겠어요?' })
    expect(within(dialog).getByText(/다시 참여할 수 있어요/)).toBeVisible()

    // 그사이 자정에 시작됐다
    mockedDetail.mockResolvedValue(detail({ status: 'ACTIVE', myRole: 'MEMBER' }))
    await u.click(within(dialog).getByRole('button', { name: '나가기' }))

    expect(
      await within(dialog).findByText(
        '챌린지 상태가 바뀌었어요. 바뀐 안내를 확인하고 다시 눌러 주세요.'
      )
    ).toBeVisible()
    expect(within(dialog).getByText('진행 중인 챌린지는 다시 참여할 수 없습니다.')).toBeVisible()
    expect(mockedLeave).not.toHaveBeenCalled()

    await u.click(within(dialog).getByRole('button', { name: '나가기' }))
    await waitFor(() => expect(mockedLeave).toHaveBeenCalledWith(5))
  })

  it('1 · 바뀐 상태에서 나갈 수 없으면(방장 · 멤버 2명+) 나가기를 없애고 알린다', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(
      detail({ status: 'WAITING', myRole: 'LEADER', currentMembers: 1 })
    )
    renderPage()

    await u.click(await screen.findByRole('button', { name: '챌린지 나가기' }))
    const dialog = screen.getByRole('dialog')
    mockedDetail.mockResolvedValue(
      detail({ status: 'WAITING', myRole: 'LEADER', currentMembers: 2 })
    )
    await u.click(within(dialog).getByRole('button', { name: '나가기' }))

    expect(
      await within(dialog).findByText('챌린지 상태가 바뀌어 지금은 나갈 수 없어요.')
    ).toBeVisible()
    expect(within(dialog).queryByRole('button', { name: '나가기' })).not.toBeInTheDocument()
    expect(mockedLeave).not.toHaveBeenCalled()
  })

  it('2 · 데이터가 남아 있어도 서버가 멤버 아님(403)이라 하면 안내로 바꾼다', async () => {
    mockedDetail.mockResolvedValue(detail())
    const queryClient = renderPage()
    expect(await screen.findByRole('button', { name: '챌린지 나가기' })).toBeInTheDocument()

    mockedDetail.mockRejectedValue(
      apiError(403, { success: false, message: '', errorCode: 'NOT_CHALLENGE_MEMBER' })
    )
    await act(() => queryClient.invalidateQueries())

    expect(await screen.findByText('참여한 멤버만 볼 수 있어요')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '챌린지 나가기' })).not.toBeInTheDocument()
  })

  it('4 · 인증 뒤 다시 받기에 실패하면 화면을 떠났다 와도 낡은 오늘 인증하기가 되살아나지 않는다', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(detail())
    mockedRoutines.mockResolvedValue([routine])
    mockedExecutions.mockResolvedValue([pendingRow(TODAY)])
    vi.mocked(completeExecution).mockResolvedValue({
      executionId: 1,
      routineId: 50,
      scheduledDate: TODAY,
      status: 'COMPLETED',
      completedAt: null,
      photoUrl: null,
      feedCardId: 1,
    })
    renderPage()

    await u.click(await screen.findByRole('button', { name: '오늘 인증하기' }))
    mockedExecutions.mockRejectedValue(new Error('offline'))
    // 시계가 멈춰 있으면 저장 시각과 조회 시각이 같아진다 — 저장은 조회보다 뒤에 일어난다
    vi.setSystemTime(new Date(`${TODAY}T03:00:30Z`))
    await u.click(screen.getByRole('button', { name: '인증 완료' }))
    await u.click((await screen.findAllByRole('button', { name: '닫기' })).at(-1)!)

    await u.click(screen.getByRole('link', { name: '← 챌린지' }))
    await u.click(await screen.findByRole('link', { name: '다시 상세' }))

    await screen.findByRole('heading', { level: 1 })
    await waitFor(() => expect(mockedExecutions.mock.calls.length).toBeGreaterThan(2))
    expect(screen.queryByRole('button', { name: '오늘 인증하기' })).not.toBeInTheDocument()
  })

  it('5 · 자정 전에 그려진 오늘 인증하기를 자정 뒤에 누르면 그 날(월)로 연다 — 클릭 시각(화)이 아니다', async () => {
    const u = user()
    // 서울 월요일 23:59 — 월 · 수 · 금 루틴의 월요일 행
    vi.setSystemTime(new Date(`${TODAY}T14:59:00Z`))
    mockedDetail.mockResolvedValue(detail())
    mockedRoutines.mockResolvedValue([routine])
    mockedExecutions.mockResolvedValue([pendingRow(TODAY)])
    vi.mocked(completeExecution).mockResolvedValue({
      executionId: 1,
      routineId: 50,
      scheduledDate: TODAY,
      status: 'COMPLETED',
      completedAt: null,
      photoUrl: null,
      feedCardId: 1,
    })
    renderPage()
    const button = await screen.findByRole('button', { name: '오늘 인증하기' })

    // 서울 화요일 00:01 — 화면은 아직 다시 그려지지 않았다
    vi.setSystemTime(new Date(`${TODAY}T15:01:00Z`))
    await u.click(button)
    await u.click(screen.getByRole('button', { name: '인증 완료' }))

    await waitFor(() => expect(completeExecution).toHaveBeenCalled())
    expect(vi.mocked(completeExecution).mock.calls[0].slice(0, 2)).toEqual([50, TODAY])
  })

  it('6 · 참여가 실패해 버튼이 정원이 찼어요로 바뀌면, 창을 닫을 때 제목으로 포커스를 옮긴다', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(
      detail({ status: 'WAITING', myRole: null, startedAt: '2026-12-02', endedAt: '2026-12-31' })
    )
    mockedJoin.mockRejectedValue(
      apiError(409, { success: false, message: '', errorCode: 'CHALLENGE_FULL' })
    )
    renderPage()

    await u.click(await screen.findByRole('button', { name: '참여하기' }))
    const dialog = screen.getByRole('dialog')
    mockedDetail.mockResolvedValue(
      detail({ status: 'WAITING', myRole: null, currentMembers: 10, startedAt: '2026-12-02' })
    )
    await u.click(within(dialog).getByRole('button', { name: '참여하기' }))
    await within(dialog).findByText('정원이 찼어요.')
    await waitFor(() =>
      expect(screen.getByRole('button', { name: '정원이 찼어요', hidden: true })).toBeDisabled()
    )

    await u.click(within(dialog).getByRole('button', { name: '취소' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { level: 1 })).toHaveFocus()
  })

  it.each(['0x5', '5e0', '05', '-5'])(
    '7 · 숫자가 아닌 id(%s)는 404 — 다른 챌린지를 부르지 않는다',
    (id) => {
      renderPage(`/challenges/${id}`)
      expect(screen.getByText('404')).toBeInTheDocument()
      expect(mockedDetail).not.toHaveBeenCalled()
    }
  )
})

describe('방장 설정 · 수정', () => {
  const leader = (overrides: Partial<ChallengeDetail> = {}) =>
    detail({
      myRole: 'LEADER',
      status: 'WAITING',
      currentMembers: 1,
      startedAt: '2026-12-05',
      endedAt: '2026-12-25',
      ...overrides,
    })

  it('일반 멤버에게는 방장 설정이 없다', async () => {
    mockedDetail.mockResolvedValue(detail())
    renderPage()
    await screen.findByRole('heading', { level: 1 })
    expect(screen.queryByRole('region', { name: '방장 설정' })).not.toBeInTheDocument()
  })

  it('시작 뒤에는 한 줄 안내만 — 수정 버튼이 없다', async () => {
    mockedDetail.mockResolvedValue(leader({ status: 'ACTIVE', currentMembers: 3 }))
    renderPage()

    const card = await screen.findByRole('region', { name: '방장 설정' })
    expect(card).toHaveTextContent('시작한 뒤에는 어떤 항목도 수정할 수 없어요.')
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
  })

  it('혼자 — 모든 칸을 바꾸고, 바꾼 필드만 보낸다. 저장하면 상세가 바뀐다', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(leader())
    mockedUpdate.mockResolvedValue(leader({ title: '새벽 러닝 21일', maxMembers: 12 }))
    renderPage()

    const card = await screen.findByRole('region', { name: '방장 설정' })
    expect(card).toHaveTextContent('아직 혼자예요.')
    await u.click(within(card).getByRole('button', { name: '챌린지 수정' }))
    const dialog = screen.getByRole('dialog', { name: '챌린지 수정' })

    const title = within(dialog).getByLabelText('챌린지 이름')
    await u.clear(title)
    await u.type(title, '새벽 러닝 21일')
    const members = within(dialog).getByLabelText('최대 인원')
    await u.clear(members)
    await u.type(members, '12')
    // 카테고리 · 반복 주기는 언제나 잠겨 있다
    expect(
      within(dialog).getByText('참여자가 보고 동의한 조건이라 언제나 바꿀 수 없어요')
    ).toBeVisible()
    await u.click(within(dialog).getByRole('button', { name: '저장' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedUpdate).toHaveBeenCalledWith(5, { title: '새벽 러닝 21일', maxMembers: 12 })
    expect(screen.getByRole('heading', { level: 1, name: '새벽 러닝 21일' })).toBeVisible()
  })

  it('멤버 2명 이상 — 이름 · 기간 · 루틴 이름은 잠기고 이유를 보인다, 정원은 줄일 수 없다', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(leader({ currentMembers: 3 }))
    renderPage()

    const card = await screen.findByRole('region', { name: '방장 설정' })
    expect(card).toHaveTextContent('정원 — 늘리는 것만')
    // 방장 · 멤버 2명 이상은 나가기를 두지 않는다(P2-3)
    expect(screen.queryByRole('button', { name: '챌린지 나가기' })).not.toBeInTheDocument()
    await u.click(within(card).getByRole('button', { name: '챌린지 수정' }))
    const dialog = screen.getByRole('dialog', { name: '챌린지 수정' })

    expect(within(dialog).queryByLabelText('챌린지 이름')).not.toBeInTheDocument()
    expect(within(dialog).getByText('멤버가 참여한 뒤에는 이름을 바꿀 수 없어요')).toBeVisible()
    expect(within(dialog).getByText('멤버가 참여한 뒤에는 기간을 바꿀 수 없어요')).toBeVisible()
    expect(
      within(dialog).getByText('멤버가 참여한 뒤에는 루틴 이름을 바꿀 수 없어요')
    ).toBeVisible()
    expect(within(dialog).queryByLabelText('시작일')).not.toBeInTheDocument()

    const members = within(dialog).getByLabelText('최대 인원')
    await u.clear(members)
    await u.type(members, '8')
    await u.click(within(dialog).getByRole('button', { name: '저장' }))

    expect(
      await within(dialog).findByText(
        '정원은 지금(10명)보다 줄일 수 없어요. 20명까지 늘릴 수 있어요.'
      )
    ).toBeInTheDocument()
    expect(mockedUpdate).not.toHaveBeenCalled()
  })

  it('멤버 2명 이상인데 정원이 이미 20명이면 정원도 잠긴다', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(leader({ currentMembers: 3, maxMembers: 20 }))
    renderPage()

    await u.click(await screen.findByRole('button', { name: '챌린지 수정' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByLabelText('최대 인원')).not.toBeInTheDocument()
    expect(within(dialog).getByText('이미 최대 인원(20명)이라 더 늘릴 수 없어요')).toBeVisible()
  })

  it('바꾼 게 없으면 요청하지 않고 닫는다', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(leader())
    renderPage()

    await u.click(await screen.findByRole('button', { name: '챌린지 수정' }))
    await u.click(screen.getByRole('button', { name: '저장' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedUpdate).not.toHaveBeenCalled()
  })

  it('그사이 누가 참여해 서버가 거절하면 서버 문구를 보이고 상세를 다시 받는다', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(leader())
    mockedUpdate.mockRejectedValue(
      apiError(400, {
        success: false,
        message: '다른 멤버가 있어 제목을 변경할 수 없습니다.',
        errorCode: 'VALIDATION_FAILED',
      })
    )
    renderPage()

    await u.click(await screen.findByRole('button', { name: '챌린지 수정' }))
    const dialog = screen.getByRole('dialog')
    await u.type(within(dialog).getByLabelText('챌린지 이름'), '!')
    await u.click(within(dialog).getByRole('button', { name: '저장' }))

    expect(
      await within(dialog).findByText('다른 멤버가 있어 제목을 변경할 수 없습니다.')
    ).toBeInTheDocument()
    await waitFor(() => expect(mockedDetail).toHaveBeenCalledTimes(2))
  })
})

describe('방장 수정 — 서버 검증 표시 (PR ③ 리뷰 2와 같게)', () => {
  const leader = (overrides: Partial<ChallengeDetail> = {}) =>
    detail({
      myRole: 'LEADER',
      status: 'WAITING',
      currentMembers: 1,
      startedAt: '2026-12-05',
      endedAt: '2026-12-25',
      ...overrides,
    })
  const validationError = (data: Record<string, string>) =>
    apiError(400, {
      success: false,
      message: '유효성 검사에 실패했습니다.',
      errorCode: 'VALIDATION_FAILED',
      data,
    })

  it('혼자 — 기간 교차 검증은 종료일 칸에 붙이고 첫 칸으로 포커스', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(leader())
    mockedUpdate.mockRejectedValue(
      validationError({ periodWithinLimit: '챌린지 기간은 100일 이하여야 합니다.' })
    )
    renderPage()

    await u.click(await screen.findByRole('button', { name: '챌린지 수정' }))
    const dialog = screen.getByRole('dialog')
    await u.type(within(dialog).getByLabelText('챌린지 이름'), '!')
    await u.click(within(dialog).getByRole('button', { name: '저장' }))

    expect(
      await within(dialog).findByText('챌린지 기간은 100일 이하여야 합니다.')
    ).toBeInTheDocument()
    expect(within(dialog).getByLabelText('종료일')).toHaveFocus()
    expect(within(dialog).queryByText('유효성 검사에 실패했습니다.')).not.toBeInTheDocument()
  })

  it('멤버 2명 이상 — 잠긴 칸(이름)의 사유는 칸이 없어 버튼 위에, 열린 칸(정원)은 칸에', async () => {
    const u = user()
    mockedDetail.mockResolvedValue(leader({ currentMembers: 3 }))
    mockedUpdate.mockRejectedValue(
      validationError({
        title: '챌린지 이름은 공백만 입력할 수 없습니다.',
        maxMembers: '최대 참여 인원은 20명 이하여야 합니다.',
      })
    )
    renderPage()

    await u.click(await screen.findByRole('button', { name: '챌린지 수정' }))
    const dialog = screen.getByRole('dialog')
    const members = within(dialog).getByLabelText('최대 인원')
    await u.clear(members)
    await u.type(members, '12')
    await u.click(within(dialog).getByRole('button', { name: '저장' }))

    expect(
      await within(dialog).findByText('최대 참여 인원은 20명 이하여야 합니다.')
    ).toBeInTheDocument()
    expect(within(dialog).getByText('챌린지 이름은 공백만 입력할 수 없습니다.')).toBeVisible()
    expect(members).toHaveFocus()
  })
})
