import { MAX_PRODUCT_QTY, MAX_SERVICE_QTY } from './cart';

export const EMPTY_CART = {
  lines: [], // { key, type: 'service'|'product', refId, name, unitPrice, quantity, barberId?, maxStock? }
  client: null, // { id, name, phone }
  source: null, // { type: 'appointment'|'walkin', id, label, barber, clientLocked }
  discount: 0,
  tip: 0,
  tipBarberId: undefined,
  attempt: null, // { key, fingerprint }: ver CartProvider
};

// El borrador es POR USUARIO y por pestaña (sessionStorage): otro usuario nunca ve el carrito
// de alguien más, y al cerrar la pestaña no queda un carrito viejo al día siguiente.
const storageKey = (userId) => `barber_pos_cart_${userId}`;

export const clearCartDraft = (userId) => {
  try {
    sessionStorage.removeItem(storageKey(userId));
  } catch {
    /* sin almacenamiento disponible */
  }
};

export const saveCartDraft = (userId, state) => {
  try {
    sessionStorage.setItem(storageKey(userId), JSON.stringify(state));
  } catch {
    /* sin almacenamiento disponible: el carrito vive solo en memoria */
  }
};

export const loadCartDraft = (userId) => {
  try {
    const raw = sessionStorage.getItem(storageKey(userId));
    if (!raw) return EMPTY_CART;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.lines)) return EMPTY_CART;
    return { ...EMPTY_CART, ...parsed };
  } catch {
    return EMPTY_CART;
  }
};

// Reducer PURO: las llaves únicas de las líneas se generan fuera (en la acción), nunca aquí.
export const cartReducer = (state, action) => {
  switch (action.type) {
    case 'ADD_SERVICE': {
      const { key, service, barberId = null } = action;
      const existing = state.lines.find(
        (line) =>
          line.type === 'service' && line.refId === service.id && (line.barberId ?? null) === barberId
      );
      if (existing) {
        return {
          ...state,
          lines: state.lines.map((line) =>
            line === existing
              ? { ...line, quantity: Math.min(line.quantity + 1, MAX_SERVICE_QTY) }
              : line
          ),
        };
      }
      return {
        ...state,
        lines: [
          ...state.lines,
          {
            key,
            type: 'service',
            refId: service.id,
            name: service.name,
            unitPrice: service.price,
            quantity: 1,
            barberId,
          },
        ],
      };
    }

    case 'ADD_PRODUCT': {
      const { key, product } = action;
      const existing = state.lines.find((line) => line.type === 'product' && line.refId === product.id);
      if (existing) {
        return {
          ...state,
          lines: state.lines.map((line) =>
            line === existing
              ? { ...line, quantity: Math.min(line.quantity + 1, product.stock, MAX_PRODUCT_QTY) }
              : line
          ),
        };
      }
      return {
        ...state,
        lines: [
          ...state.lines,
          {
            key,
            type: 'product',
            refId: product.id,
            name: product.name,
            unitPrice: product.price,
            quantity: 1,
            maxStock: product.stock,
          },
        ],
      };
    }

    case 'SET_QTY':
      return {
        ...state,
        lines: state.lines.map((line) =>
          line.key === action.key ? { ...line, quantity: action.quantity } : line
        ),
      };

    case 'SET_LINE_BARBER':
      return {
        ...state,
        lines: state.lines.map((line) =>
          line.key === action.key ? { ...line, barberId: action.barberId ?? null } : line
        ),
      };

    case 'REMOVE_LINE':
      return { ...state, lines: state.lines.filter((line) => line.key !== action.key) };

    case 'REPLACE_LINES':
      return { ...state, lines: action.lines };

    case 'SET_CLIENT':
      return { ...state, client: action.client };

    // Cargar una cita o un cliente de la cola REEMPLAZA toda la venta.
    case 'LOAD_SOURCE':
      return { ...EMPTY_CART, lines: action.lines, client: action.client, source: action.source };

    case 'DETACH_SOURCE':
      return { ...state, source: null };

    case 'SET_DISCOUNT':
      return { ...state, discount: action.value };

    case 'SET_TIP':
      return { ...state, tip: action.value };

    case 'SET_TIP_BARBER':
      return { ...state, tipBarberId: action.barberId };

    case 'SET_ATTEMPT':
      return { ...state, attempt: action.attempt };

    case 'CLEAR':
      return EMPTY_CART;

    default:
      return state;
  }
};