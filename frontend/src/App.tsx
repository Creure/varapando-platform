import { RouterProvider } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { router } from './routes'
import { PwaInstallGate } from './components/pwa/PwaInstallGate'

export default function App() {
  return (
    <PwaInstallGate>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </PwaInstallGate>
  )
}
