import { Link } from 'react-router-dom';
import { Tag } from 'antd';
import { useCash } from '../hooks/useCash';

/** Indicador del encabezado: lleva a la pantalla de caja. No se muestra a los barberos. */
export default function CashStatusTag() {
  const { canUseCash, register, loading, error } = useCash();

  if (!canUseCash || loading) return null;

  if (error && !register) {
    return (
      <Link to="/cash">
        <Tag color="warning" className="mr-0">
          Caja: sin datos
        </Tag>
      </Link>
    );
  }

  return (
    <Link to="/cash">
      <Tag color={register ? 'success' : 'default'} className="mr-0">
        {register ? 'Caja abierta' : 'Caja cerrada'}
      </Tag>
    </Link>
  );
}