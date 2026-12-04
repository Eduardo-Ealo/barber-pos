// Mismos estados que el backend (appointments.status).
export const APPOINTMENT_STATUS = {
  pending: { label: 'Pendiente', color: 'gold' },
  confirmed: { label: 'Confirmada', color: 'blue' },
  completed: { label: 'Completada', color: 'green' },
  cancelled: { label: 'Cancelada', color: 'red' },
  no_show: { label: 'No asistió', color: 'volcano' },
};

export const STATUS_FILTER_OPTIONS = Object.entries(APPOINTMENT_STATUS).map(([value, info]) => ({
  value,
  label: info.label,
}));

// Solo estas citas se pueden reprogramar o cambiar de estado.
export const isOpenStatus = (status) => status === 'pending' || status === 'confirmed';