import { useEffect, useState } from 'react';
import api from '../api/axiosConfig';

const EMPTY_ENTRY = { numero_guia: '', compra_id: '', fecha_recepcion: '', observaciones: '' };
const EMPTY_EXIT = { numero_guia: '', venta_id: '', destinatario: '', direccion_entrega: '', observaciones: '' };

export default function Guias() {
  const [tab, setTab] = useState('entrada');
  const [guiasEntrada, setGuiasEntrada] = useState([]);
  const [guiasSalida, setGuiasSalida] = useState([]);
  const [compras, setCompras] = useState([]);
  const [ventas, setVentas] = useState([]);
  const [entryForm, setEntryForm] = useState(EMPTY_ENTRY);
  const [exitForm, setExitForm] = useState(EMPTY_EXIT);
  const [formOpen, setFormOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [message, setMessage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);

  const loadData = async () => {
    try {
      const [entry, exit, purchases, sales] = await Promise.all([
        api.get('/guias/entrada'),
        api.get('/guias/salida'),
        api.get('/compras'),
        api.get('/ventas?estado=COMPLETADA&limit=100')
      ]);
      setGuiasEntrada(entry.data);
      setGuiasSalida(exit.data);
      setCompras(purchases.data.filter(compra => compra.estado === 'COMPLETADA'));
      setVentas(sales.data.ventas);
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudieron cargar las guías.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const openForm = () => {
    setEntryForm(EMPTY_ENTRY);
    setExitForm(EMPTY_EXIT);
    setFormOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setProcessing(true);
    setMessage(null);
    try {
      const payload = tab === 'entrada'
        ? {...entryForm, compra_id: parseInt(entryForm.compra_id, 10)}
        : {...exitForm, venta_id: parseInt(exitForm.venta_id, 10)};
      await api.post(`/guias/${tab}`, payload);
      setMessage({ type: 'success', text: `Guía de ${tab} registrada.` });
      setFormOpen(false);
      await loadData();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudo registrar la guía.' });
    } finally {
      setProcessing(false);
    }
  };

  const openDetail = async (id) => {
    try {
      const response = await api.get(`/guias/${tab}/${id}`);
      setDetail(response.data);
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudo cargar el detalle.' });
    }
  };

  const annul = async (guia) => {
    if (!window.confirm(`¿Anular la guía "${guia.numero_guia}"?`)) return;
    try {
      await api.post(`/guias/${tab}/${guia.id}/anular`);
      setMessage({ type: 'success', text: 'Guía anulada.' });
      await loadData();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudo anular la guía.' });
    }
  };

  const guides = tab === 'entrada' ? guiasEntrada : guiasSalida;

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div><p>Cargando guías...</p></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h2>Guías de almacén</h2>
        <p>Documentos formales de entrada y salida de productos</p>
      </div>

      {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}

      <div style={{display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '20px'}}>
        <div className="btn-group">
          <button className={`btn ${tab === 'entrada' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('entrada')}>Entradas</button>
          <button className={`btn ${tab === 'salida' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab('salida')}>Salidas</button>
        </div>
        <button className="btn btn-primary" onClick={openForm}>Nueva guía de {tab}</button>
      </div>

      <div className="card">
        <div className="table-container" style={{border: 'none'}}>
          <table>
            <thead>
              <tr>
                <th>Número</th>
                <th>{tab === 'entrada' ? 'Compra / Proveedor' : 'Venta / Destinatario'}</th>
                <th>Fecha</th>
                <th>Responsable</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {guides.map(guia => (
                <tr key={guia.id}>
                  <td style={{fontWeight: 700}}>{guia.numero_guia}</td>
                  <td>
                    {tab === 'entrada'
                      ? <>Compra #{guia.compra_id}<br /><span style={{color: 'var(--text-secondary)'}}>{guia.proveedor_nombre}</span></>
                      : <>{guia.numero_comprobante}<br /><span style={{color: 'var(--text-secondary)'}}>{guia.destinatario || guia.cliente_nombre || 'Sin destinatario'}</span></>
                    }
                  </td>
                  <td>{new Date(guia.fecha_emision).toLocaleString('es-PE')}</td>
                  <td>{guia.usuario_nombre}</td>
                  <td><span className={`badge ${guia.estado === 'REGISTRADA' ? 'badge-success' : 'badge-danger'}`}>{guia.estado}</span></td>
                  <td>
                    <div className="btn-group">
                      <button className="btn btn-sm btn-secondary" onClick={() => openDetail(guia.id)}>Ver</button>
                      {guia.estado === 'REGISTRADA' && <button className="btn btn-sm btn-danger" onClick={() => annul(guia)}>Anular</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {guides.length === 0 && <div className="empty-state"><h3>No hay guías de {tab}</h3></div>}
      </div>

      {formOpen && (
        <div className="modal-overlay" onClick={() => setFormOpen(false)}>
          <div className="modal" onClick={event => event.stopPropagation()} style={{maxWidth: '620px'}}>
            <div className="modal-header">
              <h3>Nueva guía de {tab}</h3>
              <button className="modal-close" onClick={() => setFormOpen(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              {tab === 'entrada' ? (
                <>
                  <div className="form-group">
                    <label>Número de guía</label>
                    <input className="form-control" value={entryForm.numero_guia}
                      onChange={event => setEntryForm({...entryForm, numero_guia: event.target.value})} required />
                  </div>
                  <div className="form-group">
                    <label>Compra relacionada</label>
                    <select className="form-control" value={entryForm.compra_id}
                      onChange={event => setEntryForm({...entryForm, compra_id: event.target.value})} required>
                      <option value="">Seleccione una compra</option>
                      {compras.map(compra => (
                        <option key={compra.id} value={compra.id}>
                          #{compra.id} - {compra.proveedor_nombre} - S/ {parseFloat(compra.total).toFixed(2)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label>Fecha de recepción</label>
                    <input type="datetime-local" className="form-control" value={entryForm.fecha_recepcion}
                      onChange={event => setEntryForm({...entryForm, fecha_recepcion: event.target.value})} />
                  </div>
                  <div className="form-group">
                    <label>Observaciones</label>
                    <textarea className="form-control" rows="3" value={entryForm.observaciones}
                      onChange={event => setEntryForm({...entryForm, observaciones: event.target.value})} />
                  </div>
                </>
              ) : (
                <>
                  <div className="form-group">
                    <label>Número de guía</label>
                    <input className="form-control" value={exitForm.numero_guia}
                      onChange={event => setExitForm({...exitForm, numero_guia: event.target.value})} required />
                  </div>
                  <div className="form-group">
                    <label>Venta relacionada</label>
                    <select className="form-control" value={exitForm.venta_id}
                      onChange={event => setExitForm({...exitForm, venta_id: event.target.value})} required>
                      <option value="">Seleccione una venta</option>
                      {ventas.map(venta => (
                        <option key={venta.id} value={venta.id}>
                          {venta.numero_comprobante} - {venta.cliente_nombre || 'Sin cliente'} - S/ {parseFloat(venta.total).toFixed(2)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Destinatario</label>
                      <input className="form-control" value={exitForm.destinatario}
                        onChange={event => setExitForm({...exitForm, destinatario: event.target.value})} />
                    </div>
                    <div className="form-group">
                      <label>Dirección de entrega</label>
                      <input className="form-control" value={exitForm.direccion_entrega}
                        onChange={event => setExitForm({...exitForm, direccion_entrega: event.target.value})} />
                    </div>
                  </div>
                  <div className="form-group">
                    <label>Observaciones</label>
                    <textarea className="form-control" rows="3" value={exitForm.observaciones}
                      onChange={event => setExitForm({...exitForm, observaciones: event.target.value})} />
                  </div>
                </>
              )}
              <div className="btn-group" style={{justifyContent: 'flex-end'}}>
                <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={processing}>{processing ? 'Guardando...' : 'Registrar guía'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detail && (
        <div className="modal-overlay" onClick={() => setDetail(null)}>
          <div className="modal" onClick={event => event.stopPropagation()} style={{maxWidth: '760px'}}>
            <div className="modal-header">
              <h3>Guía {detail.numero_guia}</h3>
              <button className="modal-close" onClick={() => setDetail(null)}>×</button>
            </div>
            <div id="guia-print">
              <div className="form-row">
                <div><strong>Estado:</strong> {detail.estado}</div>
                <div><strong>Fecha:</strong> {new Date(detail.fecha_emision).toLocaleString('es-PE')}</div>
              </div>
              <p><strong>{tab === 'entrada' ? 'Proveedor' : 'Destinatario'}:</strong> {tab === 'entrada' ? detail.proveedor_nombre : detail.destinatario || detail.cliente_nombre || 'No indicado'}</p>
              {tab === 'salida' && <p><strong>Dirección:</strong> {detail.direccion_entrega || 'No indicada'}</p>}
              <div className="table-container">
                <table>
                  <thead><tr><th>Producto</th><th>Código</th><th>Cantidad</th></tr></thead>
                  <tbody>
                    {detail.detalles.map((item, index) => (
                      <tr key={`${item.codigo_barras}-${index}`}>
                        <td>{item.producto_nombre}</td>
                        <td>{item.codigo_barras}</td>
                        <td>{item.cantidad}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {detail.observaciones && <p><strong>Observaciones:</strong> {detail.observaciones}</p>}
            </div>
            <div className="btn-group" style={{justifyContent: 'flex-end', marginTop: '16px'}}>
              <button className="btn btn-secondary" onClick={() => setDetail(null)}>Cerrar</button>
              <button className="btn btn-primary" onClick={() => window.print()}>Imprimir / PDF</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
