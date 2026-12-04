import { useState } from 'react';
import { Alert, App, Button, Form, Input, InputNumber, Modal, Select } from 'antd';
import { usersApi } from '../../api/users.api';
import { getErrorMessage, toFormFieldErrors } from '../../utils/errors';
import { passwordRules } from '../../utils/passwordRules';
import { ROLES, ROLE_LABELS } from '../../utils/roles';

const roleOption = (role) => ({ value: role, label: ROLE_LABELS[role] });
const CREATE_ROLES = [ROLES.ADMIN, ROLES.CASHIER, ROLES.BARBER].map(roleOption);
const EDIT_ROLES = [ROLES.ADMIN, ROLES.CASHIER].map(roleOption);

const ROLE_HINTS = {
  [ROLES.ADMIN]: 'El administrador puede ver y hacer todo, incluidos reportes, usuarios y la anulación de ventas.',
  [ROLES.CASHIER]:
    'El cajero cobra, abre y cierra la caja y gestiona clientes, agenda y cola. No ve costos ni comisiones.',
  [ROLES.BARBER]:
    'Se creará también su ficha de barbero. La comisión, los servicios y el horario se completan en Barberos.',
};

function UserForm({ user, isSelf, onCancel, onSaved }) {
  const { message } = App.useApp();
  const [form] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const isEdit = Boolean(user);
  const role = Form.useWatch('role', form);

  // El rol de barbero no se asigna ni se quita desde aquí (el servidor lo rechazaría).
  const roleLocked = isEdit && (isSelf || user.role === ROLES.BARBER);
  const roleOptions = isEdit && user.role === ROLES.BARBER ? [roleOption(ROLES.BARBER)] : isEdit ? EDIT_ROLES : CREATE_ROLES;

  const handleFinish = async (values) => {
    const next = {
      name: values.name.trim(),
      email: values.email.trim().toLowerCase(),
      role: values.role,
    };

    setSubmitting(true);
    setError(null);

    try {
      if (isEdit) {
        // Solo se envía lo que cambió.
        const changes = {};
        if (next.name !== user.name) changes.name = next.name;
        if (next.email !== user.email) changes.email = next.email;
        if (next.role !== user.role) changes.role = next.role;

        if (Object.keys(changes).length === 0) {
          onCancel(); // nada que guardar
          return;
        }
        await usersApi.update(user.id, changes);
        message.success('Usuario actualizado');
      } else {
        const payload = { ...next, password: values.password };
        if (next.role === ROLES.BARBER) payload.commissionPercent = values.commissionPercent;
        await usersApi.create(payload);
        message.success('Usuario creado');
      }
      onSaved();
    } catch (err) {
      const fieldErrors = toFormFieldErrors(err);
      if (fieldErrors.length > 0) form.setFields(fieldErrors);
      // Un correo repetido llega como 409 ("Ese correo ya está registrado").
      setError(getErrorMessage(err, 'No se pudo guardar el usuario'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      initialValues={{
        name: user?.name,
        email: user?.email,
        role: user?.role ?? ROLES.CASHIER,
        commissionPercent: 50,
      }}
      onFinish={handleFinish}
    >
      {error && <Alert type="error" showIcon title={error} className="mb-4" />}

      <Form.Item
        name="name"
        label="Nombre"
        rules={[
          { required: true, whitespace: true, message: 'Ingresa el nombre' },
          { min: 2, message: 'Mínimo 2 caracteres' },
          { max: 120, message: 'Máximo 120 caracteres' },
        ]}
      >
        <Input placeholder="Nombre de la persona" autoComplete="off" />
      </Form.Item>

      <Form.Item
        name="email"
        label="Correo (con el que inicia sesión)"
        rules={[
          { required: true, whitespace: true, message: 'Ingresa el correo' },
          { type: 'email', message: 'Correo inválido' },
          { max: 150, message: 'Máximo 150 caracteres' },
        ]}
      >
        <Input placeholder="persona@ejemplo.com" autoComplete="off" />
      </Form.Item>

      <Form.Item
        name="role"
        label="Rol"
        extra={
          isSelf
            ? 'No puedes cambiar tu propio rol.'
            : isEdit && user.role === ROLES.BARBER
              ? 'El rol de barbero no se puede cambiar: crea un usuario nuevo con otro rol.'
              : undefined
        }
      >
        <Select disabled={roleLocked} options={roleOptions} />
      </Form.Item>

      {!isEdit && role && <Alert type="info" showIcon className="mb-4" title={ROLE_HINTS[role]} />}

      {!isEdit && (
        <Form.Item
          name="password"
          label="Contraseña inicial"
          extra="La persona podrá cambiarla desde el menú de su usuario."
          rules={passwordRules}
        >
          <Input.Password placeholder="Mínimo 8 caracteres, con letras y números" autoComplete="new-password" />
        </Form.Item>
      )}

      {!isEdit && role === ROLES.BARBER && (
        <Form.Item
          name="commissionPercent"
          label="Comisión"
          extra="Sobre el valor de sus servicios, después del descuento."
          rules={[{ required: true, message: 'Ingresa la comisión (puede ser 0)' }]}
        >
          <InputNumber min={0} max={100} precision={2} step={5} suffix="%" style={{ width: '100%' }} />
        </Form.Item>
      )}

      <div className="flex justify-end gap-2">
        <Button onClick={onCancel} disabled={submitting}>
          Cancelar
        </Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          {isEdit ? 'Guardar cambios' : 'Crear usuario'}
        </Button>
      </div>
    </Form>
  );
}

// user = null -> crear. user = {...} -> editar. El formulario nace limpio cada vez que se abre.
export default function UserFormModal({ open, user, isSelf, onCancel, onSaved }) {
  return (
    <Modal
      title={user ? 'Editar usuario' : 'Nuevo usuario'}
      open={open}
      footer={null}
      destroyOnHidden
      maskClosable={false}
      onCancel={onCancel}
    >
      {open && <UserForm user={user} isSelf={isSelf} onCancel={onCancel} onSaved={onSaved} />}
    </Modal>
  );
}