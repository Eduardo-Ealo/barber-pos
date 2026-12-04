import { Button, Tooltip } from 'antd';

/**
 * Activar/desactivar. Un barbero con usuario de acceso se gestiona desde Usuarios (el servidor
 * respondería 409): en vez de fallar al pulsar, el botón queda desactivado y explica por qué.
 */
export default function BarberStatusButton({ barber, onToggle, ...buttonProps }) {
  const label = barber.isActive ? 'Desactivar' : 'Reactivar';

  if (barber.hasLogin) {
    return (
      <Tooltip title="Este barbero tiene usuario de acceso: se activa o desactiva desde el módulo Usuarios">
        <span>
          <Button disabled {...buttonProps}>
            {label}
          </Button>
        </span>
      </Tooltip>
    );
  }

  return (
    <Button danger={barber.isActive} onClick={() => onToggle(barber)} {...buttonProps}>
      {label}
    </Button>
  );
}