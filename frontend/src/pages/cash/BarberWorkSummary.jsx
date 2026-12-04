import { Card, Empty, Tag, Typography } from 'antd';
import { formatMoney } from '../../utils/format';

const { Text } = Typography;

export default function BarberWorkSummary({ barberWork = [] }) {
  return (
    <Card size="small" title="Servicios realizados por barbero">
      {barberWork.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Aún no hay servicios cobrados en este turno" />
      ) : (
        <div className="flex max-h-80 flex-col gap-4 overflow-y-auto">
          {barberWork.map((barber) => (
            <section key={barber.barberId ?? 'unassigned'}>
              <div className="mb-2 flex items-center justify-between gap-3">
                <Text strong>{barber.barberName}</Text>
                <Tag color="blue">{barber.serviceCount} servicio(s)</Tag>
              </div>
              <div className="flex flex-col gap-1 pl-3">
                {barber.services.map((service) => (
                  <div
                    key={service.name}
                    className="grid grid-cols-2 items-center gap-3 sm:grid-cols-3"
                  >
                    <Text type="secondary">
                      {service.quantity} × {service.name}
                    </Text>
                    <Text>{formatMoney(service.total)}</Text>
                    {service.commission !== undefined && (
                      <Text type="secondary" className="sm:text-right">
                        Comisión: {formatMoney(service.commission)}
                      </Text>
                    )}
                  </div>
                ))}
                <div className="mt-1 flex flex-wrap justify-between gap-2 border-t border-gray-100 pt-1">
                  <Text strong>Total de servicios</Text>
                  <Text strong>{formatMoney(barber.serviceTotal)}</Text>
                </div>
                {barber.commissionTotal !== undefined && (
                  <div className="flex flex-wrap justify-between gap-2">
                    <Text strong>Comisión a pagar en este turno</Text>
                    <Text strong type="success">{formatMoney(barber.commissionTotal)}</Text>
                  </div>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </Card>
  );
}
