import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/authStore'
import AppLayout from './AppLayout'

vi.mock('@/api/auth', () => ({ postLogout: vi.fn() }))

const renderLayout = () =>
  render(
    <MemoryRouter initialEntries={['/feed']}>
      <Routes>
        <Route element={<AppLayout />}>
          <Route path="/feed" element={<button type="button">본문 버튼</button>} />
        </Route>
      </Routes>
    </MemoryRouter>
  )

describe('AppLayout', () => {
  beforeEach(() => {
    useAuthStore.setState({
      isLoading: false,
      isAuthenticated: true,
      accessToken: 'token',
      user: { userId: 1, email: 'me@example.com', nickname: '나', profileImageUrl: null },
    })
  })

  it('DOM 순서는 보이는 순서와 같다 — 헤더 · 건너뛰기 링크 · 본문 · 탭바', () => {
    renderLayout()

    const header = screen.getByRole('banner')
    const skip = screen.getByRole('link', { name: '주 메뉴로 건너뛰기' })
    const main = screen.getByRole('main')
    // jsdom은 미디어쿼리를 적용하지 않아 두 nav가 모두 있다. 마지막이 탭바다
    const tabBar = screen.getAllByRole('navigation', { name: '주 메뉴' }).at(-1)!

    const follows = (a: Node, b: Node) =>
      Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING)
    expect(follows(header, skip)).toBe(true)
    expect(follows(skip, main)).toBe(true)
    expect(follows(main, tabBar)).toBe(true)
  })

  it('건너뛰기 링크를 누르면 탭바의 첫 메뉴로 포커스가 간다', async () => {
    const user = userEvent.setup()
    renderLayout()

    const skip = screen.getByRole('link', { name: '주 메뉴로 건너뛰기' })
    skip.focus()
    await user.keyboard('{Enter}')

    const tabBar = screen.getAllByRole('navigation', { name: '주 메뉴' }).at(-1)!
    expect(document.activeElement).toBe(within(tabBar).getByRole('link', { name: '홈' }))
  })
})
