      import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import ProtectedRoute from '../../components/ProtectedRoute';
import AnalyticsOverview from '../../components/admin/AnalyticsOverview';
import OrderShipmentPanel from '../../components/admin/OrderShipmentPanel';
import CommissionPlacesPanel from '../../components/admin/CommissionPlacesPanel';
import TestimonialsPanel from '../../components/admin/TestimonialsPanel';
import {
  ALLOWED_FULFILLMENT_TRANSITIONS,
  canEditPaymentStatus,
  FULFILLMENT_LABELS,
  FULFILLMENT_STATUSES,
  fulfillmentTone,
  getPaymentBadge,
  resolveFulfillmentStatus,
} from '../../lib/orderStatus';
import styles from '../../styles/Admin.module.css';
import imageCompression from 'browser-image-compression';

// One chip per stage the dropdown can actually set, so filtering and updating
// speak the same language.
const ORDER_FILTERS = [
  { key: 'all', label: 'All orders' },
  ...FULFILLMENT_STATUSES.map((status) => ({ key: status, label: FULFILLMENT_LABELS[status] })),
  { key: 'guest', label: 'Guest orders' },
];

import {
  BarChart3,
  BadgePercent,
  Boxes,
  CalendarDays,
  Check,
  CircleDollarSign,
  CreditCard,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FolderTree,
  ImageIcon,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  MessageSquareHeart,
  PackageCheck,
  PackageOpen,
  PackageSearch,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShoppingBag,
  Sparkles,
  Tag,
  TicketPercent,
  Trash2,
  Truck,
  UserRound,
  UsersRound,
  X,
} from 'lucide-react';
import { MAKING_TIME_OPTIONS } from '../../lib/shipping';

const MAX_IMAGES = 6;
// Vercel refuses request bodies over ~4.5 MB before the API route runs, and the
// browser only sees an unparseable 413 when that happens. Keep the whole
// multipart payload comfortably underneath it.
const MAX_UPLOAD_BYTES = 3.8 * 1024 * 1024;
const MAX_SOURCE_IMAGE_BYTES = 25 * 1024 * 1024;
const COMPRESSION_SKIP_BYTES = 350 * 1024;

// browser-image-compression resolves with a *Blob*, not a File. FormData
// ignores a Blob's `name` property and sends it as `filename="blob"`, which
// left the server with an extension-less temp file. Re-wrapping in a real File
// keeps the original name and mime type all the way to Cloudinary.
const toNamedFile = (blob, original) => {
  if (typeof File === 'undefined') return blob;
  if (blob instanceof File && blob.name && blob.name !== 'blob') return blob;
  try {
    return new File([blob], original.name || 'image.jpg', {
      type: blob.type || original.type || 'image/jpeg',
      lastModified: original.lastModified || Date.now(),
    });
  } catch {
    return blob;
  }
};

const compressImage = async (file) => {
  // Small files are already fine; running them through the canvas pipeline can
  // actually make them bigger.
  if (file.size <= COMPRESSION_SKIP_BYTES) return file;

  try {
    const compressed = await imageCompression(file, {
      maxSizeMB: 0.5,
      maxWidthOrHeight: 1200,
      // The site's CSP does not allow scripts from cdn.jsdelivr.net, and the
      // web-worker path tries to `importScripts` the library from there. It
      // fails, logs a CSP violation, and silently falls back to the main
      // thread anyway — so go straight to the main thread.
      useWebWorker: false,
      initialQuality: 0.8,
    });
    const result = toNamedFile(compressed, file);
    return result.size > 0 && result.size < file.size ? result : file;
  } catch (error) {
    console.error('Image compression error:', error);
    return file;
  }
};

// A 413, a 504 or an edge-level error returns HTML, and calling response.json()
// on it throws — which is how a real upload failure used to turn into the
// useless "Error processing request".
const readResponse = async (response) => {
  const raw = await response.text();
  try {
    return JSON.parse(raw);
  } catch {
    if (response.status === 413) {
      return { success: false, message: 'Upload is too large. Use fewer or smaller images and try again.' };
    }
    return {
      success: false,
      message: `Server returned ${response.status} ${response.statusText || ''}`.trim(),
    };
  }
};

const editableMoney = (value) => String(value ?? '')
  .trim()
  .replace(/^₹\s*/, '')
  .replace(/,/g, '')
  .replace(/[^\d.]/g, '');

const formatMoney = (value) => {
  const amount = Number.parseFloat(String(value ?? '').replace(/[^\d.]/g, ''));
  if (!Number.isFinite(amount)) return '—';
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
};

const discountPercent = (price, salePrice) => {
  const regular = Number.parseFloat(String(price ?? '').replace(/[^\d.]/g, ''));
  const sale = Number.parseFloat(String(salePrice ?? '').replace(/[^\d.]/g, ''));
  if (!Number.isFinite(regular) || !Number.isFinite(sale) || regular <= 0 || sale <= 0 || sale >= regular) return 0;
  return Math.round(((regular - sale) / regular) * 100);
};

