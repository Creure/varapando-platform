import { createBrowserRouter } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { LoginPage } from '../features/auth/LoginPage'
import { CreatorProfilePage } from '../features/creator-profile/CreatorProfilePage'
import { ExplorePage } from '../features/creator-profile/ExplorePage'
import { ForYouPage } from '../features/creator-profile/ForYouPage'
import { StudioPage } from '../features/dashboard/StudioPage'
import { WalletPage } from '../features/wallet/WalletPage'
import { UserManagementPage } from '../features/admin/UserManagementPage'
import { AdvertisementsPage } from '../features/admin/AdvertisementsPage'
import { AdminWalletPage } from '../features/admin/AdminWalletPage'
import { MembershipsPage } from '../features/wallet/MembershipsPage'
import { ProfileSettingsPage } from '../features/auth/ProfileSettingsPage'
import { Link } from 'react-router-dom'
import { MembershipManagementPage } from '../features/admin/MembershipManagementPage'
import { AdminPaymentsPage } from '../features/admin/AdminPaymentsPage'
import { AdminLoginHistoryPage } from '../features/admin/AdminLoginHistoryPage'

function NotFoundPage() {
  return <div className="mx-auto grid min-h-[70vh] max-w-lg content-center px-6 text-center">
    <p className="text-sm font-semibold uppercase tracking-[0.18em] text-accent">Error 404</p>
    <h1 className="mt-3 font-display text-4xl font-bold">Esta página no existe</h1>
    <p className="mt-3 text-sm leading-6 text-muted">Puede que el enlace haya cambiado o que la dirección esté mal escrita.</p>
    <Link to="/" className="mx-auto mt-6 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-on-accent">Volver a descubrir</Link>
  </div>
}

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <AppShell />,
    children: [
      { path: '/', element: <ExplorePage /> },
      { path: '/for-you', element: <ForYouPage /> },
      { path: '/c/:handle', element: <CreatorProfilePage /> },
      { path: '/wallet', element: <WalletPage /> },
      { path: '/memberships', element: <MembershipsPage /> },
      { path: '/studio', element: <StudioPage /> },
      { path: '/profile', element: <ProfileSettingsPage /> },
      { path: '/admin/users', element: <UserManagementPage /> },
      { path: '/admin/memberships', element: <MembershipManagementPage /> },
      { path: '/admin/ads', element: <AdvertisementsPage /> },
      { path: '/admin/wallet', element: <AdminWalletPage /> },
      { path: '/admin/payments', element: <AdminPaymentsPage /> },
      { path: '/admin/login-history', element: <AdminLoginHistoryPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
