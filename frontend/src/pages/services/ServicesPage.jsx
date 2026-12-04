import { useCallback, useEffect, useState } from 'react';
import { Tabs, Typography } from 'antd';
import { serviceCategoriesApi } from '../../api/services.api';
import CategoryList from '../../components/categories/CategoryList';
import { useAuth } from '../../hooks/useAuth';
import { getErrorMessage } from '../../utils/errors';
import { ROLES } from '../../utils/roles';
import ServiceList from './ServiceList';

const { Title } = Typography;

export default function ServicesPage() {
  const { user } = useAuth();
  const isAdmin = user.role === ROLES.ADMIN; // el servidor solo deja escribir al administrador

  const [categories, setCategories] = useState({ loading: true, error: null, items: [] });
  const [servicesKey, setServicesKey] = useState(0);

  const loadCategories = useCallback(async () => {
    try {
      const res = await serviceCategoriesApi.list({ limit: 100 });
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

  // Algo cambió en servicios o categorías: se refrescan los contadores y los nombres de las dos pestañas.
  const handleChanged = useCallback(() => {
    loadCategories();
    setServicesKey((current) => current + 1);
  }, [loadCategories]);

  const list = (
    <ServiceList
      categories={categories}
      canManage={isAdmin}
      refreshKey={servicesKey}
      onChanged={loadCategories}
    />
  );

  return (
    <div className="flex flex-col gap-4">
      <Title level={3} className="mb-0">
        Servicios
      </Title>

      {isAdmin ? (
        <Tabs
          items={[
            { key: 'services', label: 'Servicios', children: list },
            {
              key: 'categories',
              label: 'Categorías',
              children: (
                <CategoryList
                  api={serviceCategoriesApi}
                  categories={categories}
                  countKey="activeServicesCount"
                  itemsLabel="servicios"
                  namePlaceholder="Ej. Cortes"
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