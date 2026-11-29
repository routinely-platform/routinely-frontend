import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import TabBar from './TabBar'
import { ACTIVE_CASES, NAV_LABELS } from './navTestCases'

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <TabBar />
    </MemoryRouter>
  )

const getNav = () => screen.getByRole('navigation', { name: '주 메뉴' })

describe('TabBar', () => {
  it('주 메뉴 다섯 개를 아이콘 아래 라벨과 함께 렌더한다', () => {
    renderAt('/')

    const links = within(getNav()).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([...NAV_LABELS])
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/',
      '/routines',
      '/challenges',
      '/feed',
      '/statistics',
    ])
  })

  it.each(ACTIVE_CASES)('%s에서 활성 메뉴는 %s', (path, active) => {
    renderAt(path)

    const current = within(getNav())
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')

    expect(current.map((link) => link.textContent)).toEqual(active ? [active] : [])
  })

  it('Tab 키로 다섯 메뉴에 차례로 닿는다', async () => {
    const user = userEvent.setup()
    renderAt('/feed')

    for (const label of NAV_LABELS) {
      await user.tab()
      expect(document.activeElement).toBe(within(getNav()).getByRole('link', { name: label }))
    }
  })
})
