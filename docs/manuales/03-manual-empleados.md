# Manual para empleados

![Barber POS](../../frontend/public/barberia-icon.png)

**Barber POS · Cajeros y barberos**  
**Versión:** 1.0 · **Actualizado:** 2 de diciembre de 2026

> Las capturas marcadas son pendientes de tomar en una cuenta de prueba. No se incluyen imágenes simuladas.

## Antes de comenzar

Cada persona debe usar su propia cuenta. El administrador entrega el correo y la contraseña inicial; cámbiala desde el menú de usuario. Si no recuerdas la contraseña, pide al administrador que la restablezca. No existe recuperación automática por correo verificada.

El menú depende del rol:

- **Cajero:** Cobrar, Caja, Agenda, Cola, Clientes, Servicios, Barberos, Productos y Ventas. No tiene acceso a informes, usuarios, suscripción ni historial de cajas.
- **Barbero:** Inicio, Agenda, Cola, Clientes, Servicios, Barberos y Mi rendimiento. Solo consulta su propia agenda y no ve precios de citas. No puede abrir caja ni registrar ventas.

## A. Guía del cajero

### A.1 Abrir caja

1. Abre **Caja**.
2. Ingresa el **Monto inicial (base)**. Puede ser cero.
3. Añade notas opcionales y selecciona **Abrir caja**.
4. Confirma que el estado diga **Abierta**.

Si ya hay una caja abierta para la barbería, el sistema no permite abrir otra.

### A.2 Registrar ingreso o egreso

1. Con la caja abierta, selecciona **Ingreso** o **Egreso**.
2. Ingresa monto y concepto; el concepto debe explicar el movimiento.
3. Selecciona **Guardar**.
4. Comprueba el movimiento en la tabla de ingresos y egresos.

Los pagos de ventas se consultan en **Ventas**; no se vuelven a registrar como ingreso manual.

### A.3 Cobrar una venta

1. Abre **Cobrar**. Si la caja está cerrada, ve a **Caja** y ábrela.
2. Selecciona servicios o productos, o abre **Por cobrar** para cargar una atención disponible.
3. Revisa el contenido del carrito y selecciona **Cobrar**.
4. Registra uno o más métodos de pago. Si divides el pago, asegúrate de completar el total exacto.
5. Para efectivo, puedes usar **Efectivo recibido** para calcular el vuelto.
6. Confirma **Cobrar** y verifica el recibo.

Se admiten hasta seis pagos por venta. Las referencias de pagos que no sean efectivo son opcionales. El cajero no puede anular una venta.

**Si la conexión falla:** el POS puede no saber si el servidor guardó la venta. No cambies los datos del intento. Revisa **Ventas** antes de iniciar un cobro nuevo.

### A.4 Agenda, clientes y cola

- **Agenda:** consulta por día y estado. Puedes crear, confirmar, reprogramar, cancelar, marcar no asistencia o completar sin cobro. Si el cliente pagará, usa **Cobrar** para que la venta quede registrada.
- **Clientes:** puedes crear, buscar, editar y consultar historial. No puedes activar/desactivar clientes ni eliminar notas.
- **Cola de espera:** registra la llegada con nombre o cliente existente; puedes editar, iniciar, cancelar y terminar la atención. **Terminar** no registra venta; para cobrar, usa **Cobrar**.
- **Productos:** puedes consultar catálogo y existencias, pero no cambiar precios ni stock.

### A.5 Cerrar caja

1. Abre **Caja** y selecciona **Cerrar caja**.
2. Cuenta el efectivo físico, incluida la base inicial.
3. Ingresa **Efectivo contado** y notas opcionales.
4. Confirma **Cerrar caja**.
5. Revisa el resultado de cierre.

El cajero no ve el efectivo esperado mientras la caja sigue abierta; el sistema muestra el resultado al cerrar. El cierre no se puede deshacer.

**Capturas por insertar:** A.1 apertura; A.2 POS y pagos; A.3 cola; A.4 cierre de caja.

## B. Guía del barbero

### B.1 Consultar la agenda

1. Abre **Agenda**.
2. Cambia la fecha con las flechas o el selector de calendario.
3. Usa el filtro de estado para localizar citas.
4. Consulta hora, cliente, servicios, duración, notas y estado.

El sistema muestra únicamente las citas asociadas a tu perfil de barbero. No puedes crear, reprogramar ni cancelar citas desde este rol. Si un dato necesita corrección, comunícalo al administrador o cajero.

### B.2 Consultar la cola

Abre **Cola de espera** y revisa las secciones **En atención** y **En espera**. La lista se actualiza automáticamente cada 30 segundos. En este rol no aparecen acciones para iniciar, editar, cancelar o cobrar.

### B.3 Consultar y documentar información de clientes

1. Abre **Clientes** y busca por nombre o teléfono.
2. Selecciona el cliente para consultar ficha e historial.
3. Añade una nota si aporta información útil para la atención.

No puedes crear o editar datos del cliente ni desactivarlo. Las notas son visibles para el personal autorizado; escribe solo información pertinente y evita incluir contraseñas u otros datos sensibles.

### B.4 Consultar rendimiento

1. Abre **Reportes**, que aparece como **Mi rendimiento**.
2. Selecciona el periodo.
3. Revisa tus indicadores.

El informe cuenta ventas completadas; las anuladas no suman. La comisión se calcula con el porcentaje que estaba vigente al momento de cada venta. No se muestran ingresos de otros barberos.

**Capturas por insertar:** B.1 agenda propia; B.2 cola; B.3 ficha y notas del cliente; B.4 Mi rendimiento.

## Errores habituales para empleados

| Mensaje o situación | Qué hacer |
|---|---|
| No aparece una opción del menú | El rol no tiene ese permiso; solicita ayuda al administrador. |
| No puedes cobrar | Comprueba que la caja esté abierta. |
| No aparece un servicio | Comunícalo al administrador; puede estar desactivado o no asignado a un barbero. |
| No hay horario para una cita | Revisa con el administrador que tu perfil tenga horario y servicios asignados. |
| No puedes guardar cambios porque la barbería está en modo de consulta | La suscripción está pendiente de activación, vencida o suspendida. Pide al administrador de la barbería que revise Suscripción y espere la activación del plan. |
| La venta puede haberse guardado, pero no hay respuesta | Revisa **Ventas** antes de cobrar de nuevo. |
| Tu cuenta ya no funciona | Puede estar desactivada o requerir la nueva contraseña; contacta al administrador. |
