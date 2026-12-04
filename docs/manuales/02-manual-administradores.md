# Manual para administradores

![Barber POS](../../frontend/public/barberia-icon.png)

**Barber POS · Administración de la barbería**  
**Versión:** 1.0 · **Actualizado:** 2 de diciembre de 2026

> Las capturas indicadas son espacios para imágenes reales de una cuenta de prueba. No se recibieron páginas visuales compartidas.

## Contenido

1. Rol del administrador
2. Preparar el negocio
3. Administrar usuarios
4. Administrar clientes
5. Catálogo, profesionales e inventario
6. Agenda, cola y reservas
7. Operación de caja y ventas
8. Informes
9. Suscripción
10. Superadmin: funciones separadas
11. Seguridad y resolución de problemas

## 1. Rol del administrador

El administrador gestiona los módulos de su barbería: usuarios, clientes, servicios, categorías, barberos, productos, agenda, cola, caja, ventas, reservas, informes y suscripción. El sistema no presenta un módulo de sucursales ni límites de uso por cantidad de usuarios o sucursales en los planes.

El **Superadmin** es un rol global independiente. Puede gestionar planes y suscripciones de barberías; no debe usarse como cuenta de operación diaria de una barbería.

## 2. Preparar el negocio

### Alta inicial

En `/register`, completa nombre del negocio, nombre, correo y contraseña; el teléfono y la dirección son opcionales. El registro crea la barbería y su cuenta administradora, e inicia sesión automáticamente. La plataforma queda disponible en modo de consulta hasta que se active el plan: se muestra un aviso global y las operaciones de escritura no se guardan. Abre **Suscripción** para seguir los pasos de pago y espera la activación manual.

### Orden recomendado de configuración

1. **Usuarios:** crea cuentas individuales y selecciona administrador, cajero o barbero.
2. **Servicios:** crea categorías y servicios con duración y precio.
3. **Barberos:** registra profesionales, asigna servicios y configura el horario.
4. **Productos:** registra el catálogo y stock inicial si venderás productos.
5. **Reserva en línea:** revisa el slug, habilita reservas y define anticipación.
6. **Caja:** cuando empieces a operar, abre una caja con la base inicial.

Para ser reservable en línea, un servicio debe estar activo y asignado a un barbero activo con un horario configurado. No se encontró una pantalla para editar posteriormente el nombre, dirección o teléfono general del negocio.

**Capturas por insertar:** 2.1, configuración inicial; 2.2, ficha de horario; 2.3, enlace y preferencias de reserva.

## 3. Administrar usuarios

**Ubicación:** **Usuarios**.

### Crear una cuenta

1. Selecciona **Nuevo usuario**.
2. Completa nombre, correo, rol y contraseña inicial.
3. Si seleccionas **Barbero**, ingresa también la comisión porcentual.
4. Selecciona **Crear usuario**.
5. Busca la cuenta para confirmar su creación.

La contraseña debe incluir al menos una letra y un número, y tener entre 8 y 72 caracteres.

### Editar, restablecer y desactivar

1. Usa la búsqueda por nombre/correo y los filtros de rol/estado.
2. Selecciona **Editar** para cambiar los datos que la interfaz permite.
3. En **Más**, selecciona **Restablecer contraseña**, **Desactivar** o **Reactivar**.
4. Entrega la contraseña temporal por un canal seguro y pide al usuario cambiarla.

No se puede desactivar la propia cuenta. El rol de barbero no se modifica desde la edición. Al desactivar, el historial se conserva y el usuario pierde acceso; si estaba conectado, su sesión deja de ser válida en la siguiente petición.

### Perfil de barbero asociado a una cuenta existente

Un administrador o cajero activo puede recibir una ficha de barbero con **Agregar ficha de barbero** en el menú **Más**. Luego configura su comisión, servicios y horario en **Barberos**. Esto permite que una persona tenga una cuenta administrativa/cajero y además atienda clientes.

**Capturas por insertar:** 3.1, alta de usuario por rol; 3.2, restablecer contraseña; 3.3, agregar ficha de barbero.

## 4. Administrar clientes

**Ubicación:** **Clientes**.

1. Selecciona **Nuevo cliente**.
2. Ingresa nombre y teléfono; correo y cumpleaños son opcionales.
3. Selecciona **Crear cliente**.
4. Para localizarlo, busca por nombre o teléfono. Filtra por activos, inactivos o todos.
5. Abre **Ver** para consultar historial y notas; **Editar** para actualizar datos.
6. Desactiva un cliente desde su acción de estado cuando ya no deba aparecer en búsquedas operativas.

