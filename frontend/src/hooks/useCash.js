import { useContext } from 'react';
import { CashContext } from '../context/cash-context';

export function useCash() {
  const context = useContext(CashContext);
  if (!context) throw new Error('useCash debe usarse dentro de <CashProvider>');
  return context;
}