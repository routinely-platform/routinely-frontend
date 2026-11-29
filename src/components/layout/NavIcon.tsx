import type { ReactNode } from 'react'
import type { NavIconName } from './navItems'

const NAV_ICON_PATHS: Record<NavIconName, ReactNode> = {
  home: <path d="M3 11l9-8 9 8v10a1 1 0 01-1 1h-5v-7h-6v7H4a1 1 0 01-1-1V11z" />,
  repeat: (
    <>
      <path d="M17 1l4 4-4 4" />
      <path d="M3 11V9a4 4 0 014-4h14" />
      <path d="M7 23l-4-4 4-4" />
      <path d="M21 13v2a4 4 0 01-4 4H3" />
    </>
  ),
  trophy: (
    <>
      <path d="M8 4h8v6a4 4 0 01-8 0V4z" />
      <path d="M16 6h3v2a3 3 0 01-3 3M8 6H5v2a3 3 0 003 3" />
      <path d="M9 19h6M10 14v5h4v-5" />
    </>
  ),
  feed: <path d="M4 6h16M4 12h10M4 18h16" />,
  chart: (
    <>
      <path d="M3 21h18" />
      <rect x="5" y="11" width="3" height="8" />
      <rect x="11" y="6" width="3" height="13" />
      <rect x="17" y="14" width="3" height="5" />
    </>
  ),
}

interface NavIconProps {
  name: NavIconName
  size?: number
}

const NavIcon = ({ name, size = 16 }: NavIconProps) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {NAV_ICON_PATHS[name]}
  </svg>
)

export default NavIcon
