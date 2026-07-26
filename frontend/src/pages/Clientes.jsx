import { useEffect, useMemo, useState } from 'react';
import api from '../api/axiosConfig';

const EMPTY_FORM = {
  tipo_documento: 'DNI',
  numero_documento: '',
  nombre: '',
  email: '',
  telefono: '',
  direccion: ''
};

export default function Clientes() {
  const [clientes, setClientes] = useState([]);
  const [buscar, setBuscar] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [message, setMessage] = useState(null);
  const [processing, setProcessing] = useState(false);

  const loadClientes = async () => {
    try {
      const response = await api.get('/clientes?incluir_inactivos=true');
      setClientes(response.data);
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudieron cargar los clientes.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadClientes(); }, []);

  const filtered = useMemo(() => {
    const term = buscar.trim().toLowerCase();
    if (!term) return clientes;
    return clientes.filter(cliente =>
      cliente.nombre.toLowerCase().includes(term)
      || cliente.numero_documento.includes(term)
      || (cliente.email || '').toLowerCase().includes(term)
    );
  }, [clientes, buscar]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (cliente) => {
    setEditing(cliente);
    setForm({
      tipo_documento: cliente.tipo_documento,
      numero_documento: cliente.numero_documento,
      nombre: cliente.nombre,
      email: cliente.email || '',
      telefono: cliente.telefono || '',
      direccion: cliente.direccion || ''
    });
    setModalOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setProcessing(true);
    setMessage(null);
    try {
      if (editing) {
        await api.put(`/clientes/${editing.id}`, form);
      } else {
        await api.post('/clientes', form);
      }
      setMessage({ type: 'success', text: editing ? 'Cliente actualizado.' : 'Cliente registrado.' });
      setModalOpen(false);
      await loadClientes();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudo guardar el cliente.' });
    } finally {
      setProcessing(false);
    }
  };

  const toggleActive = async (cliente) => {
    try {
      if (cliente.activo) {
        await api.delete(`/clientes/${cliente.id}`);
      } else {
        await api.put(`/clientes/${cliente.id}`, { activo: true });
      }
      setMessage({ type: 'success', text: cliente.activo ? 'Cliente desactivado.' : 'Cliente reactivado.' });
      await loadClientes();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudo cambiar el estado.' });
    }
  };

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div><p>Cargando clientes...</p></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h2>Clientes</h2>
        <p>Registro y mantenimiento de clientes para ventas y guías de salida</p>
      </div>

      {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}

      <div style={{display: 'flex', gap: '12px', justifyContent: 'space-between', marginBottom: '20px'}}>
        <input
          className="form-control"
          style={{maxWidth: '420px'}}
          placeholder="Buscar por nombre, documento o email"
          value={buscar}
          onChange={event => setBuscar(event.target.value)}
        />
        <button className="btn btn-primary" onClick={openCreate}>Nuevo cliente</button>
      </div>

      <div className="card">
        <div className="table-container" style={{border: 'none'}}>
          <table>
            <thead>
              <tr>
                <th>Documento</th>
                <th>Cliente</th>
                <th>Contacto</th>
                <th>Dirección</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(cliente => (
                <tr key={cliente.id} style={{opacity: cliente.activo ? 1 : 0.55}}>
                  <td><strong>{cliente.tipo_documento}</strong><br />{cliente.numero_documento}</td>
                  <td style={{fontWeight: 600}}>{cliente.nombre}</td>
                  <td>{cliente.email || 'Sin email'}<br />{cliente.telefono || 'Sin teléfono'}</td>
                  <td>{cliente.direccion || 'No registrada'}</td>
                  <td><span className={`badge ${cliente.activo ? 'badge-success' : 'badge-danger'}`}>{cliente.activo ? 'Activo' : 'Inactivo'}</span></td>
                  <td>
                    <div className="btn-group">
                      <button className="btn btn-sm btn-secondary" onClick={() => openEdit(cliente)}>Editar</button>
                      <button className={`btn btn-sm ${cliente.activo ? 'btn-danger' : 'btn-primary'}`} onClick={() => toggleActive(cliente)}>
                        {cliente.activo ? 'Desactivar' : 'Reactivar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <div className="empty-state"><h3>No se encontraron clientes</h3></div>}
      </div>

      {modalOpen && (
        <div className="modal-overlay" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={event => event.stopPropagation()} style={{maxWidth: '620px'}}>
            <div className="modal-header">
              <h3>{editing ? 'Editar cliente' : 'Registrar cliente'}</h3>
              <button className="modal-close" onClick={() => setModalOpen(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>Tipo de documento</label>
                  <select className="form-control" value={form.tipo_documento} onChange={event => setForm({...form, tipo_documento: event.target.value})}>
                    <option value="DNI">DNI</option>
                    <option value="RUC">RUC</option>
                    <option value="CE">Carné de extranjería</option>
                    <option value="PASAPORTE">Pasaporte</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Número de documento</label>
                  <input className="form-control" value={form.numero_documento} maxLength="20"
                    onChange={event => setForm({...form, numero_documento: event.target.value})} required />
                </div>
              </div>
              <div className="form-group">
                <label>Nombre o razón social</label>
                <input className="form-control" value={form.nombre}
                  onChange={event => setForm({...form, nombre: event.target.value})} required />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Email</label>
                  <input type="email" className="form-control" value={form.email}
                    onChange={event => setForm({...form, email: event.target.value})} />
                </div>
                <div className="form-group">
                  <label>Teléfono</label>
                  <input className="form-control" value={form.telefono}
                    onChange={event => setForm({...form, telefono: event.target.value})} />
                </div>
              </div>
              <div className="form-group">
                <label>Dirección</label>
                <textarea className="form-control" rows="3" value={form.direccion}
                  onChange={event => setForm({...form, direccion: event.target.value})} />
              </div>
              <div className="btn-group" style={{justifyContent: 'flex-end'}}>
                <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={processing}>{processing ? 'Guardando...' : 'Guardar'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
