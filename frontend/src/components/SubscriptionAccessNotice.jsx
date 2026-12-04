import { useEffect, useState } from 'react';
import { Alert } from 'antd';
import { Link } from 'react-router-dom';
import { billingApi } from '../api/billing.api';
import { getErrorMessage } from '../utils/errors';

const RESTRICTED_STATES = new Set(['unpaid', 'expired', 'suspended']);

const NOTICE_COPY = {
  unpaid: {
    title: 'Tu barbería aún no tiene una suscripción activada',
    description:
      'Estás en modo de consulta: puedes ver la plataforma, pero no crear ni guardar cambios. Para habilitar las operaciones, ve a Suscripción, selecciona un plan y sigue las instrucciones de pago. La activación es manual: espera a que el administrador de Barber POS verifique el pago y active tu plan. Si necesitas los datos de pago o tienes dudas, ponte en contacto con el administrador de la plataforma.',
  },
  expired: {
    title: 'La suscripción de tu barbería está vencida',
    description:
      'La plataforma está en modo de consulta y no puedes crear ni guardar cambios. Solicita la renovación desde Suscripción y espera a que el administrador de Barber POS confirme la activación.',
  },
  suspended: {
    title: 'La suscripción de tu barbería está suspendida',
    description:
      'La plataforma está en modo de consulta y no puedes crear ni guardar cambios. Ponte en contacto con el administrador de Barber POS para revisar el estado de la suscripción.',
  },
};

export default function SubscriptionAccessNotice() {
  const [state, setState] = useState({ loading: true, error: null, subscriptionState: null });

  useEffect(() => {
    let active = true;
    let requestInFlight = false;

    const refresh = async () => {
      if (requestInFlight) return;
      requestInFlight = true;

      try {
        const response = await billingApi.current();
        if (active) {
          setState({
            loading: false,
            error: null,
            subscriptionState: response.data.subscription?.subscription_state ?? 'unpaid',
          });
        }
      } catch (error) {
        if (active) {
          setState({
            loading: false,
            error: getErrorMessage(error, 'No se pudo verificar el estado de la suscripción'),
            subscriptionState: null,
          });
        }
      } finally {
        requestInFlight = false;
      }
    };

    refresh();
    window.addEventListener('focus', refresh);
    const interval = window.setInterval(refresh, 60_000);

    return () => {
      active = false;
      window.removeEventListener('focus', refresh);
      window.clearInterval(interval);
    };
  }, []);

  if (state.loading) return null;

  const action = <Link to="/billing">Ir a Suscripción</Link>;

  if (state.error) {
    return (
      <Alert
        className="mb-4"
        type="error"
        showIcon
        title="No se pudo verificar la suscripción"
        description={state.error}
        action={action}
      />
    );
  }

  if (!RESTRICTED_STATES.has(state.subscriptionState)) return null;

  const notice = NOTICE_COPY[state.subscriptionState];

  return (
    <Alert
      className="mb-4"
      type="warning"
      showIcon
      title={notice.title}
      description={notice.description}
      action={action}
    />
  );
}
