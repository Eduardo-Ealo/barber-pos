import { Alert, Button, Descriptions, Modal, Tag } from 'antd';
import { formatDateTime, formatMoney } from '../../utils/format';
import { PAYMENT_METHOD_LABELS } from '../../utils/payments';
import BarberWorkSummary from './BarberWorkSummary';

const differenceInfo = (difference) => {
  if (difference === 0) return { color: 'success', text: 'Cuadre perfecto' };
  if (difference < 0) return { color: 'error', text: `Faltante de ${formatMoney(-difference)}` };
  return { color: 'warning', text: `Sobrante de ${formatMoney(difference)}` };
};

/** Resultado del cierre. Tras cerrar, el servidor entrega TODO el detalle, también al cajero. */
export default function ClosedResultModal({ result, onClose }) {
  const diff = result ? differenceInfo(result.difference) : null;

  const items = result
    ? [
        { key: 'closedAt', label: 'Cerrada', children: formatDateTime(result.closedAt) },
        { key: 'expected', label: 'Efectivo esperado', children: formatMoney(result.expectedCash) },
        { key: 'counted', label: 'Efectivo contado', children: formatMoney(result.countedAmount) },
        { key: 'diff', label: 'Diferencia', children: <Tag color={diff.color}>{diff.text}</Tag> },
        {
          key: 'sales',
          label: 'Ventas',
          children: `${result.salesCount} · ${formatMoney(result.salesTotal)}`,
        },
        { key: 'income', label: 'Ingresos manuales', children: formatMoney(result.incomeTotal) },
        { key: 'expense', label: 'Egresos manuales', children: formatMoney(result.expenseTotal) },
        ...Object.entries(result.paymentsByMethod ?? {})
          .filter(([, amount]) => amount > 0)
          .map(([method, amount]) => ({
            key: `pay-${method}`,
            label: `Cobrado en ${(PAYMENT_METHOD_LABELS[method] ?? method).toLowerCase()}`,
            children: formatMoney(amount),
          })),
      ]
    : [];

  return (
    <Modal
      title="Caja cerrada"
      open={Boolean(result)}
      onCancel={onClose}
      footer={
        <Button type="primary" onClick={onClose}>
          Entendido
        </Button>
      }
    >
      {result && (
        <div className="flex flex-col gap-4">
          {result.cancelledStaleWalkins > 0 && (
            <Alert
              type="info"
              showIcon
              title={`Se cancelaron ${result.cancelledStaleWalkins} cliente(s) de la cola de días anteriores.`}
            />
          )}
          <Descriptions bordered size="small" column={1} items={items} />
          <BarberWorkSummary barberWork={result.barberWork} />
        </div>
      )}
    </Modal>
  );
}