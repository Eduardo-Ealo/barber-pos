import { useState } from 'react';
import { Tabs, Typography } from 'antd';
import { useAuth } from '../../hooks/useAuth';
import { formatDate } from '../../utils/format';
import { lastDaysRange } from '../../utils/ranges';
import { ROLES } from '../../utils/roles';
import BarbersTab from './BarbersTab';
import LowStockTab from './LowStockTab';
import MyPerformance from './MyPerformance';
import RangeFilter from './RangeFilter';
import SalesByDayTab from './SalesByDayTab';
import TopProductsTab from './TopProductsTab';
import TopServicesTab from './TopServicesTab';

const { Title, Text } = Typography;

export default function ReportsPage() {
  const { user } = useAuth();
  const isAdmin = user.role === ROLES.ADMIN; // el servidor igual decide qué recibe cada rol

  const [range, setRange] = useState(() => lastDaysRange(7));
  const [activeTab, setActiveTab] = useState('sales');

  const periodText =
    range.from === range.to
      ? formatDate(range.from)
      : `${formatDate(range.from)} – ${formatDate(range.to)}`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Title level={3} className="mb-0">
            {isAdmin ? 'Reportes' : 'Mi rendimiento'}
          </Title>
          <Text type="secondary">{periodText}</Text>
        </div>
        <RangeFilter value={range} onChange={setRange} />
      </div>

      {isAdmin ? (
        <>
          {activeTab === 'stock' && (
            <Text type="secondary" className="text-xs">
              El filtro de fechas no aplica a este reporte: muestra el stock de ahora.
            </Text>
          )}
          <Tabs
            activeKey={activeTab}
            onChange={setActiveTab}
            items={[
              { key: 'sales', label: 'Ventas por día', children: <SalesByDayTab range={range} /> },
              { key: 'services', label: 'Servicios', children: <TopServicesTab range={range} /> },
              { key: 'products', label: 'Productos', children: <TopProductsTab range={range} /> },
              { key: 'barbers', label: 'Barberos', children: <BarbersTab range={range} /> },
              { key: 'stock', label: 'Poco stock', children: <LowStockTab /> },
            ]}
          />
        </>
      ) : (
        <MyPerformance range={range} />
      )}
    </div>
  );
}