Los datos se validan: nombre de 2–120 caracteres; teléfono de 7–15 dígitos; cumpleaños no futuro. No se elimina el registro de cliente. La desactivación conserva el historial y el cliente puede reactivarse. Las notas no sustituyen un registro financiero ni una cita.

**Capturas por insertar:** 4.1, lista/búsqueda; 4.2, detalle e historial; 4.3, alta y edición.

## 5. Catálogo, profesionales e inventario

### Servicios y categorías

En **Servicios**, crea o edita nombre, duración y precio; asigna categoría y descripción si corresponde. Duración válida: 5–480 minutos en múltiplos de cinco. Desde **Categorías**, administra los grupos de servicios. El administrador es el único rol que puede escribir; cajeros y barberos pueden consultar.

### Barberos, servicios y horario

1. Crea el perfil en **Barberos** o crea un usuario con rol **Barbero** en **Usuarios**.
2. En el perfil, asigna los servicios que realiza y pulsa **Guardar servicios**.
3. Abre el editor de horario. Selecciona **Agregar horario**, define los bloques y pulsa **Guardar horario**.
4. Usa **Copiar a…** para replicar un día a varios días.
5. Activa o desactiva al profesional según corresponda.

Se permiten hasta cuatro bloques por día; no se aceptan bloques superpuestos. Un día vacío es día libre. Modificar el horario no altera citas ya agendadas. Desactivar un barbero no cancela citas existentes: deben reprogramarse en **Agenda**.

### Productos y stock

1. En **Productos**, abre **Productos** y selecciona **Nuevo producto**.
2. Ingresa nombre y precio de venta; SKU, categoría y costo son opcionales. Define stock mínimo y, si es nuevo, stock inicial.
3. Selecciona **Crear producto**.
4. Para modificar existencias, usa la acción **Stock** y registra entrada, salida o ajuste con su motivo.
5. Consulta el historial de movimientos y el informe **Poco stock** para verificar cambios.

El stock actual no se modifica desde **Editar producto**. Las ventas lo reducen; las anulaciones revierten los movimientos relacionados. Solo el administrador puede administrar el catálogo y stock; el cajero puede consultar productos.

**Capturas por insertar:** 5.1, formulario de servicio; 5.2, horario; 5.3, alta de producto; 5.4, movimiento de stock.

## 6. Agenda, cola y reservas

### Agenda

En **Agenda**, crea una cita con cliente, uno o más servicios (máximo cinco), barbero y horario. Las opciones de horario se calculan con base en el horario laboral, citas y atenciones en curso. Si el horario no aparece, consulta otro día o revisa la configuración del barbero.

Para citas pendientes puedes **Confirmar**. En **Más** puedes reprogramar, cancelar con motivo, marcar no asistencia o completar sin cobro. Los estados completado, cancelado y no asistió son finales. Una cortesía completada desde Agenda no registra una venta; si hubo pago, cobra desde el POS.

### Cola de espera

En **Cola de espera**, selecciona **Registrar llegada** y registra solo el nombre o vincula un cliente existente. Opcionalmente agrega servicio, barbero solicitado y notas. Al iniciar, elige un barbero disponible. Si el sistema advierte de una excepción, lee el aviso antes de usar **Atender igual**. Para registrar un pago, cobra en el POS; **Terminar** solo cierra una atención sin registrar venta.

### Reservas en línea

En **Reserva en línea**:
1. Revisa cuántos servicios aparecen como reservables.
2. Activa **Reserva en línea**.
3. Configura el slug, los días disponibles hacia adelante y la anticipación mínima.
4. Pulsa **Guardar cambios**.
5. Comparte el enlace con **Copiar**, **Abrir** o **Compartir por WhatsApp**.

Un cambio de slug invalida el enlace anterior. Los clientes pueden seleccionar hasta cinco servicios y dejar una reserva pendiente; el negocio confirma en **Agenda**. No se procesa pago del cliente en el flujo público.

**Capturas por insertar:** 6.1, agenda y acciones; 6.2, llegada y atención; 6.3, configuración y enlace; 6.4, reserva pendiente en Agenda.

## 7. Operación de caja y ventas

