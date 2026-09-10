import mongoose from 'mongoose';

const CartItemSchema = new mongoose.Schema({
  productId: { type: String, required: true, maxlength: 64 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  price: { type: Number, required: true, min: 0, max: 10_000_000 },
  image: { type: String, required: true, maxlength: 2048 },
  quantity: { type: Number, required: true, min: 1, max: 99, default: 1 },
  // null = use the normal order-value shipping tier; 0 = explicitly free.
  shipping_charges: { type: Number, default: null, min: 0, max: 1_000_000 },
  cod_available: { type: Boolean, default: false },
}, { _id: false });

const CartSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true, index: true, maxlength: 128 },
  items: {
    type: [CartItemSchema],
    default: [],
    validate: {
      validator: (items) => Array.isArray(items) && items.length <= 100,
      message: 'Cart cannot contain more than 100 line items',
    },
  },
}, { timestamps: true });

CartSchema.methods.mergeItems = function mergeItems(newItems) {
  const itemMap = new Map();

  this.items.forEach((item) => {
    itemMap.set(item.productId, {
      productId: item.productId,
      name: item.name,
      price: item.price,
      image: item.image,
      quantity: item.quantity,
      shipping_charges: item.shipping_charges,
      cod_available: item.cod_available,
    });
  });

  newItems.forEach((item) => {
    const existing = itemMap.get(item.productId);
    if (existing) {
      existing.quantity = Math.min(existing.quantity + item.quantity, 99);
      existing.price = item.price;
      existing.name = item.name;
      existing.image = item.image;
      existing.shipping_charges = item.shipping_charges;
      existing.cod_available = item.cod_available;
    } else if (itemMap.size < 100) {
      itemMap.set(item.productId, {
        productId: item.productId,
        name: item.name,
        price: item.price,
        image: item.image,
        quantity: Math.min(item.quantity, 99),
        shipping_charges: item.shipping_charges,
        cod_available: item.cod_available,
      });
    }
  });

  this.items = Array.from(itemMap.values()).slice(0, 100);
  return this;
};

export default mongoose.models.Cart || mongoose.model('Cart', CartSchema);
