import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDownOutlined,
  ArrowRightOutlined,
  BarChartOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  MenuOutlined,
  ScissorOutlined,
  ShoppingCartOutlined,
  TeamOutlined,
  UserOutlined,
  WalletOutlined,
  WhatsAppOutlined,
  CloseOutlined,
} from '@ant-design/icons';
import './landing.css';

const WHATSAPP_URL = 'https://wa.me/573006463013?text=Hola%2C%20quiero%20conocer%20Barber%20POS';

const features = [
  {
    icon: <CalendarOutlined />,
    title: 'Agenda y reservas',
    description: 'Organiza las citas del equipo y permite que tus clientes soliciten una reserva en línea.',
  },
  {
    icon: <ShoppingCartOutlined />,
    title: 'Punto de venta',
    description: 'Registra servicios y productos en una misma venta, con medios de pago y caja.',
  },
  {
    icon: <ClockCircleOutlined />,
    title: 'Cola de espera',
    description: 'Lleva el orden de atención de quienes llegan sin una cita programada.',
  },
  {
    icon: <TeamOutlined />,
    title: 'Equipo y horarios',
    description: 'Administra barberos, los servicios que ofrecen y su disponibilidad.',
  },
  {
    icon: <UserOutlined />,
    title: 'Clientes',
    description: 'Consulta el registro y el historial de atención de tus clientes.',
  },
  {
    icon: <BarChartOutlined />,
    title: 'Inventario y reportes',
    description: 'Controla productos y movimientos de stock, y revisa reportes de ventas.',
  },
];

const steps = [
  {
    number: '01',
    title: 'Registra tu barbería',
    description: 'Crea la cuenta de tu negocio y configura la información básica.',
  },
  {
    number: '02',
    title: 'Prepara tu operación',
    description: 'Agrega servicios, barberos, horarios y productos para empezar.',
  },
  {
    number: '03',
    title: 'Comparte tu enlace',
    description: 'Activa las reservas en línea y comparte el enlace con tus clientes.',
  },
];

const questions = [
  {
    question: '¿Qué puedo gestionar con Barber POS?',
    answer:
      'La agenda, las reservas en línea, la cola de espera, los clientes, los servicios, el equipo, el punto de venta, la caja, los productos y los reportes.',
  },
  {
    question: '¿Las reservas en línea quedan confirmadas automáticamente?',
    answer:
      'No. El cliente solicita una cita desde el enlace de tu barbería y la solicitud queda pendiente hasta que la revises y confirmes desde la Agenda.',
  },
  {
    question: '¿Puedo usarlo desde el celular?',
    answer:
      'Sí. Puedes abrir Barber POS desde el navegador del celular. También puedes instalarlo desde Chrome; para consultar datos y registrar operaciones se requiere conexión a internet.',
  },
  {
    question: '¿Cómo se activa la suscripción?',
    answer:
      'El pago se registra por Nequi y la activación se realiza después de que el administrador verifique la transacción.',
  },
];

function Brand({ light = false }) {
  return (
    <Link className={`landing-brand${light ? ' landing-brand--light' : ''}`} to="/" aria-label="Barber POS, inicio">
      <img src="/barberia-icon.png" alt="" />
      <span>Barber<span className="landing-brand__accent">POS</span></span>
    </Link>
  );
}

function SectionHeading({ eyebrow, title, description, centered = false }) {
  return (
    <div className={`landing-section-heading${centered ? ' landing-section-heading--center' : ''}`}>
      <p className="landing-eyebrow">{eyebrow}</p>
      <h2>{title}</h2>
      {description && <p className="landing-section-heading__description">{description}</p>}
    </div>
  );
}

