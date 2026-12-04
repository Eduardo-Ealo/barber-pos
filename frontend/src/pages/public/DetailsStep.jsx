import { useState } from 'react';
import { Alert, Button, Checkbox, Form, Input, Typography } from 'antd';
import { publicApi } from '../../api/public.api';
import { formatDayLong } from '../../utils/dates';
import { getErrorMessage, toFormFieldErrors } from '../../utils/errors';
import { formatMoney } from '../../utils/format';
import { fromCents, toCents } from '../../utils/money';

const { Text } = Typography;

export default function DetailsStep({ slug, shop, services, barber, startAt, onBack, onBooked, onSlotTaken }) {
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [trap, setTrap] = useState(''); // campo trampa: una persona nunca lo llena

  const totalCents = services.reduce((sum, service) => sum + toCents(service.price), 0);

  const handleFinish = async (values) => {
    setSubmitting(true);
    setError(null);

    try {
      const res = await publicApi.book(slug, {
        name: values.name.trim(),
        phone: values.phone.trim(),
        serviceIds: services.map((service) => service.id),
        ...(barber ? { barberId: barber.id } : {}),
        startAt,
        ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}),
        acceptedPolicy: true,
        fax: trap,
      });

      // Una respuesta sin cita (campo trampa activado, ej. por un autocompletado raro) no es una reserva.
      if (res.data?.startAt) onBooked(res.data);
      else setError('No pudimos procesar tu reserva. Por favor llama a la barbería.');
    } catch (err) {
      if (err.response?.status === 409) {
        // El horario se ocupó mientras llenabas el formulario: se vuelve a la lista, sin perder tus datos.
        onSlotTaken(getErrorMessage(err, 'Ese horario acaba de ocuparse. Elige otro, por favor'));
        return;
      }
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      setError(getErrorMessage(err, 'No pudimos registrar tu reserva. Intenta de nuevo'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-lg bg-gray-50 p-3">
        <Text strong>{formatDayLong(startAt.slice(0, 10))}</Text>
        <br />
        <Text>
          {startAt.slice(11, 16)} · {barber ? `con ${barber.name}` : 'con el primer barbero disponible'}
        </Text>
        <br />
        <Text type="secondary" className="text-xs">
          {services.map((service) => service.name).join(', ')} · {formatMoney(fromCents(totalCents))}
        </Text>
      </div>

      {error && <Alert type="error" showIcon title={error} />}

      <Form form={form} layout="vertical" requiredMark={false} onFinish={handleFinish} className="relative">
        <Form.Item
          name="name"
          label="Tu nombre"
          rules={[
            { required: true, whitespace: true, message: 'Escribe tu nombre' },
            { min: 2, message: 'Mínimo 2 caracteres' },
            { max: 120, message: 'Máximo 120 caracteres' },
          ]}
        >
          <Input size="large" placeholder="Nombre y apellido" autoComplete="name" />
        </Form.Item>

        <Form.Item
          name="phone"
          label="Tu celular"
          extra="Lo usaremos solo para gestionar tu cita."
          rules={[
            { required: true, whitespace: true, message: 'Escribe tu celular' },
            {
              validator: (_, value) => {
                const digits = String(value ?? '').replace(/\D/g, '');
                return digits.length >= 7 && digits.length <= 15
                  ? Promise.resolve()
                  : Promise.reject(new Error('Celular inválido (de 7 a 15 dígitos)'));
              },
            },
          ]}
        >
          <Input size="large" placeholder="300 123 4567" inputMode="tel" autoComplete="tel" />
        </Form.Item>

        <Form.Item name="notes" label="Notas (opcional)" rules={[{ max: 200, message: 'Máximo 200 caracteres' }]}>
          <Input.TextArea rows={2} maxLength={200} showCount placeholder="Ej. Degradado bajo, máquina 2" />
        </Form.Item>

        <Form.Item
          name="accepted"
          valuePropName="checked"
          rules={[
            {
              validator: (_, value) =>
                value ? Promise.resolve() : Promise.reject(new Error('Debes autorizar el tratamiento de tus datos')),
            },
          ]}
        >
          <Checkbox>
            <span className="text-xs">
              Autorizo a {shop.name} a tratar mis datos personales (nombre y celular) para gestionar mi cita, conforme
              a la Ley 1581 de 2012. Puedo pedir que los corrijan o los eliminen llamando a la barbería.
            </span>
          </Checkbox>
        </Form.Item>

        {/* Campo trampa para bots: fuera de pantalla, sin foco y sin autocompletar. */}
        <input
          type="text"
          name="fax"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={trap}
          onChange={(event) => setTrap(event.target.value)}
          className="absolute left-[-9999px] h-px w-px opacity-0"
        />

        <div className="flex justify-between gap-2">
          <Button onClick={onBack} disabled={submitting}>
            Volver
          </Button>
          <Button type="primary" htmlType="submit" size="large" loading={submitting}>
            Confirmar reserva
          </Button>
        </div>
      </Form>
    </div>
  );
}