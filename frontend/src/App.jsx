import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import ProtectedRoute from './routes/ProtectedRoute';
import Navbar from './components/Navbar';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Almacen from './pages/Almacen';
import Compras from './pages/Compras';
import Ventas from './pages/Ventas';
import Pago from './pages/Pago';
import Reportes from './pages/Reportes';
import Historial from './pages/Historial';
import GestionProveedores from './pages/GestionProveedores';
import ProveedorDashboard from './pages/ProveedorDashboard';
import DashboardVentas from './pages/DashboardVentas';
import DashboardCompras from './pages/DashboardCompras';
import DashboardAlmacen from './pages/DashboardAlmacen';
import ReportesCompras from './pages/ReportesCompras';
import ReportesAlmacen from './pages/ReportesAlmacen';
import BackupRestaurar from './pages/BackupRestaurar';
import Clientes from './pages/Clientes';
import Guias from './pages/Guias';
import Abastecimiento from './pages/Abastecimiento';
import Perfil from './pages/Perfil';
import './styles/global.css';

function AppLayout({ children }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <div className="app-layout">
      <button
        type="button"
        className="mobile-menu-button"
        aria-label="Abrir menú"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen(true)}
      >
        ☰
      </button>
      <Navbar isOpen={menuOpen} onClose={() => setMenuOpen(false)} />
      {menuOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Cerrar menú"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <main className="main-content">
        {children}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <AppLayout><Dashboard /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/almacen" element={
              <ProtectedRoute>
                <AppLayout><Almacen /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/compras" element={
              <ProtectedRoute roles={['admin', 'almacenero']}>
                <AppLayout><Compras /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/perfil" element={
              <ProtectedRoute>
                <AppLayout><Perfil /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/ventas" element={
              <ProtectedRoute roles={['admin', 'vendedor']}>
                <AppLayout><Ventas /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/pago" element={
              <ProtectedRoute roles={['admin', 'vendedor']}>
                <AppLayout><Pago /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/historial" element={
              <ProtectedRoute roles={['admin', 'vendedor']}>
                <AppLayout><Historial /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/clientes" element={
              <ProtectedRoute roles={['admin', 'vendedor']}>
                <AppLayout><Clientes /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/guias" element={
              <ProtectedRoute roles={['admin', 'almacenero']}>
                <AppLayout><Guias /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/abastecimiento" element={
              <ProtectedRoute roles={['admin', 'almacenero']}>
                <AppLayout><Abastecimiento /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/reportes" element={
              <ProtectedRoute roles={['admin']}>
                <AppLayout><Reportes /></AppLayout>
              </ProtectedRoute>
            } />

            {/* Gestión de Proveedores - Solo admin */}
            <Route path="/gestion-proveedores" element={
              <ProtectedRoute roles={['admin']}>
                <AppLayout><GestionProveedores /></AppLayout>
              </ProtectedRoute>
            } />

            {/* Dashboard del Proveedor - Solo proveedor */}
            <Route path="/proveedor-dashboard" element={
              <ProtectedRoute roles={['proveedor']}>
                <AppLayout><ProveedorDashboard /></AppLayout>
              </ProtectedRoute>
            } />

            {/* DCSA-30: Dashboard Ventas - Solo admin */}
            <Route path="/dashboard-ventas" element={
              <ProtectedRoute roles={['admin']}>
                <AppLayout><DashboardVentas /></AppLayout>
              </ProtectedRoute>
            } />

            {/* DCSA-31: Dashboard Compras - Solo admin */}
            <Route path="/dashboard-compras" element={
              <ProtectedRoute roles={['admin']}>
                <AppLayout><DashboardCompras /></AppLayout>
              </ProtectedRoute>
            } />

            {/* DCSA-32: Dashboard Almacén - Admin y almacenero */}
            <Route path="/dashboard-almacen" element={
              <ProtectedRoute roles={['admin', 'almacenero']}>
                <AppLayout><DashboardAlmacen /></AppLayout>
              </ProtectedRoute>
            } />

            {/* DCSA-21: Reportes de Compras - Solo admin */}
            <Route path="/reportes-compras" element={
              <ProtectedRoute roles={['admin']}>
                <AppLayout><ReportesCompras /></AppLayout>
              </ProtectedRoute>
            } />

            {/* DCSA-26: Reportes de Almacén - Admin y almacenero */}
            <Route path="/reportes-almacen" element={
              <ProtectedRoute roles={['admin', 'almacenero']}>
                <AppLayout><ReportesAlmacen /></AppLayout>
              </ProtectedRoute>
            } />

            {/* DCSA-28/29: Backup y Restauración - Solo admin */}
            <Route path="/backup" element={
              <ProtectedRoute roles={['admin']}>
                <AppLayout><BackupRestaurar /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
