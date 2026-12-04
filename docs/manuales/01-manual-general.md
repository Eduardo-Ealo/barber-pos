# Manual general de usuario

![Barber POS](../../frontend/public/barberia-icon.png)

**Barber POS**  
Manual general de usuario  
**Versión:** 1.0 · **Actualizado:** 2 de diciembre de 2026

> **Estado del documento:** elaborado a partir de las funciones verificadas en la aplicación. Las marcas «Captura por insertar» indican dónde debe añadirse una imagen tomada de una cuenta de prueba. No son capturas reales.

## Contenido

1. [Introducción](#1-introducción)
2. [Acceso a la plataforma](#2-acceso-a-la-plataforma)
3. [Interfaz y navegación](#3-interfaz-y-navegación)
4. [Configuración inicial del negocio](#4-configuración-inicial-del-negocio)
5. [Gestión de usuarios](#5-gestión-de-usuarios)
6. [Gestión de clientes](#6-gestión-de-clientes)
7. [Gestión de servicios](#7-gestión-de-servicios)
8. [Gestión de profesionales](#8-gestión-de-profesionales)
9. [Gestión de citas y cola de espera](#9-gestión-de-citas-y-cola-de-espera)
10. [Reservas en línea](#10-reservas-en-línea)
11. [Punto de venta, caja y ventas](#11-punto-de-venta-caja-y-ventas)
12. [Planes y suscripciones](#12-planes-y-suscripciones)
13. [Panel de administración global](#13-panel-de-administración-global)
14. [Reportes y estadísticas](#14-reportes-y-estadísticas)
15. [Problemas frecuentes](#15-problemas-frecuentes)
16. [Buenas prácticas](#16-buenas-prácticas)
17. [Glosario](#17-glosario)
18. [Soporte técnico](#18-soporte-técnico)

## 1. Introducción

### Presentación

Barber POS es una plataforma para organizar la operación de una barbería: clientes, servicios, profesionales, citas, turnos sin cita, cobros, caja, productos e informes. También permite publicar un enlace para que los clientes soliciten citas en línea.

### Público y alcance

Este manual está dirigido a administradores de barbería, cajeros y barberos. Explica las opciones verificadas en la aplicación; el acceso y las acciones disponibles dependen del rol asignado. El Superadmin de la plataforma tiene una interfaz distinta, descrita en el capítulo 13.

### Requisitos

- Una cuenta activa de Barber POS.
- Conexión a Internet para consultar o modificar información. La aplicación puede instalarse como aplicación web en Chrome bajo HTTPS, pero la instalación no habilita operaciones sin conexión.
- Un navegador compatible. La documentación del proyecto explica la instalación en Chrome; no se verificó una lista oficial de navegadores compatibles.

## 2. Acceso a la plataforma

### Registrar una barbería

**Objetivo:** crear el establecimiento y la primera cuenta administradora.

**Ubicación:** página de acceso, opción **Crea tu cuenta**.

**Requisitos previos:** contar con un correo que no esté registrado.

**Procedimiento:**
1. Abre la página de acceso y selecciona **Crea tu cuenta**.
2. Completa el nombre de la barbería, tu nombre, correo y contraseña. Teléfono y dirección del negocio son opcionales.
3. Confirma la contraseña y selecciona **Crear cuenta**.
4. Al completarse el registro, la aplicación inicia sesión con la cuenta creada.

**Resultado esperado:** se crea una barbería y su usuario administrador. El enlace público de reservas se genera a partir del nombre y se puede ajustar después en **Reserva en línea**.

**Consideraciones:** la contraseña debe tener entre 8 y 72 caracteres e incluir al menos una letra y un número. El registro no configura sucursales ni crea automáticamente usuarios para empleados. No se activa una suscripción automáticamente. Mientras esté pendiente de activación, la plataforma permite consultar información, pero no crear ni guardar cambios. Aparece un aviso con el paso a seguir y el acceso a **Suscripción**.

**Captura por insertar:** 2.1, formulario «Registra tu barbería».

### Iniciar sesión

**Ubicación:** `/login`.

**Procedimiento:**
1. Ingresa el correo y la contraseña de tu cuenta.
2. Selecciona **Entrar**.
3. Si la cuenta es válida, se abrirá el panel correspondiente a tu rol.

**Mensajes y errores:** para un correo o contraseña incorrectos aparece un mensaje genérico. Una cuenta desactivada muestra que debe contactarse al administrador. Después de varios intentos fallidos, el acceso puede limitarse temporalmente.

**Importante:** no existe una opción de recuperación de contraseña autoservicio verificada. Si olvidaste la contraseña, solicita al administrador de la barbería que la restablezca.

**Captura por insertar:** 2.2, pantalla de inicio de sesión.

### Cambiar contraseña y cerrar sesión

1. Abre el menú con tu nombre o icono de usuario.
2. Para cambiarla, selecciona **Cambiar contraseña**, ingresa la contraseña actual y la nueva, y confirma.
3. Para salir, selecciona **Cerrar sesión**.

Al cambiar la contraseña se invalidan las sesiones anteriores de esa cuenta; vuelve a iniciar sesión en los demás dispositivos. Si un administrador restablece tu contraseña, también tendrás que iniciar sesión de nuevo.

## 3. Interfaz y navegación

### Menú y panel principal

Después de iniciar sesión, el menú lateral muestra las opciones permitidas para tu rol. En pantallas pequeñas se accede al menú mediante el botón **Abrir menú de navegación**. El encabezado muestra el nombre de la barbería, tu nombre y rol.

El panel **Inicio** presenta información y accesos rápidos distintos para administrador, cajero y barbero. La campana muestra notificaciones dentro de la aplicación; puedes marcar una notificación o todas como leídas. El indicador de caja aparece a los roles que usan caja.

### Módulos por rol

| Módulo | Administrador | Cajero | Barbero |
|---|---:|---:|---:|
| Inicio | Sí | Sí | Sí |
| Cobrar y Caja | Sí | Sí | No |
| Historial de cajas | Sí | No | No |
| Agenda, Cola, Clientes | Administrar | Administrar, con límites | Consulta; notas de clientes |
| Servicios y Barberos | Administrar | Consulta | Consulta |
| Productos y Ventas | Administrar; puede anular ventas | Consulta y cobro | No |
| Reportes | Informes del negocio | No | Rendimiento propio |
| Reserva en línea, Usuarios, Suscripción | Sí | No | No |

El Superadmin tiene el módulo **Superadmin**, no el menú operativo de la barbería. Los permisos se validan en el servidor; un enlace directo a una opción no concede acceso.

### Botones, estados y mensajes

Los botones **Nuevo**, **Editar**, **Guardar cambios**, **Actualizar** y las acciones de cada módulo aparecen según los permisos y el estado del registro. Los estados de cita, cola, caja, venta y solicitud de pago se describen en sus respectivos capítulos. Si aparece un error, conserva el mensaje completo: puede indicar una validación pendiente, un conflicto de horario o un cambio hecho desde otro dispositivo.

**Captura por insertar:** 3.1, panel de inicio por rol; 3.2, menú lateral en móvil.

## 4. Configuración inicial del negocio

**Objetivo:** preparar el catálogo, los profesionales y los horarios antes de operar o publicar reservas.

**Ubicación:** al crear la cuenta y, después, en **Usuarios**, **Servicios**, **Barberos**, **Productos**, **Reserva en línea** y **Suscripción**.

**Procedimiento recomendado:**
1. Registra la barbería. El nombre, dirección y teléfono se solicitan en el alta; teléfono y dirección son opcionales.
2. En **Usuarios**, crea cuentas para quienes necesitan iniciar sesión y asigna el rol adecuado.
3. En **Servicios**, crea las categorías y servicios con nombre, duración y precio.
4. En **Barberos**, registra cada profesional, asígnale los servicios que realiza y configura sus horarios semanales.
5. En **Productos**, registra categorías y productos si venderás artículos. Registra el stock inicial al crear cada producto.
6. En **Reserva en línea**, revisa el enlace público y los parámetros de reserva.
7. En **Suscripción**, consulta el estado y, si corresponde, registra la referencia del pago del plan.

**Resultado esperado:** los servicios, barberos y horarios quedan disponibles para la agenda y, si cumplen las condiciones, para reservas públicas.

**Consideraciones importantes:**
- Para que un servicio se pueda reservar en línea, debe estar activo y ser realizado por al menos un barbero activo que tenga horario.
- El horario de un día sin bloques se considera día libre.
- No se encontró un módulo de sucursales ni una pantalla general posterior para editar los datos comerciales del establecimiento.
- La suscripción puede requerir revisión manual del Superadmin antes de habilitar operaciones de escritura.

**Captura por insertar:** 4.1, ficha de barbería/alta; 4.2, lista de servicios; 4.3, horario semanal de un barbero; 4.4, ajustes de reservas.

## 5. Gestión de usuarios

**Objetivo:** crear y administrar las cuentas del personal.

**Ubicación:** **Usuarios**. Solo el administrador de la barbería puede entrar.

**Requisitos previos:** definir el rol y la contraseña inicial que se entregará a la persona.

**Crear un usuario:**
1. Selecciona **Nuevo usuario**.
2. Completa nombre, correo, rol y contraseña inicial.
3. Si el rol es **Barbero**, ingresa también la comisión porcentual.
4. Selecciona **Crear usuario**.
5. Comprueba que aparezca en la lista.

**Editar y administrar:**
1. Busca por nombre o correo; usa los filtros de rol y estado si hace falta.
2. Selecciona **Editar** para cambiar los datos permitidos y **Guardar cambios**.
3. Abre **Más** para **Restablecer contraseña**, **Desactivar** o **Reactivar**. Para un usuario administrador o cajero que atiende clientes, puede aparecer **Agregar ficha de barbero**.
4. En la ficha de barbero, configura servicios y horarios en **Barberos**.

**Resultado esperado:** la cuenta queda disponible para iniciar sesión, o inactiva si se desactiva.

**Consideraciones:** desactivar una cuenta impide iniciar sesión y conserva su historial. No puedes desactivarte a ti mismo. El rol de barbero no se cambia desde la edición; para un cambio de rol, crea una cuenta nueva con el rol correcto. Entrega contraseñas iniciales o restablecidas por un canal seguro y pide al usuario que la cambie.

**Captura por insertar:** 5.1, lista de usuarios; 5.2, formulario de alta; 5.3, menú **Más**.

## 6. Gestión de clientes

**Objetivo:** conservar los datos de contacto y consultar la actividad del cliente.

**Ubicación:** **Clientes**.

**Requisitos previos:** para crear o editar clientes se requiere rol de administrador o cajero.

**Crear un cliente:**
1. Selecciona **Nuevo cliente**.
2. Ingresa nombre y teléfono. Correo y cumpleaños son opcionales.
3. Selecciona **Crear cliente** y verifica que figure en la lista.

**Consultar, editar y añadir notas:**
1. Busca por nombre o teléfono y elige **Activos**, **Inactivos** o **Todos**.
2. Selecciona una fila o **Ver** para abrir la ficha, el historial y las notas.
3. Administrador y cajero pueden seleccionar **Editar** para modificar los datos.
4. Los tres roles del negocio pueden añadir una nota desde la ficha del cliente.

**Resultado esperado:** el cliente queda disponible para la agenda y los cobros. El historial se conserva aunque el cliente se desactive.

**Consideraciones:** el teléfono debe tener de 7 a 15 dígitos; nombre de 2 a 120 caracteres. Cumpleaños no puede ser una fecha futura. Solo el administrador puede desactivar/reactivar clientes o eliminar notas. No existe una acción de eliminar cliente. Un cliente inactivo deja de aparecer en búsquedas de agenda y cobro.

**Captura por insertar:** 6.1, búsqueda y filtros; 6.2, ficha del cliente con historial y notas.

## 7. Gestión de servicios

**Objetivo:** definir el catálogo que se ofrece en la barbería.

**Ubicación:** **Servicios**. Solo el administrador crea, edita y cambia estados.

**Crear un servicio:**
1. En la pestaña **Servicios**, selecciona **Nuevo servicio**.
2. Completa nombre, duración y precio. La categoría y descripción son opcionales.
3. Selecciona **Crear servicio**.
4. Comprueba que aparece en el listado.

**Categorías y mantenimiento:**
1. Abre la pestaña **Categorías** para crear, editar o desactivar categorías.
2. Usa **Editar** en un servicio para cambiar sus datos y **Guardar cambios**.
3. Usa la acción de estado para desactivar o reactivar el servicio.

**Resultado esperado:** los servicios activos se ofrecen para agenda y cobro; para reserva pública, además deben estar asignados a un barbero activo con horario.

**Consideraciones:** duración de 5 a 480 minutos, en múltiplos de cinco; el precio no puede ser negativo. No desactives servicios que todavía deban ofrecerse en reservas públicas.

**Captura por insertar:** 7.1, formulario «Nuevo servicio»; 7.2, pestaña de categorías.

## 8. Gestión de profesionales

**Objetivo:** mantener el perfil operativo, servicios y horario de cada barbero.

**Ubicación:** **Barberos**. Solo el administrador puede modificar; otros roles pueden consultar.

**Crear o actualizar un perfil:**
1. Selecciona **Nuevo barbero** e ingresa nombre; teléfono y comisión son opcionales.
2. Abre su ficha con **Ver** o **Editar**.
3. En **Servicios**, selecciona los servicios que realiza y pulsa **Guardar servicios**.
4. En **Horario**, selecciona **Agregar horario**, configura los bloques y pulsa **Guardar horario**.
5. Comprueba el perfil y su estado.

**Resultado esperado:** los servicios y horarios del profesional alimentan la disponibilidad de agenda y reservas.

**Consideraciones:**
- Se pueden configurar hasta cuatro bloques por día; las horas usan incrementos de cinco minutos y no deben superponerse.
- **Copiar a…** permite copiar el horario a días laborables, de lunes a sábado o a todos los días.
- Los cambios de horario no modifican citas ya agendadas.
- Si el barbero no tiene servicios asignados, no aparecerá al agendar ni al cobrar.
- Para dar acceso al sistema a un barbero, crea su usuario con rol **Barbero** en **Usuarios**; la cuenta y el perfil operativo son conceptos relacionados, pero no son lo mismo.
- Desactivar al barbero no cancela sus citas existentes: deberán reprogramarse desde **Agenda**.

**Captura por insertar:** 8.1, ficha del barbero; 8.2, editor de servicios; 8.3, horario semanal.

## 9. Gestión de citas y cola de espera

### Citas y agenda

**Objetivo:** organizar las citas programadas y su atención.

**Ubicación:** **Agenda**. Administrador y cajero administran; el barbero consulta únicamente su propia agenda.

**Crear una cita:**
1. Selecciona **Nueva cita**.
2. Busca un cliente o pulsa **Nuevo** para crear uno rápidamente.
3. Elige uno o más servicios, hasta cinco.
4. Elige un barbero que realice todos los servicios.
5. Selecciona fecha y una hora disponible. Si necesitas otra hora, puedes ingresarla en el selector; el servidor volverá a validar la disponibilidad.
6. Agrega notas opcionales y selecciona **Agendar cita**.
7. Comprueba la cita en la agenda del día correspondiente.

**Gestionar una cita:** usa **Confirmar** cuando esté pendiente. En **Más** puedes **Reprogramar**, **Cancelar cita**, marcar **no asistió** o **Completar sin cobrar (cortesía)**. Para cobrar una cita, usa **Cobrar** y finaliza el cobro en el POS.

**Estados:** pendiente, confirmada, completada, cancelada y no asistió. Los estados finales no se pueden reabrir. Completar desde la agenda sin pasar por el POS no crea una venta.

**Consideraciones:** los horarios se validan contra el horario del barbero, sus citas y atenciones sin cita en curso. Si otra persona tomó el horario, actualiza la disponibilidad y selecciona otro. La cita no puede terminar al día siguiente.

**Captura por insertar:** 9.1, agenda y filtros; 9.2, formulario «Nueva cita»; 9.3, acciones de una cita.

### Cola de espera

**Objetivo:** organizar clientes que llegan sin una cita programada.

**Ubicación:** **Cola de espera**. Administrador y cajero registran y gestionan; el barbero solo consulta.

**Registrar llegada:**
1. Selecciona **Registrar llegada**.
2. Elige **Solo el nombre** o **Cliente registrado**. Para registrar un cliente nuevo, usa **Nuevo** junto al selector.
3. Opcionalmente indica el barbero solicitado, servicio y notas.
4. Selecciona **Registrar llegada** y verifica la posición en **En espera**.

**Iniciar y terminar la atención:**
1. Selecciona **Iniciar atención** en el cliente que corresponda.
2. Elige un barbero disponible. Si aparece un aviso del sistema, léelo antes de decidir si continúas.
3. Para cobrar, selecciona **Cobrar** y registra la venta en el POS.
4. Si la atención fue sin cobro, usa **Terminar**; para retirarlo de la cola, usa **Cancelar**.

La cola se actualiza automáticamente cada 30 segundos. Las llegadas antiguas se cancelan al cerrar la caja; también pueden cancelarse manualmente.

**Captura por insertar:** 9.4, cola separada en «En atención» y «En espera»; 9.5, formulario de llegada.

## 10. Reservas en línea

### Configurar y compartir el enlace

**Objetivo:** permitir que clientes soliciten una cita desde una página pública.

**Ubicación:** **Reserva en línea**, solo para administradores.

**Requisitos previos:** servicios activos asignados a barberos activos con horarios configurados.

**Procedimiento:**
1. Revisa el enlace en **Tu enlace para clientes**.
2. En **Configuración**, activa o desactiva **Reserva en línea**.
3. Ajusta **Nombre del enlace**, **Reservar hasta con** y **Anticipación mínima**.
4. Selecciona **Guardar cambios**.
5. Usa **Copiar**, **Abrir** o **Compartir por WhatsApp** para distribuir el enlace.

**Resultado esperado:** una persona con el enlace puede consultar opciones disponibles y pedir una reserva. El administrador confirma la cita desde **Agenda**.

**Consideraciones:** el nombre del enlace admite minúsculas, números y guiones; al cambiarlo, el enlace anterior deja de funcionar. La anticipación máxima se configura hasta 90 días y la anticipación mínima hasta 1.440 minutos. Si no existen servicios reservables, la propia pantalla muestra una advertencia.

**Captura por insertar:** 10.1, ajustes y enlace público; 10.2, compartir el enlace.

### Reservar como cliente

1. Abre el enlace de la barbería.
2. En **Servicios**, selecciona hasta cinco y pulsa **Continuar**.
3. En **Barbero**, elige una persona o **Cualquiera disponible**.
4. En **Horario**, elige fecha y hora libre.
5. En **Datos**, ingresa nombre y celular; añade notas si deseas y acepta el tratamiento de datos para gestionar la cita.
6. Selecciona **Confirmar reserva**.
7. Revisa el resumen de fecha, hora, barbero y servicios.

**Resultado esperado:** aparece **¡Reserva recibida!** y la cita queda pendiente de confirmación. La página indica cómo contactar a la barbería para cambios o cancelaciones.

**Errores frecuentes:** si el horario acaba de ocuparse, vuelve a elegir uno. Si no hay horarios, prueba otra fecha. La disponibilidad depende de los servicios elegidos, el profesional, el horario de trabajo y las citas o atenciones ya registradas.

**Captura por insertar:** 10.3, selección de servicios; 10.4, horarios disponibles; 10.5, datos y confirmación.

## 11. Punto de venta, caja y ventas

### Abrir caja y registrar movimientos

**Objetivo:** llevar el efectivo de operación del día.

**Ubicación:** **Caja**. Administrador y cajero.

**Abrir:** selecciona **Abrir caja**, ingresa el **Monto inicial (base)** —puede ser cero— y, opcionalmente, notas. Confirma con **Abrir caja**.

**Ingresos y egresos:** con la caja abierta, selecciona **Ingreso** o **Egreso**, ingresa monto y concepto, y selecciona **Guardar**. Los egresos pueden usarse para registrar retiros, pagos o devoluciones, pero no existe un flujo separado de pago de comisiones.

**Cerrar:** selecciona **Cerrar caja**, cuenta físicamente el efectivo e ingresa **Efectivo contado**; añade notas si es necesario y confirma **Cerrar caja**. Revisa el resultado y la diferencia. El cierre no se puede deshacer.

El efectivo esperado se calcula con el monto inicial, pagos en efectivo de ventas, ingresos y egresos; los pagos no en efectivo no se suman al efectivo de caja. El cajero no ve el efectivo esperado antes del cierre; el administrador sí. Solo puede haber una caja abierta por barbería.

**Captura por insertar:** 11.1, apertura; 11.2, movimientos; 11.3, cierre y diferencia.

### Cobrar en el POS

**Objetivo:** registrar una venta de servicios o productos.

**Ubicación:** **Cobrar**. Requiere caja abierta; administrador o cajero.

**Procedimiento:**
1. En el POS, elige la pestaña **Servicios** o **Productos**. Para cargar una cita o atención, usa **Por cobrar** o la acción **Cobrar** del registro correspondiente.
2. Añade los artículos al carrito y revisa cantidades, servicio/barbero y total.
3. Selecciona **Cobrar**.
4. Elige uno o varios métodos de pago, ajusta los montos para que coincidan exactamente con el total y registra una referencia si corresponde.
5. Para pago en efectivo, puedes ingresar el efectivo recibido para calcular el vuelto.
6. Confirma **Cobrar** y revisa el recibo mostrado.

Métodos disponibles: efectivo, tarjeta, transferencia, Nequi, Daviplata y otro. El pago se puede dividir hasta en seis partes. El vuelto es una calculadora de apoyo: en caja queda registrado el monto cobrado.

**Errores y consideraciones:** si no hay caja abierta, usa **Ir a Caja**. Si aparece un error de stock, caja o precio, revisa el carrito y los datos actuales. Si se pierde la respuesta del servidor durante el cobro, no cambies el cobro ni crees otra venta de inmediato: revisa **Ventas**. El POS indica que repetir el mismo intento es seguro; verifica la lista antes de intentar un cobro nuevo.

**Captura por insertar:** 11.4, carrito y pestañas; 11.5, formulario de pago; 11.6, recibo.

### Consultar ventas y anular

En **Ventas**, administrador y cajero pueden filtrar por fechas, estado, método de pago y barbero; abre una fila para ver el detalle. El rango máximo permitido es 93 días. Solo el administrador puede anular: abre el detalle, selecciona la acción de anulación y proporciona el motivo solicitado. La venta permanece en el historial con estado **Anulada**; no se elimina.

**Captura por insertar:** 11.7, historial de ventas y filtros; 11.8, detalle y anulación.

## 12. Planes y suscripciones

**Objetivo:** consultar el estado de suscripción y solicitar activación o renovación.

**Ubicación:** **Suscripción**, solo para el administrador de la barbería.

**Procedimiento:**
1. Revisa el plan, el estado, la fecha de vencimiento y el periodo de gracia si aparece.
2. En **Registrar pago por Nequi**, selecciona el plan que pagaste.
3. Ingresa la referencia de la transacción y una nota opcional.
4. Selecciona **Enviar solicitud de pago**.
5. Consulta el estado en **Solicitudes anteriores** y espera la revisión.

**Estados que muestra el sistema:** activa, en periodo de gracia, vencida, pendiente de pago o suspendida. Hay tres días de gracia después del vencimiento. Se envían avisos dentro de la aplicación antes del vencimiento, cerca del fin de la gracia y cuando esta termina.

**Consideraciones:** el pago se verifica manualmente en Nequi; el sistema no recibe comprobantes ni procesa pagos automáticamente. Mientras exista una solicitud pendiente no se puede enviar otra. Si no hay suscripción activada, está vencida o suspendida, aparece un aviso global y las operaciones de escritura se bloquean; las consultas y el envío de solicitud de pago siguen disponibles. Espera la confirmación del administrador de Barber POS antes de operar. No se muestran límites de usuarios, sucursales o módulos por plan.

**Captura por insertar:** 12.1, estado y plan; 12.2, solicitud de pago; 12.3, historial de solicitudes.

## 13. Panel de administración global

El panel **Superadmin** es exclusivo del administrador general de la plataforma. No debe confundirse con el rol **Administrador** de una barbería.

El Superadmin puede consultar el resumen y las barberías, revisar el historial de suscripciones, administrar planes y solicitudes de pago, aprobar o rechazar solicitudes, activar/renovar manualmente y suspender suscripciones. Al revisar pagos debe verificar el pago directamente en Nequi. La aprobación activa o renueva el periodo y queda registrada en el historial de suscripción; el rechazo exige motivo y notifica a los administradores del negocio.

La interfaz Superadmin no es un panel de administración del catálogo o personal de cada barbería. No se encontró una auditoría general de las operaciones diarias.

**Captura por insertar:** 13.1, resumen Superadmin; 13.2, solicitudes de pago; 13.3, planes y barberías.

## 14. Reportes y estadísticas

**Ubicación:** **Reportes**.

- Administrador: **Ventas por día**, **Servicios**, **Productos**, **Barberos** y **Poco stock**.
- Barbero: **Mi rendimiento**, limitado a sus propios datos; no ve los ingresos de otros profesionales.
- Cajero: no tiene acceso a Reportes.

**Procedimiento:**
1. Selecciona el periodo en el filtro de fechas.
2. Abre la pestaña del indicador que deseas revisar.
3. Interpreta el resultado según el filtro activo. **Poco stock** presenta existencias actuales; el rango de fechas no modifica ese reporte.
4. En los informes con botón **Exportar a Excel (CSV)**, selecciona el botón para descargar los datos mostrados.

**Consideraciones:** las ventas anuladas no suman en el rendimiento del barbero. Las comisiones se calculan con el porcentaje vigente al momento de cada venta. El CSV es el formato de exportación verificado; no se encontró exportación de reportes a PDF.

**Captura por insertar:** 14.1, pestañas de reportes; 14.2, filtro y exportación CSV; 14.3, vista «Mi rendimiento».

## 15. Problemas frecuentes

| Problema | Posible causa | Solución |
|---|---|---|
| No puedo iniciar sesión | Correo o contraseña incorrectos; cuenta desactivada | Revisa el correo. Si olvidaste la contraseña, pide al administrador que la restablezca. |
| No puedo acceder a una opción | El rol no tiene permiso | Consulta la matriz del capítulo 3; solicita al administrador el rol adecuado. |
| No puedo crear o modificar datos | Suscripción sin acceso operativo | Revisa **Suscripción** y el aviso recibido; el administrador puede enviar la referencia del pago para revisión. |
| No aparece un servicio al reservar | Servicio inactivo o sin barbero activo con horario asignado | Revisa estado del servicio, asignación de servicios y horario del barbero. |
| No hay horarios disponibles | El profesional no trabaja ese día, el horario ya pasó o está ocupado | Prueba otra fecha o barbero; confirma que el horario semanal esté configurado. |
| El horario elegido dejó de estar disponible | Otra persona reservó o creó una cita primero | Actualiza y selecciona otra hora. |
| No puedo cobrar | No hay caja abierta | En **Caja**, abre la caja y vuelve al POS. |
| El POS rechaza una venta | Cambió el precio, stock o estado de caja/cita | Lee el error, actualiza el carrito y vuelve a comprobar los datos antes de cobrar. |
| No sé si una venta se guardó | Se perdió la respuesta del servidor | Revisa **Ventas** antes de iniciar otro cobro. |
| No puedo enviar otra solicitud de pago | Hay una solicitud pendiente | Espera la revisión del Superadmin. |
| No puedo reutilizar un enlace de reserva | Se cambió el slug o las reservas se desactivaron | Pide el enlace actual a la barbería; el administrador revisa **Reserva en línea**. |
| El CSV no se descarga | No hay filas para exportar o el navegador bloqueó la descarga | Comprueba los filtros y permite descargas para el sitio. |

## 16. Buenas prácticas

- Usa cuentas individuales y asigna el rol mínimo necesario.
- No compartas contraseñas por mensajes inseguros; cambia la contraseña inicial al recibirla.
- Verifica nombre, teléfono y servicios antes de guardar una cita o un cliente.
- Mantén servicios y horarios actualizados; los cambios de horario no reprograman citas existentes.
- Registra movimientos de caja con montos y conceptos claros; cuenta el efectivo antes del cierre.
- Revisa ventas antes de repetir un cobro tras un error de conexión.
- Mantén inventario mediante movimientos de stock, no editando el producto para corregir existencias.
- Comparte el enlace público vigente y avisa a los clientes si cambia el nombre del enlace.
- Cierra sesión en equipos compartidos.

## 17. Glosario

| Término | Significado |
|---|---|
| Barbería | Establecimiento registrado en Barber POS. |
| Administrador | Usuario que gestiona los módulos de su barbería. |
| Cajero | Usuario que opera cobros, caja y tareas de atención permitidas. |
| Barbero | Profesional que consulta su agenda y rendimiento. |
| Superadmin | Administrador global de Barber POS. |
| Slug | Nombre único que forma parte del enlace público de reservas. |
| Reserva pendiente | Solicitud pública que aún debe confirmar la barbería. |
| Cola de espera | Lista de clientes atendidos sin cita programada. |
| Caja | Registro de base, efectivo, ingresos, egresos y cierre. |
| Stock mínimo | Umbral que determina si un producto se marca como poco stock. |
| Periodo de gracia | Tres días después del vencimiento de la suscripción. |
| CSV | Archivo de texto tabular que puede abrirse en Excel u hojas de cálculo. |

## 18. Soporte técnico

No se encontró un correo, teléfono ni formulario oficial de soporte de Barber POS en el proyecto. No se debe usar el teléfono de la barbería como si fuera soporte de la plataforma.

Al reportar un problema, incluye:

- Nombre de la barbería y rol de la cuenta afectada.
- Módulo y acción que estabas realizando.
- Fecha y hora aproximadas.
- Mensaje de error completo y pasos para reproducirlo.
- Si ocurre en un solo dispositivo o en varios.

No incluyas contraseñas, tokens de sesión ni datos personales de clientes en el reporte. **Antes de publicar una versión final, el responsable del producto debe completar el canal oficial de soporte.**
