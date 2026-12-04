import { Link } from 'react-router-dom';

export default function AuthShell({ eyebrow = 'BARBER POS · GESTIÓN INTELIGENTE', title, description, children }) {
  return (
    <main className="auth-shell">
      <section className="auth-shell__story" aria-label="Barber POS">
        <Link to="/" className="auth-shell__brand">
          <img src="/barberia-icon.png" alt="" />
          <span>Barber<span>POS</span></span>
        </Link>

        <div className="auth-shell__story-copy">
          <div className="auth-shell__eyebrow">{eyebrow}</div>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>

        <div className="auth-shell__features" aria-label="Características">
          <span>Ventas y caja</span>
          <span>Agenda de citas</span>
          <span>Control de tu barbería</span>
        </div>
        <div className="auth-shell__copyright">Tu negocio, organizado en un solo lugar.</div>
      </section>

      <section className="auth-shell__form">
        <div className="auth-shell__form-inner">{children}</div>
      </section>
    </main>
  );
}
