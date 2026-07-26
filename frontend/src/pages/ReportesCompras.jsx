import { useState, useEffect } from 'react';
import api from '../api/axiosConfig';

export default function ReportesCompras() {
  const [comprasDia, setComprasDia] = useState([]);
  const [porProveedor, setPorProveedor] = useState([]);
  const [topProductos, setTopProductos] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const [diaRes, provRes, prodRes] = await Promise.all([
        api.get('/reportes/compras-por-dia?dias=30'),
        api.get('/reportes/compras-por-proveedor'),
        api.get('/reportes/top-productos-comprados')
      ]);
      setComprasDia(diaRes.data);
      setPorProveedor(provRes.data);
      setTopProductos(prodRes.data);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading-screen"><div className="spinner"></div><p>Cargando reportes...</p></div>;

  const maxDia = comprasDia.length > 0 ? Math.max(...comprasDia.map(d => d.total_dia), 1) : 1;
  const totalPeriodo = comprasDia.reduce((a, d) => a + d.total_dia, 0);
  const numCompras = comprasDia.reduce((a, d) => a + d.num_compras, 0);
  const maxProv = porProveedor.length > 0 ? Math.max(...porProveedor.map(p => p.total_gastado), 1) : 1;

  return (
    <div>
      <div className="page-header">
        <h2>📊 Reportes de Compras</h2>
        <p>Análisis detallado de compras a proveedores</p>
      </div>

      {/* Resumen */}
      <div className="stats-grid" style={{marginBottom: '24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px'}}>
        <div className="card" style={{textAlign: 'center'}}>
          <div style={{fontSize: '13px', opacity: 0.7, marginBottom: '4px'}}>💸 Total invertido (30 días)</div>
          <div style={{fontSize: '26px', fontWeight: 800, color: '#f59e0b'}}>
            S/ {totalPeriodo.toLocaleString('es-PE', {minimumFractionDigits: 2})}
          </div>
        </div>
        <div className="card" style={{textAlign: 'center'}}>
          <div style={{fontSize: '13px', opacity: 0.7, marginBottom: '4px'}}>📦 Compras realizadas</div>
          <div style={{fontSize: '26px', fontWeight: 800}}>{numCompras}</div>
        </div>
        <div className="card" style={{textAlign: 'center'}}>
          <div style={{fontSize: '13px', opacity: 0.7, marginBottom: '4px'}}>🏢 Proveedores usados</div>
          <div style={{fontSize: '26px', fontWeight: 800}}>{porProveedor.filter(p => p.num_compras > 0).length}</div>
        </div>
      </div>

      {/* Gráfico de compras por día */}
      {comprasDia.length > 0 && (
        <div className="card" style={{marginBottom: '24px'}}>
          <h3 className="card-title" style={{marginBottom: '20px'}}>📅 Compras Últimos 30 Días</h3>
          <div style={{display: 'flex', alignItems: 'flex-end', gap: '3px', height: '160px'}}>
            {comprasDia.map((d) => (
              <div
                key={d.fecha}
                title={`${new Date(d.fecha).toLocaleDateString('es-PE')}: S/ ${d.total_dia.toFixed(2)} (${d.num_compras} compras)`}
                style={{
                  flex: 1,
                  height: `${Math.max((d.total_dia / maxDia) * 100, 2)}%`,
                  background: d.total_dia > 0
                    ? 'linear-gradient(180deg, #a855f7, #7c3aed)'
                    : 'var(--bg-input)',
                  borderRadius: '3px 3px 0 0',
                  cursor: 'pointer'
                }}
              ></div>
            ))}
          </div>
          <div style={{display: 'flex', justifyContent: 'space-between', fontSize: '11px', opacity: 0.6, marginTop: '6px'}}>
            <span>{new Date(comprasDia[0].fecha).toLocaleDateString('es-PE')}</span>
            <span>Hoy</span>
          </div>
        </div>
      )}

      {/* Compras por proveedor con barras */}
      <div className="card" style={{marginBottom: '24px'}}>
        <h3 className="card-title" style={{marginBottom: '24px'}}>🏢 Inversión por Proveedor</h3>
        <div style={{display: 'flex', flexDirection: 'column', gap: '14px'}}>
          {porProveedor.filter(p => p.num_compras > 0).map((p, idx) => (
            <div key={p.proveedor_id} style={{display: 'flex', alignItems: 'center', gap: '16px'}}>
              <span style={{
                width: '28px', height: '28px', borderRadius: '50%',
                background: `hsl(${280 + idx * 20}, 65%, ${50 - idx * 3}%)`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: '12px', fontWeight: 700, color: 'white', flexShrink: 0
              }}>{idx + 1}</span>
              <div style={{flex: 1, minWidth: 0}}>
                <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '4px'}}>
                  <span style={{fontSize: '13px', fontWeight: 600}}>{p.razon_social}</span>
                  <span style={{fontSize: '13px', fontWeight: 700, color: '#a855f7', flexShrink: 0, marginLeft: '8px'}}>
                    S/ {p.total_gastado.toFixed(2)}
                  </span>
                </div>
                <div style={{height: '8px', borderRadius: '4px', background: 'var(--bg-input)', overflow: 'hidden'}}>
                  <div style={{
                    height: '100%', borderRadius: '4px',
                    background: `linear-gradient(90deg, hsl(${280 + idx * 20}, 65%, 55%), hsl(${280 + idx * 20}, 65%, 40%))`,
                    width: `${(p.total_gastado / maxProv) * 100}%`,
                    transition: 'width 0.8s ease'
                  }}></div>
                </div>
                <div style={{fontSize: '11px', color: 'var(--text-secondary)', marginTop: '2px'}}>
                  {p.num_compras} compras · RUC: {p.ruc} · Última: {p.ultima_compra ? new Date(p.ultima_compra).toLocaleDateString('es-PE') : '—'}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabla de productos comprados */}
      <div className="card">
        <h3 className="card-title" style={{marginBottom: '20px'}}>📋 Detalle de Productos Comprados</h3>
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
                  <th>Inversión Total</th>
                  <th>Stock Actual</th>
                </tr>
              </thead>
              <tbody>
                {topProductos.map((p, idx) => (
                  <tr key={p.id}>
                    <td style={{fontWeight: 700}}>{idx + 1}</td>
                    <td style={{fontWeight: 600}}>{p.nombre}</td>
                    <td style={{fontFamily: 'monospace', fontSize: '12px'}}>{p.codigo_barras}</td>
                    <td><span className="badge badge-info">{p.categoria || 'General'}</span></td>
                    <td style={{fontWeight: 700, color: '#a855f7'}}>{p.total_comprado} uds.</td>
                    <td>{p.veces_comprado} veces</td>
                    <td style={{fontWeight: 700}}>S/ {p.total_invertido.toFixed(2)}</td>
                    <td><span className={p.stock_actual <= 10 ? 'stock-warning' : 'stock-ok'}>{p.stock_actual}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
