import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useAuthStore } from '@/stores/authStore'
import Header from './Header'
import { ACTIVE_CASES, NAV_LABELS } from './navTestCases'

vi.mock('@/api/auth', () => ({ postLogout: vi.fn() }))

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Header />
    </MemoryRouter>
  )

const getNav = () => screen.getByRole('navigation', { name: '주 메뉴' })

describe('Header 주 메뉴', () => {
  beforeEach(() => {
    useAuthStore.setState({
      isLoading: false,
      isAuthenticated: true,
      accessToken: 'token',
      user: { userId: 1, email: 'me@example.com', nickname: '나', profileImageUrl: null },
    })
  })

  it('주 메뉴 다섯 개를 렌더한다', () => {
    renderAt('/')

    const links = within(getNav()).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([...NAV_LABELS])
  })

  it.each(ACTIVE_CASES)('%s에서 활성 메뉴는 %s', (path, active) => {
    renderAt(path)

    const current = within(getNav())
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')

    expect(current.map((link) => link.textContent)).toEqual(active ? [active] : [])
  })

  it('Tab 키로 브랜드 다음 다섯 메뉴에 차례로 닿고, 그다음 프로필 메뉴로 간다', async () => {
    const user = userEvent.setup()
    renderAt('/feed')

    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('link', { name: '홈으로' }))

    for (const label of NAV_LABELS) {
      await user.tab()
      expect(document.activeElement).toBe(within(getNav()).getByRole('link', { name: label }))
    }

    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: '프로필 메뉴' }))
  })
})
