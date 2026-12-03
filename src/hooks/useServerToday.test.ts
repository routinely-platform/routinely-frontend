import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { msUntilNextServerMidnight, useServerToday } from './useServerToday'

afterEach(() => vi.useRealTimers())

describe('msUntilNextServerMidnight', () => {
  it('서울 기준 다음 자정까지 — UTC 14:59:30는 서울 23:59:30이라 30초', () => {
    expect(msUntilNextServerMidnight(Date.parse('2026-11-30T14:59:30Z'))).toBe(30_000)
  })

  it('서울 자정 정각이면 하루', () => {
    expect(msUntilNextServerMidnight(Date.parse('2026-11-30T15:00:00Z'))).toBe(86_400_000)
  })
})

describe('useServerToday — PR ③ 리뷰 3', () => {
  it('서울 자정이 지나면 스스로 다음 날로 다시 그린다', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-11-30T14:59:30Z'))
    const { result } = renderHook(() => useServerToday())
    expect(result.current).toBe('2026-11-30')

    act(() => vi.advanceTimersByTime(31_000))
    expect(result.current).toBe('2026-12-01')

    // 다음 자정도 이어서 — 하루 뒤
    act(() => vi.advanceTimersByTime(86_400_000))
    expect(result.current).toBe('2026-12-02')
  })
})
