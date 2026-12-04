import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { CartContext } from './cart-context';
import { useAuth } from '../hooks/useAuth';
import { cartTotals, getCartIssues } from '../utils/cart';
import { cartReducer, loadCartDraft, saveCartDraft } from '../utils/cartStore';
import { uuid } from '../utils/uuid';

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [state, dispatch] = useReducer(cartReducer, user.id, loadCartDraft);

  // El borrador se guarda en cada cambio: si se recarga la página o se cae la red, no se pierde.
  useEffect(() => {
    saveCartDraft(user.id, state);
  }, [state, user.id]);

  // Para leer el estado más reciente dentro de callbacks estables.
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  });

  const addService = useCallback(
    (service, barberId) => dispatch({ type: 'ADD_SERVICE', key: uuid(), service, barberId: barberId ?? null }),
    []
  );
  const addProduct = useCallback((product) => dispatch({ type: 'ADD_PRODUCT', key: uuid(), product }), []);
  const setQuantity = useCallback((key, quantity) => dispatch({ type: 'SET_QTY', key, quantity }), []);
  const setLineBarber = useCallback((key, barberId) => dispatch({ type: 'SET_LINE_BARBER', key, barberId }), []);
  const removeLine = useCallback((key) => dispatch({ type: 'REMOVE_LINE', key }), []);
  const replaceLines = useCallback((lines) => dispatch({ type: 'REPLACE_LINES', lines }), []);
  const setClient = useCallback((client) => dispatch({ type: 'SET_CLIENT', client: client ?? null }), []);
  const loadSource = useCallback(
    ({ lines, client, source }) => dispatch({ type: 'LOAD_SOURCE', lines, client, source }),
    []
  );
  const detachSource = useCallback(() => dispatch({ type: 'DETACH_SOURCE' }), []);
  const setDiscount = useCallback((value) => dispatch({ type: 'SET_DISCOUNT', value: value ?? 0 }), []);
  const setTip = useCallback((value) => dispatch({ type: 'SET_TIP', value: value ?? 0 }), []);
  const setTipBarber = useCallback((barberId) => dispatch({ type: 'SET_TIP_BARBER', barberId }), []);
  const clear = useCallback(() => dispatch({ type: 'CLEAR' }), []);

  /**
   * Llave de idempotencia ligada al CONTENIDO exacto de la venta (`fingerprint`).
   * - Mismo contenido (un reintento) -> la misma llave: el servidor devuelve la venta original
   *   si ya se había guardado, en lugar de cobrar dos veces.
   * - Contenido distinto -> llave nueva. Reusar una llave con otro contenido haría que el
   *   servidor devolviera una venta distinta a la que el cajero cree estar cobrando.
   */
  const getAttemptKey = useCallback((fingerprint) => {
    const current = stateRef.current.attempt;
    if (current && current.fingerprint === fingerprint) return current.key;

    const key = uuid();
    dispatch({ type: 'SET_ATTEMPT', attempt: { key, fingerprint } });
    return key;
  }, []);

  const totals = useMemo(() => cartTotals(state), [state]);
  const issues = useMemo(() => getCartIssues(state), [state]);

  const value = useMemo(
    () => ({
      ...state,
      totals,
      issues,
      addService,
      addProduct,
      setQuantity,
      setLineBarber,
      removeLine,
      replaceLines,
      setClient,
      loadSource,
      detachSource,
      setDiscount,
      setTip,
      setTipBarber,
      getAttemptKey,
      clear,
    }),
    [
      state,
      totals,
      issues,
      addService,
      addProduct,
      setQuantity,
      setLineBarber,
      removeLine,
      replaceLines,
      setClient,
      loadSource,
      detachSource,
      setDiscount,
      setTip,
      setTipBarber,
      getAttemptKey,
      clear,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}