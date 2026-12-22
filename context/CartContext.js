import { createContext, useContext, useReducer, useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '@clerk/nextjs';
import { priceOrder } from '../lib/pricing';
import { trackAddToCart } from '../lib/analyticsClient';
const CartContext = createContext();

const moneyNumber = (value) => {
  const amount = Number.parseFloat(String(value ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(amount) ? amount : 0;
};

const effectiveProductPrice = (product) => {
  const regular = moneyNumber(product?.price);
  const sale = moneyNumber(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular ? sale : regular;
};

// Ensures every cart item has shipping_charges and cod_available fields
const normalizeItem = (item) => ({
  ...item,
  id: item.id || item.productId,
  slug: item.slug || null,
  // null = use tier, 0 = admin free. Don't collapse null → 0.
  shipping_charges: item.shipping_charges === 0
    ? 0
    : (item.shipping_charges != null ? parseFloat(item.shipping_charges) : null),
  cod_available: !!item.cod_available,
});

const cartReducer = (state, action) => {
  switch (action.type) {
    case 'ADD_TO_CART':
      const existingItem = state.items.find(item => item.id === action.payload.id);
      if (existingItem) {
        return {
          ...state,
          items: state.items.map(item =>
            item.id === action.payload.id
              ? {
                ...item,
                quantity: Math.min(item.quantity + action.payload.quantity, 99),
                // Update shipping/cod in case product data changed
                shipping_charges: action.payload.shipping_charges === 0
                  ? 0
                  : (action.payload.shipping_charges != null ? parseFloat(action.payload.shipping_charges) : null),
                cod_available: !!action.payload.cod_available,
              }
              : item
          )
        };
      }
      return {
        ...state,
        items: [...state.items, normalizeItem(action.payload)]
      };

    case 'UPDATE_QUANTITY':
      return {
        ...state,
        items: state.items.map(item =>
          item.id === action.payload.id
            ? { ...item, quantity: Math.max(1, Math.min(99, action.payload.quantity)) }
            : item
        ).filter(item => item.quantity > 0)
      };

    case 'REMOVE_FROM_CART':
      return {
        ...state,
        items: state.items.filter(item => item.id !== action.payload.id)
      };

    case 'CLEAR_CART':
      return {
        ...state,
        items: []
      };

    case 'LOAD_CART': {
      const loaded = (action.payload || []).map(normalizeItem);
      if (!action.keepAdded) return { ...state, items: loaded };
      // Pieces added while the saved bag was still loading: add them to it
      // instead of letting the saved bag wipe them out.
      const merged = [...loaded];
      state.items.forEach((added) => {
        const at = merged.findIndex((item) => item.id === added.id);
        if (at === -1) merged.push(added);
        else merged[at] = { ...merged[at], quantity: Math.min(merged[at].quantity + added.quantity, 99) };
      });
      return { ...state, items: merged };
    }

    // Refresh prices/shipping from fresh API data without triggering a "user mutation"
    case 'REFRESH_ITEMS':
      return {
        ...state,
        items: state.items.map((item) => {
          const fresh = (action.payload || []).find(
            (p) => (p._id || p.id) === item.id
          );
          if (!fresh) return item;
          const freshPrice = effectiveProductPrice(fresh) || item.price;
          return {
            ...item,
            price: freshPrice,
            shipping_charges:
              fresh.shipping_charges === 0
                ? 0
                : fresh.shipping_charges != null
                  ? parseFloat(fresh.shipping_charges)
                  : null,
            cod_available: !!fresh.cod_available,
          };
        }),
      };

    default:
      return state;
  }
};

export const CartProvider = ({ children }) => {
  const [state, dispatch] = useReducer(cartReducer, { items: [] });
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [isHydrated, setIsHydrated] = useState(false);
  const hydratedOnceRef = useRef(false);
  const { isSignedIn, userId, isLoaded } = useAuth();
  
  // Use ref to track latest state for backend sync
  const stateRef = useRef(state);
  const syncTimeoutRef = useRef(null);
  const isSyncingRef = useRef(false);
  const pendingSyncRef = useRef(null);

  // Keep ref in sync with state
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  // Debounced backend sync. If a second mutation happens while a request is in
  // flight, keep the newest snapshot and send it immediately afterwards instead
  // of silently dropping that cart change.
  const syncToBackend = useCallback(async function syncItems(items) {
    if (!isSignedIn) return;
    if (isSyncingRef.current) {
      pendingSyncRef.current = items;
      return;
    }

    isSyncingRef.current = true;
    try {
      await fetch('/api/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items }),
      });
    } catch (error) {
      console.error('Error syncing cart to backend:', error);
    } finally {
      isSyncingRef.current = false;
      const pendingItems = pendingSyncRef.current;
      pendingSyncRef.current = null;
      if (pendingItems) syncItems(pendingItems);
    }
  }, [isSignedIn]);

  // Debounced sync - prevents rapid fire requests
  const debouncedSync = useCallback(() => {
    if (syncTimeoutRef.current) {
      clearTimeout(syncTimeoutRef.current);
    }
    
    syncTimeoutRef.current = setTimeout(() => {
      syncToBackend(stateRef.current.items);
    }, 500);
  }, [syncToBackend]);

  // HYDRATION: load the saved cart and refresh product-controlled fields before
  // exposing it to cart/checkout. The previous fixed 100ms delay could run before
  // the saved cart request completed, leaving an old admin-set price in the cart.
  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;

    const refreshItemsFromAPI = async (items) => {
      const normalizedItems = (items || []).map(normalizeItem);
      if (normalizedItems.length === 0) return normalizedItems;

      const ids = [...new Set(normalizedItems.map((item) => item.id).filter(Boolean))];
      if (ids.length === 0) return normalizedItems;

      try {
        const responses = await Promise.all(
          ids.map((id) =>
            fetch(`/api/products?id=${encodeURIComponent(id)}`)
              .then(async (response) => {
                if (response.status === 404) return { id, unavailable: true };
                if (!response.ok) return { id, unavailable: false, data: null };
                const payload = await response.json();
                return { id, unavailable: false, data: payload?.success ? payload.data : null };
              })
              .catch(() => ({ id, unavailable: false, data: null }))
          )
        );
        const unavailableIds = new Set(
          responses.filter((result) => result.unavailable).map((result) => result.id)
        );
        const freshProducts = responses.map((result) => result.data).filter(Boolean);

        return normalizedItems
          .filter((item) => !unavailableIds.has(item.id))
          .map((item) => {
            const fresh = freshProducts.find((product) => (product._id || product.id) === item.id);
            if (!fresh) return item;
            const freshPrice = effectiveProductPrice(fresh);
            return {
              ...item,
              slug: fresh.slug || item.slug || null,
              name: fresh.name || item.name,
              price: Number.isFinite(freshPrice) && freshPrice > 0 ? freshPrice : item.price,
              image: fresh.images?.[0] || fresh.image || item.image,
              shipping_charges: fresh.shipping_charges === 0
                ? 0
                : (fresh.shipping_charges != null ? parseFloat(fresh.shipping_charges) : null),
              cod_available: !!fresh.cod_available,
            };
          });
      } catch (error) {
        console.error('Error refreshing cart items:', error);
        return normalizedItems;
      }
    };

    const loadCart = async () => {
      let loadedItems = [];

      try {
        if (isSignedIn && userId) {
          const guestCart = localStorage.getItem('guestCart');
          let guestCartItems = [];
          try {
            guestCartItems = guestCart ? JSON.parse(guestCart) : [];
          } catch {
            localStorage.removeItem('guestCart');
          }

          if (guestCartItems.length > 0) {
            const response = await fetch('/api/cart/merge', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ items: guestCartItems }),
            });
            if (response.ok) {
              const data = await response.json();
              loadedItems = data.items || [];
              localStorage.removeItem('guestCart');
            }
          } else {
            const response = await fetch('/api/cart');
            if (response.ok) {
              const data = await response.json();
              loadedItems = data.items || [];
            }
          }
        } else {
          const savedCart = localStorage.getItem('guestCart');
          if (savedCart) {
            try {
              loadedItems = JSON.parse(savedCart) || [];
            } catch {
              localStorage.removeItem('guestCart');
            }
          }
        }

        const refreshedItems = await refreshItemsFromAPI(loadedItems);
        if (cancelled) return;
        dispatch({ type: 'LOAD_CART', payload: refreshedItems, keepAdded: !hydratedOnceRef.current });
        hydratedOnceRef.current = true;

        // Persist refreshed product-controlled fields for signed-in users so the
        // next session also starts with current prices/shipping.
        if (isSignedIn && refreshedItems.length > 0) {
          syncToBackend(refreshedItems);
        }
      } catch (error) {
        console.error('Error loading cart:', error);
      } finally {
        if (!cancelled) setIsHydrated(true);
      }
    };

    loadCart();
    return () => { cancelled = true; };
  }, [isLoaded, isSignedIn, userId, syncToBackend]);

  // Load coupon from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedCoupon = localStorage.getItem('appliedCoupon');
      if (savedCoupon) {
        try {
          setAppliedCoupon(JSON.parse(savedCoupon));
        } catch (error) {
          console.error('Error loading coupon from localStorage:', error);
        }
      }
    }
  }, []);

  // Persist only after hydration. This also fixes the empty-cart edge case where
  // the first item added after hydration was previously mistaken for LOAD_CART
  // and skipped, so it disappeared on refresh.
  useEffect(() => {
    if (!isHydrated) return;

    if (isSignedIn) {
      debouncedSync();
    } else if (typeof window !== 'undefined') {
      localStorage.setItem('guestCart', JSON.stringify(state.items));
    }
  }, [state.items, isSignedIn, isHydrated, debouncedSync]);

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (syncTimeoutRef.current) {
        clearTimeout(syncTimeoutRef.current);
      }
    };
  }, []);

  const addToCart = useCallback((product, quantity = 1) => {
    // Only honor a sale price when it is a positive amount below the regular
    // price. This protects old catalogue records from becoming the cart price.
    const numericPrice = effectiveProductPrice(product);

    const cartItem = {
      id: product._id || product.id,
      slug: product.slug || null,
      name: product.name || product.title,
      price: numericPrice,
      image: product.image || product.imageUrl,
      quantity,
      // null = use tier, 0 = admin free. Don't collapse null → 0.
      shipping_charges: product.shipping_charges === 0
        ? 0
        : (product.shipping_charges != null ? parseFloat(product.shipping_charges) : null),
      cod_available: !!product.cod_available,
    };
    
    dispatch({ type: 'ADD_TO_CART', payload: cartItem });

    // First-party analytics — fire and forget, never blocks the cart.
    trackAddToCart({
      productId: cartItem.id,
      productSlug: cartItem.slug,
      productName: cartItem.name,
      price: cartItem.price,
      quantity: cartItem.quantity,
    });
  }, []);

  const updateQuantity = useCallback((id, quantity) => {
    dispatch({ type: 'UPDATE_QUANTITY', payload: { id, quantity } });
  }, []);

  const removeFromCart = useCallback((id) => {
    dispatch({ type: 'REMOVE_FROM_CART', payload: { id } });
  }, []);

  const clearCart = useCallback(() => {
    dispatch({ type: 'CLEAR_CART' });
    removeCoupon();
    // FIX: Also clear localStorage immediately on cart clear
    if (typeof window !== 'undefined') {
      localStorage.removeItem('guestCart');
    }
  }, []);

  const applyCoupon = useCallback((couponData) => {
    setAppliedCoupon(couponData);
    if (typeof window !== 'undefined') {
      localStorage.setItem('appliedCoupon', JSON.stringify(couponData));
    }
  }, []);

  const removeCoupon = useCallback(() => {
    setAppliedCoupon(null);
    if (typeof window !== 'undefined') {
      localStorage.removeItem('appliedCoupon');
    }
  }, []);

  // These helpers are called while rendering, so they read `state` directly.
  // They used to read stateRef, which is only updated in an effect *after*
  // render, so a page that rendered right after the bag loaded from storage
  // (a refresh on /checkout) showed a ₹0 subtotal and stayed that way.
  const getCartTotal = useCallback(() => {
    return state.items.reduce((total, item) => {
      const price = parseFloat(String(item.price).replace(/[^\d.]/g, '')) || 0;
      return total + (price * item.quantity);
    }, 0);
  }, [state.items]);

  // Subtotal, delivery, coupon discount and total from lib/pricing.js — the
  // same function the order APIs use, so the bag, checkout and Razorpay agree.
  const getOrderSummary = useCallback(
    () => priceOrder(state.items, appliedCoupon),
    [state.items, appliedCoupon]
  );

  const getShippingTotal = useCallback(() => getOrderSummary().shipping, [getOrderSummary]);

  const allItemsSupportCOD = useCallback(() => {
    if (state.items.length === 0) return false;
    return state.items.every(item => item.cod_available === true);
  }, [state.items]);

  const getCartCount = useCallback(() => {
    return state.items.reduce((count, item) => count + item.quantity, 0);
  }, [state.items]);

  const value = {
    items: state.items,
    appliedCoupon,
    isHydrated,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    getCartTotal,
    getShippingTotal,
    getOrderSummary,
    allItemsSupportCOD,
    getCartCount,
    applyCoupon,
    removeCoupon,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