### Caja

En **Caja**, selecciona **Abrir caja**, registra el monto inicial y notas opcionales. Durante el día usa **Ingreso** o **Egreso** para movimientos manuales, con monto y concepto. Al cierre, cuenta el efectivo físico, selecciona **Cerrar caja** e ingresa **Efectivo contado**. Revisa la diferencia y confirma.

La caja esperada incluye base, pagos en efectivo de ventas, ingresos y egresos. Solo puede haber una caja abierta en el negocio. El cajero no ve el efectivo esperado antes del cierre; el administrador sí. El cierre no se puede deshacer. **Historial de cajas** permite al administrador filtrar por fecha, estado y usuario.

### Venta y anulación

En **Cobrar**, elige servicios/productos o carga una cita/atención. Confirma artículos, cliente, cantidades, descuentos y propina; abre el diálogo **Cobrar**, registra pagos y completa el total exacto. Los pagos se pueden dividir hasta en seis métodos.

En **Ventas**, consulta el detalle y filtra hasta un rango de 93 días. Solo el administrador puede anular; la operación requiere motivo y deja la venta marcada como anulada. Antes de repetir una venta tras una interrupción de red, busca el registro en el historial.

**Capturas por insertar:** 7.1, apertura; 7.2, cobro dividido; 7.3, historial y anulación; 7.4, cierre y diferencia.

## 8. Informes

En **Reportes**, el administrador dispone de ventas por día, servicios destacados, productos destacados, barberos y poco stock. Ajusta el rango antes de interpretar el resultado. El informe de stock muestra la situación actual, no un periodo histórico. Las pestañas con botón **Exportar a Excel (CSV)** descargan un archivo que se abre en una hoja de cálculo.

Los barberos solo ven **Mi rendimiento**, con sus propios datos; el cajero no tiene acceso a Reportes. No se encontró salida en PDF ni un reporte financiero independiente de caja.

**Capturas por insertar:** 8.1, pestañas y rango; 8.2, CSV descargado.

## 9. Suscripción

En **Suscripción**, verifica plan, estado y vencimiento. Si todavía no hay una suscripción activada, el aviso global informa que la barbería está en modo de consulta. Para solicitar activación/renovación:

1. Realiza el pago del plan mediante el canal Nequi indicado en pantalla, si está configurado.
2. Selecciona el plan pagado y registra la referencia exacta de la transacción.
3. Añade una nota opcional y pulsa **Enviar solicitud de pago**.
4. Revisa **Solicitudes anteriores** y espera aprobación o rechazo.

No se adjuntan comprobantes. El Superadmin verifica manualmente el pago. No envíes una segunda solicitud mientras haya otra pendiente. El periodo de gracia es de tres días. Los planes visibles describen duración y precio; no hay límites de usuarios, sucursales o funciones configurables verificados.

**Captura por insertar:** 9.1, estado de suscripción; 9.2, envío y estado de solicitud.

## 10. Superadmin: funciones separadas

El administrador de barbería no tiene acceso a Superadmin. Ese rol puede crear/editar planes, consultar barberías, revisar solicitudes, confirmar pagos manualmente, aprobar/rechazar, activar o renovar suscripciones, suspenderlas y consultar historial de suscripción. Una solicitud pendiente debe revisarse antes de activar manualmente. El historial es de eventos de suscripción; no equivale a una auditoría general del negocio.

El alta del primer Superadmin es una operación técnica y no se describe como una acción de usuario final.

**Capturas por insertar:** 10.1, panel global; 10.2, revisión de pago; 10.3, administración de planes.

## 11. Seguridad y resolución de problemas

- No compartas una cuenta de administrador con empleados.
- Usa contraseñas individuales y entrega cualquier restablecimiento por un canal seguro.
- Revisa el motivo de cualquier anulación, cancelación o ajuste de stock antes de confirmar.
- Ante una venta sin respuesta, revisa **Ventas** antes de volver a cobrar.
- Si las acciones de escritura están bloqueadas, revisa el estado de suscripción; las lecturas pueden seguir disponibles después del vencimiento.
- Si no aparece un servicio en reservas, valida que el servicio esté activo y que al menos un barbero activo que lo realice tenga horario.

No se encontró un canal oficial de soporte de Barber POS. Antes de publicar este documento, el responsable debe incorporar el contacto oficial; no debe sustituirse con el teléfono de la barbería.
