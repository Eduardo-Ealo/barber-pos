import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Alert, App, Button, Card, Result, Spin, Tabs } from 'antd';
import { posApi } from '../../api/pos.api';
import { useCart } from '../../hooks/useCart';
import { useCash } from '../../hooks/useCash';
import { usePosData } from '../../hooks/usePosData';
import { buildSalePayload } from '../../utils/cart';
import { reconcileLines } from '../../utils/catalog';
import { getErrorMessage } from '../../utils/errors';
import CartPanel from './CartPanel';
import PaymentModal from './PaymentModal';
import ProductsTab from './ProductsTab';
import ReceiptModal from './ReceiptModal';
import ServicesTab from './ServicesTab';
import SourceTab from './SourceTab';

export default function PosPage() {
  const { message } = App.useApp();
  const location = useLocation();
  const navigate = useNavigate();
  const appointmentIdToLoad = Number.isInteger(location.state?.appointmentId)
    ? location.state.appointmentId
    : null;
  const cash = useCash();
  const cart = useCart();
  const { catalog, loading, error: catalogError, reload, retry } = usePosData();

  const [activeTab, setActiveTab] = useState(() => (appointmentIdToLoad ? 'pending' : 'services'));
  const [defaultBarberId, setDefaultBarberId] = useState(null);
  const [payOpen, setPayOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [chargeError, setChargeError] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [paymentEvidenceVersion, setPaymentEvidenceVersion] = useState(0);
  const [paymentEvidenceState, setPaymentEvidenceState] = useState({
    loading: true,
    error: null,
    enabled: false,
  });

  useEffect(() => {
    let cancelled = false;
    posApi
      .paymentEvidenceConfig()
      .then((response) => {
        if (!cancelled) {
          setPaymentEvidenceState({ loading: false, error: null, enabled: response.data.enabled });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setPaymentEvidenceState({
            loading: false,
            error: getErrorMessage(error, 'No se pudo consultar la configuración de capturas de pago'),
            enabled: false,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [paymentEvidenceVersion]);

  const clearAppointmentNavigationState = useCallback(() => {
    if (location.state?.appointmentId) {
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  // Concilia el carrito con el catálogo actual. Devuelve true si algo cambió o hubo avisos.
  const reconcileCart = useCallback(
    (fresh) => {
      const { lines, warnings } = reconcileLines(cart.lines, fresh);
      const changed = JSON.stringify(lines) !== JSON.stringify(cart.lines);
      if (changed) cart.replaceLines(lines);
      warnings.forEach((text) => message.warning(text));
      return changed || warnings.length > 0;
    },
    [cart, message]
  );

  // Una sola vez, al terminar de cargar: un borrador viejo puede tener precios o productos desactualizados.
  const reconciled = useRef(false);
  useEffect(() => {
    if (!catalog || reconciled.current) return;
    reconciled.current = true;
    reconcileCart(catalog);
  }, [catalog, reconcileCart]);

  // Barbero a usar al tocar un servicio: el elegido arriba si lo realiza, o el único que lo hace.
  const pickBarber = (service) => {
    if (defaultBarberId && catalog.performs(service.id, defaultBarberId)) return defaultBarberId;
    const candidates = catalog.barbersForService(service.id);
    return candidates.length === 1 ? candidates[0].id : null;
  };

  const handleCharge = () => {
    if (paymentEvidenceState.loading || paymentEvidenceState.error) return;
    if (cart.issues.length > 0) return;
    setChargeError(null);
    setPayOpen(true);
  };

  const handleCancelPayment = () => {
    setPayOpen(false);
    setChargeError(null);
  };

  const handleSourceLoaded = useCallback((barberId) => {
    setDefaultBarberId(barberId);
    setActiveTab('services');
  }, []);

  const handleConfirmPayment = async (payments, meta) => {
    const payload = buildSalePayload(cart, payments);
    // Misma venta = misma llave (reintento seguro). Venta distinta = llave nueva.
    const idempotencyKey = cart.getAttemptKey(JSON.stringify(payload));

    setSubmitting(true);
    setChargeError(null);

    try {
      const res = await posApi.createSale({ ...payload, idempotencyKey });
      setPayOpen(false);
      setReceipt({ sale: res.data, change: meta.change });
      cart.clear();
      cash.refresh(); // cambió el efectivo esperado y el número de ventas
      reload(); // cambió el stock
    } catch (err) {
      if (!err.response) {
        // Sin respuesta (red caída, tiempo agotado): NO sabemos si el servidor guardó la venta.
        setChargeError({
          unknown: true,
          message: 'No hubo respuesta del servidor, así que no sabemos si la venta se registró.',
        });
      } else if (err.response.status === 400) {
    // Lo más probable: los precios cambiaron y los pagos ya no suman el total.
        const fresh = await reload();
        if (fresh && reconcileCart(fresh)) {
          setPayOpen(false);
          message.warning('El carrito cambió con los datos actuales. Revísalo y vuelve a cobrar.');
        } else {
          setChargeError({ message: getErrorMessage(err, 'No se pudo registrar la venta') });
        }
      } else {
        setChargeError({ message: getErrorMessage(err, 'No se pudo registrar la venta') });
        if (err.response.status === 409) {
          // Estado cambiado en otro lado: stock agotado, caja cerrada, cita ya cobrada...
          cash.refresh();
          reload();
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  let content;

  if (cash.loading || loading || paymentEvidenceState.loading) {
    content = (
      <div className="flex justify-center py-20">
        <Spin size="large" />
      </div>
    );
  } else if (paymentEvidenceState.error) {
    content = (
      <Alert
        type="error"
        showIcon
        title={paymentEvidenceState.error}
        action={
          <Button
            size="small"
            onClick={() => {
              setPaymentEvidenceState((current) => ({ ...current, loading: true, error: null }));
              setPaymentEvidenceVersion((version) => version + 1);
            }}
          >
            Reintentar
          </Button>
        }
      />
    );
  } else if (cash.error && !cash.register) {
    content = (
      <Alert
        type="error"
        showIcon
        title={cash.error}
        action={
          <Button size="small" onClick={cash.refresh}>
            Reintentar
          </Button>
        }
      />
    );
  } else if (!cash.isOpen) {
    content = (
      <Result
        status="warning"
        title="Abre la caja para cobrar"
        subTitle={
          cart.lines.length > 0 ? 'Tu venta sigue guardada: la encontrarás aquí al abrir la caja.' : undefined
        }
        extra={
          <Link to="/cash">
            <Button type="primary">Ir a Caja</Button>
          </Link>
        }
      />
    );
  } else if (catalogError && !catalog) {
    content = (
      <Alert
        type="error"
        showIcon
        title={catalogError}
        action={
          <Button size="small" onClick={retry}>
            Reintentar
          </Button>
        }
      />
    );
  } else {
    content = (
      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Card>
            <Tabs
              activeKey={activeTab}
              onChange={setActiveTab}
              items={[
                {
                  key: 'services',
                  label: 'Servicios',
                  children: (
                    <ServicesTab
                      catalog={catalog}
                      defaultBarberId={defaultBarberId}
                      onDefaultBarberChange={setDefaultBarberId}
                      onAdd={(service) => cart.addService(service, pickBarber(service))}
                    />
                  ),
                },
                {
                  key: 'products',
                  label: 'Productos',
                  children: <ProductsTab catalog={catalog} onAdd={cart.addProduct} />,
                },
                {
                  key: 'pending',
                  label: 'Por cobrar',
                  children: (
                    <SourceTab
                      active={activeTab === 'pending'}
                      catalog={catalog}
                      appointmentId={appointmentIdToLoad}
                      onAppointmentRequestHandled={clearAppointmentNavigationState}
                      onLoaded={handleSourceLoaded}
                    />
                  ),
                },
              ]}
            />
          </Card>
        </div>

        <div className="lg:col-span-2">
          <div className="lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <CartPanel catalog={catalog} onCharge={handleCharge} />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {content}

      <PaymentModal
        open={payOpen}
        totalCents={cart.totals.total}
        submitting={submitting}
        error={chargeError}
        paymentEvidenceEnabled={paymentEvidenceState.enabled}
        onCancel={handleCancelPayment}
        onConfirm={handleConfirmPayment}
      />
      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}