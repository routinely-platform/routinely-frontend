import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { getCategories } from '@/api/category'
import {
  getChallengeRanking,
  getMyChallenges,
  getPublicChallenges,
  joinChallenge,
} from '@/api/challenge'
import { completeExecution, getExecutions } from '@/api/execution'
import { getMyRoutines } from '@/api/routine'
import { apiError, networkError } from '@/test/axiosError'
import type { ChallengePage, ChallengeSummary } from '@/types/challenge'
import type { Execution } from '@/types/execution'
import type { Category, Routine } from '@/types/routine'
import ChallengesPage from './ChallengesPage'

vi.mock('@/api/challenge', () => ({
  getMyChallenges: vi.fn(),
  getPublicChallenges: vi.fn(),
  getChallengeRanking: vi.fn(),
  joinChallenge: vi.fn(),
}))
vi.mock('@/api/routine', () => ({ getMyRoutines: vi.fn() }))
vi.mock('@/api/execution', () => ({ getExecutions: vi.fn(), completeExecution: vi.fn() }))
vi.mock('@/api/category', () => ({ getCategories: vi.fn() }))

const mockedGetMine = vi.mocked(getMyChallenges)
const mockedGetPublic = vi.mocked(getPublicChallenges)
const mockedGetRanking = vi.mocked(getChallengeRanking)
const mockedJoin = vi.mocked(joinChallenge)
const mockedGetRoutines = vi.mocked(getMyRoutines)
const mockedGetExecutions = vi.mocked(getExecutions)
const mockedComplete = vi.mocked(completeExecution)

const TODAY = '2026-11-30'
const CATEGORIES: Category[] = [{ code: 'EXERCISE', name: '운동', icon: '🏃', displayOrder: 1 }]

const challenge = (overrides: Partial<ChallengeSummary>): ChallengeSummary => ({
  challengeId: 1,
  title: '아침 러닝 21일',
  description: '같이 달려요',
  categoryCode: 'EXERCISE',
  imageUrl: null,
  status: 'ACTIVE',
  startedAt: '2026-11-21',
  endedAt: '2026-12-11',
  currentMembers: 5,
  maxMembers: 10,
  routineTitle: '러닝 30분',
  scheduleType: 'DAILY',
  daysOfWeek: null,
  targetCount: null,
  myRole: 'MEMBER',
  ...overrides,
})

const pageOf = (content: ChallengeSummary[], page = 0, totalPages = 1): ChallengePage => ({
  content,
  page,
  size: 12,
  totalElements: content.length,
  totalPages,
})

const routine = (overrides: Partial<Routine>): Routine => ({
  routineId: 11,
  routineTemplateId: null,
  title: '러닝 30분',
  challengeId: 1,
  startedAt: '2026-11-21',
  endedAt: '2026-12-11',
  isActive: true,
  categoryCode: 'EXERCISE',
  scheduleType: 'DAILY',
  daysOfWeek: null,
  targetCount: null,
  ...overrides,
})

const todayRow = (routineId: number, status: Execution['status']): Execution => ({
  executionId: status === 'COMPLETED' ? 100 : null,
  routineId,
  title: '러닝 30분',
  scheduledDate: TODAY,
  status,
  completedAt: null,
  photoUrl: null,
  memo: null,
  feedCardId: null,
  backfillable: status !== 'COMPLETED',
})

const LocationProbe = () => {
  const location = useLocation()
  return <div data-testid="location">{location.pathname + location.search}</div>
}

const renderPage = (initialEntry = '/challenges') => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/challenges" element={<ChallengesPage />} />
          <Route path="*" element={null} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return queryClient
}

