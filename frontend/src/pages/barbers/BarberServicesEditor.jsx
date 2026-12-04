import { useMemo, useState } from 'react';
import { Alert, App, Button, Select, Typography } from 'antd';
import { barbersApi } from '../../api/barbers.api';
import { getErrorMessage } from '../../utils/errors';

const { Text } = Typography;

const sortIds = (ids) => [...ids].sort((a, b) => a - b);

/**
 * Elige los servicios que realiza el barbero. Se guarda el conjunto COMPLETO (PUT). Se monta con
 * `key` ligada a los servicios guardados: tras guardar, nace de nuevo con lo que quedó en el servidor.
 */
export default function BarberServicesEditor({ barber, activeServices, loading, loadError, onSaved }) {
  const { message } = App.useApp();
  const [initialIds] = useState(() => barber.services.map((service) => service.id));
  const [selected, setSelected] = useState(initialIds);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const dirty = JSON.stringify(sortIds(selected)) !== JSON.stringify(sortIds(initialIds));

  // Servicios activos, más los que el barbero ya tiene aunque estén desactivados (el servidor deja
  // conservarlos, pero no volver a asignarlos): si no aparecieran aquí, se quitarían sin querer.
  const options = useMemo(() => {
    const map = new Map();
    activeServices.forEach((service) =>
      map.set(service.id, {
        value: service.id,
        label: service.categoryName ? `${service.name} · ${service.categoryName}` : service.name,
      })
    );
    barber.services.forEach((service) => {
      if (!map.has(service.id)) map.set(service.id, { value: service.id, label: `${service.name} (desactivado)` });
    });
    return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [activeServices, barber.services]);

  const hasInactive = barber.services.some((service) => !service.isActive);

  const handleSave = async () => {
    setSaving(true);
    setError(null);

    try {
      const res = await barbersApi.setServices(barber.id, selected);
      message.success('Servicios guardados');
      onSaved(res.data);
    } catch (err) {
      setError(getErrorMessage(err, 'No se pudieron guardar los servicios'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {loadError && <Alert type="warning" showIcon title={loadError} />}
      {error && <Alert type="error" showIcon title={error} />}

      <Select
        mode="multiple"
        showSearch
        optionFilterProp="label"
        maxCount={100}
        loading={loading}
        placeholder="Elige los servicios que realiza"
        value={selected}
        options={options}
        onChange={(ids) => {
          setSelected(ids);
          setError(null);
        }}
        style={{ width: '100%' }}
      />

      <Text type="secondary" className="text-xs">
        {selected.length} servicio(s) seleccionado(s). Sin servicios, el barbero no aparece al agendar ni al cobrar.
        {hasInactive && ' Los servicios desactivados se pueden conservar, pero si los quitas no podrás volver a asignarlos.'}
      </Text>

      <div className="flex justify-end gap-2">
        <Button disabled={!dirty || saving} onClick={() => setSelected(initialIds)}>
          Descartar cambios
        </Button>
        <Button type="primary" disabled={!dirty} loading={saving} onClick={handleSave}>
          Guardar servicios
        </Button>
      </div>
    </div>
  );
}