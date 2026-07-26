import { useState, useEffect } from 'react';
import api from '../api/axiosConfig';

export default function DashboardAlmacen() {
  const [data, setData] = useState(null);
  const [inventario, setInventario] = useState(null);
  const [periodo, setPeriodo] = useState('mensual');
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);
  useEffect(() => { fetchInventario(); }, [periodo]);

  const fetchData = async () => {
    try {
      const res = await api.get('/reportes/dashboard-almacen');
      setData(res.data);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchInventario = async () => {
    try {
      const res = await api.get(`/reportes/inventario-periodo?periodo=${periodo}`);
      setInventario(res.data);
    } catch (err) {
      console.error('Error:', err);
    }
  };

  if (loading) return <div className="loading-screen"><div className="spinner"></div><p>Cargando dashboard de almacén...</p></div>;

  return (
    <div>
      <div className="page-header">
        <h2>🏪 Dashboard de Almacén</h2>
        <p>Control de inventario, rotación y movimientos</p>
      </div>

      {data && (
        <>
          {/* KPIs */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon blue">📦</div>
              <div className="stat-info">
                <h3>{data.total_productos}</h3>
                <p>Productos Activos</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon green">🏷️</div>
              <div className="stat-info">
                <h3>{data.unidades_totales?.toLocaleString('es-PE')}</h3>
                <p>Unidades en Stock</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon purple">💰</div>
              <div className="stat-info">
                <h3>S/ {data.valor_inventario?.toLocaleString('es-PE', {minimumFractionDigits: 2})}</h3>
                <p>Valor del Inventario</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon amber">⚠️</div>
              <div className="stat-info">
                <h3>{data.productos_stock_bajo}</h3>
                <p>Stock Bajo</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon red">❌</div>
              <div className="stat-info">
                <h3>{data.productos_sin_stock}</h3>
                <p>Sin Stock</p>
              </div>
            </div>
          </div>

          {/* Movimientos 30 días */}
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginTop: '24px'}}>
            <div className="card">
              <h3 className="card-title" style={{marginBottom: '20px'}}>📊 Movimientos Últimos 30 Días</h3>
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px'}}>
                <div style={{textAlign: 'center', padding: '20px', background: 'rgba(16,185,129,0.1)', borderRadius: '12px'}}>
                  <div style={{fontSize: '32px', fontWeight: 800, color: '#10b981'}}>
                    📥 {data.movimientos_30d?.INGRESO?.unidades || 0}
                  </div>
                  <div style={{fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px'}}>
                    Unidades Ingresadas
                  </div>
                  <div style={{fontSize: '12px', color: 'var(--text-secondary)'}}>
                    ({data.movimientos_30d?.INGRESO?.total || 0} movimientos)
                  </div>
                </div>
                <div style={{textAlign: 'center', padding: '20px', background: 'rgba(239,68,68,0.1)', borderRadius: '12px'}}>
                  <div style={{fontSize: '32px', fontWeight: 800, color: '#ef4444'}}>
                    📤 {data.movimientos_30d?.SALIDA?.unidades || 0}
                  </div>
                  <div style={{fontSize: '13px', color: 'var(--text-secondary)', marginTop: '4px'}}>
                    Unidades Salidas
                  </div>
                  <div style={{fontSize: '12px', color: 'var(--text-secondary)'}}>
                    ({data.movimientos_30d?.SALIDA?.total || 0} movimientos)
                  </div>
                </div>
              </div>
            </div>

            {/* Alertas de stock */}
            <div className="card">
              <h3 className="card-title" style={{marginBottom: '20px'}}>⚠️ Alertas de Stock</h3>
              {data.alertas_stock.length === 0 ? (
                <p style={{color: '#10b981', fontSize: '14px'}}>✅ Todos los productos tienen stock suficiente</p>
              ) : (
                <div style={{maxHeight: '250px', overflowY: 'auto'}}>
                  {data.alertas_stock.map(p => (
                    <div key={p.id} style={{display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border-color)', alignItems: 'center'}}>
                      <div>
                        <div style={{fontWeight: 600, fontSize: '13px'}}>{p.nombre}</div>
                        <div style={{fontSize: '11px', color: 'var(--text-secondary)'}}>{p.categoria || 'General'}</div>
                      </div>
                      <div style={{textAlign: 'right'}}>
                        <span className={p.stock === 0 ? 'stock-low' : 'stock-warning'} style={{fontSize: '14px', fontWeight: 700}}>
                          {p.stock} / {p.stock_minimo}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* DCSA-25: Inventario por periodo */}
          <div className="card" style={{marginTop: '24px'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px'}}>
              <h3 className="card-title" style={{marginBottom: 0}}>📋 Inventario por Periodo (DCSA-25)</h3>
              <div style={{display: 'flex', gap: '8px'}}>
                {['diario', 'semanal', 'quincenal', 'mensual', 'anual'].map(p => (
                  <button
                    key={p}
                    className={`btn btn-sm ${periodo === p ? 'btn-primary' : ''}`}
                    onClick={() => setPeriodo(p)}
                  >
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {inventario && (
              <>
                <div style={{display: 'flex', gap: '24px', marginBottom: '16px', fontSize: '14px', flexWrap: 'wrap'}}>
                  <span>📅 {inventario.label}</span>
                  <span>Inicio: <strong>{inventario.resumen.stock_inicial} uds.</strong></span>
                  <span>📥 Ingresos: <strong style={{color: '#10b981'}}>{inventario.resumen.total_ingresos} uds.</strong></span>
                  <span>📤 Salidas: <strong style={{color: '#ef4444'}}>{inventario.resumen.total_salidas} uds.</strong></span>
                  <span>Cierre: <strong>{inventario.resumen.stock_final} uds.</strong></span>
                  <span>Valor cierre: <strong>S/ {inventario.resumen.valor_cierre.toFixed(2)}</strong></span>
                </div>
                <div className="table-container" style={{border: 'none'}}>
                  <table>
                    <thead>
                      <tr>
                        <th>Producto</th>
                        <th>Código</th>
                        <th>Categoría</th>
                        <th>Stock Inicial</th>
                        <th>Ingresos</th>
                        <th>Salidas</th>
                        <th>Stock Final</th>
                        <th>Valor Cierre</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inventario.productos.filter(p => p.total_movimientos > 0 || periodo === 'mensual').slice(0, 30).map(p => (
                        <tr key={p.id}>
                          <td style={{fontWeight: 600, fontSize: '13px'}}>{p.nombre}</td>
                          <td style={{fontFamily: 'monospace', fontSize: '12px'}}>{p.codigo_barras}</td>
                          <td><span className="badge badge-info">{p.categoria || 'General'}</span></td>
                          <td>{p.stock_inicial}</td>
                          <td style={{color: '#10b981', fontWeight: p.ingresos > 0 ? 700 : 400}}>
                            {p.ingresos > 0 ? `+${p.ingresos}` : '—'}
                          </td>
                          <td style={{color: '#ef4444', fontWeight: p.salidas > 0 ? 700 : 400}}>
                            {p.salidas > 0 ? `-${p.salidas}` : '—'}
                          </td>
                          <td><span className={p.stock_final <= 5 ? 'stock-warning' : 'stock-ok'}>{p.stock_final}</span></td>
                          <td style={{fontWeight: 600}}>S/ {(p.stock_final * p.precio).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* Top rotación y sin movimiento */}
          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginTop: '24px'}}>
            <div className="card">
              <h3 className="card-title" style={{marginBottom: '20px'}}>🔄 Mayor Rotación (30 días)</h3>
              <div className="table-container" style={{border: 'none'}}>
                <table>
                  <thead>
                    <tr><th>Producto</th><th>Salidas</th><th>Stock</th></tr>
                  </thead>
                  <tbody>
                    {data.top_rotacion.filter(p => parseInt(p.salidas_30d) > 0).slice(0, 10).map(p => (
                      <tr key={p.id}>
                        <td style={{fontWeight: 600, fontSize: '13px'}}>{p.nombre}</td>
                        <td style={{fontWeight: 700, color: '#ef4444'}}>{p.salidas_30d} uds.</td>
                        <td><span className={parseInt(p.stock) <= parseInt(p.stock_minimo) ? 'stock-warning' : 'stock-ok'}>{p.stock}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="card">
              <h3 className="card-title" style={{marginBottom: '20px'}}>💤 Sin Movimiento (30 días)</h3>
              {data.sin_movimiento_30d.length === 0 ? (
                <p style={{color: '#10b981', fontSize: '14px'}}>✅ Todos los productos tuvieron movimiento</p>
              ) : (
                <div className="table-container" style={{border: 'none'}}>
                  <table>
                    <thead>
                      <tr><th>Producto</th><th>Stock</th><th>Valor</th></tr>
                    </thead>
                    <tbody>
                      {data.sin_movimiento_30d.map(p => (
                        <tr key={p.id}>
                          <td style={{fontWeight: 600, fontSize: '13px'}}>{p.nombre}</td>
                          <td>{p.stock}</td>
                          <td style={{fontWeight: 600}}>S/ {(parseInt(p.stock) * parseFloat(p.precio)).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
