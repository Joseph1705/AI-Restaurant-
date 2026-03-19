import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import WaiterDashboard from './pages/WaiterDashboard';
import KitchenDashboard from './pages/KitchenDashboard';
import TableManagement from './pages/TableManagement';
import MenuManagement from './pages/MenuManagement';
import UserManagement from './pages/UserManagement';
import Orders from './pages/Orders';
import Sidebar from './components/Sidebar';

function ProtectedRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
      </div>
    );
  }
  
  if (!user) {
    return <Navigate to="/login" />;
  }
  
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/login" />;
  }
  
  return children;
}

function AppLayout({ children }) {
  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        {children}
      </main>
    </div>
  );
}

function AppRoutes() {
  const { user, loading } = useAuth();
  
  if (loading) {
    return (
      <div className="loading" style={{ minHeight: '100vh' }}>
        <div className="spinner"></div>
      </div>
    );
  }
  
  const getDefaultRoute = () => {
    if (!user) return <Navigate to="/login" />;
    switch (user.role) {
      case 'admin': return <Navigate to="/admin" />;
      case 'waiter': return <Navigate to="/waiter" />;
      case 'kitchen': return <Navigate to="/kitchen" />;
      default: return <Navigate to="/login" />;
    }
  };
  
  return (
    <Routes>
      <Route path="/login" element={user ? getDefaultRoute() : <Login />} />
      
      <Route path="/admin" element={
        <ProtectedRoute allowedRoles={['admin', 'waiter', 'kitchen']}>
          <AppLayout>
            <AdminDashboard />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      <Route path="/waiter" element={
        <ProtectedRoute allowedRoles={['admin', 'waiter']}>
          <AppLayout>
            <WaiterDashboard />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      <Route path="/kitchen" element={
        <ProtectedRoute allowedRoles={['admin', 'kitchen']}>
          <AppLayout>
            <KitchenDashboard />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      <Route path="/tables" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AppLayout>
            <TableManagement />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      <Route path="/menu" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AppLayout>
            <MenuManagement />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      <Route path="/users" element={
        <ProtectedRoute allowedRoles={['admin']}>
          <AppLayout>
            <UserManagement />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      <Route path="/orders" element={
        <ProtectedRoute allowedRoles={['admin', 'waiter', 'kitchen']}>
          <AppLayout>
            <Orders />
          </AppLayout>
        </ProtectedRoute>
      } />
      
      <Route path="*" element={getDefaultRoute()} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
