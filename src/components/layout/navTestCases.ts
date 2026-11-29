/**
 * Header · TabBar가 함께 쓰는 활성 판정 케이스.
 * 기대값이 null이면 활성 주 메뉴가 없어야 한다.
 */
export const ACTIVE_CASES: ReadonlyArray<readonly [path: string, active: string | null]> = [
  ['/', '홈'],
  ['/routines', '내 루틴'],
  ['/routines/new', '내 루틴'],
  ['/routines/42', '내 루틴'],
  ['/challenges', '챌린지'],
  ['/feed', '피드'],
  ['/statistics', '통계'],
  // 주 메뉴가 아닌 화면
  ['/profile', null],
  // 접두사만 같은 경로(404) — startsWith 판정이면 '내 루틴'이 켜졌다
  ['/routines-xxx', null],
]

export const NAV_LABELS = ['홈', '내 루틴', '챌린지', '피드', '통계'] as const
