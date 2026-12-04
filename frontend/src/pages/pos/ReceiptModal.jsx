import { Alert, Button, Modal, Typography } from 'antd';
import { formatDateTime, formatMoney } from '../../utils/format';
import { PAYMENT_METHOD_LABELS } from '../../utils/payments';

const { Text } = Typography;

function Row({ label, value, strong }) {
  return (
    <div className="flex justify-between gap-3">
      <Text type={strong ? undefined : 'secondary'} strong={strong}>
        {label}
      </Text>
      <Text strong={strong}>{value}</Text>
    </div>
  );
}

/** receipt = { sale, change }: la venta tal como la devolvió el servidor y el vuelto a entregar. */
export default function ReceiptModal({ receipt, onClose }) {
  const sale = receipt?.sale;

  return (
    <Modal
      title={sale ? `Venta #${sale.id} registrada` : 'Venta'}
      open={Boolean(receipt)}
      onCancel={onClose}
      footer={
        <Button type="primary" onClick={onClose}>
          Nueva venta
        </Button>
      }
    >
      {sale && (
        <div className="flex flex-col gap-3">
          {receipt.change > 0 && (
            <Alert type="success" showIcon title={`Vuelto a entregar: ${formatMoney(receipt.change)}`} />
          )}

          <Text type="secondary">
            {formatDateTime(sale.createdAt)}
            {sale.customerName ? ` · ${sale.customerName}` : ''}
          </Text>

          <div className="flex flex-col gap-2 border-y border-gray-200 py-3">
            {sale.items.map((item) => (
              <div key={item.id} className="flex justify-between gap-3">
                <div className="min-w-0">
                  <Text>
                    {item.quantity} × {item.description}
                  </Text>
                  {item.barber && (
                    <>
                      <br />
                      <Text type="secondary" className="text-xs">
                        {item.barber.name}
                      </Text>
                    </>
                  )}
                </div>
                <Text>{formatMoney(item.netTotal)}</Text>
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-1">
            <Row label="Subtotal" value={formatMoney(sale.subtotal)} />
            {sale.discountAmount > 0 && <Row label="Descuento" value={`−${formatMoney(sale.discountAmount)}`} />}
            {sale.tipAmount > 0 && (
              <Row
                label={sale.tipBarber ? `Propina (${sale.tipBarber.name})` : 'Propina'}
                value={formatMoney(sale.tipAmount)}
              />
            )}
            <Row label="Total" value={formatMoney(sale.totalAmount)} strong />
          </div>

          <div className="flex flex-col gap-1">
            {sale.payments.map((payment, index) => (
              <Row
                key={index}
                label={`Pago en ${(PAYMENT_METHOD_LABELS[payment.method] ?? payment.method).toLowerCase()}${payment.reference ? ` (${payment.reference})` : ''}`}
                value={formatMoney(payment.amount)}
              />
            ))}
          </div>
        </div>
      )}
    </Modal>
  );
}