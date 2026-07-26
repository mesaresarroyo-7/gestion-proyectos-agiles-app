import { useState, useEffect } from 'react';
import api from '../api/axiosConfig';

export default function DashboardVentas() {
  const [data, setData] = useState(null);
  const [ventasDia, setVentasDia] = useState([]);
  const [ventasCat, setVentasCat] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [dashRes, diaRes, catRes] = await Promise.all([
        api.get('/reportes/dashboard-ventas'),
        api.get('/reportes/ventas-por-dia?dias=30'),
        api.get('/reportes/ventas-por-categoria')
      ]);
      setData(dashRes.data);
      setVentasDia(diaRes.data);
      setVentasCat(catRes.data);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-screen"><div className="spinner"></div><p>Cargando dashboard de ventas...</p></div>;

  const maxDia = ventasDia.length > 0 ? Math.max(...ventasDia.map(d => d.total_dia), 1) : 1;
  const maxCat = ventasCat.length > 0 ? Math.max(...ventasCat.map(c => c.ingresos), 1) : 1;

  return (
    <div>
      <div className="page-header">
        <h2>📈 Dashboard de Ventas</h2>
        <p>Análisis detallado del rendimiento comercial</p>
      </div>

      {data && (
        <>
          {/* KPIs principales */}
          <div className="stats-grid">
            <div className="stat-card">
              <div className="stat-icon green">💰</div>
              <div className="stat-info">
                <h3>S/ {data.monto_total.toLocaleString('es-PE', {minimumFractionDigits: 2})}</h3>
                <p>Ingresos Totales</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon blue">🛒</div>
              <div className="stat-info">
                <h3>{data.total_ventas}</h3>
                <p>Ventas Totales</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon purple">🎫</div>
              <div className="stat-info">
                <h3>S/ {data.ticket_promedio.toFixed(2)}</h3>
                <p>Ticket Promedio</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon amber">📅</div>
              <div className="stat-info">
                <h3>S/ {data.monto_hoy.toFixed(2)}</h3>
                <p>Ventas Hoy ({data.ventas_hoy})</p>
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-icon cyan">📆</div>
              <div className="stat-info">
                <h3>S/ {data.monto_mes.toLocaleString('es-PE', {minimumFractionDigits: 2})}</h3>
                <p>Ventas del Mes ({data.ventas_mes})</p>
              </div>
            </div>
          </div>

          <div style={{display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '24px', marginTop: '24px'}}>
            {/* Gráfico de ventas por día */}
            <div className="card">
              <h3 className="card-title" style={{marginBottom: '20px'}}>📅 Ventas Últimos 30 Días</h3>
              {ventasDia.length > 0 && (() => {
                const totalPeriodo = ventasDia.reduce((a, d) => a + d.total_dia, 0);
                const numVentas = ventasDia.reduce((a, d) => a + d.num_ventas, 0);
                return (
                  <>
                    <div style={{display: 'flex', gap: '24px', marginBottom: '16px', fontSize: '14px'}}>
                      <span>Total: <strong style={{color: 'var(--success)'}}>S/ {totalPeriodo.toFixed(2)}</strong></span>
                      <span>Ventas: <strong>{numVentas}</strong></span>
                    </div>
                    <div style={{display: 'flex', alignItems: 'flex-end', gap: '3px', height: '160px'}}>
                      {ventasDia.map((d) => (
                        <div
                          key={d.fecha}
                          title={`${new Date(d.fecha).toLocaleDateString('es-PE')}: S/ ${d.total_dia.toFixed(2)} (${d.num_ventas} ventas)`}
                          style={{
                            flex: 1,
                            height: `${Math.max((d.total_dia / maxDia) * 100, 2)}%`,
                            background: d.total_dia > 0
                              ? 'linear-gradient(180deg, #10b981, #059669)'
                              : 'var(--bg-input)',
                            borderRadius: '3px 3px 0 0',
                            cursor: 'pointer',
                            transition: 'opacity 0.2s'
                          }}
                        ></div>
                      ))}
                    </div>
                    <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '11px', opacity: 0.6, marginTop: '6px'}}>
                      <span>{new Date(ventasDia[0].fecha).toLocaleDateString('es-PE')}</span>
                      <span>Hoy</span>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* Ventas por categoría */}
            <div className="card">
              <h3 className="card-title" style={{marginBottom: '20px'}}>🏷️ Ventas por Categoría</h3>
              <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
                {ventasCat.slice(0, 8).map((c, idx) => (
                  <div key={c.categoria}>
                    <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '4px', fontSize: '13px'}}>
                      <span style={{fontWeight: 600}}>{c.categoria}</span>
                      <span style={{color: 'var(--success)', fontWeight: 700}}>S/ {c.ingresos.toFixed(2)}</span>
                    </div>
                    <div style={{height: '8px', borderRadius: '4px', background: 'var(--bg-input)', overflow: 'hidden'}}>
                      <div style={{
                        height: '100%', borderRadius: '4px',
                        background: `hsl(${150 + idx * 25}, 65%, 45%)`,
                        width: `${(c.ingresos / maxCat) * 100}%`,
                        transition: 'width 0.8s ease'
                      }}></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px', marginTop: '24px'}}>
            {/* Por tipo de comprobante */}
            <div className="card">
              <h3 className="card-title" style={{marginBottom: '20px'}}>🧾 Por Tipo de Comprobante</h3>
              {data.por_tipo_comprobante.map(t => (
                <div key={t.tipo} style={{display: 'flex', justifyContent: 'space-between', padding: '12px 0', borderBottom: '1px solid var(--border-color)'}}>
                  <div>
                    <span className="badge badge-info">{t.tipo}</span>
                    <span style={{marginLeft: '12px', fontSize: '13px'}}>{t.cantidad} emitidas</span>
                  </div>
                  <span style={{fontWeight: 700}}>S/ {t.monto.toFixed(2)}</span>
                </div>
              ))}
            </div>

            {/* Top vendedores */}
            <div className="card">
              <h3 className="card-title" style={{marginBottom: '20px'}}>🏆 Top Vendedores</h3>
              {data.top_vendedores.map((v, idx) => (
                <div key={v.nombre} style={{display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 0', borderBottom: '1px solid var(--border-color)'}}>
                  <span style={{
                    width: '28px', height: '28px', borderRadius: '50%',
                    background: `hsl(${220 + idx * 30}, 70%, 50%)`,
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '12px', fontWeight: 700, color: 'white', flexShrink: 0
                  }}>{idx + 1}</span>
                  <div style={{flex: 1}}>
                    <div style={{fontWeight: 600, fontSize: '14px'}}>{v.nombre}</div>
                    <div style={{fontSize: '12px', color: 'var(--text-secondary)'}}>{v.num_ventas} ventas</div>
                  </div>
                  <span style={{fontWeight: 700, color: 'var(--success)'}}>S/ {v.monto_total.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Últimas ventas */}
          <div className="card" style={{marginTop: '24px'}}>
            <h3 className="card-title" style={{marginBottom: '20px'}}>🕐 Últimas 10 Ventas</h3>
            <div className="table-container" style={{border: 'none'}}>
              <table>
                <thead>
                  <tr>
                    <th>Comprobante</th>
                    <th>Tipo</th>
                    <th>Total</th>
                    <th>Pago</th>
                    <th>Vendedor</th>
                    <th>Fecha</th>
                  </tr>
                </thead>
                <tbody>
                  {data.ultimas_ventas.map(v => (
                    <tr key={v.id}>
                      <td style={{fontFamily: 'monospace', fontSize: '13px'}}>{v.numero_comprobante}</td>
                      <td><span className="badge badge-primary">{v.tipo_comprobante}</span></td>
                      <td style={{fontWeight: 700}}>S/ {parseFloat(v.total).toFixed(2)}</td>
                      <td><span className={`badge ${v.payment_status === 'APPROVED' ? 'badge-success' : 'badge-warning'}`}>{v.payment_status}</span></td>
                      <td>{v.vendedor}</td>
                      <td style={{fontSize: '13px'}}>{new Date(v.fecha_venta).toLocaleString('es-PE')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
