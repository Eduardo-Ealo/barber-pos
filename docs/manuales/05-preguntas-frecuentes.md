# Preguntas frecuentes

![Barber POS](../../frontend/public/barberia-icon.png)

**Barber POS · Preguntas frecuentes**  
**Versión:** 1.0 · **Actualizado:** 2 de diciembre de 2026

> Respuestas basadas en las funciones verificadas. No se incluyen capturas simuladas.

## Cuenta y acceso

### ¿Cómo registro mi barbería?

En la pantalla de inicio de sesión selecciona **Crea tu cuenta**. Ingresa nombre de la barbería, tu nombre, correo y contraseña. Teléfono y dirección son opcionales. El registro crea una barbería y una cuenta administradora.

### ¿Qué hago si olvidé mi contraseña?

No hay recuperación autoservicio por correo verificada. Contacta al administrador de tu barbería para que restablezca la contraseña.

### ¿Por qué me aparece «Correo o contraseña incorrectos»?

Comprueba el correo y vuelve a escribir la contraseña. El sistema muestra el mismo mensaje para proteger la cuenta, tanto si el correo no existe como si la contraseña no coincide.

### ¿Por qué mi sesión dejó de funcionar?

La cuenta pudo desactivarse, la contraseña pudo restablecerse o la sesión pudo invalidarse. Inicia sesión de nuevo con la contraseña vigente y contacta al administrador si continúa.

## Permisos

### ¿Por qué no veo un módulo?

Los módulos dependen de tu rol. El cajero no tiene informes, historial de caja ni administración de usuarios; el barbero solo consulta su agenda propia y no cobra. Pide al administrador que confirme tu rol.

### ¿El cajero puede anular ventas?

No. La anulación de ventas está disponible para el administrador y requiere un motivo.

### ¿El barbero puede modificar su horario?

No desde el rol de barbero. El administrador configura el horario desde **Barberos**.

## Clientes, citas y reservas

### ¿Por qué no aparece un servicio en el enlace público?

Para reservarlo, el servicio debe estar activo y asignado a un barbero activo que tenga horario configurado.

### ¿Por qué no hay horarios libres?

Puede ser día libre, ya pasó la hora o todos los horarios están ocupados por citas o atenciones. Prueba otra fecha o barbero; si persiste, pide al administrador revisar el horario y los servicios asignados.

### El horario desapareció mientras completaba la reserva. ¿Qué hago?

Otra persona pudo tomarlo. Vuelve al paso de horarios y selecciona otro. El servidor comprueba disponibilidad nuevamente al guardar.

### ¿La reserva en línea queda confirmada automáticamente?

No. Queda pendiente hasta que la barbería la revise y confirme en **Agenda**.

### ¿Puedo cambiar o cancelar mi reserva desde el enlace?

No se encontró un flujo público para modificar o cancelar. La página de confirmación indica que debes comunicarte con la barbería.

## Caja, ventas e inventario

### ¿Por qué no puedo cobrar?

La caja debe estar abierta. Abre **Caja** y selecciona **Abrir caja** antes de volver a **Cobrar**.

### ¿Qué hago si no sé si una venta se registró?

Revisa **Ventas** antes de hacer otra venta. Si el POS informa que no recibió respuesta, puede no saber si el servidor guardó la transacción.

### ¿Puedo corregir el stock editando el producto?

No. El stock se modifica desde la acción **Stock**, con un movimiento de entrada, salida o ajuste y su motivo. Las ventas y anulaciones también actualizan el inventario.

### ¿El cálculo de vuelto se guarda como movimiento?

No. Es una ayuda de cálculo. La caja registra los importes de pagos ingresados.

### ¿El cajero puede ver el efectivo esperado antes del cierre?

No. El administrador sí puede verlo mientras la caja está abierta. El cajero ingresa el efectivo contado al cerrar y revisa entonces el resultado.

### ¿Se puede reabrir una caja cerrada o borrar una venta?

No se encontró una acción para reabrir una caja ni para borrar una venta. Una venta se puede anular por el administrador y queda registrada como anulada.

## Suscripción y pagos

### ¿Cómo se activa o renueva la suscripción?

El administrador selecciona un plan en **Suscripción**, paga por Nequi y registra la referencia de la transacción. El Superadmin verifica el pago manualmente y aprueba o rechaza la solicitud.

### ¿Puedo adjuntar el comprobante?

No hay carga de comprobantes en el flujo verificado. Se solicita la referencia de la transacción y una nota opcional.

### ¿Por qué no puedo enviar otra solicitud?

Solo puede haber una solicitud de pago pendiente por barbería. Espera que la revisen.

### ¿Qué pasa cuando vence el plan?

Hay un periodo de gracia de tres días. Al terminarlo se bloquean operaciones de escritura; las consultas y el envío de una solicitud de pago siguen disponibles.

### ¿Los planes limitan usuarios o sucursales?

No se encontraron límites por usuarios, sucursales o módulos en la configuración de planes. Los planes verificados tienen nombre, descripción, duración, precio y estado.

### Puedo entrar y consultar, pero no guardar cambios. ¿Por qué?

La barbería está en modo de consulta porque no tiene una suscripción activada, o porque está vencida o suspendida. El administrador debe revisar **Suscripción**, seguir las instrucciones de pago y esperar a que el administrador de Barber POS active el plan. El envío de la solicitud de pago sigue disponible durante este periodo.

## Exportaciones, conexión y soporte

### ¿Puedo exportar un informe a Excel?

Algunos informes ofrecen **Exportar a Excel (CSV)**. No se encontró exportación PDF ni exportación general de todos los módulos.

### ¿Puedo operar sin Internet?

El shell de la aplicación puede instalarse en Chrome y cargarse sin conexión, pero las consultas y operaciones requieren conexión con el backend.

### ¿A qué contacto reporto un problema?

El proyecto no publica un contacto oficial de soporte. Antes de distribuir esta FAQ, el responsable de Barber POS debe añadir el canal oficial. No uses el teléfono del negocio como soporte de la plataforma.

Al reportar, indica barbería, rol, módulo, acción, hora aproximada, mensaje completo y pasos para reproducir. Nunca envíes contraseñas ni tokens.
