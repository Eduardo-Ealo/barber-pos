import { Tag } from 'antd';
import { formatMoney } from '../utils/format';

/** Diferencia de un cierre de caja: contado − esperado. Negativa = faltante, positiva = sobrante. */
export default function DifferenceTag({ value }) {
  if (value === null || value === undefined) return <Tag>—</Tag>;
  if (value === 0) return <Tag color="success">Cuadra</Tag>;
  if (value < 0) return <Tag color="error">Faltan {formatMoney(-value)}</Tag>;
  return <Tag color="warning">Sobran {formatMoney(value)}</Tag>;
}