import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { getCategories } from '@/api/category'
import { createChallenge } from '@/api/challenge'
import { apiError } from '@/test/axiosError'
import type { ChallengeDetail } from '@/types/challenge'
import type { Category } from '@/types/routine'
import ChallengeNewPage from './ChallengeNewPage'

vi.mock('@/api/challenge', () => ({ createChallenge: vi.fn() }))
vi.mock('@/api/category', () => ({ getCategories: vi.fn() }))

const mockedCreate = vi.mocked(createChallenge)

const TODAY = '2026-11-30'
const CATEGORIES: Category[] = [{ code: 'EXERCISE', name: '운동', icon: '🏃', displayOrder: 1 }]

const CREATED: ChallengeDetail = {
  challengeId: 42,
  title: '아침 러닝 21일',
  description: '',
  categoryCode: 'EXERCISE',
  imageUrl: null,
  status: 'WAITING',
  startedAt: '2026-12-01',
  endedAt: '2026-12-21',
  currentMembers: 1,
  maxMembers: 10,
  routineTitle: '러닝 30분',
  scheduleType: 'DAILY',
  daysOfWeek: null,
  targetCount: null,
  myRole: 'LEADER',
  creatorUserId: 1,
}

const LocationProbe = () => {
  const location = useLocation()
  return <div data-testid="location">{location.pathname}</div>
}

const renderPage = () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/challenges', '/challenges/new']} initialIndex={1}>
        <Routes>
          <Route path="/challenges/new" element={<ChallengeNewPage />} />
          <Route path="/challenges/:id" element={<div>상세 화면</div>} />
          <Route path="/challenges" element={<div>목록 화면</div>} />
        </Routes>
        <LocationProbe />
      </MemoryRouter>
    </QueryClientProvider>
  )
  return queryClient
}

const user = () => userEvent.setup({ advanceTimers: vi.advanceTimersByTime })

