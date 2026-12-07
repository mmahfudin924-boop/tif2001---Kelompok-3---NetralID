import { Routes, Route, Navigate } from 'react-router-dom'
import Login from './pages/Login'
import Register from './pages/Register'
import VerifyEmail from './pages/VerifyEmail'
import Ingredients from './pages/ingredients'
import ProtectedRoute from './components/ProtectedRoute'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import Products from './pages/Products'
import Cash from './pages/Cash'
import Forum from './pages/Forum'
import ForumTopic from './pages/ForumTopic'
import Settings from './pages/Settings'
import Account from './pages/Account'
import Admin from './pages/Admin'

function App() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/verifikasi" element={<VerifyEmail />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/bahan" element={<Ingredients />} />
        <Route path="/produk" element={<Products />} />
        <Route path="/kas" element={<Cash />} />
        <Route path="/forum" element={<Forum />} />
        <Route path="/forum/:id" element={<ForumTopic />} />
        <Route path="/pengaturan" element={<Settings />} />
        <Route path="/akun" element={<Account />} />
        <Route path="/admin" element={<Admin />} />
      </Route>

      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  )
}

export default App