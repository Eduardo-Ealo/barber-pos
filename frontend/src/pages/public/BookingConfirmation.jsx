import { Alert, Button, Descriptions, Result, Typography } from 'antd';
import { formatDayLong } from '../../utils/dates';
import { formatMoney } from '../../utils/format';

const { Text } = Typography;

/** data = la respuesta del servidor al reservar. */
export default function BookingConfirmation({ data, onReset }) {
  return (
    <div className="flex flex-col gap-4">
      <Result
        status="success"
        title="¡Reserva recibida!"
        subTitle="Tu cita quedó pendiente de confirmación. La barbería la revisará y, si necesita cambiar algo, te llamará."
        className="p-0"
      />

      <Alert
        type="warning"
        showIcon
        title="Llega 10 minutos antes de tu cita."
        description="Si no llegas a tiempo, perderás tu cita."
      />

      <Descriptions
        bordered
        size="small"
        column={1}
        items={[
          { key: 'date', label: 'Día', children: formatDayLong(data.startAt.slice(0, 10)) },
          { key: 'time', label: 'Hora', children: `${data.startAt.slice(11, 16)} – ${data.endAt.slice(11, 16)}` },
          { key: 'barber', label: 'Barbero', children: data.barberName },
          {
            key: 'services',
            label: 'Servicios',
            children: data.services.map((service) => service.name).join(', '),
          },
          { key: 'total', label: 'Total estimado', children: formatMoney(data.totalPrice) },
        ]}
      />

      <div className="rounded-lg bg-gray-50 p-3 text-center">
        <Text strong>{data.shop.name}</Text>
        {data.shop.address && (
          <>
            <br />
            <Text type="secondary">{data.shop.address}</Text>
          </>
        )}
        {data.shop.phone && (
          <>
            <br />
            <Text type="secondary">Para cambiar o cancelar tu cita, llama al {data.shop.phone}</Text>
          </>
        )}
      </div>

      <Button block onClick={onReset}>
        Reservar otra cita
      </Button>
    </div>
  );
}