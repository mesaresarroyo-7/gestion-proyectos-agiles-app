import { useState, useEffect } from 'react';
import api from '../api/axiosConfig';

export default function BackupRestaurar() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generando, setGenerando] = useState(false);
  const [restaurando, setRestaurando] = useState(false);
  const [message, setMessage] = useState(null);

  useEffect(() => { fetchInfo(); }, []);

  const fetchInfo = async () => {
    try {
      const res = await api.get('/backup/info');
      setInfo(res.data);
    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerarBackup = async () => {
    setGenerando(true);
    setMessage(null);
    try {
      const res = await api.get('/backup/generar', { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/json' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_dollarcity_${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();
      setMessage({ type: 'success', text: '✅ Backup generado y descargado exitosamente.' });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'Error al generar backup.' });
    } finally {
      setGenerando(false);
    }
  };

  const handleRestaurar = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!window.confirm(`¿Está seguro de restaurar desde "${file.name}"?\n\nLos registros del archivo se insertarán o actualizarán dentro de una sola transacción.`)) {
      e.target.value = '';
      return;
    }

    setRestaurando(true);
    setMessage(null);

    try {
      const text = await file.text();
      let backup;
      try {
        backup = JSON.parse(text);
      } catch {
        throw new Error('El archivo no contiene JSON válido.');
      }
      const res = await api.post('/backup/restaurar', {
        backup,
        confirmation: 'RESTAURAR'
      });
      setMessage({
        type: 'success',
        text: `${res.data.message} Registros procesados: ${res.data.registros_procesados}.`
      });
      fetchInfo();
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || err.message || 'Error al restaurar backup.' });
    } finally {
      setRestaurando(false);
      e.target.value = '';
    }
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  if (loading) return <div className="loading-screen"><div className="spinner"></div><p>Cargando información...</p></div>;

  return (
    <div>
      <div className="page-header">
        <h2>💾 Backup y Restauración</h2>
        <p>Gestión de copias de seguridad de la base de datos</p>
      </div>

      {message && (
        <div className={`alert alert-${message.type === 'warning' ? 'error' : message.type}`}>
          {message.text}
        </div>
      )}

      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '24px'}}>
        {/* Generar Backup */}
        <div className="card">
          <h3 className="card-title" style={{marginBottom: '20px'}}>📥 Generar Backup</h3>
          <p style={{fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px'}}>
            Genera un archivo JSON validado con los datos de las tablas del sistema.
          </p>

          {info && (
            <div style={{padding: '16px', background: 'var(--bg-input)', borderRadius: '12px', marginBottom: '16px'}}>
              <div style={{fontSize: '12px', fontWeight: 700, color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '12px'}}>
                Estado de la Base de Datos
              </div>
              <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '13px'}}>
                <div>Tamaño: <strong>{formatBytes(info.tamaño_bd)}</strong></div>
                <div>Registros: <strong>{info.total_registros.toLocaleString('es-PE')}</strong></div>
              </div>
              <div style={{marginTop: '12px'}}>
                {info.tablas.map(t => (
                  <div key={t.tabla} style={{display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: '12px', borderBottom: '1px solid var(--border-color)'}}>
                    <span style={{fontFamily: 'monospace'}}>{t.tabla}</span>
                    <span style={{fontWeight: 600}}>{t.registros} registros</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            className="btn btn-primary btn-lg"
            style={{width: '100%'}}
            onClick={handleGenerarBackup}
            disabled={generando}
          >
            {generando ? '⏳ Generando backup...' : '💾 Descargar Backup JSON'}
          </button>
        </div>

        {/* Restaurar */}
        <div className="card">
          <h3 className="card-title" style={{marginBottom: '20px'}}>📤 Restaurar Base de Datos</h3>
          <p style={{fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '16px'}}>
            Seleccione un backup JSON generado por este sistema. No se ejecuta código SQL del archivo.
          </p>

          <div style={{padding: '20px', background: 'rgba(239,68,68,0.05)', borderRadius: '12px', border: '2px dashed rgba(239,68,68,0.3)', marginBottom: '16px'}}>
            <div style={{fontSize: '13px', color: '#ef4444', fontWeight: 600, marginBottom: '8px'}}>⚠️ Precauciones:</div>
            <ul style={{fontSize: '12px', color: 'var(--text-secondary)', paddingLeft: '16px', margin: 0}}>
              <li>Solo acepta tablas y columnas conocidas</li>
              <li>Las consultas usan parámetros, no SQL del archivo</li>
              <li>Los IDs existentes se actualizan</li>
              <li>Si algo falla, se revierte toda la restauración</li>
              <li>Se recomienda generar un backup antes de restaurar</li>
            </ul>
          </div>

          <label
            className="btn btn-secondary btn-lg"
            style={{width: '100%', textAlign: 'center', cursor: restaurando ? 'wait' : 'pointer', display: 'block'}}
          >
            <input
              type="file"
              accept=".json,application/json"
              style={{display: 'none'}}
              onChange={handleRestaurar}
              disabled={restaurando}
            />
            {restaurando ? '⏳ Restaurando...' : '📤 Seleccionar Archivo JSON'}
          </label>
        </div>
      </div>
    </div>
  );
}
