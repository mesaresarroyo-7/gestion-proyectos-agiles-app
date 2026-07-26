import { useState, useEffect } from 'react';
import api from '../api/axiosConfig';

export default function DashboardCompras() {
  const [resumen, setResumen] = useState(null);
  const [comprasDia, setComprasDia] = useState([]);
  const [porProveedor, setPorProveedor] = useState([]);
  const [topProductos, setTopProductos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [resumenRes, diaRes, provRes, prodRes] = await Promise.all([
        api.get('/reportes/resumen-compras'),
        api.get('/reportes/compras-por-dia?dias=30'),
        api.get('/reportes/compras-por-proveedor'),
        api.get('/reportes/top-productos-comprados')
      ]);
      setResumen(resumenRes.data);
      setComprasDia(diaRes.data);
      setPorProveedor(provRes.data);
      setTopProductos(prodRes.data);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-screen"><div className="spinner"></div><p>Cargando dashboard de compras...</p></div>;

  const maxDia = comprasDia.length > 0 ? Math.max(...comprasDia.map(d => d.total_dia), 1) : 1;
  const maxProv = porProveedor.length > 0 ? Math.max(...porProveedor.map(p => p.total_gastado), 1) : 1;

  return (
    <div>
      <div className="page-header">
        <h2>📦 Dashboard de Compras</h2>
        <p>Análisis de adquisiciones y proveedores</p>
      </div>

      {resumen && (
        <>
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon red">💸</div>
              <div className="stat-info">
                <h3>S/ {resumen.monto_total.toLocaleString('es-PE', {minimumFractionDigits: 2})}</h3>
                <p>Gasto Total en Compras</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon purple">📦</div>
              <div className="stat-info">
                <h3>{resumen.total_compras}</h3>
                <p>Compras Realizadas</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon amber">📅</div>
              <div className="stat-info">
                <h3>S/ {resumen.monto_hoy.toFixed(2)}</h3>
                <p>Compras Hoy ({resumen.compras_hoy})</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon cyan">📆</div>
              <div className="stat-info">
                <h3>S/ {resumen.monto_mes.toLocaleString('es-PE', {minimumFractionDigits: 2})}</h3>
                <p>Compras del Mes ({resumen.compras_mes})</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon blue">🏢</div>
              <div className="stat-info">
                <h3>{resumen.proveedores_activos}</h3>
                <p>Proveedores Activos</p>
              </div>
            </div>
          </div>

          <div style={{display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px', marginTop: '24px'}}>
            {/* Gráfico de compras por día */}
            <div className="card">
              <h3 className="card-title" style={{marginBottom: '20px'}}>📅 Compras Últimos 30 Días</h3>
              {comprasDia.length > 0 && (() => {
                const totalPeriodo = comprasDia.reduce((a, d) => a + d.total_dia, 0);
                const numCompras = comprasDia.reduce((a, d) => a + d.num_compras, 0);
                return (
                  <>
                    <div style={{display: 'flex', gap: '24px', marginBottom: '16px', fontSize: '14px'}}>
                      <span>Total: <strong style={{color: '#ef4444'}}>S/ {totalPeriodo.toFixed(2)}</strong></span>
                      <span>Compras: <strong>{numCompras}</strong></span>
                    </div>
                    <div style={{display: 'flex', alignItems: 'flex-end', gap: '3px', height: '160px'}}>
                      {comprasDia.map((d) => (
                        <div
                          key={d.fecha}
                          title={`${new Date(d.fecha).toLocaleDateString('es-PE')}: S/ ${d.total_dia.toFixed(2)} (${d.num_compras} compras)`}
                          style={{
                            flex: 1,
                            height: `${Math.max((d.total_dia / maxDia) * 100, 2)}%`,
                            background: d.total_dia > 0
                              ? 'linear-gradient(180deg, #f59e0b, #d97706)'
                              : 'var(--bg-input)',
                            borderRadius: '3px 3px 0 0',
                            cursor: 'pointer',
                            transition: 'opacity 0.2s'
                          }}
                        ></div>
                      ))}
                    </div>
                    <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '11px', opacity: 0.6, marginTop: '6px'}}>
                      <span>{new Date(comprasDia[0].fecha).toLocaleDateString('es-PE')}</span>
                      <span>Hoy</span>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Compras por proveedor */}
            <div className="card">
              <h3 className="card-title" style={{marginBottom: '20px'}}>🏢 Gasto por Proveedor</h3>
              <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
                {porProveedor.filter(p => p.num_compras > 0).slice(0, 8).map((p, idx) => (
                  <div key={p.proveedor_id}>
                    <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '13px'}}>
                      <span style={{fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '60%'}}>{p.razon_social}</span>
                      <span style={{color: '#f59e0b', fontWeight: 700}}>S/ {p.total_gastado.toFixed(2)}</span>
                    </div>
                    <div style={{height: '8px', borderRadius: '4px', background: 'var(--bg-input)', overflow: 'hidden'}}>
                      <div style={{
                        height: '100%', borderRadius: '4px',
                        background: `hsl(${30 + idx * 20}, 80%, 50%)`,
                        width: `${(p.total_gastado / maxProv) * 100}%`,
                        transition: 'width 0.8s ease'
                      }}></div>
                    </div>
                    <div style={{fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px'}}>
                      {p.num_compras} compras · RUC: {p.ruc}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Top productos comprados */}
          <div className="card" style={{marginTop: '24px'}}>
            <h3 className="card-title" style={{marginBottom: '20px'}}>📋 Top Productos Comprados</h3>
            {topProductos.length === 0 ? (
              <div className="empty-state" style={{padding: '30px'}}>
                <div className="empty-icon">📦</div>
                <h3>Sin datos de compras</h3>
              </div>
            ) : (
              <div className="table-container" style={{border: 'none'}}>
                <table>
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Producto</th>
                      <th>Código</th>
                      <th>Categoría</th>
                      <th>Total Comprado</th>
                      <th>Veces</th>
                      <th>Inversión</th>
                      <th>Stock Actual</th>
                    </tr>
                  </thead>
                  <tbody>
                    {topProductos.slice(0, 15).map((p, idx) => (
                      <tr key={p.id}>
                        <td style={{fontWeight: 700}}>{idx + 1}</td>
                        <td style={{fontWeight: 600}}>{p.nombre}</td>
                        <td style={{fontFamily: 'monospace', fontSize: '12px'}}>{p.codigo_barras}</td>
                        <td><span className="badge badge-info">{p.categoria || 'General'}</span></td>
                        <td style={{fontWeight: 700, color: '#f59e0b'}}>{p.total_comprado} uds.</td>
                        <td>{p.veces_comprado} veces</td>
                        <td style={{fontWeight: 700}}>S/ {p.total_invertido.toFixed(2)}</td>
                        <td><span className={parseInt(p.stock_actual) <= 10 ? 'stock-warning' : 'stock-ok'}>{p.stock_actual}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
