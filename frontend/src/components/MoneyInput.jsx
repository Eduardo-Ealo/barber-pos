import { InputNumber } from 'antd';

// Muestra 1234567 como 1.234.567 (separador de miles colombiano).
const formatter = (value) =>
  value === undefined || value === null || value === ''
    ? ''
    : `${value}`.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

const parser = (value) => (value ? value.replace(/\./g, '') : '');

/**
 * Campo de pesos ENTEROS para formularios de antd (el valor es un número o null).
 * Máximo 99.999.999, igual que el backend.
 */
export default function MoneyInput({ min = 0, max = 99999999, ...props }) {
  return (
    <InputNumber
      prefix="$"
      min={min}
      max={max}
      precision={0}
      step={1000}
      controls={false}
      formatter={formatter}
      parser={parser}
      style={{ width: '100%' }}
      {...props}
    />
  );
}