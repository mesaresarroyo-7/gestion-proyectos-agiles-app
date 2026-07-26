import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Navbar({ isOpen = false, onClose = () => {} }) {
  const { usuario, logout } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getInitials = (name) => {
    if (!name) return '?';
    return name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
  };

  const isProveedor = usuario?.rol === 'proveedor';

  return (
    <aside className={`sidebar ${isOpen ? 'is-open' : ''}`}>
      <div className="sidebar-header">
        <div className="sidebar-logo">
          <img 
            src="/logos/dollarcity-circular.png" 
            alt="DollarCity" 
            style={{width: '42px', height: '42px', borderRadius: '50%', flexShrink: 0}}
          />
          <div>
            <h1>DollarCity</h1>
            <span className="subtitle">{isProveedor ? 'Portal Proveedor' : 'Sede Santa Anita'}</span>
          </div>
          <button type="button" className="mobile-menu-close" aria-label="Cerrar menú" onClick={onClose}>
            ×
          </button>
        </div>
      </div>

      <nav className="sidebar-nav" onClick={onClose}>
        {isProveedor ? (
          /* ===== MENÚ PROVEEDOR ===== */
          <>
            <span className="nav-section-title">Mi Panel</span>
            <NavLink to="/proveedor-dashboard" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="nav-icon">📊</span>
              Dashboard
            </NavLink>
          </>
        ) : (
          /* ===== MENÚ STAFF (admin, vendedor, almacenero) ===== */
          <>
            <span className="nav-section-title">Principal</span>
            <NavLink to="/dashboard" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="nav-icon">📊</span>
              Dashboard
            </NavLink>

            <span className="nav-section-title">Operaciones</span>
            {(usuario?.rol === 'admin' || usuario?.rol === 'vendedor') && (
              <>
                <NavLink to="/ventas" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                  <span className="nav-icon">🛒</span>
                  Ventas
                  {count > 0 && <span className="cart-badge">{count}</span>}
                </NavLink>
                <NavLink to="/pago" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                  <span className="nav-icon">💳</span>
                  Pago
                  {count > 0 && <span className="cart-badge">{count}</span>}
                </NavLink>
                <NavLink to="/historial" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                  <span className="nav-icon">🧾</span>
                  Historial
                </NavLink>
                <NavLink to="/clientes" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                  <span className="nav-icon">👤</span>
                  Clientes
                </NavLink>
              </>
            )}
            {(usuario?.rol === 'admin' || usuario?.rol === 'almacenero') && (
              <NavLink to="/compras" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                <span className="nav-icon">📦</span>
                Compras
              </NavLink>
            )}
            {(usuario?.rol === 'admin' || usuario?.rol === 'almacenero') && (
              <NavLink to="/abastecimiento" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                <span className="nav-icon">📑</span>
                Abastecimiento
              </NavLink>
            )}

            <span className="nav-section-title">Gestión</span>
            <NavLink to="/almacen" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
              <span className="nav-icon">🏪</span>
              Almacén
            </NavLink>
            {(usuario?.rol === 'admin' || usuario?.rol === 'almacenero') && (
              <NavLink to="/guias" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                <span className="nav-icon">📄</span>
                Guías
              </NavLink>
            )}
            
            {usuario?.rol === 'admin' && (
              <NavLink to="/gestion-proveedores" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                <span className="nav-icon">👥</span>
                Usuarios
              </NavLink>
            )}

            {/* Dashboards separados */}
            {usuario?.rol === 'admin' && (
              <>
                <span className="nav-section-title">Dashboards</span>
                <NavLink to="/dashboard-ventas" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                  <span className="nav-icon">📈</span>
                  Dashboard Ventas
                </NavLink>
                <NavLink to="/dashboard-compras" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                  <span className="nav-icon">📉</span>
                  Dashboard Compras
                </NavLink>
              </>
            )}
            {(usuario?.rol === 'admin' || usuario?.rol === 'almacenero') && (
              <NavLink to="/dashboard-almacen" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                <span className="nav-icon">🏭</span>
                Dashboard Almacén
              </NavLink>
            )}

            {/* Reportes */}
            {usuario?.rol === 'admin' && (
              <>
                <span className="nav-section-title">Reportes</span>
                <NavLink to="/reportes" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                  <span className="nav-icon">📊</span>
                  Reportes Ventas
                </NavLink>
                <NavLink to="/reportes-compras" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                  <span className="nav-icon">📋</span>
                  Reportes Compras
                </NavLink>
              </>
            )}
            {(usuario?.rol === 'admin' || usuario?.rol === 'almacenero') && (
              <NavLink to="/reportes-almacen" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                <span className="nav-icon">📦</span>
                Reportes Almacén
              </NavLink>
            )}

            {/* Administración */}
            {usuario?.rol === 'admin' && (
              <>
                <span className="nav-section-title">Administración</span>
                <NavLink to="/backup" className={({isActive}) => `nav-link ${isActive ? 'active' : ''}`}>
                  <span className="nav-icon">💾</span>
                  Backup / Restaurar
                </NavLink>
              </>
            )}
          </>
        )}
      </nav>

      <div className="sidebar-footer">
        <div className="user-info">
          <div className="user-avatar">{getInitials(usuario?.nombre)}</div>
          <div className="user-details">
            <div className="user-name">{usuario?.nombre}</div>
            <div className="user-role">{usuario?.rol}</div>
          </div>
        </div>
        <NavLink
          to="/perfil"
          className={({isActive}) => `btn-profile ${isActive ? 'active' : ''}`}
          onClick={onClose}
        >
          Mi perfil / Cambiar contraseña
        </NavLink>
        <button className="btn-logout" onClick={handleLogout}>
          <span className="nav-icon">🚪</span>
          Cerrar Sesión
        </button>
      </div>
    </aside>
  );
}
