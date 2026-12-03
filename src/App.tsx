import { Routes, Route } from 'react-router-dom'
import { useInitAuth } from '@/hooks/useInitAuth'
import ProtectedRoute from '@/components/common/ProtectedRoute'
import PublicOnlyRoute from '@/components/common/PublicOnlyRoute'
import AppLayout from '@/components/layout/AppLayout'
import LoginPage from '@/pages/LoginPage'
import SignupPage from '@/pages/SignupPage'
import HomePage from '@/pages/HomePage'
import RoutinesPage from '@/pages/RoutinesPage'
import RoutineNewPage from '@/pages/RoutineNewPage'
import RoutineDetailPage from '@/pages/RoutineDetailPage'
import ChallengesPage from '@/pages/ChallengesPage'
import ChallengeDetailPage from '@/pages/ChallengeDetailPage'
import ChallengeNewPage from '@/pages/ChallengeNewPage'
import FeedPage from '@/pages/FeedPage'
import StatisticsPage from '@/pages/StatisticsPage'
import ProfilePage from '@/pages/ProfilePage'
import NotFoundPage from '@/pages/NotFoundPage'

export default function App() {
  useInitAuth()

  return (
    <Routes>
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/routines" element={<RoutinesPage />} />
          <Route path="/routines/new" element={<RoutineNewPage />} />
          <Route path="/routines/:id" element={<RoutineDetailPage />} />
          <Route path="/challenges" element={<ChallengesPage />} />
          <Route path="/challenges/new" element={<ChallengeNewPage />} />
          <Route path="/challenges/:id" element={<ChallengeDetailPage />} />
          <Route path="/feed" element={<FeedPage />} />
          <Route path="/statistics" element={<StatisticsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
