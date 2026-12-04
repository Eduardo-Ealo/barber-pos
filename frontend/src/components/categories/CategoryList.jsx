import { useState } from 'react';
import { Alert, App, Button, Table, Tag, Typography } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import { getErrorMessage } from '../../utils/errors';
import CategoryFormModal from './CategoryFormModal';

const { Text } = Typography;

/**
 * Administración de categorías (solo administrador). `categories` viene de la página, que es quien
 * las consulta. api: serviceCategoriesApi o productCategoriesApi. countKey: 'activeServicesCount'
 * o 'activeProductsCount'. itemsLabel: 'servicios' o 'productos'.
 */
export default function CategoryList({ api, categories, countKey, itemsLabel, namePlaceholder, onChanged, onRetry }) {
  const { message, modal } = App.useApp();
  const [formState, setFormState] = useState({ open: false, category: null });

  const toggleStatus = (category) => {
    const deactivating = category.isActive;
    modal.confirm({
      title: deactivating ? 'Desactivar categoría' : 'Reactivar categoría',
      content: deactivating
        ? `"${category.name}" dejará de ofrecerse al crear ${itemsLabel}. Una categoría con ${itemsLabel} activos no se puede desactivar: muévelos o desactívalos primero.`
        : `"${category.name}" volverá a ofrecerse al crear ${itemsLabel}.`,
      okText: deactivating ? 'Desactivar' : 'Reactivar',
      cancelText: 'Volver',
      okButtonProps: { danger: deactivating },
      onOk: async () => {
        try {
          await api.setStatus(category.id, !category.isActive);
          message.success(deactivating ? 'Categoría desactivada' : 'Categoría reactivada');
        } catch (err) {
          // Ej. "No puedes desactivar esta categoría: tiene 2 producto(s) activo(s)..."
          message.error(getErrorMessage(err, 'No se pudo cambiar el estado de la categoría'));
        }
        onChanged();
      },
    });
  };

  const columns = [
    {
      title: 'Categoría',
      dataIndex: 'name',
      render: (_, row) => (
        <div>
          <Text strong>{row.name}</Text>
          {!row.isActive && <Tag className="ml-2">Inactiva</Tag>}
        </div>
      ),
    },
    {
      title: `${itemsLabel.charAt(0).toUpperCase()}${itemsLabel.slice(1)} activos`,
      dataIndex: countKey,
      align: 'right',
    },
    {
      title: '',
      align: 'right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-1">
          <Button size="small" onClick={() => setFormState({ open: true, category: row })}>
            Renombrar
          </Button>
          <Button size="small" type="text" danger={row.isActive} onClick={() => toggleStatus(row)}>
            {row.isActive ? 'Desactivar' : 'Reactivar'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true, category: null })}>
          Nueva categoría
        </Button>
      </div>

      {categories.error && (
        <Alert
          type="error"
          showIcon
          title={categories.error}
          action={
            <Button size="small" onClick={onRetry}>
              Reintentar
            </Button>
          }
        />
      )}

      <Table
        rowKey="id"
        loading={categories.loading}
        dataSource={categories.items}
        columns={columns}
        pagination={false}
        scroll={{ x: 'max-content' }}
        locale={{ emptyText: 'Aún no hay categorías' }}
      />

      <CategoryFormModal
        open={formState.open}
        api={api}
        namePlaceholder={namePlaceholder}
        category={formState.category}
        onCancel={() => setFormState((prev) => ({ ...prev, open: false }))}
        onSaved={() => {
          setFormState((prev) => ({ ...prev, open: false }));
          onChanged();
        }}
      />
    </div>
  );
}