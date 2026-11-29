/**
 * 주 메뉴 다섯 개 — 상단 Header(넓은 화면)와 하단 TabBar(≤900px)가 함께 쓴다.
 * 활성 판정은 각 내비의 `NavLink`가 한다. 경로 세그먼트 단위로 비교하므로
 * `/routines/new`는 '내 루틴'이 활성이고 `/routines-xxx`(404)는 아무것도 활성이 아니다.
 * `/`는 모든 경로의 접두사라 `end`가 있어야 홈에서만 활성이 된다.
 */
export const NAV_ITEMS = [
  { id: 'home', label: '홈', path: '/', icon: 'home', end: true },
  { id: 'routines', label: '내 루틴', path: '/routines', icon: 'repeat', end: false },
  { id: 'challenges', label: '챌린지', path: '/challenges', icon: 'trophy', end: false },
  { id: 'feed', label: '피드', path: '/feed', icon: 'feed', end: false },
  { id: 'stats', label: '통계', path: '/statistics', icon: 'chart', end: false },
] as const

export type NavIconName = (typeof NAV_ITEMS)[number]['icon']