/** 필수 칸을 채운다 — 날짜 입력은 직접 값으로 넣는다(jsdom의 date 입력은 타이핑을 받지 않는다) */
const fillRequired = async (u: ReturnType<typeof user>) => {
  await u.type(screen.getByLabelText('챌린지 이름'), '아침 러닝 21일')
  await u.click(await screen.findByRole('button', { name: /운동/ }))
  await u.type(screen.getByLabelText('루틴 이름'), '러닝 30분')
  await u.type(screen.getByLabelText('최대 인원'), '10')
  fireEvent.input(screen.getByLabelText('시작일'), { target: { value: '2026-12-01' } })
  fireEvent.input(screen.getByLabelText('종료일'), { target: { value: '2026-12-21' } })
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T03:00:00Z`))
  vi.mocked(getCategories).mockResolvedValue(CATEGORIES)
})

afterEach(() => {
  vi.useRealTimers()
  vi.clearAllMocks()
})

describe('챌린지 만들기', () => {
  it('상한 · 규칙을 입력 옆에 상시 보인다 — 인원 문구 · 툴팁 · 카테고리 변경 불가 · 선호 시각', async () => {
    renderPage()

    expect(await screen.findByText(/시작한 뒤에는/)).toHaveTextContent(
      '2~20명까지 정할 수 있어요. 시작한 뒤에는 늘리는 것만 됩니다.'
    )
    expect(screen.getByRole('button', { name: '인원 상한 이유' })).toBeInTheDocument()
    expect(screen.getByText('카테고리는 만든 뒤에 바꿀 수 없어요.')).toBeInTheDocument()
    expect(
      screen.getByText('시작일은 내일부터, 기간은 최대 100일까지 정할 수 있어요.')
    ).toBeVisible()
    expect(
      screen.getByRole('button', { name: '방장이 알림 시각을 정하지 않는 이유' })
    ).toBeInTheDocument()
    // 공개/비공개 토글 · 선호 시각 입력 · 대표 이미지는 두지 않는다
    expect(screen.queryByText(/비공개/)).not.toBeInTheDocument()
    expect(document.querySelector('input[type="time"]')).toBeNull()
    expect(screen.getByLabelText('시작일')).toHaveAttribute('min', '2026-12-01')
  })

  it('요일 지정을 고르면 요일이 멤버 전원에게 고정된다는 경고가 뜬다', async () => {
    const u = user()
    renderPage()

    expect(screen.queryByText('고른 요일이 멤버 전원에게 고정돼요.')).not.toBeInTheDocument()
    await u.click(await screen.findByRole('button', { name: '요일 지정' }))

    expect(screen.getByText('고른 요일이 멤버 전원에게 고정돼요.')).toBeInTheDocument()
    expect(screen.getByText('참가자들의 생활 패턴을 생각해서 정해 주세요.')).toBeInTheDocument()
  })

  it('만들면 요청을 보내고 그 챌린지 상세로 기록을 바꿔 간다', async () => {
    const u = user()
    mockedCreate.mockResolvedValue(CREATED)
    renderPage()
    await fillRequired(u)

    await u.click(screen.getByRole('button', { name: '챌린지 만들기' }))

    expect(await screen.findByText('상세 화면')).toBeInTheDocument()
    expect(screen.getByTestId('location')).toHaveTextContent('/challenges/42')
    expect(mockedCreate).toHaveBeenCalledWith({
      title: '아침 러닝 21일',
      description: null,
      isPublic: true,
      maxMembers: 10,
      categoryCode: 'EXERCISE',
      startedAt: '2026-12-01',
      endedAt: '2026-12-21',
      routineTitle: '러닝 30분',
      scheduleType: 'DAILY',
      daysOfWeek: null,
      targetCount: null,
    })
  })

  it('빈 폼은 보내지 않고 칸마다 이유를 보인다', async () => {
    const u = user()
    renderPage()

    await u.click(await screen.findByRole('button', { name: '챌린지 만들기' }))

    expect(await screen.findByText('챌린지 이름을 입력해 주세요.')).toBeInTheDocument()
    expect(screen.getByText('카테고리를 선택해 주세요.')).toBeInTheDocument()
    expect(screen.getByText('루틴 이름을 입력해 주세요.')).toBeInTheDocument()
    expect(screen.getByText('최대 인원은 2~20명 사이로 입력해 주세요.')).toBeInTheDocument()
    expect(screen.getByText('시작일을 선택해 주세요.')).toBeInTheDocument()
    expect(mockedCreate).not.toHaveBeenCalled()
  })

  it('서버가 거절하면 그 이유를 버튼 위에 보이고 폼은 그대로 둔다', async () => {
    const u = user()
    mockedCreate.mockRejectedValue(
      apiError(400, {
        success: false,
        message: '챌린지 기간은 100일 이하여야 합니다.',
        errorCode: 'VALIDATION_FAILED',
      })
    )
    renderPage()
    await fillRequired(u)

    await u.click(screen.getByRole('button', { name: '챌린지 만들기' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      '챌린지 기간은 100일 이하여야 합니다.'
    )
    expect(screen.getByLabelText('챌린지 이름')).toHaveValue('아침 러닝 21일')
    await waitFor(() => expect(screen.getByRole('button', { name: '챌린지 만들기' })).toBeEnabled())
  })
})

describe('리뷰 반영 (Codex PR ③ 리뷰)', () => {
  it('1 · 응답을 기다리는 사이 목록으로 떠났으면 만든 뒤 상세로 끌고 가지 않는다', async () => {
    const u = user()
    let resolveCreate: (value: ChallengeDetail) => void = () => {}
    mockedCreate.mockImplementation(() => new Promise((resolve) => (resolveCreate = resolve)))
    renderPage()
    await fillRequired(u)

    await u.click(screen.getByRole('button', { name: '챌린지 만들기' }))
    await u.click(screen.getByRole('link', { name: '‹ 챌린지' }))
    expect(await screen.findByText('목록 화면')).toBeInTheDocument()

    await act(async () => resolveCreate(CREATED))

    expect(screen.getByTestId('location')).toHaveTextContent('/challenges')
    expect(screen.getByTestId('location')).not.toHaveTextContent('/challenges/42')
  })

  it('2 · 서버 검증 실패는 사유를 칸에 붙이고, 칸이 없는 사유만 버튼 위에 보인다', async () => {
    const u = user()
    mockedCreate.mockRejectedValue(
      apiError(400, {
        success: false,
        message: '유효성 검사에 실패했습니다.',
        errorCode: 'VALIDATION_FAILED',
        data: {
          periodWithinLimit: '챌린지 기간은 100일 이하여야 합니다.',
          title: '챌린지 이름은 100자 이하여야 합니다.',
          publicChallenge: 'MVP에서는 공개 챌린지만 만들 수 있습니다.',
        },
      })
    )
    renderPage()
    await fillRequired(u)

    await u.click(screen.getByRole('button', { name: '챌린지 만들기' }))

    expect(await screen.findByText('챌린지 기간은 100일 이하여야 합니다.')).toBeInTheDocument()
    expect(screen.getByText('챌린지 이름은 100자 이하여야 합니다.')).toBeInTheDocument()
    // 칸이 없는 사유는 버튼 위에 — 공통 문구("유효성 검사에 실패했습니다.")만 보이지 않는다
    expect(screen.getByText('MVP에서는 공개 챌린지만 만들 수 있습니다.')).toBeInTheDocument()
    expect(screen.queryByText('유효성 검사에 실패했습니다.')).not.toBeInTheDocument()
    // 첫 칸으로 포커스
    expect(screen.getByLabelText('종료일')).toHaveFocus()
  })
})
