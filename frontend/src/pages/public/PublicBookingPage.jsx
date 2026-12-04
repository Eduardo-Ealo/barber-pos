import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Button, Card, Result, Spin, Steps, Typography } from 'antd';
import { publicApi } from '../../api/public.api';
import { getErrorMessage } from '../../utils/errors';
import BarberStep from './BarberStep';
import BookingConfirmation from './BookingConfirmation';
import DateTimeStep from './DateTimeStep';
import DetailsStep from './DetailsStep';
import ServicesStep from './ServicesStep';

const { Title, Text } = Typography;

const STEPS = [{ title: 'Servicios' }, { title: 'Barbero' }, { title: 'Horario' }, { title: 'Datos' }];

/**
 * Página PÚBLICA: no exige sesión. La selección vive aquí; cada paso recibe lo que necesita.
 * Cada cambio que afecta a lo siguiente (servicios -> barbero -> fecha -> hora) lo reinicia.
 */
export default function PublicBookingPage() {
  const { slug } = useParams();

  const [shopState, setShopState] = useState({ slug, status: 'loading', shop: null, error: null });
  const [step, setStep] = useState(0);
  const [services, setServices] = useState([]);
  const [barber, setBarber] = useState(null); // null = cualquiera disponible
  const [date, setDate] = useState(null);
  const [startAt, setStartAt] = useState(null);
  const [notice, setNotice] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [confirmation, setConfirmation] = useState(null);

  useEffect(() => {
    let cancelled = false;

    publicApi
      .info(slug)
      .then((res) => {
        if (cancelled) return;
        setShopState({ slug, status: 'ready', shop: res.data, error: null });
        setDate(res.data.today);
        document.title = `Reservar cita · ${res.data.name}`;
      })
      .catch((err) => {
        if (cancelled) return;
        if (err.response?.status === 404) {
          setShopState({ slug, status: 'unavailable', shop: null, error: null });
        } else {
          setShopState({ slug, status: 'error', shop: null, error: getErrorMessage(err, 'No se pudo cargar la página') });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleServices = (list) => {
    setServices(list);
    setBarber(null);
    setStartAt(null);
    setNotice(null);
  };
  const handleBarber = (value) => {
    setBarber(value);
    setStartAt(null);
    setNotice(null);
  };
  const handleDate = (value) => {
    setDate(value);
    setStartAt(null);
    setNotice(null);
  };

  // El horario se ocupó mientras la persona llenaba el formulario: vuelve a elegir, sin perder lo demás.
  const handleSlotTaken = (message) => {
    setNotice(message);
    setStartAt(null);
    setRefreshKey((current) => current + 1);
    setStep(2);
  };

  const reset = () => {
    setServices([]);
    setBarber(null);
    setDate(currentShopState.shop?.today ?? date);
    setStartAt(null);
    setNotice(null);
    setConfirmation(null);
    setStep(0);
  };

  const currentShopState = shopState.slug === slug
    ? shopState
    : { status: 'loading', shop: null, error: null };
  let content;

  if (currentShopState.status === 'loading') {
    content = (
      <div className="flex justify-center py-16">
        <Spin size="large" />
      </div>
    );
  } else if (currentShopState.status === 'unavailable') {
    content = (
      <Result
        status="404"
        title="Reservas no disponibles"
        subTitle="Esta barbería no tiene reservas en línea activas o el enlace no es correcto. Si necesitas una cita, comunícate directamente con ellos."
      />
    );
  } else if (currentShopState.status === 'error') {
    content = (
      <Result
        status="error"
        title="No se pudo cargar la página"
        subTitle={currentShopState.error}
        extra={<Button onClick={() => window.location.reload()}>Reintentar</Button>}
      />
    );
  } else if (confirmation) {
    content = <BookingConfirmation data={confirmation} onReset={reset} />;
  } else {
    const { shop } = currentShopState;

    content = (
      <div className="flex flex-col gap-6">
        <Steps size="small" current={step} items={STEPS} />

        {step === 0 && (
          <ServicesStep slug={slug} selected={services} onChange={handleServices} onNext={() => setStep(1)} />
        )}
        {step === 1 && (
          <BarberStep
            slug={slug}
            services={services}
            barber={barber}
            onChange={handleBarber}
            onBack={() => setStep(0)}
            onNext={() => setStep(2)}
          />
        )}
        {step === 2 && (
          <DateTimeStep
            slug={slug}
            shop={shop}
            services={services}
            barber={barber}
            date={date}
            onDate={handleDate}
            startAt={startAt}
            onPick={(value) => {
              setStartAt(value);
              setNotice(null);
            }}
            notice={notice}
            refreshKey={refreshKey}
            onBack={() => setStep(1)}
            onNext={() => setStep(3)}
          />
        )}
        {step === 3 && startAt && (
          <DetailsStep
            slug={slug}
            shop={shop}
            services={services}
            barber={barber}
            startAt={startAt}
            onBack={() => setStep(2)}
            onBooked={setConfirmation}
            onSlotTaken={handleSlotTaken}
          />
        )}
      </div>
    );
  }

  const shop = currentShopState.shop;

  return (
    <main className="booking-page">
      <div className="booking-page__container">
        <header className="booking-page__hero">
          <img src="/barberia-icon.png" alt="" className="booking-page__logo" />
          <div className="booking-page__eyebrow">RESERVA EN LÍNEA</div>
          <Title level={3} className="booking-page__title">
            {shop ? shop.name : 'Reserva tu cita'}
          </Title>
          {shop && (
            <Text type="secondary">
              {[shop.address, shop.phone].filter(Boolean).join(' · ') || 'Reserva tu cita en línea'}
            </Text>
          )}
        </header>

        <Card className="booking-card">{content}</Card>

        <Text type="secondary" className="booking-page__footer text-xs">
          Tu reserva queda pendiente hasta que la barbería la confirme.
        </Text>
      </div>
    </main>
  );
}