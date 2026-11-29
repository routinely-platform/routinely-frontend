import type { Ref } from 'react'
import { NavLink } from 'react-router-dom'
import { cn } from '@/utils/cn'
import { NAV_ITEMS } from './navItems'
import NavIcon from './NavIcon'
import styles from './TabBar.module.css'

interface TabBarProps {
  /** 건너뛰기 링크가 첫 메뉴로 포커스를 옮길 때 쓴다 */
  ref?: Ref<HTMLElement>
}

/**
 * 좁은 화면(≤900px)의 주 메뉴 — 아이콘 아래 라벨(screens.md §3).
 * 아이콘만 두면 hover가 없는 모바일에서 다섯 개가 무엇인지 알 수 없다.
 * 넓은 화면에서는 CSS로 숨기고 Header의 nav가 같은 역할을 한다.
 */
const TabBar = ({ ref }: TabBarProps) => (
  <nav ref={ref} id="main-nav" className={styles.tabBar} aria-label="주 메뉴">
    {NAV_ITEMS.map((item) => (
      <NavLink
        key={item.id}
        to={item.path}
        end={item.end}
        className={({ isActive }) => cn(styles.tab, isActive && styles.tabActive)}
      >
        <NavIcon name={item.icon} size={20} />
        <span>{item.label}</span>
      </NavLink>
    ))}
  </nav>
)

export default TabBar
