import { useEffect, useMemo, useState } from 'react';
import api from '../api/axiosConfig';

const TABS = [
  { key: 'cotizaciones', label: 'Cotizaciones' },
  { key: 'pedidos', label: 'Pedidos' },
  { key: 'ordenes', label: 'Órdenes' },
  { key: 'facturas', label: 'Facturas' }
];

const EMPTY_ITEM = { producto_id: '', cantidad: 1, precio: '' };

const badgeClass = status => {
  if (['APROBADA', 'APROBADO', 'RECEPCIONADA', 'REGISTRADA'].includes(status)) return 'badge-success';
  if (['RECHAZADA', 'CANCELADO', 'CANCELADA', 'ANULADA'].includes(status)) return 'badge-danger';
  return 'badge-info';
};

export default function Abastecimiento() {
  const [tab, setTab] = useState('cotizaciones');
  const [data, setData] = useState({ cotizaciones: [], pedidos: [], ordenes: [], facturas: [] });
  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);
  const [modal, setModal] = useState(null);
  const [detail, setDetail] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [form, setForm] = useState({ proveedor_id: '', observaciones: '', fecha: '', serie: '', numero: '' });
  const [items, setItems] = useState([{...EMPTY_ITEM}]);

  const loadData = async () => {
    try {
      const [quotes, requests, orders, invoices, providers, products] = await Promise.all([
        api.get('/abastecimiento/cotizaciones'),
        api.get('/abastecimiento/pedidos'),
        api.get('/abastecimiento/ordenes'),
        api.get('/abastecimiento/facturas'),
        api.get('/proveedores'),
        api.get('/productos')
      ]);
      setData({
        cotizaciones: quotes.data,
        pedidos: requests.data,
        ordenes: orders.data,
        facturas: invoices.data
      });
      setProveedores(providers.data);
      setProductos(products.data);
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudo cargar el flujo de compras.' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  const lowStock = useMemo(
    () => productos.filter(product => Number(product.stock) <= Number(product.stock_minimo)),
    [productos]
  );

  const openCreate = type => {
    setForm({ proveedor_id: '', observaciones: '', fecha: '', serie: '', numero: '' });
    setItems([{...EMPTY_ITEM}]);
    setModal({ type });
  };

  const setItem = (index, field, value) => {
    setItems(current => current.map((item, itemIndex) =>
      itemIndex === index ? {...item, [field]: value} : item
    ));
  };

  const selectProduct = (index, productId) => {
    const product = productos.find(item => item.id === parseInt(productId, 10));
    setItems(current => current.map((item, itemIndex) =>
      itemIndex === index
        ? {...item, producto_id: productId, precio: product ? Number(product.precio).toFixed(2) : ''}
        : item
    ));
  };

  const submitDocument = async event => {
    event.preventDefault();
    setProcessing(true);
    setMessage(null);
    try {
      if (modal.type === 'cotizacion') {
        await api.post('/abastecimiento/cotizaciones', {
          proveedor_id: parseInt(form.proveedor_id, 10),
          fecha_vencimiento: form.fecha || null,
          observaciones: form.observaciones,
          items: items.map(item => ({
            producto_id: parseInt(item.producto_id, 10),
            cantidad: parseInt(item.cantidad, 10),
            precio_unitario: Number(item.precio)
          }))
        });
      } else if (modal.type === 'pedido') {
        await api.post('/abastecimiento/pedidos', {
          proveedor_id: parseInt(form.proveedor_id, 10),
          observaciones: form.observaciones,
          items: items.map(item => ({
            producto_id: parseInt(item.producto_id, 10),
            cantidad: parseInt(item.cantidad, 10),
            precio_estimado: Number(item.precio)
          }))
        });
      } else if (modal.type === 'automatico') {
        await api.post('/abastecimiento/pedidos/automatico', {
          proveedor_id: parseInt(form.proveedor_id, 10),
          observaciones: form.observaciones
        });
      } else if (modal.type === 'factura') {
        await api.post('/abastecimiento/facturas', {
          orden_id: modal.orden.id,
          serie: form.serie,
          numero: form.numero,
          fecha_emision: form.fecha,
          observaciones: form.observaciones
        });
      }
      setModal(null);
      setMessage({ type: 'success', text: 'Operación completada correctamente.' });
      await loadData();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudo completar la operación.' });
    } finally {
      setProcessing(false);
    }
  };

  const runAction = async (path, body = {}) => {
    setProcessing(true);
    setMessage(null);
    try {
      const response = await api.post(path, body);
      setMessage({ type: 'success', text: response.data.message });
      await loadData();
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudo ejecutar la acción.' });
    } finally {
      setProcessing(false);
    }
  };

  const openDetail = async (type, id) => {
    try {
      const response = await api.get(`/abastecimiento/${type}/${id}`);
      setDetail({ type, document: response.data });
    } catch (error) {
      setMessage({ type: 'error', text: error.response?.data?.error || 'No se pudo abrir el documento.' });
    }
  };

  const facturaForOrder = orderId => data.facturas.find(invoice => invoice.orden_id === orderId);

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div><p>Cargando abastecimiento...</p></div>;
  }

  return (
    <div>
      <div className="page-header">
        <h2>Abastecimiento</h2>
        <p>Cotizaciones, pedidos, órdenes y facturas de compra</p>
      </div>

      {message && <div className={`alert alert-${message.type}`}>{message.text}</div>}

      <div style={{display: 'flex', justifyContent: 'space-between', gap: '12px', marginBottom: '20px', flexWrap: 'wrap'}}>
        <div className="btn-group">
          {TABS.map(item => (
            <button key={item.key} className={`btn ${tab === item.key ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setTab(item.key)}>
              {item.label} ({data[item.key].length})
            </button>
          ))}
        </div>
        <div className="btn-group">
          {tab === 'cotizaciones' && <button className="btn btn-primary" onClick={() => openCreate('cotizacion')}>Nueva cotización</button>}
          {tab === 'pedidos' && (
            <>
              <button className="btn btn-secondary" onClick={() => openCreate('automatico')}>Pedido por stock bajo</button>
              <button className="btn btn-primary" onClick={() => openCreate('pedido')}>Nuevo pedido</button>
            </>
          )}
        </div>
      </div>

      {tab === 'pedidos' && lowStock.length > 0 && (
        <div className="alert alert-error">
          {lowStock.length} producto(s) están en stock mínimo o por debajo. Puede generar un pedido automático.
        </div>
      )}

      <div className="card">
        <div className="table-container" style={{border: 'none'}}>
          {tab === 'cotizaciones' && (
            <table>
              <thead><tr><th>Número</th><th>Proveedor</th><th>Fecha</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {data.cotizaciones.map(quote => (
                  <tr key={quote.id}>
                    <td style={{fontWeight: 700}}>{quote.numero_cotizacion}</td>
                    <td>{quote.proveedor_nombre}<br /><small>{quote.productos} productos</small></td>
                    <td>{new Date(quote.fecha_emision).toLocaleDateString('es-PE')}</td>
                    <td>S/ {Number(quote.total).toFixed(2)}</td>
                    <td><span className={`badge ${badgeClass(quote.estado)}`}>{quote.estado}</span></td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-sm btn-secondary" onClick={() => openDetail('cotizaciones', quote.id)}>Ver</button>
                        {quote.estado === 'PENDIENTE' && (
                          <>
                            <button className="btn btn-sm btn-primary" disabled={processing}
                              onClick={() => runAction(`/abastecimiento/cotizaciones/${quote.id}/estado`, {estado: 'APROBADA'})}>Aprobar</button>
                            <button className="btn btn-sm btn-danger" disabled={processing}
                              onClick={() => runAction(`/abastecimiento/cotizaciones/${quote.id}/estado`, {estado: 'RECHAZADA'})}>Rechazar</button>
                          </>
                        )}
                        {quote.estado === 'APROBADA' && !data.pedidos.some(request => request.cotizacion_id === quote.id) && (
                          <button className="btn btn-sm btn-primary" disabled={processing}
                            onClick={() => runAction(`/abastecimiento/cotizaciones/${quote.id}/generar-pedido`)}>Generar pedido</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'pedidos' && (
            <table>
              <thead><tr><th>Número</th><th>Proveedor</th><th>Origen</th><th>Fecha</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {data.pedidos.map(request => (
                  <tr key={request.id}>
                    <td style={{fontWeight: 700}}>{request.numero_pedido}</td>
                    <td>{request.proveedor_nombre}<br /><small>{request.productos} productos</small></td>
                    <td><span className="badge badge-info">{request.origen}</span></td>
                    <td>{new Date(request.fecha_pedido).toLocaleDateString('es-PE')}</td>
                    <td><span className={`badge ${badgeClass(request.estado)}`}>{request.estado}</span></td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-sm btn-secondary" onClick={() => openDetail('pedidos', request.id)}>Ver</button>
                        {request.estado === 'PENDIENTE' && (
                          <>
                            <button className="btn btn-sm btn-primary" disabled={processing}
                              onClick={() => runAction(`/abastecimiento/pedidos/${request.id}/estado`, {estado: 'APROBADO'})}>Aprobar</button>
                            <button className="btn btn-sm btn-danger" disabled={processing}
                              onClick={() => runAction(`/abastecimiento/pedidos/${request.id}/estado`, {estado: 'CANCELADO'})}>Cancelar</button>
                          </>
                        )}
                        {request.estado === 'APROBADO' && (
                          <button className="btn btn-sm btn-primary" disabled={processing}
                            onClick={() => runAction(`/abastecimiento/pedidos/${request.id}/generar-orden`)}>Generar orden</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'ordenes' && (
            <table>
              <thead><tr><th>Número</th><th>Proveedor</th><th>Pedido</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {data.ordenes.map(order => (
                  <tr key={order.id}>
                    <td style={{fontWeight: 700}}>{order.numero_orden}</td>
                    <td>{order.proveedor_nombre}<br /><small>{order.productos} productos</small></td>
                    <td>{order.numero_pedido}</td>
                    <td>S/ {Number(order.total).toFixed(2)}</td>
                    <td><span className={`badge ${badgeClass(order.estado)}`}>{order.estado}</span></td>
                    <td>
                      <div className="btn-group">
                        <button className="btn btn-sm btn-secondary" onClick={() => openDetail('ordenes', order.id)}>Ver</button>
                        {order.estado === 'EMITIDA' && (
                          <>
                            <button className="btn btn-sm btn-primary" disabled={processing}
                              onClick={() => runAction(`/abastecimiento/ordenes/${order.id}/recibir`)}>Recibir</button>
                            <button className="btn btn-sm btn-danger" disabled={processing}
                              onClick={() => runAction(`/abastecimiento/ordenes/${order.id}/cancelar`)}>Cancelar</button>
                          </>
                        )}
                        {order.estado === 'RECEPCIONADA' && !facturaForOrder(order.id) && (
                          <button className="btn btn-sm btn-primary" onClick={() => {
                            setForm({ proveedor_id: '', observaciones: '', fecha: new Date().toISOString().slice(0, 10), serie: 'F001', numero: '' });
                            setModal({type: 'factura', orden: order});
                          }}>Registrar factura</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'facturas' && (
            <table>
              <thead><tr><th>Factura</th><th>Proveedor</th><th>Orden</th><th>Fecha</th><th>Total</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {data.facturas.map(invoice => (
                  <tr key={invoice.id}>
                    <td style={{fontWeight: 700}}>{invoice.serie}-{invoice.numero}</td>
                    <td>{invoice.proveedor_nombre}</td>
                    <td>{invoice.numero_orden}</td>
                    <td>{new Date(`${invoice.fecha_emision}T12:00:00`).toLocaleDateString('es-PE')}</td>
                    <td>S/ {Number(invoice.total).toFixed(2)}</td>
                    <td><span className={`badge ${badgeClass(invoice.estado)}`}>{invoice.estado}</span></td>
                    <td><button className="btn btn-sm btn-secondary" onClick={() => openDetail('facturas', invoice.id)}>Ver</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        {data[tab].length === 0 && <div className="empty-state"><h3>No hay documentos registrados</h3></div>}
      </div>

      {modal && (
        <div className="modal-overlay" onClick={() => setModal(null)}>
          <div className="modal" onClick={event => event.stopPropagation()} style={{maxWidth: '760px'}}>
            <div className="modal-header">
              <h3>
                {modal.type === 'cotizacion' && 'Nueva cotización'}
                {modal.type === 'pedido' && 'Nuevo pedido'}
                {modal.type === 'automatico' && 'Pedido automático por stock bajo'}
                {modal.type === 'factura' && `Factura de ${modal.orden.numero_orden}`}
              </h3>
              <button className="modal-close" onClick={() => setModal(null)}>×</button>
            </div>
            <form onSubmit={submitDocument}>
              {modal.type !== 'factura' && (
                <div className="form-group">
                  <label>Proveedor</label>
                  <select className="form-control" value={form.proveedor_id}
                    onChange={event => setForm({...form, proveedor_id: event.target.value})} required>
                    <option value="">Seleccione un proveedor</option>
                    {proveedores.map(provider => <option key={provider.id} value={provider.id}>{provider.razon_social}</option>)}
                  </select>
                </div>
              )}

              {['cotizacion', 'pedido'].includes(modal.type) && (
                <>
                  {items.map((item, index) => (
                    <div className="form-row" key={index} style={{alignItems: 'end'}}>
                      <div className="form-group">
                        <label>Producto</label>
                        <select className="form-control" value={item.producto_id}
                          onChange={event => selectProduct(index, event.target.value)} required>
                          <option value="">Seleccione</option>
                          {productos.map(product => (
                            <option key={product.id} value={product.id}>{product.nombre} (stock {product.stock})</option>
                          ))}
                        </select>
                      </div>
                      <div className="form-group" style={{maxWidth: '120px'}}>
                        <label>Cantidad</label>
                        <input type="number" min="1" className="form-control" value={item.cantidad}
                          onChange={event => setItem(index, 'cantidad', event.target.value)} required />
                      </div>
                      <div className="form-group" style={{maxWidth: '150px'}}>
                        <label>Precio</label>
                        <input type="number" min="0" step="0.01" className="form-control" value={item.precio}
                          onChange={event => setItem(index, 'precio', event.target.value)} required />
                      </div>
                      <button type="button" className="btn btn-danger" disabled={items.length === 1}
                        onClick={() => setItems(current => current.filter((_, itemIndex) => itemIndex !== index))}>Quitar</button>
                    </div>
                  ))}
                  <button type="button" className="btn btn-secondary" onClick={() => setItems(current => [...current, {...EMPTY_ITEM}])}>Agregar producto</button>
                </>
              )}

              {modal.type === 'automatico' && (
                <div style={{marginBottom: '16px'}}>
                  <strong>Productos detectados: {lowStock.length}</strong>
                  <p style={{color: 'var(--text-secondary)', fontSize: '13px'}}>
                    Se solicitará hasta duplicar el stock mínimo de cada producto.
                  </p>
                </div>
              )}

              {modal.type === 'cotizacion' && (
                <div className="form-group">
                  <label>Fecha de vencimiento</label>
                  <input type="date" className="form-control" value={form.fecha}
                    onChange={event => setForm({...form, fecha: event.target.value})} />
                </div>
              )}

              {modal.type === 'factura' && (
                <>
                  <div className="form-row">
                    <div className="form-group">
                      <label>Serie</label>
                      <input className="form-control" maxLength="10" value={form.serie}
                        onChange={event => setForm({...form, serie: event.target.value})} required />
                    </div>
                    <div className="form-group">
                      <label>Número</label>
                      <input className="form-control" maxLength="20" value={form.numero}
                        onChange={event => setForm({...form, numero: event.target.value})} required />
                    </div>
                    <div className="form-group">
                      <label>Fecha</label>
                      <input type="date" className="form-control" value={form.fecha}
                        onChange={event => setForm({...form, fecha: event.target.value})} required />
                    </div>
                  </div>
                  <p><strong>Total:</strong> S/ {Number(modal.orden.total).toFixed(2)}</p>
                </>
              )}

              <div className="form-group" style={{marginTop: '16px'}}>
                <label>Observaciones</label>
                <textarea className="form-control" rows="3" value={form.observaciones}
                  onChange={event => setForm({...form, observaciones: event.target.value})} />
              </div>
              <div className="btn-group" style={{justifyContent: 'flex-end'}}>
                <button type="button" className="btn btn-secondary" onClick={() => setModal(null)}>Cancelar</button>
                <button type="submit" className="btn btn-primary" disabled={processing}>
                  {processing ? 'Procesando...' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detail && (
        <div className="modal-overlay" onClick={() => setDetail(null)}>
          <div className="modal" onClick={event => event.stopPropagation()} style={{maxWidth: '760px'}}>
            <div className="modal-header">
              <h3>Detalle del documento</h3>
              <button className="modal-close" onClick={() => setDetail(null)}>×</button>
            </div>
            <div id="abastecimiento-print">
              <p><strong>Proveedor:</strong> {detail.document.proveedor_nombre}</p>
              <p><strong>Estado:</strong> {detail.document.estado}</p>
              <div className="table-container">
                <table>
                  <thead><tr><th>Producto</th><th>Código</th><th>Cantidad</th><th>Precio</th><th>Subtotal</th></tr></thead>
                  <tbody>
                    {detail.document.detalles.map(item => (
                      <tr key={item.id}>
                        <td>{item.producto_nombre}</td>
                        <td>{item.codigo_barras}</td>
                        <td>{item.cantidad}</td>
                        <td>S/ {Number(item.precio_unitario ?? item.precio_estimado).toFixed(2)}</td>
                        <td>S/ {Number(item.subtotal ?? (item.cantidad * item.precio_estimado)).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {detail.document.total !== undefined && <p style={{textAlign: 'right', fontSize: '18px'}}><strong>Total: S/ {Number(detail.document.total).toFixed(2)}</strong></p>}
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
