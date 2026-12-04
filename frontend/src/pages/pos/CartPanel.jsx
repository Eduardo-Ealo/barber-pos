import { Alert, App, Button, Card, Empty, InputNumber, Select, Tag, Typography } from 'antd';
import { DeleteOutlined } from '@ant-design/icons';
import ClientSelect from '../../components/ClientSelect';
import MoneyInput from '../../components/MoneyInput';
import { useCart } from '../../hooks/useCart';
import { MAX_PRODUCT_QTY, MAX_SERVICE_QTY, lineTotalCents } from '../../utils/cart';
import { formatMoney } from '../../utils/format';
import { fromCents } from '../../utils/money';

const { Text } = Typography;

function CartLine({ line, catalog, onQuantity, onBarber, onRemove }) {
  const isService = line.type === 'service';
  const barberOptions = isService
    ? catalog.barbersForService(line.refId).map((barber) => ({ value: barber.id, label: barber.name }))
    : [];

  return (
    <div className="flex flex-col gap-2 border-b border-gray-100 py-3 last:border-b-0">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Text strong>{line.name}</Text>
          <br />
          <Text type="secondary" className="text-xs">
            {formatMoney(line.unitPrice)} c/u
          </Text>
        </div>
        <Text strong>{formatMoney(fromCents(lineTotalCents(line)))}</Text>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {isService && (
          <Select
            size="small"
            placeholder="Barbero"
            status={line.barberId ? undefined : 'warning'}
            options={barberOptions}
            value={line.barberId ?? undefined}
            onChange={(value) => onBarber(line.key, value)}
            style={{ minWidth: 140, flex: 1 }}
          />
        )}
        <InputNumber
          size="small"
          min={1}
          max={isService ? MAX_SERVICE_QTY : MAX_PRODUCT_QTY}
          precision={0}
          value={line.quantity}
          onChange={(value) => typeof value === 'number' && onQuantity(line.key, value)}
          style={{ width: 70 }}
        />
        <Button
          size="small"
          type="text"
          danger
          icon={<DeleteOutlined />}
          aria-label={`Quitar ${line.name}`}
          onClick={() => onRemove(line.key)}
        />
      </div>
    </div>
  );
}

export default function CartPanel({ catalog, onCharge }) {
  const { modal } = App.useApp();
  const cart = useCart();
  const { lines, totals, issues } = cart;
  const hasLines = lines.length > 0;

  const confirmClear = () =>
    modal.confirm({
      title: 'Vaciar la venta',
      content: 'Se quitarán todos los servicios y productos del carrito.',
      okText: 'Vaciar',
      cancelText: 'Cancelar',
      okButtonProps: { danger: true },
      onOk: cart.clear,
    });

  // En el select: 'auto' = el servidor decide, 'none' = sin barbero, número = ese barbero.
  const tipValue = cart.tipBarberId === undefined ? 'auto' : cart.tipBarberId === null ? 'none' : cart.tipBarberId;
  const tipOptions = [
    { value: 'auto', label: 'Automático (barbero de los servicios)' },
    { value: 'none', label: 'Sin barbero' },
    ...catalog.barbers.map((barber) => ({ value: barber.id, label: barber.name })),
  ];
  const handleTipBarber = (value) =>
    cart.setTipBarber(value === 'auto' ? undefined : value === 'none' ? null : value);

  return (
    <Card
      title="Venta actual"
      extra={
        hasLines && (
          <Button size="small" type="text" danger onClick={confirmClear}>
            Vaciar
          </Button>
        )
      }
    >
      <div className="flex flex-col gap-3">
        {cart.source && (
          <div className="flex items-center justify-between">
            <Tag color="processing" className="mr-0">
              {cart.source.label}
            </Tag>
            <Button size="small" type="link" onClick={cart.detachSource}>
              Quitar origen
            </Button>
          </div>
        )}

        {cart.source?.clientLocked && cart.client ? (
          <Text>
            Cliente: <strong>{cart.client.name}</strong> · {cart.client.phone}
          </Text>
        ) : (
          <ClientSelect value={cart.client} onChange={cart.setClient} />
        )}

        {cart.client?.birthdayToday && (
          <Alert
            type="success"
            showIcon
            title={`${cart.client.name} está de cumpleaños hoy`}
            description="Recuerda aplicar el descuento en el campo Descuento antes de cobrar."
          />
        )}

        {!hasLines ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="El carrito está vacío" />
        ) : (
          <div>
            {lines.map((line) => (
              <CartLine
                key={line.key}
                line={line}
                catalog={catalog}
                onQuantity={cart.setQuantity}
                onBarber={cart.setLineBarber}
                onRemove={cart.removeLine}
              />
            ))}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <Text type="secondary" className="text-xs">
              Descuento
            </Text>
            <MoneyInput
              disabled={!hasLines}
              max={Math.floor(totals.subtotal / 100)}
              value={cart.discount || null}
              onChange={cart.setDiscount}
              placeholder="0"
            />
          </div>
          <div>
            <Text type="secondary" className="text-xs">
              Propina
            </Text>
            <MoneyInput disabled={!hasLines} value={cart.tip || null} onChange={cart.setTip} placeholder="0" />
          </div>
        </div>

        {totals.tip > 0 && (
          <div>
            <Text type="secondary" className="text-xs">
              La propina es para
            </Text>
            <Select style={{ width: '100%' }} value={tipValue} options={tipOptions} onChange={handleTipBarber} />
          </div>
        )}

        <div className="flex flex-col gap-1 border-t border-gray-200 pt-3">
          <div className="flex justify-between">
            <Text type="secondary">Subtotal</Text>
            <Text>{formatMoney(fromCents(totals.subtotal))}</Text>
          </div>
          {totals.discount > 0 && (
            <div className="flex justify-between">
              <Text type="secondary">Descuento</Text>
              <Text type="danger">−{formatMoney(fromCents(totals.discount))}</Text>
            </div>
          )}
          {totals.tip > 0 && (
            <div className="flex justify-between">
              <Text type="secondary">Propina</Text>
              <Text>{formatMoney(fromCents(totals.tip))}</Text>
            </div>
          )}
          <div className="mt-1 flex items-baseline justify-between">
            <Text strong>Total</Text>
            <Text strong className="text-2xl">
              {formatMoney(fromCents(totals.total))}
            </Text>
          </div>
        </div>

        {hasLines && issues.length > 0 && (
          <Alert
            type="warning"
            showIcon
            title="Antes de cobrar"
            description={
              <ul className="m-0 list-disc pl-4">
                {issues.map((issue) => (
                  <li key={issue}>{issue}</li>
                ))}
              </ul>
            }
          />
        )}

        <Button type="primary" size="large" block disabled={issues.length > 0} onClick={onCharge}>
          Cobrar {hasLines && totals.total > 0 ? formatMoney(fromCents(totals.total)) : ''}
        </Button>
      </div>
    </Card>
  );
}