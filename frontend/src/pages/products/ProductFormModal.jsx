import { useState } from 'react';
import { Alert, App, Button, Form, Input, InputNumber, Modal, Select, Typography } from 'antd';
import { productsApi } from '../../api/products.api';
import MoneyInput from '../../components/MoneyInput';
import { getErrorMessage, toFormFieldErrors } from '../../utils/errors';
import { formatMoney } from '../../utils/format';

const { Text } = Typography;
const MAX_STOCK = 1000000; // igual que el backend

function ProductForm({ product, categories, onCancel, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const isEdit = Boolean(product);

  // Margen en vivo (precios en pesos enteros: la cuenta es exacta).
  const price = Form.useWatch('price', form);
  const cost = Form.useWatch('cost', form);
  const margin =
    typeof price === 'number' && price > 0 && typeof cost === 'number'
      ? Math.round(((price - cost) * 10000) / price) / 100
      : null;

  // Solo categorías activas, más la actual del producto (aunque esté desactivada) para no dejar el campo vacío.
  const categoryOptions = categories
    .filter((category) => category.isActive || category.id === product?.categoryId)
    .map((category) => ({
      value: category.id,
      label: category.isActive ? category.name : `${category.name} (desactivada)`,
    }));

  const handleFinish = async (values) => {
    const next = {
      name: values.name.trim(),
      sku: values.sku?.trim() || null,
      categoryId: values.categoryId ?? null,
      price: values.price,
      cost: values.cost ?? 0,
      minStock: values.minStock,
    };

    setSubmitting(true);
    setError(null);

    try {
      if (isEdit) {
        // Solo se envía lo que cambió ("null" borra el SKU o la categoría). El stock NO se edita aquí.
        const changes = {};
        if (next.name !== product.name) changes.name = next.name;
        if (next.sku !== (product.sku ?? null)) changes.sku = next.sku;
        if (next.categoryId !== (product.categoryId ?? null)) changes.categoryId = next.categoryId;
        if (next.price !== product.price) changes.price = next.price;
        if (next.cost !== product.cost) changes.cost = next.cost;
        if (next.minStock !== product.minStock) changes.minStock = next.minStock;

        if (Object.keys(changes).length === 0) {
          onCancel(); // nada que guardar
          return;
        }
        await productsApi.update(product.id, changes);
        message.success('Producto actualizado');
      } else {
        const payload = { name: next.name, price: next.price, minStock: next.minStock };
        if (next.sku) payload.sku = next.sku;
        if (next.categoryId) payload.categoryId = next.categoryId;
        if (next.cost > 0) payload.cost = next.cost;
        if (values.stock > 0) payload.stock = values.stock; // queda como entrada "Stock inicial"
        await productsApi.create(payload);
        message.success('Producto creado');
      }
      onSaved();
    } catch (err) {
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      // Nombre o SKU repetidos llegan como 409 con el nombre del producto que ya lo tiene.
      setError(getErrorMessage(err, 'No se pudo guardar el producto'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{
        name: product?.name,
        sku: product?.sku ?? undefined,
        categoryId: product?.categoryId ?? undefined,
        price: product?.price ?? null,
        cost: product?.cost ?? null,
        minStock: product?.minStock ?? 5,
        stock: 0,
      }}
      onFinish={handleFinish}
    >
      {error && <Alert type="error" showIcon title={error} className="mb-4" />}

      <Form.Item
        name="name"
        label="Nombre"
        rules={[
          { required: true, whitespace: true, message: 'Ingresa el nombre' },
          { min: 2, message: 'Mínimo 2 caracteres' },
          { max: 120, message: 'Máximo 120 caracteres' },
        ]}
      >
        <Input placeholder="Ej. Cera mate" autoComplete="off" />
      </Form.Item>

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item name="sku" label="SKU (opcional)" rules={[{ max: 50, message: 'Máximo 50 caracteres' }]}>
          <Input placeholder="Código interno" autoComplete="off" />
        </Form.Item>

        <Form.Item name="categoryId" label="Categoría (opcional)">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Sin categoría"
            options={categoryOptions}
          />
        </Form.Item>

        <Form.Item
          name="price"
          label="Precio de venta"
          extra="En pesos enteros."
          rules={[{ required: true, message: 'Ingresa el precio' }]}
        >
          <MoneyInput />
        </Form.Item>

        <Form.Item name="cost" label="Costo (opcional)" extra="Lo que te cuesta a ti. Solo lo ve el administrador.">
          <MoneyInput />
        </Form.Item>
      </div>

      {margin !== null && (
        <div className="mb-4">
          <Text type={margin < 0 ? 'danger' : 'secondary'}>
            Ganancia por unidad: {formatMoney(price - cost)} · Margen: {margin.toLocaleString('es-CO')} %
          </Text>
        </div>
      )}

      <div className="grid gap-x-4 sm:grid-cols-2">
        <Form.Item
          name="minStock"
          label="Stock mínimo"
          extra="Por debajo (o igual) se marca como poco stock."
          rules={[{ required: true, message: 'Ingresa el stock mínimo' }]}
        >
          <InputNumber min={0} max={100000} precision={0} style={{ width: '100%' }} />
        </Form.Item>

        {isEdit ? (
          <Form.Item label="Stock actual">
            <Text strong>{product.stock}</Text>
            <br />
            <Text type="secondary" className="text-xs">
              El stock solo cambia con movimientos (botón Stock).
            </Text>
          </Form.Item>
        ) : (
          <Form.Item
            name="stock"
            label="Stock inicial"
            extra='Se registra como una entrada "Stock inicial".'
          >
            <InputNumber min={0} max={MAX_STOCK} precision={0} style={{ width: '100%' }} />
          </Form.Item>
        )}
      </div>

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          {isEdit ? 'Guardar cambios' : 'Crear producto'}
        </Button>
      </div>
    </Form>
  );
}

// product = null -> crear. product = {...} -> editar. El formulario nace limpio cada vez que se abre.
export default function ProductFormModal({ open, product, categories, onCancel, onSaved }) {
  return (
    <Modal
      title={product ? 'Editar producto' : 'Nuevo producto'}
      open={open}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      width={600}
      onCancel={onCancel}
    >
      {open && <ProductForm product={product} categories={categories} onCancel={onCancel} onSaved={onSaved} />}
    </Modal>
  );
}