function AdminDashboard() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [stockDrafts, setStockDrafts] = useState({});
  // Inventory tab: search, stock filter and paging (12 per page).
  const [inventoryQuery, setInventoryQuery] = useState('');
  const [inventoryFilter, setInventoryFilter] = useState('all'); // all | ok | low | out
  const [inventoryPage, setInventoryPage] = useState(1);

  // Banner state
  const [bannerText, setBannerText] = useState('');
  const [bannerActive, setBannerActive] = useState(false);
  const [bannerLoading, setBannerLoading] = useState(false);

  // Orders state
  const [orders, setOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersFilter, setOrdersFilter] = useState('all');
  const [courierOptions, setCourierOptions] = useState([]);

  // Users state
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);

  // Coupons state
  const [coupons, setCoupons] = useState([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [showCouponForm, setShowCouponForm] = useState(false);
  const [couponFormData, setCouponFormData] = useState({
    code: '',
    discountType: 'percentage',
    discountValue: '',
    minOrderValue: '0',
    maxUses: '',
    validUntil: '',
    isActive: true
  });


  const [formData, setFormData] = useState({
    category: '',
    name: '',
    description: '',
    price: '',
    salePrice: '',
    stock: '0',
    featured: false,
    shipping_charges: '',
    madeToOrderDays: '',
    dimensions: '',
    material: '',
    careInstructions: '',
    cod_available: false,
    active: true,
  });

  const [categoryFormData, setCategoryFormData] = useState({
    name: '',
    icon: '',
    order: 0,
  });

  // NEW: Changed to array for multiple images
  const [imageFiles, setImageFiles] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [activeTab, setActiveTab] = useState('analytics');

  // `includeInactive` is honoured only for a valid admin session, so this is the
  // one place that can see deactivated products. Without it a product that gets
  // switched off vanishes from the panel and can never be switched back on.
  const fetchProducts = useCallback(async () => {
    try {
      const response = await fetch('/api/products?includeInactive=true&limit=500', { cache: 'no-store' });
      const data = await response.json();
      if (data.success) {
        setProducts(data.data);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  // No `formData.category` dependency: it used to change this callback's
  // identity on every category pick, which re-ran the mount effect and
  // refetched the whole catalogue each time.
  const fetchCategories = useCallback(async () => {
    try {
      const response = await fetch('/api/categories');
      const data = await response.json();
      if (data.success) {
        setCategories(data.data);
        if (data.data.length > 0) {
          setFormData(prev => (prev.category ? prev : { ...prev, category: data.data[0].name }));
        }
      }
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  }, []);

  const fetchBanner = useCallback(async () => {
    try {
      const response = await fetch('/api/banner');
      const data = await response.json();
      if (data.success && data.data) {
        setBannerText(data.data.text || '');
        setBannerActive(data.data.active || false);
      }
    } catch (error) {
      console.error('Error fetching banner:', error);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    setOrdersLoading(true);
    try {
      const res = await fetch(`/api/orders?status=${ordersFilter}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.success) setOrders(data.data);
    } catch (error) {
      console.error('Error fetching orders:', error);
    } finally {
      setOrdersLoading(false);
    }
  }, [ordersFilter]);

  // Explicit "test order" flag — excluded from revenue everywhere, kept in the
  // ledger, and audit-logged on the server.
  const toggleTestOrder = async (order) => {
    const next = !order.isTest;
    const question = next
      ? `Mark order ${order.orderId} as a TEST order? It will be excluded from revenue and order counts.`
      : `Count order ${order.orderId} as a real order again?`;
    if (!window.confirm(question)) return;
    try {
      const res = await fetch('/api/admin/orders/test-flag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.orderId, isTest: next }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.message || 'Could not update the order');
      setOrders((prev) => prev.map((row) => (row.orderId === order.orderId ? { ...row, isTest: data.data.isTest } : row)));
    } catch (error) {
      window.alert(error.message || 'Could not update the order');
    }
  };

  const fetchUsers = useCallback(async () => {
    setUsersLoading(true);
    try {
      const res = await fetch('/api/users');
      const data = await res.json();
      if (data.success) setUsers(data.data);
    } catch (error) {
      console.error('Error fetching users:', error);
    } finally {
      setUsersLoading(false);
    }
  }, []);

  // Merge a server-returned order back into the list. The server is the source
  // of truth for both the fulfilment status and the legacy status, so we never
  // patch the row optimistically from the dropdown value alone.
  const mergeOrder = useCallback((updated) => {
    if (!updated?._id) return;
    setOrders(prev => prev.map(o => (o._id === updated._id ? { ...o, ...updated } : o)));
  }, []);

  const flash = useCallback((type, text, ms = 2400) => {
    setMessage({ type, text });
    setTimeout(() => setMessage({ type: '', text: '' }), ms);
  }, []);

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      const res = await fetch('/api/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, status: newStatus }),
      });
      const data = await res.json();
      // The previous version only looked at data.success on the happy path, so
      // a rejected transition silently reverted the dropdown with no feedback.
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to update order status');

      mergeOrder(data.data);
      flash('success', '✓ Order status updated!');
    } catch (error) {
      flash('error', error.message || 'Failed to update order status', 4000);
    }
  };

  // Cash-on-delivery only. Online payments stay owned by Razorpay verification.
  const updateOrderPayment = async (orderId, paymentStatus) => {
    try {
      const res = await fetch('/api/orders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, paymentStatus }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.message || 'Failed to update payment status');

      mergeOrder(data.data);
      flash('success', '✓ Payment status updated!');
    } catch (error) {
      flash('error', error.message || 'Failed to update payment status', 4000);
    }
  };

  const handleStockUpdate = async (productId, stockValue) => {
    const stock = Number(stockValue);

    if (!Number.isFinite(stock) || stock < 0) {
      setMessage({ type: 'error', text: 'Stock must be zero or a positive number.' });
      return;
    }

    try {
      const response = await fetch('/api/products/inventory', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id: productId, stock: Math.floor(stock) }),
      });
      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || 'Unable to update stock');
      }

      setProducts(prev => prev.map(product => (
        product._id === productId ? { ...product, stock: data.data.stock } : product
      )));
      setStockDrafts(prev => {
        const next = { ...prev };
        delete next[productId];
        return next;
      });
      setMessage({ type: 'success', text: 'Stock level updated.' });
      setTimeout(() => setMessage({ type: '', text: '' }), 2200);
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Failed to update stock' });
    }
  };

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchBanner();
  }, [fetchProducts, fetchCategories, fetchBanner]);

  // Fetch orders when Orders or Analytics tab is active or filter changes
  useEffect(() => {
    if (activeTab === 'orders' || activeTab === 'analytics') fetchOrders();
  }, [activeTab, fetchOrders, ordersFilter]); // Added ordersFilter to ensure stability

  // Which couriers this deployment can actually sync. Booleans only — no keys.
  useEffect(() => {
    if (activeTab !== 'orders' || courierOptions.length) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/orders/shipment');
        const data = await res.json();
        if (!cancelled && data?.success) setCourierOptions(data.data.couriers || []);
      } catch (error) {
        console.error('Error fetching courier options:', error);
      }
    })();
    return () => { cancelled = true; };
  }, [activeTab, courierOptions.length]);

  // Fetch users when Users or Analytics tab is active
  useEffect(() => {
    if (activeTab === 'users' || activeTab === 'analytics') fetchUsers();
  }, [activeTab, fetchUsers]);

  const fetchCoupons = useCallback(async () => {
    setCouponsLoading(true);
    try {
      const res = await fetch('/api/coupons');
      const data = await res.json();
      if (data.success) {
        setCoupons(data.data);
      }
    } catch (error) {
      console.error('Error fetching coupons:', error);
    } finally {
      setCouponsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'coupons') fetchCoupons();
  }, [activeTab, fetchCoupons]);

  const handleCouponInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setCouponFormData({
      ...couponFormData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  const handleCouponSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/coupons', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(couponFormData)
      });
      const data = await res.json();
      if (data.success) {
        setMessage({ type: 'success', text: '✓ Coupon created!' });
        fetchCoupons();
        setShowCouponForm(false);
        setCouponFormData({
          code: '', discountType: 'percentage', discountValue: '', minOrderValue: '0', maxUses: '', validUntil: '', isActive: true
        });
        setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to create coupon' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Error creating coupon' });
    }
  };

  const handleCouponToggle = async (id, currentStatus) => {
    try {
      const res = await fetch('/api/coupons', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ id, isActive: !currentStatus })
      });
      if (res.ok) fetchCoupons();
    } catch (error) {
      console.error('Error toggling coupon', error);
    }
  };

  const handleDeleteCoupon = async (id) => {
    if (!window.confirm('Delete this coupon?')) return;
    try {
      const res = await fetch(`/api/coupons?id=${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setMessage({ type: 'success', text: '✓ Coupon deleted!' });
        fetchCoupons();
        setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      }
    } catch (error) {
      console.error('Error deleting coupon', error);
    }
  };

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value,
    });
  };

  const handleCategoryInputChange = (e) => {
    const { name, value } = e.target;
    setCategoryFormData({
      ...categoryFormData,
      [name]: name === 'order' ? parseInt(value) : value,
    });
  };

  // Keep existing images and append newly selected ones so text/price edits do
  // not accidentally replace the product gallery.
  const handleImageChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (imagePreviews.length + files.length > MAX_IMAGES) {
      setMessage({ type: 'error', text: `Maximum ${MAX_IMAGES} images allowed in total` });
      e.target.value = '';
      return;
    }

    // Catch the two problems that used to reach the server as an opaque 500 or
    // a platform-level 413: a non-image file, and a photo that is far too big.
    const notImages = files.filter((file) => !String(file.type || '').startsWith('image/'));
    if (notImages.length > 0) {
      setMessage({ type: 'error', text: `Only image files can be uploaded. Skipped: ${notImages.map((f) => f.name).join(', ')}` });
      e.target.value = '';
      return;
    }

    const tooBig = files.filter((file) => file.size > MAX_SOURCE_IMAGE_BYTES);
    if (tooBig.length > 0) {
      setMessage({
        type: 'error',
        text: `Each image must be under ${Math.floor(MAX_SOURCE_IMAGE_BYTES / (1024 * 1024))} MB before compression. Too large: ${tooBig.map((f) => f.name).join(', ')}`,
      });
      e.target.value = '';
      return;
    }

    const previews = files.map((file) => URL.createObjectURL(file));
    setImageFiles((prev) => [...prev, ...files]);
    setImagePreviews((prev) => [...prev, ...previews]);
    e.target.value = '';
  };

  const removeImage = (index) => {
    const preview = imagePreviews[index];
    if (preview?.startsWith('blob:')) {
      const fileIndex = imagePreviews
        .slice(0, index)
        .filter((item) => item?.startsWith('blob:')).length;
      setImageFiles((prev) => prev.filter((_, i) => i !== fileIndex));
      URL.revokeObjectURL(preview);
    }
    setImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  // Start editing with canonical numeric money values. Legacy records may still
  // contain a leading rupee symbol, which should never be fed back to validation.
  const handleEdit = (product) => {
    imagePreviews.forEach((preview) => {
      if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
    });
    setEditingProduct(product);
    setFormData({
      category: product.category,
      name: product.name,
      description: product.description,
      price: editableMoney(product.price),
      salePrice: editableMoney(product.salePrice),
      stock: String(product.stock ?? 0),
      featured: !!product.featured,
      shipping_charges: product.shipping_charges === null || product.shipping_charges === undefined
        ? ''
        : String(product.shipping_charges),
      madeToOrderDays: product.madeToOrderDays ? String(product.madeToOrderDays) : '',
      dimensions: product.dimensions || '',
      material: product.material || '',
      careInstructions: product.careInstructions || '',
      cod_available: !!product.cod_available,
      active: product.active !== false,
    });
    setImagePreviews(
      product.images?.length
        ? product.images
        : (product.image ? [product.image] : [])
    );
    setImageFiles([]);
    setDrawerOpen(true);
  };

  // NEW: Cancel editing
  const cancelEdit = () => {
    setEditingProduct(null);
    resetForm();
    setDrawerOpen(false);
  };

  // NOTE: this deliberately does NOT touch `drawerOpen`. It used to end with
  // setDrawerOpen(false), which meant the "Add product" button's
  // setDrawerOpen(true) was batched into the same render and immediately
  // overwritten — the drawer never opened and no upload could ever start.
  // Every caller now decides for itself whether the drawer should be open.
  const resetForm = () => {
    imagePreviews.forEach((preview) => {
      if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
    });
    setFormData({
      category: categories[0]?.name || '',
      name: '',
      description: '',
      price: '',
      salePrice: '',
      stock: '0',
      featured: false,
      shipping_charges: '',
      madeToOrderDays: '',
      dimensions: '',
      material: '',
      careInstructions: '',
      cod_available: false,
      active: true,
    });
    setImageFiles([]);
    setImagePreviews([]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validation: Check if adding new product or editing with existing images
    if (!editingProduct && imageFiles.length === 0) {
      setMessage({ type: 'error', text: 'Please select at least one image' });
      return;
    }

    const normalizedPrice = editableMoney(formData.price);
    const normalizedSalePrice = editableMoney(formData.salePrice);
    const priceNumber = Number(normalizedPrice);
    const saleNumber = normalizedSalePrice ? Number(normalizedSalePrice) : null;
    const stockNumber = Number(formData.stock);
    const shippingNumber = formData.shipping_charges === '' ? null : Number(formData.shipping_charges);

    if (!/^\d+(?:\.\d{1,2})?$/.test(normalizedPrice) || !Number.isFinite(priceNumber) || priceNumber <= 0) {
      setMessage({ type: 'error', text: 'Enter a valid price greater than ₹0 (maximum 2 decimal places).' });
      return;
    }
    if (normalizedSalePrice && (!/^\d+(?:\.\d{1,2})?$/.test(normalizedSalePrice) || !Number.isFinite(saleNumber) || saleNumber <= 0 || saleNumber >= priceNumber)) {
      setMessage({ type: 'error', text: 'Sale price must be greater than ₹0 and lower than the regular price.' });
      return;
    }
    if (!Number.isInteger(stockNumber) || stockNumber < 0 || stockNumber > 99999) {
      setMessage({ type: 'error', text: 'Stock must be a whole number between 0 and 99999.' });
      return;
    }
    if (shippingNumber !== null && (!Number.isFinite(shippingNumber) || shippingNumber < 0 || shippingNumber > 1000000)) {
      setMessage({ type: 'error', text: 'Shipping charges must be zero or a positive amount.' });
      return;
    }
    if (imagePreviews.length === 0) {
      setMessage({ type: 'error', text: 'Please keep or select at least one product image.' });
      return;
    }

    setUploading(true);
    setMessage({ type: '', text: '' });

    try {
      const formDataToSend = new FormData();

      formDataToSend.append('category', formData.category);
      formDataToSend.append('name', formData.name);
      formDataToSend.append('description', formData.description);
      formDataToSend.append('price', normalizedPrice);
      formDataToSend.append('salePrice', normalizedSalePrice);
      formDataToSend.append('stock', formData.stock);
      formDataToSend.append('featured', formData.featured);
      formDataToSend.append(
        'shipping_charges',
        formData.shipping_charges === '' ? '' : formData.shipping_charges
      );
      formDataToSend.append('cod_available', formData.cod_available);
      formDataToSend.append('madeToOrderDays', formData.madeToOrderDays ?? '');
      formDataToSend.append('dimensions', formData.dimensions ?? '');
      formDataToSend.append('material', formData.material ?? '');
      formDataToSend.append('careInstructions', formData.careInstructions ?? '');

      // Compress in parallel, then check the combined size before sending so an
      // oversized payload fails here with a clear message rather than as an
      // unparseable 413 from the platform.
      const prepared = await Promise.all(imageFiles.map((file) => compressImage(file)));
      const totalBytes = prepared.reduce((sum, file) => sum + (file.size || 0), 0);

      if (totalBytes > MAX_UPLOAD_BYTES) {
        setUploading(false);
        setMessage({
          type: 'error',
          text: `Images total ${(totalBytes / (1024 * 1024)).toFixed(1)} MB after compression, which is over the ${(MAX_UPLOAD_BYTES / (1024 * 1024)).toFixed(1)} MB limit. Remove an image or use smaller files.`,
        });
        return;
      }

      prepared.forEach((file) => formDataToSend.append('images', file));

      // NEW: If editing, add product ID and existing images
      if (editingProduct) {
        formDataToSend.append('id', editingProduct._id);
        // Without this the panel can list a deactivated product but never
        // bring it back onto the storefront.
        formDataToSend.append('active', formData.active);
        // Keep existing images that weren't replaced
        const existingImages = imagePreviews.filter((img) => typeof img === 'string' && !img.startsWith('blob:'));
        formDataToSend.append('existingImages', JSON.stringify(existingImages));
      }

      const method = editingProduct ? 'PUT' : 'POST';

      const response = await fetch('/api/products', {
        method,
        body: formDataToSend,
        credentials: 'same-origin',
      });

      const data = await readResponse(response);

      if (response.ok && data.success) {
        setMessage({
          type: 'success',
          text: `✓ Product ${editingProduct ? 'updated' : 'added'} successfully!`
        });

        resetForm();
        setEditingProduct(null);
        fetchProducts();

        setTimeout(() => {
          setDrawerOpen(false);
          setMessage({ type: '', text: '' });
        }, 2000);
      } else {
        if (response.status === 401) {
          setMessage({ type: 'error', text: 'Your admin session expired. Please sign in again.' });
        } else {
          setMessage({ type: 'error', text: data.errors?.join(' · ') || data.message || `Operation failed (HTTP ${response.status})` });
        }
      }
    } catch (error) {
      console.error('Product save failed:', error);
      setMessage({
        type: 'error',
        text: error?.message ? `Could not reach the server: ${error.message}` : 'Could not reach the server. Check your connection and try again.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleCategorySubmit = async (e) => {
    e.preventDefault();
    const isEdit = Boolean(editingCategoryId);
    const order = Number.isInteger(categoryFormData.order) ? categoryFormData.order : 0;

    try {

      const response = await fetch('/api/categories', {
        method: isEdit ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(
          isEdit
            ? { id: editingCategoryId, icon: categoryFormData.icon?.trim() || '🎨', order }
            : { ...categoryFormData, order, icon: categoryFormData.icon?.trim() || '🎨' }
        ),
      });

      const data = await response.json();

      if (data.success) {
        setMessage({ type: 'success', text: isEdit ? '✓ Category updated' : '✓ Category added successfully!' });
        fetchCategories();
        closeCategoryForm();
        setTimeout(() => setMessage({ type: '', text: '' }), 2000);
      } else {
        setMessage({ type: 'error', text: data.message || (isEdit ? 'Failed to update category' : 'Failed to add category') });
      }
    } catch (error) {
      setMessage({ type: 'error', text: isEdit ? 'Error updating category' : 'Error adding category' });
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this product?')) return;

    try {

      const response = await fetch(`/api/products?id=${id}&permanent=true`, { method: 'DELETE' });

      const data = await response.json();

      if (response.ok && data.success) {
        setMessage({ type: 'success', text: '✓ Product deleted successfully' });
        fetchProducts();
        setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      } else {
        setMessage({ type: 'error', text: data.message || 'Delete failed' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Error deleting product' });
    }
  };

  const handleDeleteCategory = async (id) => {
    if (!confirm('Delete this category? Products in this category will remain but category will be removed.')) return;

    try {

      const response = await fetch(`/api/categories?id=${id}`, {
        method: 'DELETE',
        headers: {
        },
      });

      const data = await response.json();

      if (data.success) {
        setMessage({ type: 'success', text: '✓ Category deleted successfully' });
        fetchCategories();
        setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      } else {
        setMessage({ type: 'error', text: data.message || 'Delete failed' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Error deleting category' });
    }
  };

  // Order numbers typed into the category cards, keyed by category id. Nothing
  // is saved until "Save order", which sends every number in one request so
  // the order can never end up half-saved. The homepage tiles show the first
  // three categories that have products, and the API revalidates it.
  const [categoryOrderDrafts, setCategoryOrderDrafts] = useState({});
  const [savingCategoryOrder, setSavingCategoryOrder] = useState(false);
  const categoryOrderDirty = categories.some(
    (category) => categoryOrderDrafts[category._id] !== undefined
      && Number(categoryOrderDrafts[category._id]) !== category.order
  );

  const handleSaveCategoryOrder = async () => {
    const orders = categories.map((category) => ({
      id: category._id,
      order: categoryOrderDrafts[category._id] !== undefined
        ? Number(categoryOrderDrafts[category._id])
        : category.order,
    }));
    if (orders.some((item) => !Number.isInteger(item.order) || item.order < 0)) {
      setMessage({ type: 'error', text: 'Order must be a whole number, 0 or more' });
      return;
    }

    setSavingCategoryOrder(true);
    try {
      const response = await fetch('/api/categories', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orders }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.message || 'Could not save the order');
      setCategoryOrderDrafts({});
      setMessage({ type: 'success', text: '✓ Category order saved — the homepage updates within a minute' });
      setTimeout(() => setMessage({ type: '', text: '' }), 3000);
    } catch (error) {
      setMessage({ type: 'error', text: error.message || 'Error saving category order' });
    } finally {
      await fetchCategories();
      setSavingCategoryOrder(false);
    }
  };

  // Edit reuses the "Add category" form. The name is locked: products point at
  // their category by name and the collection URL is built from it, so a rename
  // here would empty the collection and break a URL Google has indexed.
  const [editingCategoryId, setEditingCategoryId] = useState(null);
  const startEditCategory = (category) => {
    setEditingCategoryId(category._id);
    setCategoryFormData({ name: category.name, icon: category.icon || '', order: category.order });
    setShowCategoryForm(true);
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const closeCategoryForm = () => {
    setShowCategoryForm(false);
    setEditingCategoryId(null);
    setCategoryFormData({ name: '', icon: '', order: 0 });
  };

  const handleLogout = async () => {
    try { await fetch('/api/auth', { method: 'DELETE' }); } catch (_) {}
    router.push('/admin');
  };

  const handleExportEmails = () => {
    if (users.length === 0) {
      setMessage({ type: 'error', text: 'No users to export' });
      return;
    }

    // Create CSV header (using Blob to handle special characters properly)
    let csvContent = "First Name,Last Name,Email,Joined Date\n";

    // Add user data
    users.forEach(usr => {
      const firstName = (usr.firstName || '').replace(/"/g, '""');
      const lastName = (usr.lastName || '').replace(/"/g, '""');
      const email = (usr.email || '').replace(/"/g, '""');
      const joinedDate = new Date(usr.createdAt).toLocaleDateString('en-IN');

      csvContent += `"${firstName}","${lastName}","${email}","${joinedDate}"\n`;
    });

    // Create document Blob
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    // Create download link
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `customers_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);

    // Trigger download
    link.click();

    // Cleanup
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setMessage({ type: 'success', text: `✓ Exported ${users.length} customer emails` });
  };

  const handleBannerSubmit = async (e) => {
    e.preventDefault();
    setBannerLoading(true);
    setMessage({ type: '', text: '' });

    try {

      const response = await fetch('/api/banner', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: bannerText,
          active: bannerActive,
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        setMessage({ type: 'success', text: '✓ Banner updated successfully!' });
        setTimeout(() => setMessage({ type: '', text: '' }), 3000);
      } else {
        setMessage({ type: 'error', text: data.message || 'Failed to update banner' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Error updating banner' });
    } finally {
      setBannerLoading(false);
    }
  };

  const filteredProducts = products.filter((product) =>
    product.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // A cancelled order awaiting its refund still reads legacy 'paid', so it must
  // be excluded explicitly or it inflates revenue until the webhook lands.
  // Test orders (marked explicitly by the admin) never count as revenue.
  const confirmedOrders = orders.filter(order =>
    !order.isTest &&
    ['paid', 'processing', 'shipped', 'delivered'].includes(order.status) &&
    resolveFulfillmentStatus(order) !== 'CANCELLED'
  );
  const totalRevenue = confirmedOrders.reduce((sum, order) => sum + (order.amount || 0), 0);
  const lowStockProducts = products.filter(product => Number(product.stock) > 0 && Number(product.stock) <= 3);
  const outOfStockProducts = products.filter(product => Number(product.stock) === 0);

  const INVENTORY_PAGE_SIZE = 12;
  const stockStateOf = (product) => (Number(product.stock) === 0 ? 'out' : Number(product.stock) <= 3 ? 'low' : 'ok');
  const inventoryNeedle = inventoryQuery.trim().toLowerCase();
  const filteredInventory = products
    .filter((product) => inventoryFilter === 'all' || stockStateOf(product) === inventoryFilter)
    .filter((product) => !inventoryNeedle
      || `${product.name || ''} ${product.category || ''}`.toLowerCase().includes(inventoryNeedle))
    // Most urgent first: out of stock, then low, then by quantity.
    .sort((a, b) => Number(a.stock) - Number(b.stock) || String(a.name).localeCompare(String(b.name)));
  const inventoryPageCount = Math.max(1, Math.ceil(filteredInventory.length / INVENTORY_PAGE_SIZE));
  const currentInventoryPage = Math.min(inventoryPage, inventoryPageCount);
  const inventoryPageItems = filteredInventory.slice(
    (currentInventoryPage - 1) * INVENTORY_PAGE_SIZE,
    currentInventoryPage * INVENTORY_PAGE_SIZE
  );
  const setInventoryView = (filter) => { setInventoryFilter(filter); setInventoryPage(1); };
  const onlineOrders = confirmedOrders.filter(order => order.paymentMethod !== 'cod');
  const codOrders = confirmedOrders.filter(order => order.paymentMethod === 'cod');

  return (
    <>
      <Head>
        <title>Admin Dashboard - Nidsscrochet</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div className={styles.dashboard}>
        <header className={styles.dashboardHeader}>
          <div className={styles.headerContent}>
            <motion.div
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.35 }}
              className={styles.headerBrand}
            >
              <Link href="/" className={styles.headerWordmark}>Nidsscrochet<span>.</span></Link>
              <span className={styles.adminBadge}>Admin workspace</span>
            </motion.div>
            <div className={styles.headerActions}>
              <Link href="/" className={styles.storefrontLink}>View storefront <ExternalLink size={14} /></Link>
              <motion.button
                onClick={handleLogout}
                className={styles.logoutBtn}
                whileTap={{ scale: 0.97 }}
              >
                <LogOut size={15} /> Sign out
              </motion.button>
            </div>
          </div>
        </header>

        <div className={styles.dashboardContainer}>
          {message.text && (
            <motion.div
              className={`${styles.message} ${styles[message.type]}`}
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {message.text}
            </motion.div>
          )}

          {/* Workspace navigation */}
          <nav className={styles.tabNavigation} aria-label="Admin sections">
            <div className={styles.sidebarIntro}>
              <span>Workspace</span>
              <strong>Store management</strong>
            </div>
            <button className={`${styles.tabBtn} ${activeTab === 'analytics' ? styles.active : ''}`} onClick={() => setActiveTab('analytics')}>
              <BarChart3 className={styles.tabIcon} size={18} /> <span>Overview</span>
            </button>
            <button className={`${styles.tabBtn} ${activeTab === 'products' ? styles.active : ''}`} onClick={() => setActiveTab('products')}>
              <Boxes className={styles.tabIcon} size={18} /> <span>Products</span>
            </button>
            <button className={`${styles.tabBtn} ${activeTab === 'inventory' ? styles.active : ''}`} onClick={() => setActiveTab('inventory')}>
              <PackageSearch className={styles.tabIcon} size={18} /> <span>Inventory</span>
            </button>
            <button className={`${styles.tabBtn} ${activeTab === 'categories' ? styles.active : ''}`} onClick={() => setActiveTab('categories')}>
              <FolderTree className={styles.tabIcon} size={18} /> <span>Categories</span>
            </button>
            <button className={`${styles.tabBtn} ${activeTab === 'banner' ? styles.active : ''}`} onClick={() => setActiveTab('banner')}>
              <Megaphone className={styles.tabIcon} size={18} /> <span>Announcement</span>
            </button>
            <button className={`${styles.tabBtn} ${activeTab === 'orders' ? styles.active : ''}`} onClick={() => setActiveTab('orders')}>
              <PackageOpen className={styles.tabIcon} size={18} /> <span>Orders</span>
            </button>
            <button className={`${styles.tabBtn} ${activeTab === 'commissions' ? styles.active : ''}`} onClick={() => setActiveTab('commissions')}>
              <CalendarDays className={styles.tabIcon} size={18} /> <span>Commissions</span>
            </button>
            <button className={`${styles.tabBtn} ${activeTab === 'users' ? styles.active : ''}`} onClick={() => setActiveTab('users')}>
              <UsersRound className={styles.tabIcon} size={18} /> <span>Customers</span>
            </button>
            <button className={`${styles.tabBtn} ${activeTab === 'coupons' ? styles.active : ''}`} onClick={() => setActiveTab('coupons')}>
              <TicketPercent className={styles.tabIcon} size={18} /> <span>Coupons</span>
            </button>
            <button className={`${styles.tabBtn} ${activeTab === 'testimonials' ? styles.active : ''}`} onClick={() => setActiveTab('testimonials')}>
              <MessageSquareHeart className={styles.tabIcon} size={18} /> <span>Customer love</span>
            </button>
            <div className={styles.sidebarStatus}><span /> Commerce systems connected</div>
          </nav>

          {/* Analytics Overview Tab */}
          {activeTab === 'analytics' && (
            <section className={styles.workspacePanel}>
              <div className={styles.workspaceHeader}>
                <div>
                  <span className={styles.sectionEyebrow}>Operations snapshot</span>
                  <h1>Store overview</h1>
                  <p>Traffic, acquisition, conversion, revenue, fulfillment and stock in one place.</p>
                </div>
                <motion.button
                  type="button"
                  onClick={() => { fetchOrders(); fetchUsers(); fetchProducts(); }}
                  className={styles.secondaryAction}
                  whileTap={{ scale: 0.98 }}
                >
                  <RefreshCw size={15} /> Refresh data
                </motion.button>
              </div>

              {/* First-party business analytics (traffic, sources, funnel, top products) */}
              <AnalyticsOverview />

              {ordersLoading || usersLoading ? (
                <div className={styles.loading}><span className={styles.loadingSpinner} /> Loading store activity…</div>
              ) : (
                <>
                  <div className={styles.statsGrid}>
                    <article className={styles.statCard} data-accent="rose">
                      <div className={styles.statIcon}><CircleDollarSign size={20} /></div>
                      <span className={styles.statLabel}>Confirmed revenue</span>
                      <strong>₹{totalRevenue.toFixed(0)}</strong>
                      <p>{confirmedOrders.length} paid or fulfilled orders</p>
                    </article>
                    <article className={styles.statCard} data-accent="sage">
                      <div className={styles.statIcon}><PackageCheck size={20} /></div>
                      <span className={styles.statLabel}>Total orders</span>
                      <strong>{orders.length}</strong>
                      <p>{orders.filter(order => order.status === 'paid').length} ready to process</p>
                    </article>
                    <article className={styles.statCard} data-accent="butter">
                      <div className={styles.statIcon}><ShoppingBag size={20} /></div>
                      <span className={styles.statLabel}>Active products</span>
                      <strong>{products.length}</strong>
                      <p>{outOfStockProducts.length} out of stock · {lowStockProducts.length} running low</p>
                    </article>
                    <article className={styles.statCard} data-accent="blush">
                      <div className={styles.statIcon}><UsersRound size={20} /></div>
                      <span className={styles.statLabel}>Customers</span>
                      <strong>{users.length}</strong>
                      <p>Registered customer accounts</p>
                    </article>
                  </div>

                  <div className={styles.overviewGrid}>
                    <article className={styles.activityPanel}>
                      <div className={styles.panelHeader}>
                        <div>
                          <span className={styles.sectionEyebrow}>Latest activity</span>
                          <h2>Recent orders</h2>
                        </div>
                        <button type="button" className={styles.textAction} onClick={() => setActiveTab('orders')}>
                          View all <ExternalLink size={13} />
                        </button>
                      </div>

                      {orders.length === 0 ? (
                        <div className={styles.compactEmpty}>No orders have arrived yet.</div>
                      ) : (
                        <div className={styles.activityList}>
                          {orders.slice(0, 6).map(order => (
                            <button
                              type="button"
                              key={order._id}
                              className={styles.activityRow}
                              onClick={() => setActiveTab('orders')}
                            >
                              <span className={styles.customerAvatar}>
                                {order.customer?.name?.[0]?.toUpperCase() || <UserRound size={15} />}
                              </span>
                              <span className={styles.activityCopy}>
                                <strong>{order.customer?.name || 'Guest customer'}</strong>
                                <small>{order.items?.length || 0} item{order.items?.length === 1 ? '' : 's'} · {new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
                              </span>
                              <span className={styles.activityAmount}>₹{order.amount}</span>
                              <span className={styles.statusPill} data-status={order.status}>{order.status}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </article>

                    <aside className={styles.attentionPanel}>
                      <div className={styles.panelHeader}>
                        <div>
                          <span className={styles.sectionEyebrow}>Needs attention</span>
                          <h2>Inventory health</h2>
                        </div>
                        <PackageSearch size={19} />
                      </div>

                      <div className={styles.inventorySummary}>
                        <div><strong>{outOfStockProducts.length}</strong><span>Out of stock</span></div>
                        <div><strong>{lowStockProducts.length}</strong><span>Low stock</span></div>
                      </div>

                      <div className={styles.attentionList}>
                        {[...outOfStockProducts, ...lowStockProducts].slice(0, 4).map(product => (
                          <div className={styles.attentionRow} key={product._id}>
                            <span className={styles.miniProductImage}>
                              <Image
                                src={product.images?.[0] || product.image || '/rose.webp'}
                                alt=""
                                fill
                                sizes="48px"
                                style={{ objectFit: 'cover' }}
                                unoptimized
                              />
                            </span>
                            <span><strong>{product.name}</strong><small>{product.stock === 0 ? 'Out of stock' : `${product.stock} remaining`}</small></span>
                          </div>
                        ))}
                        {outOfStockProducts.length === 0 && lowStockProducts.length === 0 && (
                          <div className={styles.inventoryHealthy}><Check size={16} /> All products have healthy stock.</div>
                        )}
                      </div>

                      <button type="button" className={styles.panelButton} onClick={() => setActiveTab('inventory')}>
                        Manage inventory <PackageSearch size={14} />
                      </button>

                      <div className={styles.paymentSplit}>
                        <span>Payment mix</span>
                        <div><strong>{onlineOrders.length}</strong><small>Online</small></div>
                        <div><strong>{codOrders.length}</strong><small>COD</small></div>
                      </div>
                    </aside>
                  </div>
                </>
              )}
            </section>
          )}

          {/* Products Tab */}
          {activeTab === 'products' && (
            <section className={styles.workspacePanel}>
              <div className={styles.workspaceHeader}>
                <div>
                  <span className={styles.sectionEyebrow}>Catalogue</span>
                  <h1>Products</h1>
                  <p>Manage photography, pricing, availability and storefront details.</p>
                </div>
                <span className={styles.recordCount}>{products.length} products</span>
              </div>

              <div className={styles.sectionActions}>
                <div className={styles.searchBar}>
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Search products by name…"
                    className={styles.searchInput}
                  />
                  <Search className={styles.searchIcon} size={17} />
                </div>

                <motion.button
                  onClick={() => {
                    // Compute the target state first so the result no longer
                    // depends on the order state setters happen to run in.
                    const nextOpen = !drawerOpen;
                    setEditingProduct(null);
                    resetForm();
                    setMessage({ type: '', text: '' });
                    setDrawerOpen(nextOpen);
                  }}
                  className={styles.addBtn}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  {drawerOpen ? <><X size={15} /> Close editor</> : <><Plus size={15} /> Add product</>}
                </motion.button>
              </div>

              {drawerOpen && (
                <div className={styles.drawerOverlay} onClick={() => setDrawerOpen(false)}>
                  <motion.div
                    className={styles.drawerPanel}
                    initial={{ opacity: 0, x: 80 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className={styles.drawerHeader}>
                      <div>
                        <span className={styles.sectionEyebrow}>{editingProduct ? 'Update listing' : 'New listing'}</span>
                        <h2>{editingProduct ? 'Edit product' : 'Add product'}</h2>
                      </div>
                      <button type="button" className={styles.drawerClose} onClick={() => setDrawerOpen(false)} aria-label="Close product editor"><X size={18} /></button>
                    </div>

                    <form onSubmit={handleSubmit} className={styles.productForm}>
                      <div className={styles.formRow}>
                        <div className={styles.formGroup}>
                          <label>Category *</label>
                          <select name="category" value={formData.category} onChange={handleInputChange} required>
                            <option value="">Select Category</option>
                            {categories.map((cat) => (
                              <option key={cat._id} value={cat.name}>
                                {cat.icon} {cat.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className={styles.formGroup}>
                          <label>Product Name *</label>
                          <input
                            type="text"
                            name="name"
                            value={formData.name}
                            onChange={handleInputChange}
                            placeholder="e.g., Crochet Rose Bouquet"
                            required
                          />
                        </div>
                      </div>

                      <div className={styles.formGroup}>
                        <label>Description *</label>
                        <textarea
                          name="description"
                          value={formData.description}
                          onChange={handleInputChange}
                          placeholder="Describe your product..."
                          rows="3"
                          required
                        />
                      </div>


                      <div className={styles.formRow}>
                        <div className={styles.formGroup}>
                          <label>Price (₹) *</label>
                          <input
                            type="number"
                            name="price"
                            value={formData.price}
                            onChange={handleInputChange}
                            placeholder="299"
                            min="0.01"
                            max="10000000"
                            step="0.01"
                            required
                          />
                        </div>

                        <div className={styles.formGroup}>
                          <label>Sale Price (₹)</label>
                          <input
                            type="number"
                            name="salePrice"
                            value={formData.salePrice}
                            onChange={handleInputChange}
                            placeholder="199 (optional)"
                            min="0.01"
                            max="10000000"
                            step="0.01"
                          />
                        </div>
                      </div>

                      <div className={styles.formRow}>
                        <div className={styles.formGroup}>
                          <label>Stock</label>
                          <input
                            type="number"
                            name="stock"
                            value={formData.stock}
                            onChange={handleInputChange}
                            min="0"
                            max="99999"
                            step="1"
                          />
                        </div>
                        <div className={styles.formGroup}>
                          <label>Shipping Charges (₹)</label>
                          <input
                            type="number"
                            name="shipping_charges"
                            value={formData.shipping_charges}
                            onChange={handleInputChange}
                            min="0"
                            max="1000000"
                            step="0.01"
                            placeholder="0 = Free Shipping"
                          />
                          <small>Leave blank = auto tier (₹70 under ₹500, ₹60 up to ₹1,599, free from ₹1,600). Set to 0 = always free for this product.</small>
                        </div>
                      </div>

                      <div className={styles.formRow}>
                        <div className={styles.formGroup}>
                          <label>Making time</label>
                          <select name="madeToOrderDays" value={formData.madeToOrderDays ?? ''} onChange={handleInputChange}>
                            {MAKING_TIME_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>{option.label}</option>
                            ))}
                          </select>
                          <small>How long this piece takes before it is dispatched. Shown on the product page and sent to Google.</small>
                        </div>
                      </div>

                      {/* Real product facts. Shown on the product page, in its
                          structured data and in the Merchant feed; leave blank
                          rather than guess. */}
                      <div className={styles.formRow}>
                        <div className={styles.formGroup}>
                          <label>Approximate size</label>
                          <input type="text" name="dimensions" value={formData.dimensions ?? ''} onChange={handleInputChange} maxLength={120} placeholder="e.g. 18 cm tall, 12 cm wide" />
                        </div>
                        <div className={styles.formGroup}>
                          <label>Material</label>
                          <input type="text" name="material" value={formData.material ?? ''} onChange={handleInputChange} maxLength={160} placeholder="e.g. Milk cotton yarn, polyester fibre filling" />
                        </div>
                      </div>

                      <div className={styles.formRow}>
                        <div className={styles.formGroup}>
                          <label>Care instructions</label>
                          <input type="text" name="careInstructions" value={formData.careInstructions ?? ''} onChange={handleInputChange} maxLength={300} placeholder="e.g. Dust gently with a soft brush; keep away from water and direct sun" />
                          <small>Leave any of these blank if you are not sure. They appear on the product page and are sent to Google.</small>
                        </div>
                      </div>

                      <div className={styles.formRow}>
                        <div className={styles.formGroup}>
                          <label className={styles.checkboxLabel}>
                            <input
                              type="checkbox"
                              name="cod_available"
                              checked={formData.cod_available}
                              onChange={handleInputChange}
                            />
                            <span><Truck size={14} /> Cash on delivery available</span>
                          </label>
                        </div>

                      </div>

                      <div className={styles.formGroup}>
                        <label className={styles.checkboxLabel}>
                          <input
                            type="checkbox"
                            name="featured"
                            checked={formData.featured}
                            onChange={handleInputChange}
                          />
                          <span><Sparkles size={14} /> Feature this product</span>
                        </label>
                      </div>

                      {/* Only meaningful on an existing record — a new product
                          is always created visible. */}
                      {editingProduct && (
                        <div className={styles.formGroup}>
                          <label className={styles.checkboxLabel}>
                            <input
                              type="checkbox"
                              name="active"
                              checked={formData.active}
                              onChange={handleInputChange}
                            />
                            <span><Eye size={14} /> Visible on the storefront</span>
                          </label>
                          <small>Uncheck to hide this product from shoppers without deleting it.</small>
                        </div>
                      )}

                      {/* NEW: Multiple Image Upload */}
                      <div className={styles.formGroup}>
                        <label>Product Images * (Max {MAX_IMAGES})</label>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={handleImageChange}
                          required={!editingProduct && imagePreviews.length === 0}
                        />
                        <small>Upload up to {MAX_IMAGES} images for your product</small>

                        {/* Image Previews */}
                        {imagePreviews.length > 0 && (
                          <div className={styles.imagePreviewGrid}>
                            {imagePreviews.map((preview, index) => (
                              <div key={index} className={styles.imagePreviewItem}>
                                <Image
                                  src={preview}
                                  alt={`Preview ${index + 1}`}
                                  width={150}
                                  height={150}
                                  style={{ objectFit: 'cover' }}
                                  unoptimized
                                />
                                <button
                                  type="button"
                                  className={styles.removeImageBtn}
                                  onClick={() => removeImage(index)}
                                >
                                  <X size={13} />
                                </button>
                                {index === 0 && (
                                  <span className={styles.primaryBadge}>Primary</span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className={styles.formActions}>
                        <motion.button
                          type="submit"
                          className={styles.submitBtn}
                          disabled={uploading}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                        >
                          {uploading ? <><span className={styles.buttonSpinner} /> Processing…</> : editingProduct ? <><Save size={15} /> Update product</> : <><Plus size={15} /> Add product</>}
                        </motion.button>

                        {editingProduct && (
                          <motion.button
                            type="button"
                            className={styles.cancelBtn}
                            onClick={cancelEdit}
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                          >
                            Cancel
                          </motion.button>
                        )}
                      </div>
                    </form>
                  </motion.div>
                </div>
              )}

              <div className={styles.productsSection}>
                <div className={styles.panelHeader}>
                  <div>
                    <span className={styles.sectionEyebrow}>Storefront catalogue</span>
                    <h2>{searchTerm ? `${filteredProducts.length} matching products` : 'All products'}</h2>
                  </div>
                </div>

                {loading ? (
                  <div className={styles.loading}><span className={styles.loadingSpinner} /> Loading products…</div>
                ) : products.length === 0 ? (
                  <div className={styles.emptyState}>
                    <p>No products yet. Add your first product!</p>
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <div className={styles.emptyState}>
                    <p>No products match that search. Try another name.</p>
                  </div>
                ) : (
                  <div className={styles.productsGrid}>
                    {filteredProducts.map((product, index) => (
                      <motion.div
                        key={product._id}
                        className={styles.productItem}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                      >
                        <div className={styles.productImage}>
                          <Image
                            src={product.images?.[0] || product.image || '/rose.webp'}
                            alt={product.name}
                            fill
                            sizes="(max-width: 768px) 100vw, 320px"
                            style={{ objectFit: 'cover' }}
                            unoptimized
                          />
                          <div className={styles.cardOverlay}>
                            <motion.button
                              onClick={() => handleEdit(product)}
                              className={styles.cardIconBtn}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                            >
                              <Pencil size={16} />
                            </motion.button>
                            <motion.button
                              onClick={() => handleDelete(product._id)}
                              className={`${styles.cardIconBtn} ${styles.deleteGhost}`}
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                            >
                              <Trash2 size={16} />
                            </motion.button>
                          </div>
                          {product.featured && (
                            <span className={styles.featuredBadge}><Sparkles size={11} /> Featured</span>
                          )}
                          {/* Show image count if multiple */}
                          {product.images && product.images.length > 1 && (
                            <span className={styles.imageCountBadge}>
                              <ImageIcon size={11} /> {product.images.length}
                            </span>
                          )}
                        </div>
                        <div className={styles.productDetails}>
                          <span className={styles.productCategory}>{product.category}</span>
                          <h3>{product.name}</h3>
                          <p>{product.description}</p>
                          <div className={styles.productMeta}>
                            {product.salePrice ? (
                              <span className={styles.priceStack}>
                                <span className={styles.salePrice}>{formatMoney(product.salePrice)}</span>
                                <span className={styles.originalPrice}>{formatMoney(product.price)}</span>
                                <span className={styles.discountBadge}>
                                  {discountPercent(product.price, product.salePrice)}% off
                                </span>
                              </span>
                            ) : (
                              <span className={styles.price}>{formatMoney(product.price)}</span>
                            )}
                            <span className={styles.stock} data-stock={product.stock === 0 ? 'out' : product.stock <= 3 ? 'low' : 'ok'}>{product.stock} in stock</span>
                          </div>
                          <div className={styles.productFlags}>
                            {product.shipping_charges === 0 ? (
                              <span><Truck size={11} /> Free shipping</span>
                            ) : (
                              <span><Truck size={11} /> Tier shipping</span>
                            )}
                            {product.cod_available && (
                              <span><CreditCard size={11} /> COD</span>
                            )}
                            {product.active === false && (
                              <span><EyeOff size={11} /> Hidden from storefront</span>
                            )}
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Categories Tab */}
          {activeTab === 'categories' && (
            <section className={styles.workspacePanel}>
              <div className={styles.workspaceHeader}>
                <div>
                  <span className={styles.sectionEyebrow}>Navigation structure</span>
                  <h1>Categories</h1>
                  <p>Organise the catalogue into clear, customer-friendly collections.</p>
                </div>
                <span className={styles.recordCount}>{categories.length} categories</span>
              </div>

              <div className={styles.sectionActions}>
                <motion.button
                  onClick={() => (showCategoryForm ? closeCategoryForm() : setShowCategoryForm(true))}
                  className={styles.addBtn}
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                >
                  {showCategoryForm ? <><X size={15} /> Close form</> : <><Plus size={15} /> Add category</>}
                </motion.button>
              </div>

              {showCategoryForm && (
                <motion.div
                  className={styles.formCard}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div className={styles.formHeading}>
                    <span className={styles.sectionEyebrow}>{editingCategoryId ? 'Edit collection' : 'New collection'}</span>
                    <h2>{editingCategoryId ? `Edit ${categoryFormData.name}` : 'Add category'}</h2>
                  </div>
                  <form onSubmit={handleCategorySubmit} className={styles.categoryForm}>
                    <div className={styles.formRow}>
                      <div className={styles.formGroup}>
                        <label>Category Name *</label>
                        <input
                          type="text"
                          name="name"
                          value={categoryFormData.name}
                          onChange={handleCategoryInputChange}
                          placeholder="e.g., Flowers"
                          required
                          disabled={Boolean(editingCategoryId)}
                        />
                        {editingCategoryId && (
                          <small>Names can&apos;t be changed here — products and the collection&apos;s web address depend on it.</small>
                        )}
                      </div>

                      <div className={styles.formGroup}>
                        <label>Icon (Emoji)</label>
                        <input
                          type="text"
                          name="icon"
                          value={categoryFormData.icon}
                          onChange={handleCategoryInputChange}
                          placeholder="e.g., 🌸 (optional)"
                        />
                      </div>
                    </div>

                    <div className={styles.formGroup}>
                      <label>Display Order</label>
                      <input
                        type="number"
                        name="order"
                        value={categoryFormData.order}
                        onChange={handleCategoryInputChange}
                        min="0"
                        placeholder="0"
                      />
                      <small>Lower numbers appear first</small>
                    </div>

                    <motion.button
                      type="submit"
                      className={styles.submitBtn}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      <Save size={15} /> {editingCategoryId ? 'Save changes' : 'Save category'}
                    </motion.button>
                  </form>
                </motion.div>
              )}

              <div className={styles.categoriesSection}>
                <div className={styles.panelHeader}>
                  <div>
                    <span className={styles.sectionEyebrow}>Storefront groups</span>
                    <h2>All categories</h2>
                    <p className={styles.categorySlug}>Type an order number on each card (lower comes first), then press Save order. The first three with products appear as tiles on the homepage.</p>
                  </div>
                  {categoryOrderDirty && (
                    <div className={styles.categoryOrderBar}>
                      <button
                        type="button"
                        className={styles.cancelBtn}
                        onClick={() => setCategoryOrderDrafts({})}
                        disabled={savingCategoryOrder}
                      >
                        Reset
                      </button>
                      <button
                        type="button"
                        className={styles.addBtn}
                        onClick={handleSaveCategoryOrder}
                        disabled={savingCategoryOrder}
                      >
                        <Save size={15} /> {savingCategoryOrder ? 'Saving…' : 'Save order'}
                      </button>
                    </div>
                  )}
                </div>

                {categories.length === 0 ? (
                  <div className={styles.emptyState}>
                    <p>No categories yet. Add your first category!</p>
                  </div>
                ) : (
                  <div className={styles.categoriesGrid}>
                    {categories.map((category, index) => (
                      <motion.div
                        key={category._id}
                        className={styles.categoryItem}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.1 }}
                      >
                        <div className={styles.categoryIcon}>{category.icon}</div>
                        <div className={styles.categoryInfo}>
                          <h3>{category.name}</h3>
                          <label className={styles.categoryOrderField}>
                            Order
                            <input
                              type="number"
                              min="0"
                              step="1"
                              inputMode="numeric"
                              value={categoryOrderDrafts[category._id] ?? category.order}
                              onChange={(event) => setCategoryOrderDrafts((drafts) => ({
                                ...drafts,
                                [category._id]: event.target.value,
                              }))}
                              disabled={savingCategoryOrder}
                              aria-label={`Order for ${category.name}`}
                            />
                          </label>
                          <p className={styles.categorySlug}>/{category.slug}</p>
                        </div>
                        <div className={styles.categoryActions}>
                          <button
                            type="button"
                            onClick={() => startEditCategory(category)}
                            className={styles.moveBtnSmall}
                            aria-label={`Edit ${category.name}`}
                            title="Edit"
                          >
                            <Pencil size={15} />
                          </button>
                          <motion.button
                            onClick={() => handleDeleteCategory(category._id)}
                            className={styles.deleteBtnSmall}
                            whileHover={{ scale: 1.1 }}
                            whileTap={{ scale: 0.9 }}
                          >
                            <Trash2 size={15} />
                          </motion.button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Inventory Tab */}
          {activeTab === 'inventory' && (
            <section className={styles.workspacePanel}>
              <div className={styles.workspaceHeader}>
                <div>
                  <span className={styles.sectionEyebrow}>Availability</span>
                  <h1>Inventory</h1>
                  <p>Update stock quickly without opening the full product editor.</p>
                </div>
                <button type="button" className={styles.secondaryAction} onClick={fetchProducts}>
                  <RefreshCw size={15} /> Refresh stock
                </button>
              </div>

              {/* Summary boxes double as filters */}
              <div className={styles.inventoryMetrics}>
                {[
                  { key: 'all', label: 'Total listings', value: products.length },
                  { key: 'ok', label: 'Healthy stock', value: products.length - lowStockProducts.length - outOfStockProducts.length },
                  { key: 'low', label: 'Low stock', value: lowStockProducts.length, tone: 'warning' },
                  { key: 'out', label: 'Out of stock', value: outOfStockProducts.length, tone: 'danger' },
                ].map((metric) => (
                  <button
                    key={metric.key}
                    type="button"
                    className={styles.inventoryMetricButton}
                    data-tone={metric.tone}
                    data-active={inventoryFilter === metric.key}
                    aria-pressed={inventoryFilter === metric.key}
                    onClick={() => setInventoryView(metric.key)}
                  >
                    <span>{metric.label}</span>
                    <strong>{metric.value}</strong>
                  </button>
                ))}
              </div>

              <div className={styles.inventoryToolbar}>
                <div className={styles.searchBar}>
                  <input
                    type="search"
                    className={styles.searchInput}
                    placeholder="Search by product or category"
                    value={inventoryQuery}
                    onChange={(event) => { setInventoryQuery(event.target.value); setInventoryPage(1); }}
                    aria-label="Search inventory"
                  />
                </div>
                <span className={styles.inventoryCount}>
                  {filteredInventory.length === 0
                    ? 'No matches'
                    : `Showing ${(currentInventoryPage - 1) * INVENTORY_PAGE_SIZE + 1}–${Math.min(currentInventoryPage * INVENTORY_PAGE_SIZE, filteredInventory.length)} of ${filteredInventory.length}`}
                </span>
              </div>

              {products.length === 0 ? (
                <div className={styles.emptyState}>
                  <PackageSearch size={24} />
                  <p>No products are available to manage.</p>
                </div>
              ) : filteredInventory.length === 0 ? (
                <div className={styles.emptyState}>
                  <PackageSearch size={24} />
                  <p>No products match this search or filter.</p>
                  <button type="button" className={styles.secondaryAction} onClick={() => { setInventoryQuery(''); setInventoryView('all'); }}>
                    Show all products
                  </button>
                </div>
              ) : (
                <>
                  <div className={styles.inventoryTableWrap}>
                    <table className={styles.inventoryTable}>
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Current state</th>
                          <th>Quantity</th>
                          <th><span className={styles.visuallyHidden}>Action</span></th>
                        </tr>
                      </thead>
                      <tbody>
                        {inventoryPageItems.map(product => {
                          const stockValue = stockDrafts[product._id] ?? product.stock;
                          const stockState = stockStateOf(product);
                          return (
                            <tr key={product._id}>
                              <td className={styles.inventoryProductCell}>
                                <div className={styles.inventoryProduct}>
                                  <span className={styles.inventoryThumb}>
                                    <Image
                                      src={product.images?.[0] || product.image || '/rose.webp'}
                                      alt=""
                                      fill
                                      sizes="54px"
                                      style={{ objectFit: 'cover' }}
                                      unoptimized
                                    />
                                  </span>
                                  <span>
                                    <strong>{product.name}</strong>
                                    <small>{product.category}</small>
                                  </span>
                                </div>
                              </td>
                              <td className={styles.inventoryStateCell}><span className={styles.stockState} data-stock={stockState}>{stockState === 'out' ? 'Out of stock' : stockState === 'low' ? 'Low stock' : 'In stock'}</span></td>
                              <td className={styles.inventoryQtyCell}>
                                <label className={styles.stockInputLabel}>
                                  <span className={styles.visuallyHidden}>Stock for {product.name}</span>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min="0"
                                    max="99999"
                                    value={stockValue}
                                    onChange={(event) => setStockDrafts(prev => ({ ...prev, [product._id]: event.target.value }))}
                                  />
                                </label>
                              </td>
                              <td className={styles.inventoryActionCell}>
                                <button
                                  type="button"
                                  className={styles.saveStockButton}
                                  onClick={() => handleStockUpdate(product._id, stockValue)}
                                  disabled={String(stockValue) === String(product.stock)}
                                >
                                  <Save size={14} /> Save
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {inventoryPageCount > 1 && (
                    <nav className={styles.inventoryPager} aria-label="Inventory pages">
                      <button
                        type="button"
                        className={styles.pagerButton}
                        onClick={() => setInventoryPage(currentInventoryPage - 1)}
                        disabled={currentInventoryPage === 1}
                      >
                        ← Prev
                      </button>
                      {Array.from({ length: inventoryPageCount }, (_, i) => i + 1).map((page) => (
                        <button
                          key={page}
                          type="button"
                          className={styles.pagerButton}
                          data-active={page === currentInventoryPage}
                          aria-current={page === currentInventoryPage ? 'page' : undefined}
                          onClick={() => setInventoryPage(page)}
                        >
                          {page}
                        </button>
                      ))}
                      <button
                        type="button"
                        className={styles.pagerButton}
                        onClick={() => setInventoryPage(currentInventoryPage + 1)}
                        disabled={currentInventoryPage === inventoryPageCount}
                      >
                        Next →
                      </button>
                    </nav>
                  )}
                </>
              )}
            </section>
          )}

          {/* Banner Tab */}
          {activeTab === 'banner' && (
            <section className={styles.workspacePanel}>
              <div className={styles.workspaceHeader}>
                <div>
                  <span className={styles.sectionEyebrow}>Store messaging</span>
                  <h1>Announcement</h1>
                  <p>Publish one clear message across the top of the storefront.</p>
                </div>
                <span className={styles.visibilityBadge} data-active={bannerActive}>
                  {bannerActive ? <Eye size={14} /> : <EyeOff size={14} />}
                  {bannerActive ? 'Visible' : 'Hidden'}
                </span>
              </div>

              <div className={styles.bannerSection}>
                <motion.div
                  className={styles.bannerFormCard}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <div className={styles.formHeading}>
                    <span className={styles.sectionEyebrow}>Announcement bar</span>
                    <h2>Homepage message</h2>
                    <p>Keep it short, useful and easy to understand on mobile.</p>
                  </div>

                  <form onSubmit={handleBannerSubmit} className={styles.bannerForm}>
                    <div className={styles.formGroup}>
                      <label htmlFor="bannerText">Banner text</label>
                      <textarea
                        id="bannerText"
                        className={styles.bannerTextarea}
                        value={bannerText}
                        onChange={(e) => setBannerText(e.target.value)}
                        placeholder="Handmade in Mumbai · Pan-India delivery · Custom orders open"
                        maxLength={500}
                      />
                      <div className={`${styles.charCount} ${bannerText.length > 400 ? (bannerText.length > 480 ? styles.error : styles.warning) : ''}`}>
                        {bannerText.length}/500 characters
                      </div>
                    </div>

                    <div className={styles.toggleContainer}>
                      <div>
                        <strong>Show announcement</strong>
                        <span>Turn this off without deleting the saved text.</span>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={bannerActive}
                        className={`${styles.toggleSwitch} ${bannerActive ? styles.active : ''}`}
                        onClick={() => setBannerActive(!bannerActive)}
                      >
                        <span className={styles.toggleKnob}></span>
                      </button>
                    </div>

                    {bannerText && (
                      <div className={styles.bannerPreview}>
                        <div className={styles.bannerPreviewLabel}><Eye size={13} /> Storefront preview</div>
                        <div className={styles.bannerPreviewText}>{bannerText}</div>
                      </div>
                    )}

                    <motion.button
                      type="submit"
                      className={styles.submitBtn}
                      disabled={bannerLoading}
                      whileTap={{ scale: 0.98 }}
                    >
                      {bannerLoading ? <><span className={styles.buttonSpinner} /> Saving…</> : <><Save size={15} /> Save announcement</>}
                    </motion.button>
                  </form>
                </motion.div>

                <aside className={styles.bannerGuidance}>
                  <Megaphone size={22} />
                  <h2>What works well</h2>
                  <p>Use the banner for delivery updates, limited promotions or custom-order availability.</p>
                  <ul>
                    <li><Check size={14} /> Lead with the most useful detail.</li>
                    <li><Check size={14} /> Avoid long all-caps messages.</li>
                    <li><Check size={14} /> Hide it when there is no active update.</li>
                  </ul>
                </aside>
              </div>
            </section>
          )}

          {activeTab === 'commissions' && <CommissionPlacesPanel onMessage={setMessage} />}

          {/* Orders Tab */}
          {activeTab === 'orders' && (
            <section className={styles.workspacePanel}>
              <div className={styles.workspaceHeader}>
                <div>
                  <span className={styles.sectionEyebrow}>Fulfilment</span>
                  <h1>Orders</h1>
                  <p>Review customer details, payment information and delivery progress.</p>
                </div>
                <span className={styles.recordCount}>{orders.length} shown</span>
              </div>

              <div className={styles.orderToolbar}>
                <div className={styles.filterScroller} aria-label="Filter orders by status">
                  {/* Same vocabulary as the status dropdown. The old chips read
                      'Paid / Processing' while the dropdown said 'Confirmed /
                      Handmaking', so the two never lined up. */}
                  {ORDER_FILTERS.map(({ key, label }) => (
                    <button
                      type="button"
                      key={key}
                      className={`${styles.filterButton} ${ordersFilter === key ? styles.active : ''}`}
                      onClick={() => setOrdersFilter(key)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <button type="button" onClick={fetchOrders} className={styles.secondaryAction}>
                  <RefreshCw size={15} /> Refresh
                </button>
              </div>

              {ordersLoading ? (
                <div className={styles.loading}><span className={styles.loadingSpinner} /> Loading orders…</div>
              ) : orders.length === 0 ? (
                <div className={styles.emptyState}>
                  <PackageOpen size={24} />
                  <p>No orders found{ordersFilter !== 'all' ? ` under “${ORDER_FILTERS.find((f) => f.key === ordersFilter)?.label || ordersFilter}”` : ''}.</p>
                </div>
              ) : (
                <>
                  <div className={styles.orderSummary}>
                    <div className={styles.summaryMetric}>
                      <span>Confirmed orders</span>
                      <strong>{confirmedOrders.length}</strong>
                    </div>
                    <div className={styles.summaryMetric} data-accent="rose">
                      <span>Revenue</span>
                      <strong>₹{totalRevenue.toFixed(0)}</strong>
                    </div>
                    <div className={styles.summaryMetric}>
                      <span>Online paid</span>
                      <strong>{onlineOrders.length}</strong>
                    </div>
                    <div className={styles.summaryMetric}>
                      <span>Cash on delivery</span>
                      <strong>{codOrders.length}</strong>
                    </div>
                  </div>

                  <div className={styles.ordersList}>
                    {orders.map((order, index) => {
                      const fulfillmentStatus = resolveFulfillmentStatus(order);
                      const paymentBadge = getPaymentBadge(order);
                      const allowedNext = ALLOWED_FULFILLMENT_TRANSITIONS[fulfillmentStatus] || [];
                      return (
                      <motion.article
                        key={order._id}
                        className={styles.orderCard}
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(index * 0.035, 0.25) }}
                      >
                        <header className={styles.orderCardHeader}>
                          <div className={styles.orderIdentity}>
                            <span className={styles.orderIcon}>{order.paymentMethod === 'cod' ? <Truck size={18} /> : <CreditCard size={18} />}</span>
                            <div>
                              <span className={styles.sectionEyebrow}>Order</span>
                              <h2>#{order.orderId?.slice(0, 20) || order._id?.slice(-8)}</h2>
                              <p><CalendarDays size={12} /> {new Date(order.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</p>
                            </div>
                          </div>
                          <div className={styles.orderBadges}>
                            {order.isTest && <span className={styles.testBadge}>Test order</span>}
                            {order.isGuest && <span className={styles.guestBadge}><UserRound size={12} /> Guest</span>}
                            <span className={styles.paymentBadge} data-method={order.paymentMethod === 'cod' ? 'cod' : 'online'}>
                              {order.paymentMethod === 'cod' ? 'Cash on delivery' : 'Online payment'}
                            </span>
                            {canEditPaymentStatus(order) ? (
                              <select
                                aria-label={`Payment status for order ${order.orderId || order._id}`}
                                value={order.paymentStatus}
                                onChange={(event) => updateOrderPayment(order._id, event.target.value)}
                                className={styles.statusSelect}
                                data-status={paymentBadge.tone}
                              >
                                <option value="cod_due">Payment pending</option>
                                <option value="paid">Payment paid</option>
                              </select>
                            ) : (
                              <span className={styles.statusPill} data-status={paymentBadge.tone}>
                                {paymentBadge.label}
                              </span>
                            )}
                            <select
                              aria-label={`Status for order ${order.orderId || order._id}`}
                              value={fulfillmentStatus}
                              onChange={(event) => updateOrderStatus(order._id, event.target.value)}
                              className={styles.statusSelect}
                              data-status={fulfillmentTone(fulfillmentStatus)}
                              disabled={allowedNext.length === 0}
                              title={allowedNext.length === 0
                                ? `${FULFILLMENT_LABELS[fulfillmentStatus]} is final — this order can no longer be moved.`
                                : undefined}
                            >
                              {/* Only reachable stages are selectable, so the control can
                                  no longer offer a change the API will reject. */}
                              {FULFILLMENT_STATUSES.map(status => (
                                <option
                                  key={status}
                                  value={status}
                                  disabled={status !== fulfillmentStatus && !allowedNext.includes(status)}
                                >
                                  {FULFILLMENT_LABELS[status]}
                                </option>
                              ))}
                            </select>
                            <button type="button" className={styles.testToggle} onClick={() => toggleTestOrder(order)}>
                              {order.isTest ? 'Count as real order' : 'Mark as test order'}
                            </button>
                          </div>
                        </header>

                        <div className={styles.orderBody}>
                          <section className={styles.customerPanel}>
                            <div className={styles.subpanelHeading}><UserRound size={15} /><strong>Customer</strong></div>
                            <div className={styles.customerName}>{order.customer?.name || 'Name not provided'}</div>
                            <a className={styles.customerLine} href={order.customer?.email ? `mailto:${order.customer.email}` : undefined}>
                              <Mail size={13} /> {order.customer?.email || 'Email not provided'}
                            </a>
                            <a className={styles.customerLine} href={order.customer?.phone ? `tel:${order.customer.phone}` : undefined}>
                              <Phone size={13} /> {order.customer?.phone || 'Phone not provided'}
                            </a>
                            <div className={styles.customerLine}><MapPin size={13} /> <span>{order.customer?.address || 'Address not provided'}</span></div>
                            {order.customer?.notes && <div className={styles.customerNote}>“{order.customer.notes}”</div>}
                          </section>

                          <section className={styles.orderItemsPanel}>
                            <div className={styles.subpanelHeading}><ShoppingBag size={15} /><strong>Items</strong><span>{order.items?.length || 0}</span></div>
                            {order.items && order.items.length > 0 ? (
                              <div className={styles.orderItems}>
                                {order.items.map((item, itemIndex) => (
                                  <div key={`${item.name}-${itemIndex}`} className={styles.orderItem}>
                                    <span className={styles.orderItemImage}>
                                      {item.image ? (
                                        <Image src={item.image} alt="" fill sizes="46px" style={{ objectFit: 'cover' }} unoptimized />
                                      ) : (
                                        <ImageIcon size={16} />
                                      )}
                                    </span>
                                    <span className={styles.orderItemCopy}>
                                      <strong>{item.name}</strong>
                                      <small>Quantity {item.quantity}</small>
                                    </span>
                                    {item.stock !== undefined && (
                                      <span className={styles.itemAvailability} data-stock={item.stock === 0 ? 'out' : item.stock <= 3 ? 'low' : 'ok'}>
                                        {item.stock === 0 ? 'Out' : item.stock <= 3 ? `${item.stock} left` : 'Available'}
                                      </span>
                                    )}
                                    <strong className={styles.orderItemPrice}>₹{(item.price * item.quantity).toFixed(2)}</strong>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className={styles.compactEmpty}>No line items available.</div>
                            )}
                          </section>
                        </div>

                        <OrderShipmentPanel
                          order={order}
                          courierOptions={courierOptions}
                          onUpdated={mergeOrder}
                          onMessage={({ type, text }) => flash(type, text, type === 'error' ? 4000 : 2400)}
                        />

                        <footer className={styles.orderFooter}>
                          <div className={styles.paymentReference}>
                            {order.paymentId ? <><CreditCard size={13} /> {order.paymentId}</> : <><Truck size={13} /> Payment collected on delivery</>}
                          </div>
                          <div className={styles.orderTotals}>
                            <div className={styles.totalLine}>
                              <span>Shipping</span>
                              <strong data-tone={order.shippingCharges === 0 ? 'success' : 'default'}>{order.shippingCharges > 0 ? `₹${order.shippingCharges}` : 'Free'}</strong>
                            </div>
                            {order.discountAmount > 0 && (
                              <div className={styles.totalLine} data-tone="discount">
                                <span><TicketPercent size={12} /> Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
                                <strong>-₹{order.discountAmount}</strong>
                              </div>
                            )}
                            <div className={styles.totalGrand}>
                              <span>Total</span>
                              <strong>₹{order.amount}</strong>
                            </div>
                          </div>
                        </footer>
                      </motion.article>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          )}

          {/* Coupons Tab */}
          {activeTab === 'coupons' && (
            <section className={styles.workspacePanel}>
              <div className={styles.workspaceHeader}>
                <div>
                  <span className={styles.sectionEyebrow}>Promotions</span>
                  <h1>Coupons</h1>
                  <p>Create controlled discounts and monitor how often each code is used.</p>
                </div>
                <button type="button" className={styles.addBtn} onClick={() => setShowCouponForm(!showCouponForm)}>
                  {showCouponForm ? <><X size={15} /> Close form</> : <><Plus size={15} /> Create coupon</>}
                </button>
              </div>

              {showCouponForm && (
                <motion.div className={styles.formCard} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
                  <div className={styles.formHeading}>
                    <span className={styles.sectionEyebrow}>New promotion</span>
                    <h2>Create discount code</h2>
                    <p>Set the value, conditions and optional expiry before publishing.</p>
                  </div>
                  <form onSubmit={handleCouponSubmit} className={styles.categoryForm}>
                    <div className={styles.formRow}>
                      <div className={styles.formGroup}>
                        <label htmlFor="couponCode">Coupon code *</label>
                        <input id="couponCode" type="text" name="code" value={couponFormData.code} onChange={handleCouponInputChange} placeholder="WELCOME10" required className={styles.uppercaseInput} />
                      </div>
                      <div className={styles.formGroup}>
                        <label htmlFor="discountType">Discount type *</label>
                        <select id="discountType" name="discountType" value={couponFormData.discountType} onChange={handleCouponInputChange} required>
                          <option value="percentage">Percentage (%)</option>
                          <option value="fixed">Fixed amount (₹)</option>
                        </select>
                      </div>
                      <div className={styles.formGroup}>
                        <label htmlFor="discountValue">Discount value *</label>
                        <input id="discountValue" type="number" name="discountValue" value={couponFormData.discountValue} onChange={handleCouponInputChange} placeholder={couponFormData.discountType === 'percentage' ? '10' : '100'} required min="1" />
                      </div>
                    </div>
                    <div className={styles.formRow}>
                      <div className={styles.formGroup}>
                        <label htmlFor="minOrderValue">Minimum order value</label>
                        <input id="minOrderValue" type="number" name="minOrderValue" value={couponFormData.minOrderValue} onChange={handleCouponInputChange} min="0" />
                      </div>
                      <div className={styles.formGroup}>
                        <label htmlFor="maxUses">Maximum uses</label>
                        <input id="maxUses" type="number" name="maxUses" value={couponFormData.maxUses} onChange={handleCouponInputChange} placeholder="Unlimited" min="1" />
                      </div>
                      <div className={styles.formGroup}>
                        <label htmlFor="validUntil">Expiry date</label>
                        <input id="validUntil" type="date" name="validUntil" value={couponFormData.validUntil} onChange={handleCouponInputChange} />
                      </div>
                    </div>
                    <div className={styles.formGroup}>
                      <label className={styles.checkboxLabel}>
                        <input type="checkbox" name="isActive" checked={couponFormData.isActive} onChange={handleCouponInputChange} />
                        <span>Make this coupon active immediately</span>
                      </label>
                    </div>
                    <motion.button type="submit" className={styles.submitBtn} whileTap={{ scale: 0.98 }}>
                      <BadgePercent size={15} /> Create coupon
                    </motion.button>
                  </form>
                </motion.div>
              )}

              <div className={styles.categoriesSection}>
                <div className={styles.panelHeader}>
                  <div>
                    <span className={styles.sectionEyebrow}>Available codes</span>
                    <h2>Manage coupons</h2>
                  </div>
                  <span className={styles.recordCount}>{coupons.length} total</span>
                </div>

                {couponsLoading ? (
                  <div className={styles.loading}><span className={styles.loadingSpinner} /> Loading coupons…</div>
                ) : coupons.length === 0 ? (
                  <div className={styles.emptyState}>
                    <TicketPercent size={24} />
                    <p>No coupons yet. Create one when you are ready to run a promotion.</p>
                  </div>
                ) : (
                  <div className={styles.couponGrid}>
                    {coupons.map((coupon, index) => (
                      <motion.article
                        key={coupon._id}
                        className={styles.couponCard}
                        data-active={coupon.isActive}
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: Math.min(index * 0.04, 0.22) }}
                      >
                        <div className={styles.couponTopline}>
                          <span className={styles.couponCode}><Tag size={13} /> {coupon.code}</span>
                          <div className={styles.couponActions}>
                            <button
                              type="button"
                              className={styles.iconAction}
                              onClick={() => handleCouponToggle(coupon._id, coupon.isActive)}
                              title={coupon.isActive ? 'Deactivate coupon' : 'Activate coupon'}
                              aria-label={coupon.isActive ? 'Deactivate coupon' : 'Activate coupon'}
                            >
                              {coupon.isActive ? <Eye size={15} /> : <EyeOff size={15} />}
                            </button>
                            <button
                              type="button"
                              className={`${styles.iconAction} ${styles.dangerAction}`}
                              onClick={() => handleDeleteCoupon(coupon._id)}
                              title="Delete coupon"
                              aria-label="Delete coupon"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </div>
                        <div className={styles.couponValue}>
                          <strong>{coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : `₹${coupon.discountValue}`}</strong>
                          <span>off</span>
                        </div>
                        <p>Minimum order ₹{coupon.minOrderValue}</p>
                        <div className={styles.couponMeta}>
                          <span>Used {coupon.usageCount}{coupon.maxUses ? ` / ${coupon.maxUses}` : ''}</span>
                          <span>{coupon.validUntil ? `Until ${new Date(coupon.validUntil).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}` : 'No expiry'}</span>
                        </div>
                        <span className={styles.couponState}>{coupon.isActive ? 'Active' : 'Inactive'}</span>
                      </motion.article>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Customer love tab — general reviews, separate from product reviews */}
          {activeTab === 'testimonials' && <TestimonialsPanel onMessage={setMessage} />}

          {/* Users Tab */}
          {activeTab === 'users' && (
            <section className={styles.workspacePanel}>
              <div className={styles.workspaceHeader}>
                <div>
                  <span className={styles.sectionEyebrow}>Customer directory</span>
                  <h1>Customers</h1>
                  <p>View registered shoppers and export their contact details for store operations.</p>
                </div>
                <div className={styles.headerButtonGroup}>
                  <button type="button" onClick={handleExportEmails} className={styles.secondaryAction}>
                    <Download size={15} /> Export CSV
                  </button>
                  <button type="button" onClick={fetchUsers} className={styles.secondaryAction}>
                    <RefreshCw size={15} /> Refresh
                  </button>
                </div>
              </div>

              {usersLoading ? (
                <div className={styles.loading}><span className={styles.loadingSpinner} /> Loading customers…</div>
              ) : users.length === 0 ? (
                <div className={styles.emptyState}>
                  <UsersRound size={24} />
                  <p>No registered customers found.</p>
                </div>
              ) : (
                <div className={styles.customerGrid}>
                  {users.map((customer, index) => (
                    <motion.article
                      key={customer.id}
                      className={styles.customerCard}
                      initial={{ opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(index * 0.035, 0.22) }}
                    >
                      <div className={styles.customerCardTop}>
                        {customer.imageUrl ? (
                          <img src={customer.imageUrl} alt="" className={styles.customerPhoto} />
                        ) : (
                          <span className={styles.customerInitial}>{(customer.firstName?.[0] || customer.email?.[0] || '?').toUpperCase()}</span>
                        )}
                        <a
                          className={styles.iconAction}
                          href={customer.email ? `mailto:${customer.email}` : undefined}
                          aria-label={`Email ${customer.firstName || 'customer'}`}
                          title="Send email"
                        >
                          <Mail size={15} />
                        </a>
                      </div>
                      <div className={styles.customerCardCopy}>
                        <h2>{[customer.firstName, customer.lastName].filter(Boolean).join(' ') || 'Unnamed customer'}</h2>
                        <a href={customer.email ? `mailto:${customer.email}` : undefined}>{customer.email || 'Email unavailable'}</a>
                      </div>
                      <div className={styles.customerJoined}>
                        <CalendarDays size={13} />
                        Joined {new Date(customer.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                      </div>
                    </motion.article>
                  ))}
                </div>
              )}
            </section>
          )}
        </div >
      </div >
    </>
  );
}

export default function ProtectedAdminDashboard() {
  return (
    <ProtectedRoute>
      <AdminDashboard />
    </ProtectedRoute>
  );
}
