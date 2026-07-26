import { useState, useEffect } from 'react';
import api from '../api/axiosConfig';

export default function ReportesAlmacen() {
  const [rotacion, setRotacion] = useState([]);
  const [inventario, setInventario] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [rotRes, invRes] = await Promise.all([
        api.get('/reportes/rotacion-inventario'),
        api.get('/reportes/inventario-valorizado')
      ]);
      setRotacion(rotRes.data);
      setInventario(invRes.data);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-screen"><div className="spinner"></div><p>Cargando reportes...</p></div>;

  return (
    <div>
      <div className="page-header">
        <h2>📦 Reportes de Almacén</h2>
        <p>Análisis de rotación, valorización y stock</p>
      </div>

      {/* Resumen inventario */}
      {inventario && (
        <div className="stats-grid" style={{marginBottom: '24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px'}}>
          <div className="card" style={{textAlign: 'center'}}>
            <div style={{fontSize: '13px', opacity: 0.7, marginBottom: '4px'}}>💰 Valor total</div>
            <div style={{fontSize: '26px', fontWeight: 800, color: 'var(--success)'}}>
              S/ {inventario.resumen.valor_total.toLocaleString('es-PE', {minimumFractionDigits: 2})}
            </div>
          </div>
          <div className="card" style={{textAlign: 'center'}}>
            <div style={{fontSize: '13px', opacity: 0.7, marginBottom: '4px'}}>📦 Unidades totales</div>
            <div style={{fontSize: '26px', fontWeight: 800}}>
              {inventario.resumen.unidades_totales.toLocaleString('es-PE')}
            </div>
          </div>
          <div className="card" style={{textAlign: 'center'}}>
            <div style={{fontSize: '13px', opacity: 0.7, marginBottom: '4px'}}>🏷️ Productos activos</div>
            <div style={{fontSize: '26px', fontWeight: 800}}>{inventario.resumen.num_productos}</div>
          </div>
        </div>
      )}

      {/* Valorización por categoría */}
      {inventario && (
        <div className="card" style={{marginBottom: '24px'}}>
          <h3 className="card-title" style={{marginBottom: '20px'}}>🏷️ Valorización por Categoría</h3>
          <div className="table-container" style={{border: 'none'}}>
            <table>
              <thead>
                <tr>
                  <th>Categoría</th>
                  <th>Productos</th>
                  <th>Unidades</th>
                  <th>Valor Total</th>
                  <th>% del Inventario</th>
                </tr>
              </thead>
              <tbody>
                {inventario.categorias.map(c => (
                  <tr key={c.categoria}>
                    <td style={{fontWeight: 600}}><span className="badge badge-info">{c.categoria}</span></td>
                    <td>{c.num_productos}</td>
                    <td>{c.unidades_totales.toLocaleString('es-PE')}</td>
                    <td style={{fontWeight: 700}}>S/ {c.valor_total.toLocaleString('es-PE', {minimumFractionDigits: 2})}</td>
                    <td>
                      <div style={{display: 'flex', alignItems: 'center', gap: '8px'}}>
                        <div style={{flex: 1, height: '8px', borderRadius: '4px', background: 'var(--bg-input)', overflow: 'hidden'}}>
                          <div style={{
                            height: '100%', borderRadius: '4px',
                            background: 'linear-gradient(90deg, #3b82f6, #2563eb)',
                            width: `${(c.valor_total / inventario.resumen.valor_total) * 100}%`
                          }}></div>
                        </div>
                        <span style={{fontSize: '12px', fontWeight: 600, minWidth: '40px'}}>
                          {((c.valor_total / inventario.resumen.valor_total) * 100).toFixed(1)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Rotación de inventario */}
      <div className="card">
        <h3 className="card-title" style={{marginBottom: '20px'}}>🔄 Análisis de Rotación (últimos 30 días)</h3>
        <div className="table-container" style={{border: 'none'}}>
          <table>
            <thead>
              <tr>
                <th>Producto</th>
                <th>Código</th>
                <th>Categoría</th>
                <th>Stock</th>
                <th>Vendido (30d)</th>
                <th>Comprado (30d)</th>
                <th>Días de Inventario</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {rotacion.map(p => {
                let estado, estadoClass;
                if (p.dias_inventario === null) {
                  estado = 'Sin ventas';
                  estadoClass = 'badge-warning';
                } else if (p.dias_inventario < 7) {
                  estado = 'Alta rotación';
                  estadoClass = 'badge-success';
                } else if (p.dias_inventario < 30) {
                  estado = 'Normal';
                  estadoClass = 'badge-info';
                } else {
                  estado = 'Baja rotación';
                  estadoClass = 'badge-danger';
                }
                return (
                  <tr key={p.id}>
                    <td style={{fontWeight: 600, fontSize: '13px'}}>{p.nombre}</td>
                    <td style={{fontFamily: 'monospace', fontSize: '12px'}}>{p.codigo_barras}</td>
                    <td><span className="badge badge-info">{p.categoria || 'General'}</span></td>
                    <td><span className={p.stock <= p.stock_minimo ? 'stock-warning' : 'stock-ok'}>{p.stock}</span></td>
                    <td style={{fontWeight: p.total_vendido_30d > 0 ? 700 : 400, color: p.total_vendido_30d > 0 ? '#ef4444' : 'inherit'}}>
                      {p.total_vendido_30d > 0 ? `${p.total_vendido_30d} uds.` : '—'}
                    </td>
                    <td style={{fontWeight: p.total_comprado_30d > 0 ? 700 : 400, color: p.total_comprado_30d > 0 ? '#10b981' : 'inherit'}}>
                      {p.total_comprado_30d > 0 ? `${p.total_comprado_30d} uds.` : '—'}
                    </td>
                    <td style={{fontWeight: 600}}>
                      {p.dias_inventario !== null ? `${p.dias_inventario} días` : '∞'}
                    </td>
                    <td><span className={`badge ${estadoClass}`}>{estado}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
