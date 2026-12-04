import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Input, InputNumber, Modal, Radio, Spin, Tabs, Tag, Typography } from 'antd';
import { productsApi } from '../../api/products.api';
import { getErrorMessage } from '../../utils/errors';
import StockHistory from './StockHistory';

const { Text } = Typography;
const MAX_STOCK = 1000000; // igual que el backend

const TYPE_OPTIONS = [
  { value: 'in', label: 'Entrada' },
  { value: 'out', label: 'Salida' },
  { value: 'adjustment', label: 'Ajuste por conteo' },
];

const REASON_PLACEHOLDER = {
  in: 'Opcional. Ej. Compra a proveedor',
  out: 'Obligatorio. Ej. Producto dañado o uso en la barbería',
  adjustment: 'Obligatorio. Ej. Conteo físico del mes',
};

function MovementForm({ product, onDone, onRejected }) {
  const { message } = App.useApp();
  const [type, setType] = useState('in');
  const [quantity, setQuantity] = useState(null);
  const [newStock, setNewStock] = useState(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const isAdjustment = type === 'adjustment';
  const amount = isAdjustment ? newStock : quantity;
  const hasAmount = typeof amount === 'number';
  const trimmed = reason.trim();

  // Vista previa. Es informativa: el SERVIDOR calcula con el stock real en el momento de guardar.
  let resulting = null;
  if (hasAmount) {
    if (type === 'in') resulting = product.stock + quantity;
    else if (type === 'out') resulting = product.stock - quantity;
    else resulting = newStock;
  }

  let blocker = null;
  if (hasAmount) {
    if (type === 'in' && resulting > MAX_STOCK) blocker = `El stock no puede superar ${MAX_STOCK.toLocaleString('es-CO')} unidades`;
    else if (type === 'out' && resulting < 0) blocker = `Solo hay ${product.stock} unidad(es) en stock`;
    else if (isAdjustment && newStock === product.stock) blocker = 'El stock ya tiene ese valor: no hay nada que ajustar';
  }
  if (!blocker && trimmed.length > 0 && trimmed.length < 3) blocker = 'El motivo debe tener al menos 3 caracteres';

  const reasonRequired = type !== 'in';
  const reasonOk = reasonRequired ? trimmed.length >= 3 : trimmed.length === 0 || trimmed.length >= 3;
  const canSubmit = hasAmount && !blocker && reasonOk;

  const handleTypeChange = (value) => {
    setType(value);
    setQuantity(null);
    setNewStock(null);
    setReason('');
    setError(null);
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    setError(null);

    const payload = isAdjustment
      ? { type, newStock, reason: trimmed }
      : { type, quantity, ...(trimmed ? { reason: trimmed } : {}) };

    try {
      const res = await productsApi.addMovement(product.id, payload);
      message.success('Movimiento registrado');
      setQuantity(null);
      setNewStock(null);
      setReason('');
      onDone(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudo registrar el movimiento'));
      // El stock mostrado pudo quedar desactualizado (ej. una venta lo cambió): se vuelve a pedir.
      if (err.response) onRejected();
    } finally {
      setSubmitting(false);
    }
  };

  const delta = resulting === null ? null : resulting - product.stock;

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert type="error" showIcon title={error} />}

      <Radio.Group
        optionType="button"
        value={type}
        options={TYPE_OPTIONS}
        disabled={submitting}
        onChange={(event) => handleTypeChange(event.target.value)}
      />

      <div>
        <Text strong>{isAdjustment ? 'Cantidad contada (stock real)' : 'Cantidad'}</Text>
        <InputNumber
          min={isAdjustment ? 0 : 1}
          max={MAX_STOCK}
          precision={0}
          disabled={submitting}
          value={amount}
          onChange={(value) => (isAdjustment ? setNewStock(value) : setQuantity(value))}
          placeholder={isAdjustment ? 'Unidades que hay físicamente' : 'Unidades'}
          className="mt-1"
          style={{ width: '100%' }}
        />
        {isAdjustment && (
          <Text type="secondary" className="text-xs">
            Escribe lo que hay físicamente: el sistema calcula la diferencia al guardar.
          </Text>
        )}
      </div>

      <div>
        <Text strong>Motivo{reasonRequired ? '' : ' (opcional)'}</Text>
        <Input.TextArea
          rows={2}
          maxLength={255}
          showCount
          disabled={submitting}
          placeholder={REASON_PLACEHOLDER[type]}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="mt-1"
        />
      </div>

      {blocker && <Alert type="warning" showIcon title={blocker} />}
      {!blocker && resulting !== null && (
        <Alert
          type="info"
          showIcon
          title={`Stock: ${product.stock} → ${resulting} (${delta > 0 ? '+' : ''}${delta})`}
        />
      )}

      <div className="flex justify-end">
        <Button type="primary" disabled={!canSubmit} loading={submitting} onClick={handleSubmit}>
          Registrar movimiento
        </Button>
      </div>
    </div>
  );
}

export default function StockModal({ productId, onClose, onChanged }) {
  const [state, setState] = useState({ error: null, product: null });
  const [historyKey, setHistoryKey] = useState(0);

  // El stock se pide al abrir: el número de la lista pudo quedar viejo.
  useEffect(() => {
    if (!productId) return undefined;

    let cancelled = false;
    productsApi
      .getById(productId)
      .then((res) => {
        if (!cancelled) setState({ error: null, product: res.data });
      })
      .catch((err) => {
        if (!cancelled) setState({ error: getErrorMessage(err, 'No se pudo cargar el producto'), product: null });
      });

    return () => {
      cancelled = true;
    };
  }, [productId]);

  const refreshProduct = useCallback(async () => {
    try {
      const res = await productsApi.getById(productId);
      setState({ error: null, product: res.data });
      setHistoryKey((key) => key + 1);
    } catch {
      /* se conserva lo que ya se muestra */
    }
  }, [productId]);

  const product = state.product && state.product.id === productId ? state.product : null;

  return (
    <Modal
      title={product ? `Stock: ${product.name}` : 'Stock'}
      open={Boolean(productId)}
      footer={null}
      destroyOnHidden
      width={680}
      onCancel={onClose}
    >
      {state.error && !product && <Alert type="error" showIcon title={state.error} />}

      {!product && !state.error && (
        <div className="flex justify-center py-10">
          <Spin />
        </div>
      )}

      {product && (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline gap-3">
            <Text strong className="text-3xl">
              {product.stock}
            </Text>
            <Text type="secondary">unidades · mínimo {product.minStock}</Text>
            {product.stock === 0 ? (
              <Tag color="red">Agotado</Tag>
            ) : (
              product.isLowStock && <Tag color="orange">Poco stock</Tag>
            )}
          </div>

          <Tabs
            items={[
              {
                key: 'move',
                label: 'Registrar movimiento',
                children: (
                  <MovementForm
                    product={product}
                    onDone={(updated) => {
                      setState({ error: null, product: updated });
                      setHistoryKey((key) => key + 1);
                      onChanged();
                    }}
                    onRejected={refreshProduct}
                  />
                ),
              },
              {
                key: 'history',
                label: 'Historial',
                children: <StockHistory productId={product.id} refreshKey={historyKey} />,
              },
            ]}
          />
        </div>
      )}
    </Modal>
  );
}