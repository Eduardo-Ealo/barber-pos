import { useCallback, useEffect, useState } from 'react';
import { Tabs, Typography } from 'antd';
import { productCategoriesApi } from '../../api/products.api';
import CategoryList from '../../components/categories/CategoryList';
import { useAuth } from '../../hooks/useAuth';
import { getErrorMessage } from '../../utils/errors';
import { ROLES } from '../../utils/roles';
import ProductList from './ProductList';

const { Title } = Typography;

export default function ProductsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === ROLES.ADMIN; // el cajero solo consulta; el servidor lo exige

  const [categories, setCategories] = useState({ loading: true, error: null, items: [] });
  const [productsKey, setProductsKey] = useState(0);

  const loadCategories = useCallback(async () => {
    try {
      const res = await productCategoriesApi.list({ limit: 100 });
      setCategories({ loading: false, error: null, items: res.data });
    } catch (err) {
      setCategories((prev) => ({
        ...prev,
        loading: false,
        error: getErrorMessage(err, 'No se pudieron cargar las categorías'),
      }));
    }
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Algo cambió en productos o categorías: se refrescan los contadores y los nombres de las dos pestañas.
  const handleChanged = useCallback(() => {
    loadCategories();
    setProductsKey((current) => current + 1);
  }, [loadCategories]);

  const list = (
    <ProductList
      categories={categories}
      canManage={isAdmin}
      refreshKey={productsKey}
      onChanged={loadCategories}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <Title level={3} className="mb-0">
        Productos
      </Title>

      {isAdmin ? (
        <Tabs
          items={[
            { key: 'products', label: 'Productos', children: list },
            {
              key: 'categories',
              label: 'Categorías',
              children: (
                <CategoryList
                  api={productCategoriesApi}
                  categories={categories}
                  countKey="activeProductsCount"
                  itemsLabel="productos"
                  namePlaceholder="Ej. Styling"
                  onChanged={handleChanged}
                  onRetry={loadCategories}
                />
              ),
            },
          ]}
        />
      ) : (
        list
      )}
    </div>
  );
}