function ProductPreview() {
  return (
    <div className="landing-preview" aria-label="Vista ilustrativa de los módulos de Barber POS">
      <div className="landing-preview__window">
        <div className="landing-preview__topbar">
          <div className="landing-preview__dots" aria-hidden="true"><i /><i /><i /></div>
          <span>Barber POS</span>
          <span className="landing-preview__topbar-status"><span /> Panel de gestión</span>
        </div>
        <div className="landing-preview__body">
          <aside className="landing-preview__sidebar" aria-hidden="true">
            <div className="landing-preview__sidebar-brand"><img src="/barberia-icon.png" alt="" /></div>
            <span className="landing-preview__sidebar-item landing-preview__sidebar-item--active"><CalendarOutlined /> Agenda</span>
            <span className="landing-preview__sidebar-item"><WalletOutlined /> Caja</span>
            <span className="landing-preview__sidebar-item"><ScissorOutlined /> Servicios</span>
            <span className="landing-preview__sidebar-item"><TeamOutlined /> Equipo</span>
            <span className="landing-preview__sidebar-item"><BarChartOutlined /> Reportes</span>
          </aside>
          <div className="landing-preview__content">
            <p className="landing-preview__caption">GESTIÓN PARA BARBERÍAS</p>
            <h3>Tu operación, más clara.</h3>
            <p className="landing-preview__intro">Todo lo que necesitas para organizar el día a día.</p>
            <div className="landing-preview__modules">
              <div className="landing-preview__module">
                <span className="landing-preview__module-icon landing-preview__module-icon--teal"><CalendarOutlined /></span>
                <span><strong>Agenda</strong><small>Citas y reservas</small></span>
              </div>
              <div className="landing-preview__module">
                <span className="landing-preview__module-icon landing-preview__module-icon--sand"><ShoppingCartOutlined /></span>
                <span><strong>Ventas</strong><small>Servicios y productos</small></span>
              </div>
              <div className="landing-preview__module">
                <span className="landing-preview__module-icon landing-preview__module-icon--sage"><TeamOutlined /></span>
                <span><strong>Equipo</strong><small>Barberos y horarios</small></span>
              </div>
              <div className="landing-preview__module">
                <span className="landing-preview__module-icon landing-preview__module-icon--blue"><BarChartOutlined /></span>
                <span><strong>Reportes</strong><small>Resumen de operación</small></span>
              </div>
            </div>
            <div className="landing-preview__booking">
              <span className="landing-preview__booking-icon"><CheckCircleOutlined /></span>
              <span><strong>Reservas en línea</strong><small>Solicitudes listas para revisar en tu agenda</small></span>
              <ArrowRightOutlined className="landing-preview__booking-arrow" />
            </div>
          </div>
        </div>
      </div>
      <div className="landing-preview__note"><span /> Diseñado para el ritmo de una barbería</div>
    </div>
  );
}

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className="landing-header">
      <div className="landing-container landing-header__inner">
        <Brand />
        <button
          className="landing-menu-toggle"
          type="button"
          aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={menuOpen}
          aria-controls="landing-navigation"
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <CloseOutlined /> : <MenuOutlined />}
        </button>
        <nav
          id="landing-navigation"
          className={`landing-navigation${menuOpen ? ' landing-navigation--open' : ''}`}
          aria-label="Navegación principal"
        >
          <a href="#funcionalidades" onClick={closeMenu}>Funcionalidades</a>
          <a href="#como-funciona" onClick={closeMenu}>Cómo funciona</a>
          <a href="#preguntas" onClick={closeMenu}>Preguntas frecuentes</a>
          <div className="landing-navigation__actions">
            <Link className="landing-login-link" to="/login" onClick={closeMenu}>Iniciar sesión</Link>
            <Link className="landing-button landing-button--small" to="/register" onClick={closeMenu}>
              Crear cuenta <ArrowRightOutlined />
            </Link>
          </div>
        </nav>
      </div>
    </header>
  );
}

function Hero() {
  return (
    <section className="landing-hero">
      <div className="landing-container landing-hero__grid">
        <div className="landing-hero__copy">
          <p className="landing-eyebrow landing-eyebrow--light"><span /> GESTIÓN PARA BARBERÍAS</p>
          <h1>Tu barbería, bajo control.<br /><em>Tu día, más simple.</em></h1>
          <p className="landing-hero__description">
            Agenda, caja, ventas e inventario en un solo lugar. Dedícate a atender mientras Barber POS te ayuda a
            organizar la operación.
          </p>
          <div className="landing-hero__actions">
            <Link className="landing-button landing-button--light" to="/register">
              Crear mi cuenta <ArrowRightOutlined />
            </Link>
            <a className="landing-button landing-button--outline" href={WHATSAPP_URL} target="_blank" rel="noreferrer">
              <WhatsAppOutlined /> Hablar por WhatsApp
            </a>
          </div>
          <a className="landing-hero__scroll" href="#funcionalidades">
            Conoce la plataforma <ArrowDownOutlined />
          </a>
        </div>
        <ProductPreview />
      </div>
      <div className="landing-hero__bottom" aria-hidden="true" />
    </section>
  );
}

