import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { postLogout } from '@/api/auth'
import { useAuthStore } from '@/stores/authStore'
import { RoutinelyWordmark } from '@/components/common/Logo'
import { clearAuthSessionAndRedirect } from '@/utils/authSession'
import { cn } from '@/utils/cn'
import { NAV_ITEMS } from './navItems'
import NavIcon from './NavIcon'
import styles from './Header.module.css'

const ICON_PATHS: Record<'chevronDown' | 'user' | 'logout', ReactNode> = {
  chevronDown: <path d="M6 9l6 6 6-6" />,
  user: (
    <>
      <path d="M12 13a4 4 0 100-8 4 4 0 000 8z" />
      <path d="M5 21a7 7 0 0114 0" />
    </>
  ),
  logout: (
    <>
      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </>
  ),
}

function ProfileMenuIcon({ name }: { name: 'chevronDown' | 'user' | 'logout' }) {
  return (
    <svg
      width={16}
      height={16}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON_PATHS[name]}
    </svg>
  )
}

export default function Header() {
  const { user } = useAuthStore()
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const profileMenuRef = useRef<HTMLDivElement>(null)

  const initial = user?.nickname?.[0] ?? '?'

  useEffect(() => {
    if (!isProfileMenuOpen) {
      return
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!profileMenuRef.current?.contains(event.target as Node)) {
        setIsProfileMenuOpen(false)
      }
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsProfileMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.removeEventListener('mousedown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isProfileMenuOpen])

  const handleProfileMenuToggle = () => {
    setIsProfileMenuOpen((prev) => !prev)
  }

  const handleMenuClose = () => {
    setIsProfileMenuOpen(false)
  }

  const handleLogout = async () => {
    if (isLoggingOut) {
      return
    }

    setIsLoggingOut(true)

    try {
      await postLogout()
    } catch {
      // best-effort: 서버 로그아웃 실패와 무관하게 클라이언트 세션은 종료한다.
    } finally {
      handleMenuClose()
      clearAuthSessionAndRedirect()
      setIsLoggingOut(false)
    }
  }

  return (
    <header className={styles.appHeader}>
      <Link to="/" aria-label="홈으로" className={styles.brand}>
        <RoutinelyWordmark size={26} />
      </Link>

      <nav className={styles.nav} aria-label="주 메뉴">
        {NAV_ITEMS.map((item) => (
          // 활성 항목에는 NavLink가 aria-current="page"를 붙인다
          <NavLink
            key={item.id}
            to={item.path}
            end={item.end}
            className={({ isActive }) =>
              cn(styles.navItem, isActive ? styles.navItemActive : styles.navItemInactive)
            }
          >
            {({ isActive }) => (
              <>
                <div className={styles.navContent}>
                  <NavIcon name={item.icon} />
                  {item.label}
                </div>
                <div className={cn(styles.navIndicator, isActive && styles.navIndicatorActive)} />
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className={styles.actions}>
        <div className={styles.profileMenuWrapper} ref={profileMenuRef}>
          <button
            type="button"
            aria-label="프로필 메뉴"
            aria-expanded={isProfileMenuOpen}
            aria-haspopup="menu"
            className={cn(styles.profileTrigger, isProfileMenuOpen && styles.profileTriggerOpen)}
            onClick={handleProfileMenuToggle}
          >
            <span className={styles.profileAvatar}>
              {user?.profileImageUrl ? (
                <img src={user.profileImageUrl} alt="" className={styles.avatarImage} />
              ) : (
                initial
              )}
            </span>
            <span className={styles.profileMenuChevron}>
              <ProfileMenuIcon name="chevronDown" />
            </span>
          </button>

          {isProfileMenuOpen && (
            <div className={styles.profileMenu} role="menu" aria-label="프로필 메뉴">
              <div className={styles.profileMenuHeader}>
                <span className={styles.profileMenuHeaderAvatar}>
                  {user?.profileImageUrl ? (
                    <img src={user.profileImageUrl} alt="" className={styles.avatarImage} />
                  ) : (
                    initial
                  )}
                </span>
                <div className={styles.profileMenuHeaderInfo}>
                  <div className={styles.profileMenuHeaderName}>{user?.nickname}</div>
                  <div className={styles.profileMenuHeaderEmail}>{user?.email}</div>
                </div>
              </div>

              <div className={styles.profileMenuItems}>
                <Link
                  to="/profile"
                  role="menuitem"
                  className={styles.profileMenuItem}
                  onClick={handleMenuClose}
                >
                  <ProfileMenuIcon name="user" />
                  <span>마이페이지</span>
                </Link>

                <div className={styles.profileMenuDivider} role="separator" />

                <button
                  type="button"
                  role="menuitem"
                  className={cn(styles.profileMenuItem, styles.profileMenuItemDanger)}
                  onClick={handleLogout}
                  disabled={isLoggingOut}
                >
                  <ProfileMenuIcon name="logout" />
                  <span>{isLoggingOut ? '로그아웃 중...' : '로그아웃'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
