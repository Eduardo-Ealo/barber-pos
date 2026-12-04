import { useMemo, useState } from 'react';
import { Empty, Input, Tag, Typography } from 'antd';
import { formatMoney, normalizeText } from '../../utils/format';

const { Text } = Typography;

export default function ProductsTab({ catalog, onAdd }) {
  const [search, setSearch] = useState('');

  const products = useMemo(() => {
    const term = normalizeText(search.trim());
    return catalog.products.filter(
      (product) => !term || normalizeText(`${product.name} ${product.sku ?? ''}`).includes(term)
    );
  }, [catalog.products, search]);

  return (
    <div className="flex flex-col gap-4">
      <Input
        allowClear
        placeholder="Buscar producto o SKU"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
      />

      {products.length === 0 && <Empty description="No hay productos" />}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {products.map((product) => {
          const soldOut = product.stock <= 0;
          return (
            <button
              key={product.id}
              type="button"
              disabled={soldOut}
              onClick={() => onAdd(product)}
              className="flex cursor-pointer flex-col items-start rounded-lg border border-gray-200 bg-white p-3 text-left transition hover:border-teal-600 hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-gray-200 disabled:hover:shadow-none"
            >
              <Text strong>{product.name}</Text>
              <Text className="mt-1">{formatMoney(product.price)}</Text>
              {soldOut ? (
                <Tag color="red" className="mt-1">
                  Agotado
                </Tag>
              ) : (
                <Text type={product.isLowStock ? 'warning' : 'secondary'} className="text-xs">
                  {product.isLowStock ? `Quedan ${product.stock}` : `Stock: ${product.stock}`}
                </Text>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}