const cardOf = async (title: string) =>
  (await screen.findByRole('link', { name: title })).closest('article')!

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T03:00:00Z`))
  vi.mocked(getCategories).mockResolvedValue(CATEGORIES)
  mockedGetRoutines.mockResolvedValue([])
  mockedGetExecutions.mockResolvedValue([])
  mockedGetRanking.mockResolvedValue({ rankings: [], myRanking: null, totalMembers: 0 })
  mockedGetMine.mockResolvedValue(pageOf([]))
  mockedGetPublic.mockResolvedValue(pageOf([]))
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('내 챌린지 탭', () => {
  it('진행 중 · 인증 전 — 일차 · D-day · 순위 · 오늘 인증하기 알약', async () => {
    mockedGetMine.mockResolvedValue(pageOf([challenge({})]))
    mockedGetRoutines.mockResolvedValue([routine({})])
    mockedGetExecutions.mockResolvedValue([todayRow(11, 'PENDING')])
    mockedGetRanking.mockResolvedValue({
      rankings: [],
      myRanking: { rank: 2, userId: 1, acceptedCount: 8, isMe: true },
      totalMembers: 5,
    })
    renderPage()

    const card = await cardOf('아침 러닝 21일')
    expect(within(card).getByText('10일차')).toBeInTheDocument()
    expect(within(card).getByText('D-11')).toBeInTheDocument()
    expect(await within(card).findByText('2위')).toBeInTheDocument()
    expect(within(card).getByText(/5명 중/)).toBeInTheDocument()
    expect(await within(card).findByRole('button', { name: '오늘 인증하기' })).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: '자세히' })).toHaveAttribute(
      'href',
      '/challenges/1'
    )
    // 순위는 limit=1로 — 상위 목록은 쓰지 않는다 (하위 결정 b)
    expect(mockedGetRanking).toHaveBeenCalledWith(1, 1)
    // 진행 중 필터는 END_IMMINENT로 보낸다 (선택지 4-A)
    expect(mockedGetMine).toHaveBeenCalledWith('ongoing', { page: 0, size: 12 })
    // 달성률은 서버에 없어 그리지 않는다
    expect(within(card).queryByText(/달성률/)).not.toBeInTheDocument()
  })

  it('오늘 인증하기 → 그 루틴의 인증 모달(#20)을 카드에서 바로 연다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    mockedGetMine.mockResolvedValue(pageOf([challenge({})]))
    mockedGetRoutines.mockResolvedValue([routine({})])
    mockedGetExecutions.mockResolvedValue([todayRow(11, 'PENDING')])
    renderPage()

    await user.click(await screen.findByRole('button', { name: '오늘 인증하기' }))

    expect(screen.getByRole('dialog', { name: '러닝 30분' })).toBeInTheDocument()
    expect(mockedGetExecutions).toHaveBeenCalledWith({
      routineId: 11,
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    })
  })

  it('인증했으면 ✓ 오늘 인증함 — 버튼이 아니라 글자다', async () => {
    mockedGetMine.mockResolvedValue(pageOf([challenge({})]))
    mockedGetRoutines.mockResolvedValue([routine({})])
    mockedGetExecutions.mockResolvedValue([todayRow(11, 'COMPLETED')])
    renderPage()

    const card = await cardOf('아침 러닝 21일')
    expect(await within(card).findByText('✓ 오늘 인증함')).toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: /인증/ })).not.toBeInTheDocument()
  })

  it('시작 전 — N일 뒤 시작 · 순위를 묻지 않는다 · 인증 자리 없음', async () => {
    mockedGetMine.mockResolvedValue(
      pageOf([challenge({ status: 'WAITING', startedAt: '2026-12-02', endedAt: '2026-12-22' })])
    )
    renderPage()

    const card = await cardOf('아침 러닝 21일')
    expect(within(card).getByText('2일 뒤 시작')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: '자세히 보기' })).toBeInTheDocument()
    expect(within(card).queryByRole('button')).not.toBeInTheDocument()
    expect(mockedGetRanking).not.toHaveBeenCalled()
    expect(within(card).queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('진행 중인데 내 루틴이 아직 없으면(시작 이벤트 전) 인증 자리를 비운다', async () => {
    mockedGetMine.mockResolvedValue(pageOf([challenge({})]))
    renderPage()

    const card = await cardOf('아침 러닝 21일')
    expect(within(card).getByRole('progressbar')).toBeInTheDocument()
    expect(within(card).getByRole('link', { name: '자세히 보기' })).toBeInTheDocument()
    expect(mockedGetExecutions).not.toHaveBeenCalled()
  })

  it('종료됨 필터 — URL에 두고, 기간 · N일 완주를 보인다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    mockedGetMine.mockImplementation(async (filter) =>
      filter === 'ended'
        ? pageOf([challenge({ status: 'ENDED', startedAt: '2026-10-01', endedAt: '2026-10-21' })])
        : pageOf([])
    )
    renderPage()

    await user.click(await screen.findByRole('button', { name: '종료됨' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/challenges?filter=ended')
    const card = await cardOf('아침 러닝 21일')
    expect(within(card).getByText('21일 완주')).toBeInTheDocument()
    expect(within(card).getByText(/10월 1일 ~ 10월 21일/)).toBeInTheDocument()
    expect(within(card).queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('비어 있으면 안내 + 둘러보기로 보낸다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderPage()

    expect(await screen.findByText('아직 참여 중인 챌린지가 없어요')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: '둘러보기' }))

    expect(screen.getByTestId('location')).toHaveTextContent('/challenges?tab=browse')
    expect(screen.getByRole('tab', { name: '둘러보기' })).toHaveAttribute('aria-selected', 'true')
  })

  it('오류 — 다시 시도', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    mockedGetMine.mockRejectedValueOnce(networkError())
    renderPage()

    expect(await screen.findByRole('alert')).toHaveTextContent('불러오지 못했어요')
    await user.click(screen.getByRole('button', { name: '다시 시도' }))

    expect(await screen.findByText('아직 참여 중인 챌린지가 없어요')).toBeInTheDocument()
  })
})

describe('둘러보기 탭', () => {
  it('시작 전만 나오는 이유를 한 줄로 · 툴팁', async () => {
    renderPage('/challenges?tab=browse')

    expect(screen.getByText('진행 중인 챌린지는 참여할 수 없어요.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '참여 제한 이유' })).toBeInTheDocument()
    expect(await screen.findByText('지금 참여할 수 있는 챌린지가 없어요')).toBeInTheDocument()
  })

  it('카드 — 루틴 · 기간(일수) · 남은 자리 · 카테고리, 정원이 차면 비활성', async () => {
    mockedGetPublic.mockResolvedValue(
      pageOf([
        challenge({
          challengeId: 1,
          status: 'WAITING',
          myRole: null,
          startedAt: '2026-12-01',
          endedAt: '2026-12-21',
        }),
        challenge({
          challengeId: 2,
          title: '찬물 샤워',
          status: 'WAITING',
          myRole: null,
          currentMembers: 10,
        }),
      ])
    )
    renderPage('/challenges?tab=browse')

    const open = await cardOf('아침 러닝 21일')
    expect(within(open).getByText('12월 1일 ~ 12월 21일', { exact: false })).toBeInTheDocument()
    expect(within(open).getByText('(21일)')).toBeInTheDocument()
    expect(within(open).getByText('5자리')).toBeInTheDocument()
    expect(within(open).getByText('시작 전')).toBeInTheDocument()
    expect(await within(open).findByText('🏃 운동')).toBeInTheDocument()
    expect(within(open).getByRole('button', { name: '참여하기' })).toBeEnabled()

    const full = await cardOf('찬물 샤워')
    expect(within(full).getByRole('button', { name: '정원이 찼어요' })).toBeDisabled()
    expect(within(full).queryByText(/자리/)).not.toBeInTheDocument()
  })

  it('참여하기 → 확인창 문구(요일 포함) · 취소에 포커스 · 확인 전에는 요청하지 않는다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    mockedGetPublic.mockResolvedValue(
      pageOf([
        challenge({
          status: 'WAITING',
          myRole: null,
          title: '매일 영어 10분',
          routineTitle: '영어 공부 10분',
          scheduleType: 'SPECIFIC_DAYS',
          daysOfWeek: ['FRI', 'MON', 'WED'],
          currentMembers: 3,
          maxMembers: 15,
          startedAt: '2026-12-02',
          endedAt: '2026-12-31',
        }),
      ])
    )
    renderPage('/challenges?tab=browse')

    await user.click(await screen.findByRole('button', { name: '참여하기' }))
    const dialog = screen.getByRole('dialog', { name: '‘매일 영어 10분’에 참여할까요?' })

    expect(within(dialog).getByText('3/15명')).toBeInTheDocument()
    expect(within(dialog).getByText(/2일 뒤 시작/)).toBeInTheDocument()
    expect(within(dialog).getByText('월·수·금 · 멤버 전원이 같은 루틴을 해요')).toBeInTheDocument()
    expect(within(dialog).getByText('30일 동안 이어져요')).toBeInTheDocument()
    expect(within(dialog).getByText('시작하면 내 루틴에 자동으로 생겨요')).toBeInTheDocument()
    expect(
      within(dialog).getByText('지난 날짜 인증도 3일 안에만 채울 수 있어요 — 개인 루틴과 달라요.')
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText('다만 시작한 뒤에 나가면 다시 참여할 수 없어요.')
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: '취소' })).toHaveFocus()
    expect(mockedJoin).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole('button', { name: '취소' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(mockedJoin).not.toHaveBeenCalled()
  })

  it('참여하면 창을 닫고 목록을 다시 받는다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    mockedGetPublic.mockResolvedValue(pageOf([challenge({ status: 'WAITING', myRole: null })]))
    mockedJoin.mockResolvedValue()
    renderPage('/challenges?tab=browse')

    await user.click(await screen.findByRole('button', { name: '참여하기' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '참여하기' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(mockedJoin).toHaveBeenCalledWith(1)
    await waitFor(() => expect(mockedGetPublic).toHaveBeenCalledTimes(2))
  })

  it('정원이 먼저 찼으면 이유를 보이고 목록을 다시 받는다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    mockedGetPublic.mockResolvedValue(pageOf([challenge({ status: 'WAITING', myRole: null })]))
    mockedJoin.mockRejectedValue(
      apiError(409, { success: false, message: '', errorCode: 'CHALLENGE_FULL' })
    )
    renderPage('/challenges?tab=browse')

    await user.click(await screen.findByRole('button', { name: '참여하기' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: '참여하기' }))

    expect(
      await within(screen.getByRole('dialog')).findByText('정원이 찼어요.')
    ).toBeInTheDocument()
    await waitFor(() => expect(mockedGetPublic).toHaveBeenCalledTimes(2))
  })

  it('더 보기 — 다음 페이지를 이어 붙인다', async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    mockedGetPublic.mockImplementation(async ({ page }) =>
      page === 0
        ? pageOf([challenge({ challengeId: 1, status: 'WAITING', myRole: null })], 0, 2)
        : pageOf(
            [challenge({ challengeId: 2, title: '물 2L', status: 'WAITING', myRole: null })],
            1,
            2
          )
    )
    renderPage('/challenges?tab=browse')

    await user.click(await screen.findByRole('button', { name: '더 보기' }))

    expect(await screen.findByRole('link', { name: '물 2L' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '아침 러닝 21일' })).toBeInTheDocument()
    expect(mockedGetPublic).toHaveBeenLastCalledWith({ page: 1, size: 12 })
    expect(screen.queryByRole('button', { name: '더 보기' })).not.toBeInTheDocument()
  })
})

describe('리뷰 반영 (Codex PR ① 리뷰)', () => {
  const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

  const setupVerifiable = () => {
    mockedGetMine.mockResolvedValue(pageOf([challenge({})]))
    mockedGetRoutines.mockResolvedValue([routine({})])
    mockedGetExecutions.mockResolvedValue([todayRow(11, 'PENDING')])
    mockedComplete.mockResolvedValue({
      executionId: 100,
      routineId: 11,
      scheduledDate: TODAY,
      status: 'COMPLETED',
      completedAt: null,
      photoUrl: null,
      feedCardId: 1,
    })
  }

  it('1 · 열어 둔 채 자정을 넘겨도 연 날짜로 인증한다', async () => {
    const u = user()
    setupVerifiable()
    // 서울 23:59
    vi.setSystemTime(new Date(`${TODAY}T14:59:00Z`))
    const queryClient = renderPage()

    await u.click(await screen.findByRole('button', { name: '오늘 인증하기' }))
    // 서울 00:01 — 목록이 다시 받아지며 화면이 새 오늘로 다시 그려진다
    // 새로 받은 목록이 달라야(멤버가 늘었다) 화면이 다시 그려진다 — 같은 데이터면 React Query가 렌더를 건너뛴다
    vi.setSystemTime(new Date(`${TODAY}T15:01:00Z`))
    mockedGetMine.mockResolvedValue(pageOf([challenge({ currentMembers: 6 })]))
    await act(() => queryClient.invalidateQueries())
    await u.click(screen.getByRole('button', { name: '인증 완료' }))

    await waitFor(() => expect(mockedComplete).toHaveBeenCalled())
    expect(mockedComplete.mock.calls[0].slice(0, 2)).toEqual([11, TODAY])
  })

  it('2 · 저장 뒤 다시 받기에 실패하면 탭을 오가도 낡은 오늘 인증하기를 다시 보이지 않는다', async () => {
    const u = user()
    setupVerifiable()
    renderPage()

    await u.click(await screen.findByRole('button', { name: '오늘 인증하기' }))
    // 저장 뒤 다시 받기부터 계속 실패한다 — 캐시에는 저장 전 PENDING이 남는다
    mockedGetExecutions.mockRejectedValue(networkError())
    // 시계가 멈춰 있으면 저장 시각과 조회 시각이 같아진다 — 저장은 조회보다 뒤에 일어난다
    vi.setSystemTime(new Date(`${TODAY}T03:00:30Z`))
    await u.click(screen.getByRole('button', { name: '인증 완료' }))
    // 오른쪽 위 ×도 이름이 '닫기'다 — 버튼 줄의 [닫기]를 누른다
    await u.click((await screen.findAllByRole('button', { name: '닫기' })).at(-1)!)

    await u.click(screen.getByRole('tab', { name: '둘러보기' }))
    await u.click(screen.getByRole('tab', { name: '내 챌린지' }))

    const card = await cardOf('아침 러닝 21일')
    await waitFor(() => expect(mockedGetExecutions.mock.calls.length).toBeGreaterThan(2))
    expect(within(card).queryByRole('button', { name: '오늘 인증하기' })).not.toBeInTheDocument()
  })

  it('3 · 참여 직후 목록을 다시 받는 동안 더 보기를 막는다 — 재조회를 취소하지 않게', async () => {
    const u = user()
    const first = pageOf(
      [
        challenge({ challengeId: 1, status: 'WAITING', myRole: null }),
        challenge({ challengeId: 2, title: '물 2L', status: 'WAITING', myRole: null }),
      ],
      0,
      2
    )
    let resolveRefetch: (page: ChallengePage) => void = () => {}
    mockedGetPublic
      .mockResolvedValueOnce(first)
      .mockImplementationOnce(() => new Promise((resolve) => (resolveRefetch = resolve)))
    mockedJoin.mockResolvedValue()
    renderPage('/challenges?tab=browse')

    await u.click((await screen.findAllByRole('button', { name: '참여하기' }))[0])
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: '참여하기' }))

    await waitFor(() => expect(mockedGetPublic).toHaveBeenCalledTimes(2))
    expect(screen.getByRole('button', { name: '더 보기', hidden: true })).toBeDisabled()

    await act(async () => resolveRefetch({ ...first, content: first.content.slice(1) }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('button', { name: '더 보기' })).toBeEnabled()
  })

  it('4 · 참여한 카드가 사라지면 같은 자리의 다음 카드 제목으로 포커스를 옮긴다', async () => {
    const u = user()
    const a = challenge({ challengeId: 1, status: 'WAITING', myRole: null })
    const b = challenge({ challengeId: 2, title: '물 2L', status: 'WAITING', myRole: null })
    mockedGetPublic.mockResolvedValueOnce(pageOf([a, b])).mockResolvedValue(pageOf([b]))
    mockedJoin.mockResolvedValue()
    renderPage('/challenges?tab=browse')

    await u.click((await screen.findAllByRole('button', { name: '참여하기' }))[0])
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: '참여하기' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('link', { name: '물 2L' })).toHaveFocus()
  })

  it('4 · 마지막 카드였으면 둘러보기 탭으로 옮긴다', async () => {
    const u = user()
    mockedGetPublic
      .mockResolvedValueOnce(pageOf([challenge({ status: 'WAITING', myRole: null })]))
      .mockResolvedValue(pageOf([]))
    mockedJoin.mockResolvedValue()
    renderPage('/challenges?tab=browse')

    await u.click(await screen.findByRole('button', { name: '참여하기' }))
    await u.click(within(screen.getByRole('dialog')).getByRole('button', { name: '참여하기' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByRole('tab', { name: '둘러보기' })).toHaveFocus()
  })
})