function Features() {
  return (
    <section className="landing-section landing-features" id="funcionalidades">
      <div className="landing-container">
        <SectionHeading
          eyebrow="TODO CONECTADO"
          title="La operación de tu barbería, en orden"
          description="Herramientas prácticas para atender, administrar y dar seguimiento a tu negocio desde una sola plataforma."
          centered
        />
        <div className="landing-feature-grid">
          {features.map((feature) => (
            <article className="landing-feature-card" key={feature.title}>
              <span className="landing-feature-card__icon">{feature.icon}</span>
              <h3>{feature.title}</h3>
              <p>{feature.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function Benefits() {
  return (
    <section className="landing-benefits">
      <div className="landing-container landing-benefits__grid">
        <div className="landing-benefits__intro">
          <p className="landing-eyebrow">MENOS DESORDEN. MÁS CONTROL.</p>
          <h2>Una jornada fluida empieza con una buena organización.</h2>
          <p>
            Reúne las tareas que suelen quedar repartidas entre agendas, notas y cuentas. Barber POS te da una vista
            clara para tomar decisiones durante el día.
          </p>
          <Link className="landing-text-link" to="/register">Empieza a organizarte <ArrowRightOutlined /></Link>
        </div>
        <div className="landing-benefit-list">
          <article className="landing-benefit">
            <span className="landing-benefit__icon"><CalendarOutlined /></span>
            <div><h3>Ten la agenda a la vista</h3><p>Organiza citas y solicitudes de reserva junto con la atención sin cita.</p></div>
          </article>
          <article className="landing-benefit">
            <span className="landing-benefit__icon"><WalletOutlined /></span>
            <div><h3>Conecta atención y cobro</h3><p>Registra servicios y productos en el punto de venta y gestiona la caja.</p></div>
          </article>
          <article className="landing-benefit">
            <span className="landing-benefit__icon"><CheckCircleOutlined /></span>
            <div><h3>Da seguimiento a tu operación</h3><p>Consulta ventas, revisa reportes y detecta productos que necesitan reposición.</p></div>
          </article>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="landing-section landing-how" id="como-funciona">
      <div className="landing-container">
        <SectionHeading
          eyebrow="FÁCIL DE PONER EN MARCHA"
          title="Empieza con lo esencial"
          description="Configura tu espacio de trabajo paso a paso y adapta la plataforma a tu barbería."
          centered
        />
        <div className="landing-steps">
          {steps.map((step, index) => (
            <article className="landing-step" key={step.number}>
              <div className="landing-step__number">{step.number}</div>
              {index < steps.length - 1 && <span className="landing-step__connector" aria-hidden="true" />}
              <h3>{step.title}</h3>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

function ProductSection() {
  return (
    <section className="landing-product">
      <div className="landing-container landing-product__grid">
        <div className="landing-product__visual"><ProductPreview /></div>
        <div className="landing-product__copy">
          <p className="landing-eyebrow landing-eyebrow--light">HECHO PARA EL TRABAJO REAL</p>
          <h2>De la primera cita al cierre de caja.</h2>
          <p>
            Consulta lo que pasa en tu barbería sin cambiar entre herramientas. Controla las citas, atiende a quienes
            llegan sin reserva y registra las ventas del día.
          </p>
          <ul>
            <li><CheckCircleOutlined /> Enlace de reservas para compartir</li>
            <li><CheckCircleOutlined /> Agenda y cola de atención</li>
            <li><CheckCircleOutlined /> Caja, productos y reportes</li>
          </ul>
          <Link className="landing-button landing-button--light" to="/register">
            Conocer Barber POS <ArrowRightOutlined />
          </Link>
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  return (
    <section className="landing-section landing-faq" id="preguntas">
      <div className="landing-container landing-faq__grid">
        <div>
          <SectionHeading
            eyebrow="PREGUNTAS FRECUENTES"
            title="Resolvamos tus dudas"
            description="Información clara para que sepas qué esperar antes de empezar."
          />
          <a className="landing-text-link" href={WHATSAPP_URL} target="_blank" rel="noreferrer">
            ¿Tienes otra pregunta? Escríbenos <ArrowRightOutlined />
          </a>
        </div>
        <div className="landing-faq__list">
          {questions.map((item) => (
            <details className="landing-faq__item" key={item.question}>
              <summary>{item.question}<span aria-hidden="true" /></summary>
              <p>{item.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCTA() {
  return (
    <section className="landing-final-cta">
      <div className="landing-container landing-final-cta__inner">
        <div>
          <p className="landing-eyebrow landing-eyebrow--light">DA EL SIGUIENTE PASO</p>
          <h2>Haz que cada día en tu barbería fluya mejor.</h2>
          <p>Organiza tu operación con herramientas pensadas para el trabajo de una barbería.</p>
        </div>
        <Link className="landing-button landing-button--light" to="/register">
          Crear mi cuenta <ArrowRightOutlined />
        </Link>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="landing-footer">
      <div className="landing-container">
        <div className="landing-footer__main">
          <div className="landing-footer__brand">
            <Brand light />
            <p>Una forma más clara de gestionar el día a día de tu barbería.</p>
          </div>
          <div className="landing-footer__links">
            <div><h3>Explora</h3><a href="#funcionalidades">Funcionalidades</a><a href="#como-funciona">Cómo funciona</a><a href="#preguntas">Preguntas frecuentes</a></div>
            <div><h3>Cuenta</h3><Link to="/login">Iniciar sesión</Link><Link to="/register">Crear cuenta</Link></div>
            <div><h3>Contacto</h3><a href={WHATSAPP_URL} target="_blank" rel="noreferrer"><WhatsAppOutlined /> 300 646 3013</a></div>
          </div>
        </div>
        <div className="landing-footer__bottom">
          <span>© {new Date().getFullYear()} Barber POS</span>
          <span>Gestión para barberías</span>
        </div>
      </div>
    </footer>
  );
}

export default function LandingPage() {
  return (
    <div className="landing-page">
      <Navbar />
      <main>
        <Hero />
        <Features />
        <Benefits />
        <HowItWorks />
        <ProductSection />
        <FAQ />
        <FinalCTA />
      </main>
      <Footer />
    </div>
  );
}
