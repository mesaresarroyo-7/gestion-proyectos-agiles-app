import { useState, useEffect } from 'react';
import api from '../api/axiosConfig';

export default function GestionProveedores() {
  const [proveedoresUsuarios, setProveedoresUsuarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [showStaffModal, setShowStaffModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [message, setMessage] = useState(null);
  const [processing, setProcessing] = useState(false);

  const [form, setForm] = useState({
    ruc: '', razon_social: '', telefono: '', email: '', 
    direccion: '', password: '', nombre_contacto: ''
  });
  const [staffForm, setStaffForm] = useState({
    nombre: '', email: '', password: '', rol: 'vendedor'
  });
  const [editForm, setEditForm] = useState({
    nombre: '', email: '', rol: 'vendedor'
  });
  const [passwordForm, setPasswordForm] = useState({
    password_nueva: '', confirmar: ''
  });

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const res = await api.get('/auth/usuarios');
      setProveedoresUsuarios(res.data);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setForm({
      ruc: '', razon_social: '', telefono: '', email: '',
      direccion: '', password: '', nombre_contacto: ''
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setMessage(null);

    try {
      await api.post('/auth/register-proveedor', form);
      setMessage({ type: 'success', text: 'Proveedor y usuario creados exitosamente.' });
      setShowModal(false);
      resetForm();
      fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al registrar proveedor.' });
    } finally {
      setProcessing(false);
    }
  };

  const handleDesactivar = async (id, nombre) => {
    if (!window.confirm(`¿Desactivar al usuario "${nombre}"? Ya no podrá acceder al sistema.`)) return;
    try {
      await api.delete(`/auth/usuarios/${id}`);
      setMessage({ type: 'success', text: `Usuario "${nombre}" desactivado.` });
      fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al desactivar.' });
    }
  };

  const handleStaffSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setMessage(null);
    try {
      await api.post('/auth/register-staff', staffForm);
      setMessage({ type: 'success', text: 'Usuario staff creado exitosamente.' });
      setShowStaffModal(false);
      setStaffForm({ nombre: '', email: '', password: '', rol: 'vendedor' });
      fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al registrar usuario.' });
    } finally {
      setProcessing(false);
    }
  };

  const openEditModal = (usuario) => {
    setSelectedUser(usuario);
    setEditForm({ nombre: usuario.nombre, email: usuario.email, rol: usuario.rol });
    setShowEditModal(true);
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setMessage(null);
    try {
      await api.put(`/auth/usuarios/${selectedUser.id}`, editForm);
      setMessage({ type: 'success', text: 'Usuario actualizado exitosamente.' });
      setShowEditModal(false);
      fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al actualizar usuario.' });
    } finally {
      setProcessing(false);
    }
  };

  const handleReactivar = async (id, nombre) => {
    if (!window.confirm(`¿Reactivar al usuario "${nombre}"?`)) return;
    try {
      await api.post(`/auth/usuarios/${id}/reactivar`);
      setMessage({ type: 'success', text: `Usuario "${nombre}" reactivado.` });
      fetchData();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al reactivar.' });
    }
  };

  const openPasswordModal = (usuario) => {
    setSelectedUser(usuario);
    setPasswordForm({ password_nueva: '', confirmar: '' });
    setShowPasswordModal(true);
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordForm.password_nueva !== passwordForm.confirmar) {
      setMessage({ type: 'error', text: 'Las contraseñas no coinciden.' });
      return;
    }
    setProcessing(true);
    setMessage(null);
    try {
      await api.post(`/auth/reset-password/${selectedUser.id}`, {
        password_nueva: passwordForm.password_nueva
      });
      setMessage({ type: 'success', text: `Contraseña de "${selectedUser.nombre}" actualizada.` });
      setShowPasswordModal(false);
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al cambiar contraseña.' });
    } finally {
      setProcessing(false);
    }
  };

  const getRolBadgeClass = (rol) => {
    switch(rol) {
      case 'admin': return 'badge-danger';
      case 'vendedor': return 'badge-success';
      case 'almacenero': return 'badge-info';
      case 'proveedor': return 'badge-primary';
      default: return 'badge-info';
    }
  };

  if (loading) return <div className="loading-screen"><div className="spinner"></div><p>Cargando usuarios...</p></div>;

  return (
    <div>
      <div className="page-header">
        <h2>👥 Gestión de Proveedores y Usuarios</h2>
        <p>Registre proveedores con acceso al sistema y administre todos los usuarios</p>
      </div>

      {message && (
        <div className={`alert alert-${message.type}`}>
          {message.type === 'success' ? '✅' : '⚠️'} {message.text}
        </div>
      )}

      <div style={{display: 'flex', gap: '12px', marginBottom: '20px', alignItems: 'center', justifyContent: 'flex-end'}}>
        <button className="btn btn-secondary" onClick={() => setShowStaffModal(true)}>
          Nuevo Usuario Staff
        </button>
        <button className="btn btn-primary" onClick={() => { resetForm(); setShowModal(true); }}>
          Nuevo Proveedor con Acceso
        </button>
      </div>

      {/* Tabla de todos los usuarios */}
      <div className="card">
        <h3 className="card-title" style={{marginBottom: '20px'}}>📋 Usuarios del Sistema</h3>
        <div className="table-container" style={{border: 'none'}}>
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>Nombre</th>
                <th>Email</th>
                <th>Rol</th>
                <th>Empresa</th>
                <th>RUC</th>
                <th>Estado</th>
                <th>Fecha Registro</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {proveedoresUsuarios.map(u => (
                <tr key={u.id} style={{opacity: u.activo ? 1 : 0.5}}>
                  <td>#{u.id}</td>
                  <td style={{fontWeight: 600}}>{u.nombre}</td>
                  <td style={{fontSize: '13px'}}>{u.email}</td>
                  <td>
                    <span className={`badge ${getRolBadgeClass(u.rol)}`}>
                      {u.rol === 'proveedor' ? '🏢' : u.rol === 'admin' ? '👑' : u.rol === 'vendedor' ? '🛒' : '📦'} {u.rol}
                    </span>
                  </td>
                  <td style={{fontSize: '13px'}}>{u.proveedor_empresa || '—'}</td>
                  <td style={{fontFamily: 'monospace', fontSize: '12px'}}>{u.proveedor_ruc || '—'}</td>
                  <td>
                    <span className={`badge ${u.activo ? 'badge-success' : 'badge-danger'}`}>
                      {u.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td style={{fontSize: '12px'}}>{new Date(u.created_at).toLocaleDateString('es-PE')}</td>
                  <td>
                    <div className="btn-group">
                      <button className="btn btn-sm btn-secondary" onClick={() => openEditModal(u)} title="Editar usuario">
                        Editar
                      </button>
                      <button className="btn btn-sm btn-secondary" onClick={() => openPasswordModal(u)} title="Restablecer contraseña">
                        Clave
                      </button>
                      {u.activo && u.rol !== 'admin' && (
                        <button className="btn btn-sm btn-danger" onClick={() => handleDesactivar(u.id, u.nombre)} title="Desactivar usuario">
                          Desactivar
                        </button>
                      )}
                      {!u.activo && (
                        <button className="btn btn-sm btn-primary" onClick={() => handleReactivar(u.id, u.nombre)} title="Reactivar usuario">
                          Reactivar
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal de Registro */}
      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{maxWidth: '600px'}}>
            <div className="modal-header">
              <h3>🏢 Registrar Nuevo Proveedor</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <p style={{fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '16px', padding: '12px', background: 'rgba(59,130,246,0.1)', borderRadius: '8px'}}>
                ℹ️ Se creará la empresa proveedora y un usuario con acceso al sistema en un solo paso.
              </p>

              <div style={{marginBottom: '16px', padding: '16px', background: 'var(--bg-input)', borderRadius: 'var(--radius-md)'}}>
                <label style={{fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px', display: 'block'}}>
                  📋 Datos de la Empresa
                </label>
                <div className="form-row">
                  <div className="form-group">
                    <label>RUC *</label>
                    <input className="form-control" value={form.ruc} maxLength="11" placeholder="20XXXXXXXXX"
                      onChange={e => setForm({...form, ruc: e.target.value})} required />
                  </div>
                  <div className="form-group">
                    <label>Razón Social *</label>
                    <input className="form-control" value={form.razon_social} placeholder="Empresa SAC"
                      onChange={e => setForm({...form, razon_social: e.target.value})} required />
                  </div>
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Teléfono</label>
                    <input className="form-control" value={form.telefono} placeholder="01-1234567"
                      onChange={e => setForm({...form, telefono: e.target.value})} />
                  </div>
                  <div className="form-group">
                    <label>Dirección</label>
                    <input className="form-control" value={form.direccion} placeholder="Av. Principal 123, Lima"
                      onChange={e => setForm({...form, direccion: e.target.value})} />
                  </div>
                </div>
              </div>

              <div style={{padding: '16px', background: 'var(--bg-input)', borderRadius: 'var(--radius-md)'}}>
                <label style={{fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '12px', display: 'block'}}>
                  🔐 Datos de Acceso al Sistema
                </label>
                <div className="form-group">
                  <label>Nombre de Contacto</label>
                  <input className="form-control" value={form.nombre_contacto} placeholder="Nombre del responsable (opcional)"
                    onChange={e => setForm({...form, nombre_contacto: e.target.value})} />
                </div>
                <div className="form-row">
                  <div className="form-group">
                    <label>Email de Acceso *</label>
                    <input type="email" className="form-control" value={form.email} placeholder="contacto@empresa.pe"
                      onChange={e => setForm({...form, email: e.target.value})} required />
                  </div>
                  <div className="form-group">
                    <label>Contraseña *</label>
                    <input type="password" className="form-control" value={form.password} placeholder="8+ caracteres, mayúscula y número"
                      onChange={e => setForm({...form, password: e.target.value})} required minLength="6" />
                  </div>
                </div>
              </div>

              <div className="btn-group" style={{justifyContent: 'flex-end', marginTop: '16px'}}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={processing}>
                  {processing ? '⏳ Registrando...' : '🏢 Registrar Proveedor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showStaffModal && (
        <div className="modal-overlay" onClick={() => setShowStaffModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{maxWidth: '520px'}}>
            <div className="modal-header">
              <h3>Registrar Usuario Staff</h3>
              <button className="modal-close" onClick={() => setShowStaffModal(false)}>×</button>
            </div>
            <form onSubmit={handleStaffSubmit}>
              <div className="form-group">
                <label>Nombre completo</label>
                <input className="form-control" value={staffForm.nombre}
                  onChange={e => setStaffForm({...staffForm, nombre: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input type="email" className="form-control" value={staffForm.email}
                  onChange={e => setStaffForm({...staffForm, email: e.target.value})} required />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Rol</label>
                  <select className="form-control" value={staffForm.rol}
                    onChange={e => setStaffForm({...staffForm, rol: e.target.value})}>
                    <option value="vendedor">Vendedor</option>
                    <option value="almacenero">Almacenero</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Contraseña</label>
                  <input type="password" className="form-control" value={staffForm.password}
                    placeholder="8+ caracteres, mayúscula y número"
                    onChange={e => setStaffForm({...staffForm, password: e.target.value})}
                    required minLength="8" />
                </div>
              </div>
              <div className="btn-group" style={{justifyContent: 'flex-end'}}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowStaffModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={processing}>
                  {processing ? 'Registrando...' : 'Registrar usuario'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEditModal && selectedUser && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{maxWidth: '520px'}}>
            <div className="modal-header">
              <h3>Editar Usuario</h3>
              <button className="modal-close" onClick={() => setShowEditModal(false)}>×</button>
            </div>
            <form onSubmit={handleEditSubmit}>
              <div className="form-group">
                <label>Nombre</label>
                <input className="form-control" value={editForm.nombre}
                  onChange={e => setEditForm({...editForm, nombre: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Email</label>
                <input type="email" className="form-control" value={editForm.email}
                  onChange={e => setEditForm({...editForm, email: e.target.value})} required />
              </div>
              <div className="form-group">
                <label>Rol</label>
                <select className="form-control" value={editForm.rol}
                  onChange={e => setEditForm({...editForm, rol: e.target.value})}>
                  <option value="admin">Administrador</option>
                  <option value="vendedor">Vendedor</option>
                  <option value="almacenero">Almacenero</option>
                  {selectedUser.rol === 'proveedor' && <option value="proveedor">Proveedor</option>}
                </select>
              </div>
              <div className="btn-group" style={{justifyContent: 'flex-end'}}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowEditModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={processing}>Guardar cambios</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showPasswordModal && selectedUser && (
        <div className="modal-overlay" onClick={() => setShowPasswordModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{maxWidth: '480px'}}>
            <div className="modal-header">
              <h3>Restablecer Contraseña</h3>
              <button className="modal-close" onClick={() => setShowPasswordModal(false)}>×</button>
            </div>
            <form onSubmit={handlePasswordSubmit}>
              <p style={{fontSize: '14px', color: 'var(--text-secondary)'}}>Usuario: <strong>{selectedUser.nombre}</strong></p>
              <div className="form-group">
                <label>Nueva contraseña</label>
                <input type="password" className="form-control" value={passwordForm.password_nueva}
                  onChange={e => setPasswordForm({...passwordForm, password_nueva: e.target.value})}
                  required minLength="8" placeholder="8+ caracteres, mayúscula y número" />
              </div>
              <div className="form-group">
                <label>Confirmar contraseña</label>
                <input type="password" className="form-control" value={passwordForm.confirmar}
                  onChange={e => setPasswordForm({...passwordForm, confirmar: e.target.value})}
                  required minLength="8" />
              </div>
              <div className="btn-group" style={{justifyContent: 'flex-end'}}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowPasswordModal(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={processing}>Actualizar contraseña</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
