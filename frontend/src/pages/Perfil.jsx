import { useState } from 'react';
import api from '../api/axiosConfig';
import { useAuth } from '../context/AuthContext';

export default function Perfil() {
  const { usuario } = useAuth();
  const [form, setForm] = useState({
    password_actual: '',
    password_nueva: '',
    confirmar_password: ''
  });
  const [visible, setVisible] = useState(false);
  const [message, setMessage] = useState(null);
  const [processing, setProcessing] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage(null);

    if (!form.password_actual || !form.password_nueva || !form.confirmar_password) {
      setMessage({ type: 'error', text: 'Complete todos los campos de contraseña.' });
      return;
    }

    if (form.password_nueva !== form.confirmar_password) {
      setMessage({ type: 'error', text: 'La nueva contraseña y su confirmación no coinciden.' });
      return;
    }

    if (form.password_actual === form.password_nueva) {
      setMessage({ type: 'error', text: 'La nueva contraseña debe ser diferente de la actual.' });
      return;
    }

    setProcessing(true);
    try {
      const res = await api.post('/auth/cambiar-password', {
        password_actual: form.password_actual,
        password_nueva: form.password_nueva
      });
      setMessage({ type: 'success', text: res.data.message });
      setForm({ password_actual: '', password_nueva: '', confirmar_password: '' });
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.error || 'No se pudo actualizar la contraseña.' });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="profile-page">
      <div className="page-header">
        <h2>Mi perfil</h2>
        <p>Datos de la cuenta y seguridad</p>
      </div>

      <div className="profile-layout">
        <section className="card">
          <h3 className="card-title">Información de la cuenta</h3>
          <dl className="profile-data">
            <div><dt>Nombre</dt><dd>{usuario?.nombre}</dd></div>
            <div><dt>Correo</dt><dd>{usuario?.email}</dd></div>
            <div><dt>Rol</dt><dd><span className="badge badge-primary">{usuario?.rol}</span></dd></div>
          </dl>
        </section>

        <section className="card">
          <h3 className="card-title">Cambiar mi contraseña</h3>
          <p className="form-help">Use al menos 8 caracteres e incluya mayúscula, minúscula y número.</p>

          {message && (
            <div className={`alert alert-${message.type}`}>
              {message.text}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="password_actual">Contraseña actual</label>
              <input
                id="password_actual"
                name="password_actual"
                type={visible ? 'text' : 'password'}
                className="form-control"
                autoComplete="current-password"
                value={form.password_actual}
                onChange={handleChange}
                disabled={processing}
              />
            </div>
            <div className="form-group">
              <label htmlFor="password_nueva">Nueva contraseña</label>
              <input
                id="password_nueva"
                name="password_nueva"
                type={visible ? 'text' : 'password'}
                className="form-control"
                autoComplete="new-password"
                minLength="8"
                value={form.password_nueva}
                onChange={handleChange}
                disabled={processing}
              />
            </div>
            <div className="form-group">
              <label htmlFor="confirmar_password">Confirmar nueva contraseña</label>
              <input
                id="confirmar_password"
                name="confirmar_password"
                type={visible ? 'text' : 'password'}
                className="form-control"
                autoComplete="new-password"
                minLength="8"
                value={form.confirmar_password}
                onChange={handleChange}
                disabled={processing}
              />
            </div>
            <label className="password-toggle">
              <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} />
              Mostrar contraseñas
            </label>
            <button type="submit" className="btn btn-primary" disabled={processing}>
              {processing ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
