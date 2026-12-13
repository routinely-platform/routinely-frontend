import { useEffect, useState } from 'react'
import { serverToday } from '@/utils/routine'

const DAY_MS = 24 * 60 * 60 * 1000
// 서버 시간대(Asia/Seoul)는 일광 절약 시간이 없어 UTC+9로 고정이다
const SEOUL_OFFSET_MS = 9 * 60 * 60 * 1000

/** 다음 서울 자정까지 남은 시간(ms) */
export function msUntilNextServerMidnight(now: number = Date.now()): number {
  const seoul = now + SEOUL_OFFSET_MS
  return DAY_MS - (seoul % DAY_MS)
}

/**
 * 서버 기준 오늘 — 서울 자정이 지나면 스스로 다시 그린다.
 * 날짜 입력의 `min`처럼 "그려 둔 하한"이 자정을 넘겨 낡지 않게 한다(FE #15 PR ③ 리뷰 3).
 * 제출 검증은 따로 제출 순간에 다시 잰다 — 이 훅은 선택기가 보여 주는 범위만 맞춘다
 */
export function useServerToday(): string {
  const [today, setToday] = useState(() => serverToday())

  useEffect(() => {
    // 자정 직후에 한 번 — 1초 여유를 둬 타이머가 조금 일찍 깨어도 전날로 남지 않게 한다
    const timer = setTimeout(() => setToday(serverToday()), msUntilNextServerMidnight() + 1000)
    return () => clearTimeout(timer)
  }, [today])

  return today
}
