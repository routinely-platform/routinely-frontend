import { useRef, type MouseEvent } from 'react'
import { Outlet } from 'react-router-dom'
import Header from './Header'
import TabBar from './TabBar'
import styles from './AppLayout.module.css'

/**
 * Header · main · TabBar 세 행. 스크롤은 main만 한다.
 * h-dvh — 100vh는 모바일 Safari에서 주소창 높이까지 포함해 아래 탭바가 가려질 수 있다.
 */
export default function AppLayout() {
  const tabBarRef = useRef<HTMLElement>(null)

  // 탭바는 DOM상 본문 뒤라(보이는 순서와 같게) 순방향 Tab은 본문을 다 지나야 닿는다.
  // 건너뛰기 링크로 첫 메뉴에 바로 포커스를 준다. 해시 이동은 포커스를 옮기지 않으므로 직접 옮긴다
  const handleSkipToNav = (e: MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault()
    tabBarRef.current?.querySelector('a')?.focus()
  }

  return (
    <div className="flex flex-col h-dvh">
      <Header />
      <div className={styles.skipLinkSlot}>
        <a href="#main-nav" className={styles.skipLink} onClick={handleSkipToNav}>
          주 메뉴로 건너뛰기
        </a>
      </div>
      <main className="flex-1 overflow-y-auto" style={{ background: 'var(--bg)' }}>
        <Outlet />
      </main>
      <TabBar ref={tabBarRef} />
    </div>
  )
}
