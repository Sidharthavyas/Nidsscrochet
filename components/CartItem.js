import { useCart } from '@/context/CartContext';
import { Minus, Plus, Trash2 } from 'lucide-react';
import Image from 'next/image';
import Link from 'next/link';
import styles from '../styles/Cart.module.css';

const CartItem = ({ item }) => {
  const { updateQuantity, removeFromCart } = useCart();

  const handleQuantityChange = (newQuantity) => {
    if (newQuantity > 0) updateQuantity(item.id, newQuantity);
    else removeFromCart(item.id);
  };

  const safePrice = parseFloat(String(item.price).replace(/[^\d.]/g, '')) || 0;
  const subtotal = safePrice * item.quantity;

  return (
    <article className={styles.cartItem}>
      <Link href={`/product/${item.slug || item.id}`} className={styles.itemImageWrap} aria-label={`View ${item.name}`}>
        <Image
          src={item.image || '/rose.webp'}
          alt={item.name}
          fill
          sizes="(max-width: 560px) 88px, 112px"
        />
      </Link>

      <div className={styles.itemInfo}>
        <span className={styles.itemEyebrow}>Handmade piece</span>
        <Link href={`/product/${item.slug || item.id}`} className={styles.itemName}>{item.name}</Link>
        <p className={styles.itemPrice}>₹{safePrice.toFixed(2)} each</p>
      </div>

      <div className={styles.qtyControls} aria-label={`Quantity for ${item.name}`}>
        <button type="button" onClick={() => handleQuantityChange(item.quantity - 1)} className={styles.qtyBtn} aria-label="Decrease quantity">
          <Minus size={14} />
        </button>
        <span className={styles.qtyValue}>{item.quantity}</span>
        <button type="button" onClick={() => handleQuantityChange(item.quantity + 1)} className={styles.qtyBtn} aria-label="Increase quantity">
          <Plus size={14} />
        </button>
      </div>

      <div className={styles.itemSubtotal}>
        <span>Item total</span>
        <strong>₹{subtotal.toFixed(2)}</strong>
      </div>

      <button type="button" onClick={() => removeFromCart(item.id)} className={styles.removeBtn} aria-label={`Remove ${item.name}`}>
        <Trash2 size={16} />
      </button>
    </article>
  );
};

export default CartItem;