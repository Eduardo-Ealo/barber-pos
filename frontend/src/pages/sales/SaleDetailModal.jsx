import { useEffect, useState } from 'react';
import { Alert, Button, Descriptions, Image, Modal, Spin, Table, Tag, Typography } from 'antd';
import { salesApi } from '../../api/sales.api';
import { useCash } from '../../hooks/useCash';
import { getErrorMessage } from '../../utils/errors';
import { formatDateTime, formatMoney } from '../../utils/format';
import { fromCents, toCents } from '../../utils/money';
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

/** refreshKey cambia cuando el padre modifica la venta (anulación): el detalle se vuelve a pedir. */
export default function SaleDetailModal({ saleId, refreshKey, isAdmin, onClose, onVoid }) {
  const cash = useCash();
  const [state, setState] = useState({ error: null, sale: null });

  useEffect(() => {
    if (!saleId) return undefined;

    let cancelled = false;
    salesApi
      .getById(saleId)
      .then((res) => {
        if (!cancelled) setState({ error: null, sale: res.data });
      })
      .catch((err) => {
        if (!cancelled) setState({ error: getErrorMessage(err, 'No se pudo cargar la venta'), sale: null });
      });

    return () => {
      cancelled = true;
    };
  }, [saleId, refreshKey]);

  // Si se abre otra venta mientras llega la respuesta, no se muestran los datos de la anterior.
  const sale = state.sale && state.sale.id === saleId ? state.sale : null;

  // Costos y comisiones solo llegan al administrador: las columnas existen únicamente si el servidor los envió.
  const hasAdminData = Boolean(sale) && sale.items.some((item) => item.commissionAmount !== undefined);

  const columns = [
    {
      title: 'Detalle',
      render: (_, row) => (
        <div>
          <Text strong>{row.description}</Text>
          {row.barber && (
            <>
              <br />
              <Text type="secondary" className="text-xs">
                {row.barber.name}
              </Text>
            </>
          )}
        </div>
      ),
    },
    { title: 'Cant.', dataIndex: 'quantity', align: 'right' },
    { title: 'Precio', dataIndex: 'unitPrice', align: 'right', render: (value) => formatMoney(value) },
    {
      title: 'Desc.',
      dataIndex: 'discountAmount',
      align: 'right',
      render: (value) => (value > 0 ? `−${formatMoney(value)}` : '—'),
    },
    { title: 'Neto', dataIndex: 'netTotal', align: 'right', render: (value) => formatMoney(value) },
    ...(hasAdminData
      ? [
          {
            title: 'Costo',
            align: 'right',
            render: (_, row) =>
              row.type === 'product' ? formatMoney(fromCents(toCents(row.unitCost) * row.quantity)) : '—',
          },
          {
            title: 'Comisión',
            align: 'right',
            render: (_, row) =>
              row.commissionAmount > 0 ? `${formatMoney(row.commissionAmount)} (${row.commissionPercent} %)` : '—',
          },
        ]
      : []),
  ];

  const isVoided = sale?.status === 'voided';
  // Solo una pista: el servidor es quien decide si se puede anular.
  const registerOpenForSale = Boolean(sale) && Boolean(cash.register) && cash.register.id === sale.cashRegisterId;
  const showClosedHint = Boolean(sale) && !isVoided && isAdmin && !cash.loading && !registerOpenForSale;

  return (
    <Modal
      title={sale ? `Venta #${sale.id}` : 'Venta'}
      open={Boolean(saleId)}
      footer={null}
      destroyOnHidden
      width={780}
      onCancel={onClose}
    >
      {state.error && !sale && <Alert type="error" showIcon title={state.error} />}

      {!sale && !state.error && (
        <div className="flex justify-center py-10">
          <Spin />
        </div>
      )}

      {sale && (
        <div className="flex flex-col gap-4">
          {isVoided && (
            <Alert
              type="error"
              showIcon
              title="Venta anulada"
              description={[
                `Motivo: ${sale.voidReason ?? 'Sin motivo'}`,
                `Fecha: ${formatDateTime(sale.voidedAt)}`,
                sale.voidedBy?.name ? `Anuló: ${sale.voidedBy.name}` : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            />
          )}

          <Descriptions
            size="small"
            column={{ xs: 1, sm: 2 }}
            items={[
              { key: 'date', label: 'Fecha', children: formatDateTime(sale.createdAt) },
              {
                key: 'status',
                label: 'Estado',
                children: isVoided ? <Tag color="red">Anulada</Tag> : <Tag color="green">Completada</Tag>,
              },
              { key: 'customer', label: 'Cliente', children: sale.customerName ?? 'Sin cliente' },
              { key: 'cashier', label: 'Cobró', children: sale.cashier.name },
              { key: 'register', label: 'Caja', children: `#${sale.cashRegisterId}` },
              {
                key: 'origin',
                label: 'Origen',
                children: sale.appointmentId
                  ? `Cita #${sale.appointmentId}`
                  : sale.walkinId
                    ? `Atención sin cita #${sale.walkinId}`
                    : 'Venta directa',
              },
            ]}
          />

          <Table
            rowKey="id"
            size="small"
            pagination={false}
            dataSource={sale.items}
            columns={columns}
            scroll={{ x: 'max-content' }}
          />

          <div className="flex flex-col gap-1">
            <Row label="Subtotal" value={formatMoney(sale.subtotal)} />
            {sale.discountAmount > 0 && <Row label="Descuento" value={`−${formatMoney(sale.discountAmount)}`} />}
            {sale.tipAmount > 0 && (
              <Row
                label={sale.tipBarber ? `Propina (${sale.tipBarber.name})` : 'Propina (sin barbero asignado)'}
                value={formatMoney(sale.tipAmount)}
              />
            )}
            <Row label="Total" value={formatMoney(sale.totalAmount)} strong />
            {sale.commissionTotal !== undefined && (
              <Row label="Comisiones de barberos" value={formatMoney(sale.commissionTotal)} />
            )}
          </div>

          <div className="flex flex-col gap-1 border-t border-gray-200 pt-3">
            {sale.payments.map((payment, index) => (
              <div key={index} className="flex flex-wrap items-center justify-between gap-3">
                <Row
                  label={`Pago en ${(PAYMENT_METHOD_LABELS[payment.method] ?? payment.method).toLowerCase()}${payment.reference ? ` (${payment.reference})` : ''}`}
                  value={formatMoney(payment.amount)}
                />
                {isAdmin && payment.evidenceUrl && (
                  <Image
                    width={96}
                    src={payment.evidenceUrl}
                    alt={`Captura del pago ${index + 1}`}
                    className="rounded border border-gray-200"
                  />
                )}
              </div>
            ))}
          </div>

          {showClosedHint && (
            <Alert
              type="info"
              showIcon
              title="La caja de esta venta ya está cerrada: no se puede anular."
              description="Si hay que devolver dinero, regístralo como egreso en la caja actual."
            />
          )}

          {isAdmin && !isVoided && (
            <div className="flex justify-end">
              <Button danger disabled={!registerOpenForSale} onClick={() => onVoid(sale)}>
                Anular venta
              </Button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}