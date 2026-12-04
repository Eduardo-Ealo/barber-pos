import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Input, Modal, Select, Tag, Typography } from 'antd';
import { CameraOutlined, DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import MoneyInput from '../../components/MoneyInput';
import { formatMoney } from '../../utils/format';
import { fromCents, toCents } from '../../utils/money';
import { PAYMENT_METHOD_LABELS } from '../../utils/payments';
import { uuid } from '../../utils/uuid';
import { salesApi } from '../../api/sales.api';

const { Text } = Typography;

const METHOD_OPTIONS = Object.entries(PAYMENT_METHOD_LABELS).map(([value, label]) => ({ value, label }));
const MAX_PAYMENTS = 6; // igual que el backend

// Se monta al abrir la ventana y se destruye al cerrarla, así cada cobro empieza limpio.
function PaymentForm({
  totalCents,
  submitting,
  error,
  paymentEvidenceEnabled,
  onCancel,
  onConfirm,
  registerCancelHandler,
}) {
  const [rows, setRows] = useState(() => [
    {
      id: uuid(),
      method: 'cash',
      amount: fromCents(totalCents),
      reference: '',
      evidenceUploadId: null,
      evidenceName: '',
      evidenceUploading: false,
      evidenceError: '',
    },
  ]);
  const [received, setReceived] = useState(null);

  // Si no sabemos si la venta se guardó, no se puede cambiar nada: hay que reintentar IGUAL.
  const locked = submitting || Boolean(error?.unknown);

  const amountCents = (row) => toCents(row.amount || 0);
  const paidCents = rows.reduce((sum, row) => sum + amountCents(row), 0);
  const remainingCents = totalCents - paidCents;
  const cashCents = rows.filter((row) => row.method === 'cash').reduce((sum, row) => sum + amountCents(row), 0);
  const changeCents = typeof received === 'number' && cashCents > 0 ? toCents(received) - cashCents : null;
  const valid =
    remainingCents === 0 &&
    rows.every((row) => amountCents(row) > 0 && !row.evidenceUploading && !row.evidenceError);

  const updateRow = (id, patch) =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const addRow = () =>
    setRows((current) => [
      ...current,
      {
        id: uuid(),
        method: 'card',
        amount: remainingCents > 0 ? fromCents(remainingCents) : null,
        reference: '',
        evidenceUploadId: null,
        evidenceName: '',
        evidenceUploading: false,
        evidenceError: '',
      },
    ]);
  const removeRow = async (id) => {
    const row = rows.find((current) => current.id === id);
    if (row?.evidenceUploadId) {
      updateRow(id, { evidenceUploading: true, evidenceError: '' });
      try {
        await salesApi.deletePaymentEvidence(row.evidenceUploadId);
      } catch (deleteError) {
        updateRow(id, {
          evidenceUploading: false,
          evidenceError: deleteError.response?.data?.message || 'No se pudo quitar la captura.',
        });
        return;
      }
    }
    setRows((current) => current.filter((row) => row.id !== id));
  };
  const removeEvidence = async (id) => {
    const row = rows.find((current) => current.id === id);
    if (!row?.evidenceUploadId) return;
    updateRow(id, { evidenceUploading: true, evidenceError: '' });
    try {
      await salesApi.deletePaymentEvidence(row.evidenceUploadId);
      updateRow(id, {
        evidenceUploadId: null,
        evidenceName: '',
        evidenceUploading: false,
      });
    } catch (error) {
      updateRow(id, {
        evidenceUploading: false,
        evidenceError: error.response?.data?.message || 'No se pudo quitar la captura.',
      });
    }
  };
  const fillRemaining = (id) => {
    const others = rows.filter((row) => row.id !== id).reduce((sum, row) => sum + amountCents(row), 0);
    updateRow(id, { amount: fromCents(Math.max(totalCents - others, 0)) });
  };

  const uploadEvidence = async (id, file) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      updateRow(id, { evidenceError: 'Adjunta una imagen JPG, PNG o WebP.' });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      updateRow(id, { evidenceError: 'La imagen no puede superar 5 MB.' });
      return;
    }

    updateRow(id, { evidenceUploading: true, evidenceError: '' });
    try {
      const response = await salesApi.uploadPaymentEvidence(file);
      updateRow(id, {
        evidenceUploadId: response.data.id,
        evidenceName: file.name,
        evidenceUploading: false,
      });
    } catch (uploadError) {
      updateRow(id, {
        evidenceUploading: false,
        evidenceError: uploadError.response?.data?.message || 'No se pudo subir la captura. Intenta de nuevo.',
      });
    }
  };

  const handleConfirm = () => {
    const payments = rows.map((row) => ({
      method: row.method,
      amount: row.amount,
      reference: row.reference.trim() || undefined,
      evidenceUploadId: row.evidenceUploadId || undefined,
    }));
    onConfirm(payments, { change: changeCents !== null && changeCents > 0 ? fromCents(changeCents) : 0 });
  };

  const handleCancel = useCallback(async () => {
    if (rows.some((row) => row.evidenceUploading)) return;
    const uploads = rows.filter((row) => row.evidenceUploadId);
    const results = await Promise.allSettled(
      uploads.map((row) => salesApi.deletePaymentEvidence(row.evidenceUploadId))
    );
    const failedIds = new Set();
    results.forEach((result, index) => {
      if (result.status === 'rejected') failedIds.add(uploads[index].id);
    });
    if (failedIds.size > 0) {
      setRows((current) =>
        current.map((row) =>
          failedIds.has(row.id)
            ? { ...row, evidenceError: 'No se pudo borrar la captura. Reintenta o quítala antes de cerrar.' }
            : { ...row, evidenceUploadId: null, evidenceName: '' }
        )
      );
      return;
    }
    onCancel();
  }, [onCancel, rows]);

  useEffect(() => {
    registerCancelHandler(handleCancel);
    return () => registerCancelHandler(onCancel);
  }, [handleCancel, onCancel, registerCancelHandler]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between">
        <Text type="secondary">Total a cobrar</Text>
        <Text strong className="text-3xl">
          {formatMoney(fromCents(totalCents))}
        </Text>
      </div>

      <div className="flex flex-col gap-3">
        {rows.map((row) => (
          <div key={row.id} className="flex flex-col gap-2 rounded-lg border border-gray-200 p-3">
            <div className="flex items-center gap-2">
              <Select
                value={row.method}
                options={METHOD_OPTIONS}
                disabled={locked}
                onChange={(method) => updateRow(row.id, { method })}
                style={{ width: 150 }}
              />
              <MoneyInput
                min={1}
                disabled={locked}
                value={row.amount}
                onChange={(amount) => updateRow(row.id, { amount })}
              />
              {rows.length > 1 && (
                <Button
                  type="text"
                  danger
                  icon={<DeleteOutlined />}
                  disabled={locked || row.evidenceUploading}
                  aria-label="Quitar pago"
                  onClick={() => removeRow(row.id)}
                />
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              {row.method !== 'cash' ? (
                <Input
                  size="small"
                  placeholder="Referencia o comprobante (opcional)"
                  maxLength={100}
                  disabled={locked}
                  value={row.reference}
                  onChange={(event) => updateRow(row.id, { reference: event.target.value })}
                />
              ) : (
                <span />
              )}
              <Button size="small" type="link" disabled={locked} onClick={() => fillRemaining(row.id)}>
                Completar
              </Button>
            </div>
            {paymentEvidenceEnabled && (
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    capture="environment"
                    className="sr-only"
                    disabled={locked || row.evidenceUploading || Boolean(row.evidenceUploadId)}
                    onChange={(event) => {
                      uploadEvidence(row.id, event.target.files?.[0]);
                      event.target.value = '';
                    }}
                  />
                  <Button
                    size="small"
                    icon={<CameraOutlined />}
                    disabled={locked || row.evidenceUploading || Boolean(row.evidenceUploadId)}
                    loading={row.evidenceUploading}
                    onClick={(event) => {
                      const input = event.currentTarget.parentElement?.querySelector('input[type="file"]');
                      input?.click();
                    }}
                  >
                    {row.evidenceUploadId ? 'Captura adjunta' : 'Adjuntar captura'}
                  </Button>
                </div>
                {row.evidenceName && <Text type="secondary" className="text-xs">{row.evidenceName}</Text>}
                {row.evidenceUploadId && (
                  <Button
                    size="small"
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    disabled={locked || row.evidenceUploading}
                    aria-label="Quitar captura adjunta"
                    onClick={() => removeEvidence(row.id)}
                  />
                )}
                {row.evidenceError && <Text type="danger" className="text-xs">{row.evidenceError}</Text>}
                {!row.evidenceName && !row.evidenceError && (
                  <Text type="secondary" className="text-xs">Opcional · JPG, PNG o WebP · máximo 5 MB</Text>
                )}
              </div>
            )}
          </div>
        ))}

        {rows.length < MAX_PAYMENTS && (
          <Button icon={<PlusOutlined />} disabled={locked} onClick={addRow}>
            Dividir el pago
          </Button>
        )}
      </div>

      <div className="flex items-center justify-between">
        <Text>Pagado: {formatMoney(fromCents(paidCents))}</Text>
        {remainingCents === 0 ? (
          <Tag color="success" className="mr-0">
            Completo
          </Tag>
        ) : remainingCents > 0 ? (
          <Tag color="warning" className="mr-0">
            Falta {formatMoney(fromCents(remainingCents))}
          </Tag>
        ) : (
          <Tag color="error" className="mr-0">
            Sobra {formatMoney(fromCents(-remainingCents))}
          </Tag>
        )}
      </div>

      {cashCents > 0 && (
        <div className="rounded-lg bg-gray-50 p-3">
          <Text type="secondary" className="text-xs">
            Calculadora de vuelto (solo ayuda: en caja queda registrado lo cobrado)
          </Text>
          <div className="mt-1 flex items-center gap-3">
            <MoneyInput placeholder="Efectivo recibido" disabled={submitting} value={received} onChange={setReceived} />
            {changeCents !== null &&
              (changeCents >= 0 ? (
                <Text strong className="whitespace-nowrap text-lg">
                  Vuelto: {formatMoney(fromCents(changeCents))}
                </Text>
              ) : (
                <Text type="danger" className="whitespace-nowrap">
                  Falta recibir {formatMoney(fromCents(-changeCents))}
                </Text>
              ))}
          </div>
        </div>
      )}

      {error && (
        <Alert
          type={error.unknown ? 'warning' : 'error'}
          showIcon
          title={error.message}
          description={
            error.unknown
              ? 'No cambies nada y pulsa "Cobrar" de nuevo: es seguro y no se duplicará. Si cierras esta ventana, revisa en Ventas si la venta quedó registrada antes de cobrar otra vez.'
              : undefined
          }
        />
      )}

      <div className="flex justify-end gap-2">
        <Button onClick={handleCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" disabled={!valid} loading={submitting} onClick={handleConfirm}>
          Cobrar
        </Button>
      </div>
    </div>
  );
}

export default function PaymentModal({
  open,
  totalCents,
  submitting,
  error,
  paymentEvidenceEnabled,
  onCancel,
  onConfirm,
}) {
  const cancelHandlerRef = useRef(onCancel);
  const registerCancelHandler = useCallback((handler) => {
    cancelHandlerRef.current = handler;
  }, []);

  return (
    <Modal
      title="Cobrar"
      open={open}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      keyboard={!submitting}
      closable={!submitting}
      onCancel={() => cancelHandlerRef.current()}
    >
      {open && (
        <PaymentForm
          totalCents={totalCents}
          submitting={submitting}
          error={error}
          paymentEvidenceEnabled={paymentEvidenceEnabled}
          onCancel={onCancel}
          registerCancelHandler={registerCancelHandler}
          onConfirm={onConfirm}
        />
      )}
    </Modal>
  );
}