// src/pages/admin/AdminDashboard.tsx
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingBag,
  IndianRupee,
  Clock,
  CheckCircle2,
  Phone,
  Mail,
  RefreshCw,
  LogOut,
  Search,
  MessageSquare,
  Globe,
  ExternalLink,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Package,
  Plus,
  Pencil,
  Trash2,
  Upload,
  Image as ImageIcon,
  X,
  Save,
  Check,
  KeyRound,
  Eye,
  EyeOff,
  Lock,
  User,
  Download,
  Calendar,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Product, PriceOption } from '../../types';
import { useProductsStore } from '../../store/productsStore';
import {
  compressImageFile,
  compressImageDataUrl,
  getDataUrlSizeBytes,
  formatFileSize,
} from '../../utils/imageCompressor';
import {
  ReportMode,
  toLocalYMD,
  filterOrdersForReport,
  computeReportSummary,
  downloadCsvReport,
  printPdfReport,
} from '../../utils/reportExport';

interface OrderItem {
  product: { name: string };
  selectedWeight: { weight: string; price: number };
  quantity: number;
}

interface OrderRecord {
  id: string;
  items: OrderItem[];
  total: number | string;
  status: string;
  payment_method: string;
  payment_status: string;
  address: {
    fullName?: string;
    receiverName?: string;
    name?: string;
    phone?: string;
    receiverPhone?: string;
    email?: string;
    receiverEmail?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
    service?: string;
    branchId?: string;
    branchName?: string;
    branchAddress?: string;
    branchPhone?: string;
    branchDigiPin?: string;
    contactPerson?: string;
  };
  created_at: string;
  estimated_delivery?: string;
}

interface FeedbackRecord {
  id: string;
  name: string;
  phone?: string;
  email: string;
  subject?: string;
  message: string;
  created_at: string;
}

interface ExportRecord {
  id: string;
  company_name?: string;
  contact_name: string;
  phone: string;
  email: string;
  country: string;
  products?: string;
  quantity?: string;
  message?: string;
  status: string;
  created_at: string;
}

interface UnmatchedRazorpayPayment {
  paymentId: string;
  orderId: string | null;
  amount: number;
  method: string;
  receiverName: string;
  receiverPhone: string;
  email: string;
  branch: string;
  createdAt: string;
}

interface AdminStats {
  totalRevenue: number;
  totalOrders: number;
  pendingOrdersCount: number;
  confirmedOrdersCount: number;
  deliveredOrdersCount: number;
  upiCount: number;
  upiTotal: number;
  codCount: number;
  codTotal: number;
  pendingPaymentsCount: number;
  pendingPaymentTotal: number;
  paidPaymentsCount: number;
  paidPaymentTotal: number;
  feedbacksCount: number;
  exportRequestsCount: number;
}

const emptyProduct: Product = {
  id: '',
  name: '',
  nameTa: '',
  slug: '',
  variety: 'Basmati',
  varietyTa: 'பாஸ்மதி',
  description: '',
  descriptionTa: '',
  longDescription: '',
  longDescriptionTa: '',
  image: '/assets/rice-bowl.jpg',
  images: ['/assets/rice-bowl.jpg'],
  grainLength: '8.0mm',
  aroma: 'Natural',
  moisture: '≤12.5%',
  cookingTime: '18 min',
  bestFor: ['Daily Cooking', 'Special Meals'],
  badges: ['Premium Quality'],
  prices: [
    { weight: '1 kg', weightKg: 1, price: 90, originalPrice: 100 },
    { weight: '5 kg', weightKg: 5, price: 430, originalPrice: 480 },
    { weight: '25 kg', weightKg: 25, price: 2100, originalPrice: 2350 },
  ],
  stock: 100,
  rating: 5.0,
  reviews: 12,
  isWholesaleAvailable: true,
  minWholesaleQty: 50,
};

export default function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [feedbacks, setFeedbacks] = useState<FeedbackRecord[]>([]);
  const [exportRequests, setExportRequests] = useState<ExportRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'orders' | 'products' | 'feedbacks' | 'export'>('orders');

  // Products management state
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [imageUploadTab, setImageUploadTab] = useState<'upload' | 'url'>('upload');
  const [compressingImage, setCompressingImage] = useState(false);
  const [showCredentialsModal, setShowCredentialsModal] = useState(false);
  const [adminUsername, setAdminUsername] = useState(() => localStorage.getItem('admin_user') || 'admin');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newUsername, setNewUsername] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [changingCredentials, setChangingCredentials] = useState(false);

  const [orderSearch, setOrderSearch] = useState('');
  const [paymentMethodFilter, setPaymentMethodFilter] = useState('all');
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all');
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [testingEmail, setTestingEmail] = useState(false);
  const [dbWarning, setDbWarning] = useState<string | null>(null);
  const [isQuotaExceeded, setIsQuotaExceeded] = useState(false);
  const [unmatchedPayments, setUnmatchedPayments] = useState<UnmatchedRazorpayPayment[]>([]);
  const [recordingPaymentId, setRecordingPaymentId] = useState<string | null>(null);

  // Sales report download state
  const todayYMD = toLocalYMD(new Date());
  const [reportMode, setReportMode] = useState<ReportMode>('day');
  const [reportDay, setReportDay] = useState(todayYMD);
  const [reportMonth, setReportMonth] = useState(todayYMD.slice(0, 7));
  const [reportYear, setReportYear] = useState(todayYMD.slice(0, 4));
  const [reportFromDate, setReportFromDate] = useState(`${todayYMD.slice(0, 7)}-01`);
  const [reportToDate, setReportToDate] = useState(todayYMD);

  const navigate = useNavigate();
  const token = localStorage.getItem('admin_token');

  const fetchData = async () => {
    if (!token) {
      navigate('/admin/login');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin/data', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (res.status === 401) {
        localStorage.removeItem('admin_token');
        navigate('/admin/login');
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load admin data');

      setStats(data.stats);
      const parsedOrders = (data.orders || []).map((o: any) => {
        let items = o.items;
        if (typeof items === 'string') {
          try {
            items = JSON.parse(items);
            if (typeof items === 'string') items = JSON.parse(items);
          } catch {
            items = [];
          }
        }
        let address = o.address;
        if (typeof address === 'string') {
          try {
            address = JSON.parse(address);
            if (typeof address === 'string') address = JSON.parse(address);
          } catch {
            address = {};
          }
        }
        return {
          ...o,
          items: Array.isArray(items) ? items : [],
          address: address || {},
        };
      });
      setOrders(parsedOrders);
      setFeedbacks(data.feedbacks || []);
      setExportRequests(data.exportRequests || []);
      setUnmatchedPayments(data.unmatchedRazorpayPayments || []);
      if (data.recoveredRazorpayCount > 0) {
        toast.success(`Auto-recovered ${data.recoveredRazorpayCount} paid Razorpay order(s)!`, { duration: 5000 });
      }
      if (data.dbWarning) {
        setDbWarning(data.dbWarning);
        setIsQuotaExceeded(Boolean(data.isQuota));
      } else {
        setDbWarning(null);
        setIsQuotaExceeded(false);
      }
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Error fetching dashboard data';
      toast.error(errorMsg);
    } finally {
      setLoading(false);
    }
  };

  const fetchAdminProducts = async () => {
    try {
      const res = await fetch('/api/admin/products', {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          setAdminProducts(data);
          return;
        }
      }
    } catch (err) {
      console.warn('Could not fetch products from admin endpoint:', err);
    }
    // Fallback to store products
    setAdminProducts(useProductsStore.getState().products);
  };

  useEffect(() => {
    fetchData();
    fetchAdminProducts();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('admin_token');
    localStorage.removeItem('admin_user');
    toast.success('Signed out');
    navigate('/admin/login');
  };

  const handleUpdateOrderStatus = async (id: string, newStatus: string, newPaymentStatus?: string) => {
    setUpdatingOrderId(id);
    try {
      const res = await fetch('/api/admin/orders', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          id,
          status: newStatus,
          paymentStatus: newPaymentStatus,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');

      toast.success(`Order ${id} updated to ${newStatus}`);
      fetchData();
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : 'Update failed';
      toast.error(errorMsg);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleTestEmail = async () => {
    setTestingEmail(true);
    try {
      const res = await fetch('/api/admin/data', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send test email');
      toast.success(data.message || 'Test email sent successfully! Check your inbox.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to send test email';
      toast.error(msg);
    } finally {
      setTestingEmail(false);
    }
  };

  const handleOpenCredentialsModal = () => {
    const current = localStorage.getItem('admin_user') || 'admin';
    setNewUsername(current);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setShowCredentialsModal(true);
  };

  const handleChangeCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      toast.error('Current password is required to save changes');
      return;
    }

    const currentSavedUser = localStorage.getItem('admin_user') || 'admin';
    const trimmedNewUser = newUsername.trim();
    const isUserChanging = trimmedNewUser !== '' && trimmedNewUser !== currentSavedUser;
    const isPassChanging = Boolean(newPassword);

    if (!isUserChanging && !isPassChanging) {
      toast.error('No changes entered. Please update your username or password.');
      return;
    }

    if (isUserChanging && trimmedNewUser.length < 3) {
      toast.error('Username must be at least 3 characters long');
      return;
    }

    if (isPassChanging) {
      if (newPassword.length < 6) {
        toast.error('New password must be at least 6 characters long');
        return;
      }
      if (newPassword !== confirmPassword) {
        toast.error('New passwords do not match');
        return;
      }
    }

    setChangingCredentials(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          currentPassword,
          newUsername: isUserChanging ? trimmedNewUser : undefined,
          newPassword: isPassChanging ? newPassword : undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update credentials');

      toast.success(data.message || 'Credentials updated successfully!');
      if (data.username) {
        localStorage.setItem('admin_user', data.username);
        setAdminUsername(data.username);
      }
      if (data.token) {
        localStorage.setItem('admin_token', data.token);
      }
      setShowCredentialsModal(false);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error updating credentials';
      toast.error(msg);
    } finally {
      setChangingCredentials(false);
    }
  };

  // Product CRUD Handlers
  const handleOpenAddProduct = () => {
    setIsNewProduct(true);
    setEditingProduct({
      ...emptyProduct,
      id: `rm-${Date.now()}`,
    });
  };

  const handleOpenEditProduct = (prod: Product) => {
    setIsNewProduct(false);
    setEditingProduct({ ...prod });
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingProduct) return;

    // Reset input so user can re-select if needed
    e.target.value = '';

    if (file.size > 30 * 1024 * 1024) {
      toast.error('Image size must be less than 30MB');
      return;
    }

    setCompressingImage(true);
    const toastId = toast.loading('Auto-compressing image...');

    try {
      const res = await compressImageFile(file, {
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.82,
        maxSizeBytes: 600 * 1024,
      });

      setEditingProduct((prev) => {
        if (!prev) return null;
        return {
          ...prev,
          image: res.dataUrl,
          images: [res.dataUrl, ...(prev.images?.slice(1) || [])],
        };
      });

      const orig = formatFileSize(res.originalSizeBytes);
      const comp = formatFileSize(res.compressedSizeBytes);
      toast.success(`Image auto-compressed: ${orig} → ${comp}!`, { id: toastId });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error compressing image';
      toast.error(msg, { id: toastId });
    } finally {
      setCompressingImage(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;

    if (!editingProduct.name.trim()) {
      toast.error('Product name is required');
      return;
    }

    setSavingProduct(true);
    try {
      let productToSave = { ...editingProduct };

      // Pre-save safety auto-compression:
      // If image is a raw data URL > 600KB, auto-compress to avoid Vercel 413 payload limit
      if (
        productToSave.image &&
        productToSave.image.startsWith('data:image/') &&
        getDataUrlSizeBytes(productToSave.image) > 600 * 1024
      ) {
        toast.loading('Auto-compressing image before saving...', { id: 'pre-save-compress' });
        try {
          const res = await compressImageDataUrl(productToSave.image, {
            maxWidth: 1200,
            maxHeight: 1200,
            quality: 0.8,
            maxSizeBytes: 500 * 1024,
          });
          productToSave.image = res.dataUrl;
          productToSave.images = [res.dataUrl, ...(productToSave.images?.slice(1) || [])];
        } catch {
          // Continue if pre-save compression fails
        } finally {
          toast.dismiss('pre-save-compress');
        }
      }

      const method = isNewProduct ? 'POST' : 'PUT';
      const res = await fetch('/api/admin/products', {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(productToSave),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save product');

      toast.success(isNewProduct ? 'New product created!' : 'Product updated successfully!');
      setEditingProduct(null);
      await fetchAdminProducts();
      await useProductsStore.getState().fetchProducts({ forceFresh: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error saving product';
      toast.error(msg, { duration: 6000 });
      if (msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('neon')) {
        setDbWarning('Neon database free compute quota exceeded. Product modifications are paused.');
        setIsQuotaExceeded(true);
      }
    } finally {
      setSavingProduct(false);
    }
  };

  const handleDeleteProduct = async (id: string, name: string) => {
    if (!window.confirm(`Are you sure you want to delete "${name}"? This cannot be undone.`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/products?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete product');

      toast.success(`Product "${name}" deleted`);
      await fetchAdminProducts();
      await useProductsStore.getState().fetchProducts({ forceFresh: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error deleting product';
      toast.error(msg, { duration: 6000 });
      if (msg.toLowerCase().includes('quota') || msg.toLowerCase().includes('neon')) {
        setDbWarning('Neon database free compute quota exceeded. Product modifications are paused.');
        setIsQuotaExceeded(true);
      }
    }
  };

  const handleAddPriceTier = () => {
    if (!editingProduct) return;
    const newTier: PriceOption = {
      weight: '10 kg',
      weightKg: 10,
      price: 850,
      originalPrice: 950,
    };
    setEditingProduct({
      ...editingProduct,
      prices: [...editingProduct.prices, newTier],
    });
  };

  const handleRemovePriceTier = (index: number) => {
    if (!editingProduct) return;
    if (editingProduct.prices.length <= 1) {
      toast.error('Product must have at least one pack size/price');
      return;
    }
    const updated = editingProduct.prices.filter((_, i) => i !== index);
    setEditingProduct({
      ...editingProduct,
      prices: updated,
    });
  };

  const handlePriceChange = (index: number, field: keyof PriceOption, val: string | number) => {
    if (!editingProduct) return;
    const updated = [...editingProduct.prices];
    updated[index] = {
      ...updated[index],
      [field]: val,
    };
    setEditingProduct({
      ...editingProduct,
      prices: updated,
    });
  };

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      if (orderSearch) {
        const q = orderSearch.toLowerCase();
        const idMatch = o.id.toLowerCase().includes(q);
        const nameMatch = (o.address?.receiverName || o.address?.fullName || o.address?.name)?.toLowerCase().includes(q);
        const phoneMatch = (o.address?.receiverPhone || o.address?.phone)?.includes(q);
        const branchMatch = (o.address?.branchName || o.address?.city)?.toLowerCase().includes(q);
        if (!idMatch && !nameMatch && !phoneMatch && !branchMatch) return false;
      }
      if (paymentMethodFilter !== 'all' && o.payment_method !== paymentMethodFilter) return false;
      if (paymentStatusFilter !== 'all' && o.payment_status !== paymentStatusFilter) return false;
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      return true;
    });
  }, [orders, orderSearch, paymentMethodFilter, paymentStatusFilter, orderStatusFilter]);

  const availableYears = useMemo(() => {
    const currentY = new Date().getFullYear();
    const yearSet = new Set<string>([String(currentY), String(currentY - 1)]);
    for (const o of orders) {
      const y = toLocalYMD(o.created_at).slice(0, 4);
      if (y) yearSet.add(y);
    }
    return Array.from(yearSet).sort((a, b) => Number(b) - Number(a));
  }, [orders]);

  const reportData = useMemo(() => {
    return filterOrdersForReport(orders, {
      mode: reportMode,
      day: reportDay,
      month: reportMonth,
      year: reportYear,
      fromDate: reportFromDate,
      toDate: reportToDate,
    });
  }, [orders, reportMode, reportDay, reportMonth, reportYear, reportFromDate, reportToDate]);

  const reportSummary = useMemo(() => computeReportSummary(reportData.filtered), [reportData.filtered]);

  const handleRecordUnmatchedPayment = async (p: UnmatchedRazorpayPayment) => {
    const note = window.prompt(
      `Enter rice variety / bag details for ${p.receiverName} (₹${p.amount}) or leave default:`,
      `Razorpay Paid Order (${p.paymentId})`
    );
    if (note === null) return;

    setRecordingPaymentId(p.paymentId);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [
            {
              product: { name: note.trim() || `Razorpay Paid Order (${p.paymentId})` },
              selectedWeight: { weight: 'As paid', price: p.amount },
              quantity: 1,
            },
          ],
          total: p.amount,
          paymentMethod: 'razorpay',
          address: {
            fullName: p.receiverName,
            receiverName: p.receiverName,
            phone: p.receiverPhone,
            receiverPhone: p.receiverPhone,
            email: p.email,
            receiverEmail: p.email,
            branchName: p.branch,
            service: 'Parcel Counter',
            city: p.branch,
            razorpayPaymentId: p.paymentId,
            razorpayOrderId: p.orderId || undefined,
          },
        }),
      });
      if (!res.ok) throw new Error('Failed to record order');
      toast.success(`Order recorded for ${p.receiverName} (₹${p.amount})`);
      await fetchData();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to record order');
    } finally {
      setRecordingPaymentId(null);
    }
  };

  const handleDownloadCsv = () => {
    if (reportMode === 'custom' && reportFromDate && reportToDate && reportFromDate > reportToDate) {
      toast.error('Start date cannot be after end date');
      return;
    }
    if (reportData.filtered.length === 0) {
      toast.error('No orders found for the selected period');
      return;
    }
    downloadCsvReport(reportData.filtered, reportData.periodLabel, reportData.filenameSlug);
    toast.success(`Downloaded ${reportData.periodLabel} (${reportData.filtered.length} orders)`);
  };

  const handlePrintReport = () => {
    if (reportMode === 'custom' && reportFromDate && reportToDate && reportFromDate > reportToDate) {
      toast.error('Start date cannot be after end date');
      return;
    }
    if (reportData.filtered.length === 0) {
      toast.error('No orders found for the selected period');
      return;
    }
    const opened = printPdfReport(reportData.filtered, reportData.periodLabel);
    if (!opened) {
      toast.error('Please allow pop-ups in your browser to print or save as PDF');
    }
  };

  const filteredAdminProducts = useMemo(() => {
    return adminProducts.filter((p) => {
      if (!productSearch) return true;
      const q = productSearch.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.variety.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q)
      );
    });
  }, [adminProducts, productSearch]);

  if (!token) return null;

  return (
    <main className="min-h-screen pt-8 sm:pt-10 pb-24 px-4 sm:px-6 lg:px-8 bg-[#faf8f5] text-[#1c1917]">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#e8e2d5] pb-6">
          <div className="flex items-center gap-3.5">
            <img
              src="/assets/logo.jpeg"
              alt="Hariharan Traders"
              className="w-12 h-12 rounded-full object-cover ring-2 ring-[#d4a017] shadow-sm shrink-0"
            />
            <div>
              <div className="flex items-center gap-3">
                <span className="bg-[#fefce8] border border-[#d4a017] text-[#926b09] px-3 py-0.5 rounded-full text-xs font-bold uppercase tracking-widest shadow-sm">
                  Management Portal
                </span>
                <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full text-xs font-semibold flex items-center gap-1.5"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>Live Supabase Connected</span>
              </div>
              <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1c1917] mt-1">
                Hariharan Traders Dashboard
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 bg-white hover:bg-[#faf8f5] text-stone-700 px-3.5 py-2.5 rounded-xl text-sm border border-[#e8e2d5] font-semibold transition-colors shadow-sm"
              title="Open public store in a new tab"
            >
              <ExternalLink className="w-4 h-4 text-[#b7860e]" />
              View Store
            </a>
            <button
              onClick={handleTestEmail}
              disabled={testingEmail}
              className="flex items-center gap-2 bg-white hover:bg-[#faf8f5] text-stone-700 px-4 py-2.5 rounded-xl text-sm border border-[#e8e2d5] font-semibold transition-colors disabled:opacity-50 shadow-sm"
              title="Verify SMTP configuration by sending a test email"
            >
              <Mail className={`w-4 h-4 text-[#b7860e] ${testingEmail ? 'animate-bounce' : ''}`} />
              {testingEmail ? 'Sending Test...' : 'Test SMTP'}
            </button>
            <button
              onClick={handleOpenCredentialsModal}
              className="flex items-center gap-2 bg-white hover:bg-[#fefce8] text-stone-700 hover:text-[#1c1917] px-4 py-2.5 rounded-xl text-sm border border-[#e8e2d5] hover:border-[#d4a017] font-semibold transition-colors shadow-sm"
              title="Change your admin username and password"
            >
              <KeyRound className="w-4 h-4 text-[#b7860e]" />
              Change Credentials
            </button>
            <button
              onClick={() => {
                fetchData();
                fetchAdminProducts();
              }}
              disabled={loading}
              className="flex items-center gap-2 bg-white hover:bg-[#faf8f5] text-stone-700 px-4 py-2.5 rounded-xl text-sm border border-[#e8e2d5] font-semibold transition-colors disabled:opacity-50 shadow-sm"
            >
              <RefreshCw className={`w-4 h-4 text-[#b7860e] ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              onClick={handleLogout}
              className="flex items-center gap-2 bg-red-50 hover:bg-red-100 text-red-700 px-4 py-2.5 rounded-xl text-sm border border-red-200 font-semibold transition-colors shadow-sm"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>

        {/* Database Quota Warning Banner */}
        {dbWarning && (
          <div className="bg-amber-50/90 border border-amber-300 rounded-2xl p-4 sm:p-5 flex items-start gap-4 shadow-sm animate-in fade-in">
            <div className="p-2.5 bg-amber-100 rounded-xl text-amber-800 shrink-0 mt-0.5">
              <AlertTriangle className="w-5 h-5 text-amber-700" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-amber-950 text-base">
                  Database Notice: Neon Cloud Quota Limit Reached
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide bg-amber-200 text-amber-900">
                  Read-Only Mode
                </span>
              </div>
              <p className="text-amber-900/90 text-sm mt-1.5 leading-relaxed">
                Your database provider (<strong>Neon PostgreSQL</strong>) has reached its free tier compute allowance (100 CU hours for this billing cycle). 
                The public store continues to display your products via the cached catalog, but write actions (saving/deleting products or updating order status) are temporarily paused by Neon until compute resets.
              </p>
              <div className="mt-3.5 flex flex-wrap items-center gap-3">
                <a
                  href="https://console.neon.tech"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-amber-800 hover:bg-amber-900 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Neon Console (Reset or Upgrade)
                </a>
                <span className="text-xs text-amber-800/80">
                  Tip: Creating a new free branch or project at neon.tech gives you an instant fresh connection string.
                </span>
              </div>
            </div>
          </div>
        )}

        {/* KPI Metric Cards */}
        {stats && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-[#e8e2d5] rounded-2xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-stone-500 text-xs font-bold uppercase tracking-wider">Total Sales</span>
                <div className="w-9 h-9 rounded-xl bg-[#fefce8] border border-[#fde68a] flex items-center justify-center text-[#b7860e]">
                  <IndianRupee className="w-5 h-5" />
                </div>
              </div>
              <div className="font-serif text-3xl font-bold text-[#1c1917] mt-2">
                ₹{stats.totalRevenue.toLocaleString('en-IN')}
              </div>
              <div className="mt-2 text-xs text-stone-500 font-medium">
                {stats.totalOrders} total orders placed
              </div>
            </div>

            <div className="bg-white border border-[#e8e2d5] rounded-2xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-stone-500 text-xs font-bold uppercase tracking-wider">Payment Channels</span>
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                  <ShoppingBag className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline justify-between text-xs">
                <div>
                  <span className="text-stone-500 block">UPI / Online</span>
                  <span className="text-base font-bold text-[#1c1917]">₹{stats.upiTotal.toLocaleString('en-IN')}</span>
                  <span className="text-stone-400 ml-1">({stats.upiCount})</span>
                </div>
                <div className="text-right">
                  <span className="text-stone-500 block">Cash on Delivery</span>
                  <span className="text-base font-bold text-[#1c1917]">₹{stats.codTotal.toLocaleString('en-IN')}</span>
                  <span className="text-stone-400 ml-1">({stats.codCount})</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#e8e2d5] rounded-2xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-stone-500 text-xs font-bold uppercase tracking-wider">Collection Status</span>
                <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                  <Clock className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline justify-between text-xs">
                <div>
                  <span className="text-[#166534] flex items-center gap-1 font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Received
                  </span>
                  <span className="text-base font-bold text-[#166534]">₹{stats.paidPaymentTotal.toLocaleString('en-IN')}</span>
                  <span className="text-stone-400 ml-1">({stats.paidPaymentsCount})</span>
                </div>
                <div className="text-right">
                  <span className="text-amber-700 flex items-center justify-end gap-1 font-semibold">
                    <Clock className="w-3.5 h-3.5" /> Pending (COD)
                  </span>
                  <span className="text-base font-bold text-amber-700">₹{stats.pendingPaymentTotal.toLocaleString('en-IN')}</span>
                  <span className="text-stone-400 ml-1">({stats.pendingPaymentsCount})</span>
                </div>
              </div>
            </div>

            <div className="bg-white border border-[#e8e2d5] rounded-2xl p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-stone-500 text-xs font-bold uppercase tracking-wider">Inquiries & Leads</span>
                <div className="w-9 h-9 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center text-purple-600">
                  <Globe className="w-5 h-5" />
                </div>
              </div>
              <div className="mt-2 flex items-baseline justify-between">
                <div>
                  <span className="text-xs text-stone-500 block font-medium">Customer Messages</span>
                  <span className="text-2xl font-bold text-[#1c1917]">{stats.feedbacksCount}</span>
                </div>
                <div className="text-right">
                  <span className="text-xs text-stone-500 block font-medium">Wholesale Leads</span>
                  <span className="text-2xl font-bold text-[#b7860e]">{stats.exportRequestsCount}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex border-b border-[#e8e2d5] gap-4 sm:gap-6 overflow-x-auto scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0 scroll-touch">
          <button
            onClick={() => setActiveTab('orders')}
            className={`pb-3 sm:pb-4 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'orders'
                ? 'border-[#d4a017] text-[#b7860e]'
                : 'border-transparent text-stone-500 hover:text-[#1c1917]'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            Orders &amp; Payments ({orders.length})
          </button>

          <button
            onClick={() => setActiveTab('products')}
            className={`pb-3 sm:pb-4 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'products'
                ? 'border-[#d4a017] text-[#b7860e]'
                : 'border-transparent text-stone-500 hover:text-[#1c1917]'
            }`}
          >
            <Package className="w-4 h-4" />
            Products &amp; Inventory ({adminProducts.length})
          </button>

          <button
            onClick={() => setActiveTab('feedbacks')}
            className={`pb-3 sm:pb-4 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'feedbacks'
                ? 'border-[#d4a017] text-[#b7860e]'
                : 'border-transparent text-stone-500 hover:text-[#1c1917]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            Customer Feedbacks ({feedbacks.length})
          </button>

          <button
            onClick={() => setActiveTab('export')}
            className={`pb-3 sm:pb-4 text-xs sm:text-sm font-semibold flex items-center gap-2 border-b-2 transition-all whitespace-nowrap shrink-0 ${
              activeTab === 'export'
                ? 'border-[#d4a017] text-[#b7860e]'
                : 'border-transparent text-stone-500 hover:text-[#1c1917]'
            }`}
          >
            <Globe className="w-4 h-4" />
            Wholesale &amp; Export Inquiries ({exportRequests.length})
          </button>
        </div>

        {/* TAB 1: ORDERS */}
        {activeTab === 'orders' && (
          <div className="space-y-4">
            {/* Unmatched Razorpay Payments Alert Banner */}
            {unmatchedPayments.length > 0 && (
              <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <h3 className="font-serif font-bold text-base text-amber-950">
                      Captured Razorpay Payments Not Recorded in Site Orders ({unmatchedPayments.length})
                    </h3>
                    <p className="text-xs text-amber-900/90 mt-0.5">
                      These customers completed UPI/Card payment on Razorpay before returning to the checkout confirmation page. Call/WhatsApp to confirm items or record them below.
                    </p>
                  </div>
                </div>
                <div className="space-y-2">
                  {unmatchedPayments.map((p) => (
                    <div
                      key={p.paymentId}
                      className="bg-white border border-amber-200 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[#1c1917]">{p.receiverName}</span>
                          <span className="font-bold text-[#b7860e] text-sm">
                            ₹{p.amount.toLocaleString('en-IN')}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-[#ecfdf5] text-[#166534] border border-[#a7f3d0] font-bold uppercase text-[10px]">
                            {p.method} • PAID
                          </span>
                          <span className="font-mono text-stone-500 text-[11px]">{p.paymentId}</span>
                        </div>
                        <div className="text-stone-600 flex flex-wrap gap-x-3 gap-y-1">
                          <span>
                            🕒{' '}
                            {new Date(p.createdAt).toLocaleString('en-IN', {
                              day: '2-digit',
                              month: 'short',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                          {p.receiverPhone && <span>📞 {p.receiverPhone}</span>}
                          {p.branch && <span>🏢 {p.branch}</span>}
                          {p.email && <span>✉️ {p.email}</span>}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {p.receiverPhone && (
                          <a
                            href={`tel:${p.receiverPhone.replace(/[^0-9+]/g, '')}`}
                            className="px-3 py-1.5 rounded-lg bg-[#faf8f5] border border-[#d6cfc3] text-[#b7860e] font-bold hover:bg-white"
                          >
                            Call
                          </a>
                        )}
                        {p.receiverPhone && (
                          <a
                            href={`https://wa.me/91${p.receiverPhone.replace(/[^0-9]/g, '').slice(-10)}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-3 py-1.5 rounded-lg bg-[#ecfdf5] border border-[#a7f3d0] text-[#166534] font-bold hover:bg-[#d1fae5]"
                          >
                            WhatsApp
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRecordUnmatchedPayment(p)}
                          disabled={recordingPaymentId === p.paymentId}
                          className="px-3 py-1.5 rounded-lg bg-[#d4a017] hover:bg-[#b7860e] text-[#1c1917] font-bold transition-colors disabled:opacity-50"
                        >
                          {recordingPaymentId === p.paymentId ? 'Saving...' : 'Record Order'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Sales & Orders Report Export Card */}
            <div className="bg-white border border-[#e8e2d5] p-4 sm:p-5 rounded-2xl shadow-sm space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#fefce8] border border-[#fde68a] flex items-center justify-center text-[#b7860e] shrink-0">
                    <Download className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-base text-[#1c1917]">
                      Download Sales &amp; Orders Report
                    </h3>
                    <p className="text-xs text-stone-500">
                      Export Daily, Monthly, Yearly, or Custom Date Range reports in Excel (CSV) or PDF
                    </p>
                  </div>
                </div>

                {/* Period Type Selector */}
                <div className="flex flex-wrap gap-1.5 bg-[#faf8f5] p-1 rounded-xl border border-[#e8e2d5]">
                  {(
                    [
                      { id: 'day', label: 'Daily Report' },
                      { id: 'month', label: 'Monthly Report' },
                      { id: 'year', label: 'Yearly Report' },
                      { id: 'custom', label: 'Date Range' },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setReportMode(tab.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                        reportMode === tab.id
                          ? 'bg-[#d4a017] text-[#1c1917] shadow-sm'
                          : 'text-stone-600 hover:text-[#1c1917] hover:bg-white'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pt-3 border-t border-[#f0eae1]">
                {/* Date Inputs */}
                <div className="flex flex-wrap items-end gap-3">
                  {reportMode === 'day' && (
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block mb-1">
                        Select Date
                      </label>
                      <div className="relative">
                        <Calendar className="w-3.5 h-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="date"
                          value={reportDay}
                          onChange={(e) => setReportDay(e.target.value)}
                          className="bg-[#faf8f5] border border-[#d6cfc3] rounded-xl pl-8 pr-3 py-2 text-xs font-semibold text-[#1c1917] focus:outline-none focus:border-[#d4a017]"
                        />
                      </div>
                    </div>
                  )}

                  {reportMode === 'month' && (
                    <>
                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block mb-1">
                          Month
                        </label>
                        <select
                          value={reportMonth.split('-')[1] || '01'}
                          onChange={(e) => {
                            const y = reportMonth.split('-')[0] || todayYMD.slice(0, 4);
                            setReportMonth(`${y}-${e.target.value}`);
                          }}
                          className="bg-[#faf8f5] border border-[#d6cfc3] rounded-xl px-3 py-2 text-xs font-semibold text-[#1c1917] focus:outline-none focus:border-[#d4a017]"
                        >
                          {[
                            ['01', 'January'],
                            ['02', 'February'],
                            ['03', 'March'],
                            ['04', 'April'],
                            ['05', 'May'],
                            ['06', 'June'],
                            ['07', 'July'],
                            ['08', 'August'],
                            ['09', 'September'],
                            ['10', 'October'],
                            ['11', 'November'],
                            ['12', 'December'],
                          ].map(([num, name]) => (
                            <option key={num} value={num}>
                              {name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block mb-1">
                          Year
                        </label>
                        <select
                          value={reportMonth.split('-')[0] || todayYMD.slice(0, 4)}
                          onChange={(e) => {
                            const m = reportMonth.split('-')[1] || '01';
                            setReportMonth(`${e.target.value}-${m}`);
                          }}
                          className="bg-[#faf8f5] border border-[#d6cfc3] rounded-xl px-3 py-2 text-xs font-semibold text-[#1c1917] focus:outline-none focus:border-[#d4a017]"
                        >
                          {availableYears.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>
                    </>
                  )}

                  {reportMode === 'year' && (
                    <div>
                      <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block mb-1">
                        Select Year
                      </label>
                      <select
                        value={reportYear}
                        onChange={(e) => setReportYear(e.target.value)}
                        className="bg-[#faf8f5] border border-[#d6cfc3] rounded-xl px-4 py-2 text-xs font-semibold text-[#1c1917] focus:outline-none focus:border-[#d4a017]"
                      >
                        {availableYears.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {reportMode === 'custom' && (
                    <>
                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block mb-1">
                          From Date
                        </label>
                        <input
                          type="date"
                          value={reportFromDate}
                          max={reportToDate || undefined}
                          onChange={(e) => setReportFromDate(e.target.value)}
                          className="bg-[#faf8f5] border border-[#d6cfc3] rounded-xl px-3 py-2 text-xs font-semibold text-[#1c1917] focus:outline-none focus:border-[#d4a017]"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-bold uppercase tracking-wider text-stone-500 block mb-1">
                          To Date
                        </label>
                        <input
                          type="date"
                          value={reportToDate}
                          min={reportFromDate || undefined}
                          onChange={(e) => setReportToDate(e.target.value)}
                          className="bg-[#faf8f5] border border-[#d6cfc3] rounded-xl px-3 py-2 text-xs font-semibold text-[#1c1917] focus:outline-none focus:border-[#d4a017]"
                        />
                      </div>
                    </>
                  )}

                  {/* Live Preview Metrics */}
                  <div className="flex flex-wrap items-center gap-2 bg-[#faf8f5] border border-[#e8e2d5] rounded-xl px-3.5 py-2 text-xs">
                    <span className="font-bold text-[#1c1917]">
                      {reportSummary.totalOrders} order{reportSummary.totalOrders !== 1 ? 's' : ''}
                    </span>
                    <span className="text-stone-300">•</span>
                    <span className="font-bold text-[#b7860e]">
                      ₹{reportSummary.totalRevenue.toLocaleString('en-IN')}
                    </span>
                    <span className="text-stone-300">•</span>
                    <span className="text-stone-600">
                      {reportSummary.totalBags} bag{reportSummary.totalBags !== 1 ? 's' : ''}
                    </span>
                  </div>
                </div>

                {/* Download Action Buttons */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleDownloadCsv}
                    className="flex items-center gap-2 bg-[#166534] hover:bg-[#14532d] text-white px-4 py-2 rounded-xl text-xs font-bold transition-colors shadow-sm"
                  >
                    <FileSpreadsheet className="w-4 h-4" />
                    Download Excel / CSV
                  </button>
                  <button
                    type="button"
                    onClick={handlePrintReport}
                    className="flex items-center gap-2 bg-[#fefce8] hover:bg-[#fef08a] text-[#926b09] border border-[#d4a017] px-4 py-2 rounded-xl text-xs font-bold transition-colors shadow-sm"
                  >
                    <Printer className="w-4 h-4" />
                    Print / Save PDF
                  </button>
                </div>
              </div>
            </div>
            <div className="bg-white border border-[#e8e2d5] p-4 rounded-2xl flex flex-wrap items-center gap-4 shadow-sm">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  placeholder="Search by order ID, customer name, phone..."
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  className="w-full bg-[#faf8f5] border border-[#d6cfc3] rounded-xl pl-9 pr-4 py-2 text-sm text-[#1c1917] focus:outline-none focus:border-[#d4a017]"
                />
              </div>

              <select
                value={paymentMethodFilter}
                onChange={(e) => setPaymentMethodFilter(e.target.value)}
                className="bg-white border border-[#d6cfc3] rounded-xl px-3 py-2 text-[#1c1917] text-xs font-medium focus:outline-none focus:border-[#d4a017]"
              >
                <option value="all">All Payment Methods</option>
                <option value="razorpay">Razorpay Online</option>
                <option value="cod">Cash on Delivery</option>
              </select>

              <select
                value={paymentStatusFilter}
                onChange={(e) => setPaymentStatusFilter(e.target.value)}
                className="bg-white border border-[#d6cfc3] rounded-xl px-3 py-2 text-[#1c1917] text-xs font-medium focus:outline-none focus:border-[#d4a017]"
              >
                <option value="all">All Payment Statuses</option>
                <option value="paid">Paid</option>
                <option value="pending">Pending</option>
              </select>

              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="bg-white border border-[#d6cfc3] rounded-xl px-3 py-2 text-[#1c1917] text-xs font-medium focus:outline-none focus:border-[#d4a017]"
              >
                <option value="all">All Order Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white border border-[#e8e2d5] rounded-2xl p-12 text-center text-stone-500 shadow-sm">
                <ShoppingBag className="w-12 h-12 text-stone-400 mx-auto mb-3" />
                <p className="text-lg font-bold text-[#1c1917]">No orders found</p>
                <p className="text-sm mt-1">Orders placed on checkout will automatically appear here in real-time.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredOrders.map((o) => {
                  const isExpanded = expandedOrderId === o.id;
                  const isUpdating = updatingOrderId === o.id;

                  return (
                    <div
                      key={o.id}
                      className="bg-white border border-[#e8e2d5] hover:border-[#d4a017] rounded-2xl p-4 sm:p-5 transition-all shadow-sm"
                    >
                      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono text-sm font-bold text-[#b7860e]">{o.id}</span>
                            <span className="text-xs text-stone-500">
                              {new Date(o.created_at).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>

                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${
                                o.status === 'delivered'
                                  ? 'bg-[#ecfdf5] text-[#166534] border border-[#a7f3d0]'
                                  : o.status === 'shipped'
                                  ? 'bg-blue-50 text-blue-700 border border-blue-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {o.status}
                            </span>

                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wider ${
                                o.payment_status === 'paid'
                                  ? 'bg-[#ecfdf5] text-[#166534] border border-[#a7f3d0]'
                                  : 'bg-yellow-50 text-yellow-800 border border-yellow-200'
                              }`}
                            >
                              {o.payment_method.toUpperCase()} • {o.payment_status}
                            </span>
                          </div>

                          <div className="mt-2 text-sm text-[#1c1917] font-semibold flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="font-bold text-[#1c1917]">
                              👤 {o.address?.receiverName || o.address?.fullName || o.address?.name || 'Customer'}
                            </span>
                            {(o.address?.receiverPhone || o.address?.phone) && (
                              <span className="text-stone-600 font-normal font-mono text-xs">
                                📞 {o.address.receiverPhone || o.address.phone}
                              </span>
                            )}
                            {o.address?.branchName && (
                              <span className="text-[#b7860e] text-xs font-semibold">
                                🏢 {o.address.service}: {o.address.branchName}
                              </span>
                            )}
                            {(o.address?.city || o.address?.state) && (
                              <span className="text-stone-500 text-xs font-normal">
                                📍 {[o.address?.city, o.address?.state].filter(Boolean).join(', ')}{o.address?.pincode ? ` — ${o.address.pincode}` : ''}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-4 w-full md:w-auto justify-between md:justify-end border-t md:border-t-0 border-[#f0eae1] pt-3 md:pt-0">
                          <div className="text-left md:text-right">
                            <span className="text-xs text-stone-500 block font-medium">Total</span>
                            <span className="font-serif font-bold text-xl text-[#1c1917]">
                              ₹{Number(o.total).toLocaleString('en-IN')}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {o.status !== 'delivered' && (
                              <button
                                onClick={() =>
                                  handleUpdateOrderStatus(
                                    o.id,
                                    o.status === 'confirmed' ? 'shipped' : 'delivered',
                                    o.payment_method === 'cod' && o.status === 'shipped' ? 'paid' : undefined
                                  )
                                }
                                disabled={isUpdating}
                                className="bg-[#fefce8] hover:bg-[#fef08a] text-xs text-[#926b09] border border-[#d4a017] px-3 py-1.5 rounded-xl font-bold transition-colors shadow-sm"
                              >
                                {o.status === 'confirmed' ? 'Mark Shipped 🚚' : 'Mark Delivered ✅'}
                              </button>
                            )}

                            {o.payment_status === 'pending' && (
                              <button
                                onClick={() => handleUpdateOrderStatus(o.id, o.status, 'paid')}
                                disabled={isUpdating}
                                className="bg-[#ecfdf5] hover:bg-[#d1fae5] text-xs text-[#166534] border border-[#a7f3d0] px-2.5 py-1.5 rounded-xl font-bold transition-colors shadow-sm"
                              >
                                Mark Paid
                              </button>
                            )}

                            <button
                              onClick={() => setExpandedOrderId(isExpanded ? null : o.id)}
                              className="p-1.5 text-stone-500 hover:text-[#1c1917] rounded-lg hover:bg-stone-100 transition-colors"
                              title="View details"
                            >
                              {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                            </button>
                          </div>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="mt-4 pt-4 border-t border-[#f0eae1] grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                          <div>
                            <h4 className="font-bold text-xs text-[#b7860e] uppercase tracking-wider mb-2">
                              Ordered Items ({Array.isArray(o.items) ? o.items.length : 0})
                            </h4>
                            <div className="space-y-2 bg-[#faf8f5] p-3 rounded-xl border border-[#e8e2d5]">
                              {Array.isArray(o.items) &&
                                o.items.map((item, idx) => (
                                  <div key={idx} className="flex justify-between items-center text-xs">
                                    <span className="text-[#1c1917] font-medium">
                                      {item.product?.name || 'Rice Variety'} &nbsp;
                                      <span className="text-stone-500">({item.selectedWeight?.weight})</span>
                                    </span>
                                    <span className="font-mono text-stone-700 font-semibold">
                                      {item.quantity} × ₹{item.selectedWeight?.price} = ₹
                                      {item.quantity * (item.selectedWeight?.price || 0)}
                                    </span>
                                  </div>
                                ))}
                            </div>
                          </div>

                          <div>
                            <h4 className="font-bold text-xs text-[#b7860e] uppercase tracking-wider mb-2">
                              Pickup &amp; Receiver Info
                            </h4>
                            <div className="bg-[#faf8f5] p-3.5 rounded-xl border border-[#e8e2d5] text-xs space-y-2 text-stone-700 leading-relaxed font-medium">
                              <div className="border-b border-[#f0eae1] pb-2">
                                <p className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">
                                  Receiver Contact
                                </p>
                                <p className="font-bold text-sm text-[#1c1917]">
                                  {o.address?.receiverName || o.address?.fullName || o.address?.name || 'Customer'}
                                </p>
                                {(o.address?.receiverPhone || o.address?.phone) && (
                                  <p className="text-stone-600 font-mono text-xs mt-0.5">
                                    📞 {o.address.receiverPhone || o.address.phone}
                                  </p>
                                )}
                                {(o.address?.receiverEmail || o.address?.email) && (
                                  <p className="text-stone-500 text-[11px]">
                                    ✉️ {o.address.receiverEmail || o.address.email}
                                  </p>
                                )}
                              </div>

                              <div>
                                <p className="text-[10px] uppercase font-bold text-stone-400 tracking-wider">
                                  Designated Parcel Counter
                                </p>
                                <p className="font-bold text-xs text-[#b7860e]">
                                  🏢 {o.address?.service} — {o.address?.branchName || o.address?.city}
                                </p>
                                <p className="text-stone-600 text-xs mt-0.5">
                                  {o.address?.branchAddress || o.address?.line2 || o.address?.line1}
                                </p>
                                <p className="text-stone-500 text-[11px] mt-0.5">
                                  📍 {[o.address?.city, o.address?.state].filter(Boolean).join(', ')}{o.address?.pincode ? ` — ${o.address.pincode}` : ''}
                                </p>
                                {o.address?.branchPhone && (
                                  <p className="text-stone-600 text-[11px] font-mono mt-1">
                                    ☎️ Counter Phone: {o.address.branchPhone}
                                  </p>
                                )}
                              </div>

                              <div className="pt-2 flex items-center gap-3 border-t border-[#f0eae1]">
                                {(() => {
                                  const rawPhone = o.address?.receiverPhone || o.address?.phone;
                                  if (!rawPhone) return null;
                                  const phoneDigits = rawPhone.replace(/[^0-9]/g, '');
                                  return (
                                    <>
                                      <a
                                        href={`tel:${rawPhone.replace(/[^0-9+]/g, '')}`}
                                        className="text-[#b7860e] font-bold hover:underline flex items-center gap-1"
                                      >
                                        <Phone className="w-3.5 h-3.5" /> Call Customer
                                      </a>
                                      <a
                                        href={`https://wa.me/91${phoneDigits.slice(-10)}`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-[#166534] font-bold hover:underline flex items-center gap-1"
                                      >
                                        <MessageSquare className="w-3.5 h-3.5" /> WhatsApp
                                      </a>
                                    </>
                                  );
                                })()}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PRODUCTS MANAGEMENT */}
        {activeTab === 'products' && (
          <div className="space-y-6">
            {/* Products Action Bar */}
            <div className="bg-white border border-[#e8e2d5] p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4 shadow-sm">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  type="text"
                  placeholder="Search products by name, variety, description..."
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  className="w-full bg-[#faf8f5] border border-[#d6cfc3] rounded-xl pl-10 pr-4 py-2.5 text-sm text-[#1c1917] focus:outline-none focus:border-[#d4a017]"
                />
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-stone-500 font-semibold">
                  {filteredAdminProducts.length} Products in Catalog
                </span>
                <button
                  onClick={handleOpenAddProduct}
                  className="btn-primary py-2.5 px-4 text-xs font-bold rounded-xl shadow-sm"
                >
                  <Plus className="w-4 h-4 stroke-[3]" /> Add New Product
                </button>
              </div>
            </div>

            {/* Products Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredAdminProducts.map((p) => {
                const minPrice = Math.min(...p.prices.map((pr) => pr.price));
                const maxPrice = Math.max(...p.prices.map((pr) => pr.price));

                return (
                  <div
                    key={p.id}
                    className="bg-white border border-[#e8e2d5] hover:border-[#d4a017] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-all flex flex-col justify-between"
                  >
                    <div>
                      {/* Product Image & Badges */}
                      <div className="relative aspect-[16/10] bg-[#faf8f5] overflow-hidden border-b border-[#f0eae1]">
                        <img
                          src={p.image}
                          alt={p.name}
                          className="w-full h-full object-cover"
                          onError={(e) => {
                            (e.target as HTMLImageElement).src =
                              'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="250" fill="%23faf8f5"%3E%3Crect width="400" height="250"/%3E%3Ctext x="50%25" y="50%25" font-size="40" fill="%23d4a017" text-anchor="middle" dominant-baseline="middle"%3E🌾%3C/text%3E%3C/svg%3E';
                          }}
                        />
                        <div className="absolute top-2.5 left-2.5 flex flex-wrap gap-1">
                          <span className="badge badge-gold font-bold shadow-sm">
                            {p.variety}
                          </span>
                          {(Array.isArray(p.badges) ? p.badges : []).slice(0, 1).map((b) => (
                            <span key={b} className="badge bg-white/90 text-[#1c1917] border border-[#e8e2d5] font-semibold text-[10px]">
                              {b}
                            </span>
                          ))}
                        </div>
                        <div className="absolute bottom-2 right-2 bg-black/60 backdrop-blur-sm text-white text-[11px] px-2 py-0.5 rounded-md font-mono">
                          Stock: {p.stock || 100} bags
                        </div>
                      </div>

                      {/* Info */}
                      <div className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-serif font-bold text-lg text-[#1c1917] line-clamp-1">
                            {p.name}
                          </h3>
                        </div>
                        {p.nameTa && (
                          <p className="text-xs text-stone-500 font-medium">{p.nameTa}</p>
                        )}
                        <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed">
                          {p.description}
                        </p>

                        {/* Price range & pack sizes */}
                        <div className="pt-2 border-t border-[#f0eae1]">
                          <div className="flex items-baseline justify-between">
                            <span className="text-xs text-stone-500 font-medium">Price Range:</span>
                            <span className="text-sm font-bold text-[#b7860e]">
                              ₹{minPrice.toLocaleString()} – ₹{maxPrice.toLocaleString()}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-1.5 mt-1.5">
                            {p.prices.map((pr) => (
                              <span
                                key={pr.weight}
                                className="text-[10px] bg-[#faf8f5] text-stone-700 px-2 py-0.5 rounded-md border border-[#e8e2d5] font-medium"
                              >
                                {pr.weight}: ₹{pr.price}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="p-4 pt-0 border-t border-[#f0eae1] flex items-center justify-between gap-2 mt-3">
                      <button
                        onClick={() => handleOpenEditProduct(p)}
                        className="flex-1 flex items-center justify-center gap-1.5 bg-[#fefce8] hover:bg-[#fef08a] text-[#926b09] border border-[#d4a017] py-2 px-3 rounded-xl text-xs font-bold transition-all shadow-sm"
                      >
                        <Pencil className="w-3.5 h-3.5" /> Edit Product &amp; Image
                      </button>

                      <button
                        onClick={() => handleDeleteProduct(p.id, p.name)}
                        className="p-2 rounded-xl text-red-600 hover:bg-red-50 border border-transparent hover:border-red-200 transition-colors"
                        title="Delete product"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: FEEDBACKS */}
        {activeTab === 'feedbacks' && (
          <div className="space-y-4">
            {feedbacks.length === 0 ? (
              <div className="bg-white border border-[#e8e2d5] rounded-2xl p-12 text-center text-stone-500 shadow-sm">
                <MessageSquare className="w-12 h-12 text-stone-400 mx-auto mb-3" />
                <p className="text-lg font-bold text-[#1c1917]">No feedbacks received yet</p>
                <p className="text-sm mt-1">Messages sent through the Contact Us form will appear here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {feedbacks.map((f) => (
                  <div key={f.id} className="bg-white border border-[#e8e2d5] rounded-2xl p-5 shadow-sm space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-bold text-[#1c1917] text-base">{f.name}</h3>
                        <p className="text-xs text-[#b7860e] font-semibold">{f.subject || 'General Inquiry'}</p>
                      </div>
                      <span className="text-xs text-stone-400 font-medium">
                        {new Date(f.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <p className="text-sm text-stone-700 bg-[#faf8f5] p-3 rounded-xl border border-[#e8e2d5] leading-relaxed">
                      "{f.message}"
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-xs pt-1 border-t border-[#f0eae1] font-medium">
                      {f.email && (
                        <a href={`mailto:${f.email}`} className="text-blue-600 hover:underline flex items-center gap-1.5">
                          <Mail className="w-3.5 h-3.5" /> {f.email}
                        </a>
                      )}
                      {f.phone && (
                        <a href={`tel:${f.phone}`} className="text-[#166534] hover:underline flex items-center gap-1.5 font-bold">
                          <Phone className="w-3.5 h-3.5" /> {f.phone}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 4: WHOLESALE & EXPORT */}
        {activeTab === 'export' && (
          <div className="space-y-4">
            {exportRequests.length === 0 ? (
              <div className="bg-white border border-[#e8e2d5] rounded-2xl p-12 text-center text-stone-500 shadow-sm">
                <Globe className="w-12 h-12 text-stone-400 mx-auto mb-3" />
                <p className="text-lg font-bold text-[#1c1917]">No export or wholesale inquiries yet</p>
                <p className="text-sm mt-1">Bulk business inquiries submitted on /wholesale and /export will appear here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {exportRequests.map((r) => (
                  <div key={r.id} className="bg-white border border-[#e8e2d5] rounded-2xl p-5 shadow-sm space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="text-xs text-purple-700 font-bold uppercase tracking-wider">
                          {r.country || 'India'}
                        </span>
                        <h3 className="font-bold text-[#1c1917] text-base mt-0.5">
                          {r.company_name ? `${r.company_name} (${r.contact_name})` : r.contact_name}
                        </h3>
                      </div>
                      <span className="text-xs text-stone-400 font-medium">
                        {new Date(r.created_at).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-[#faf8f5] p-3 rounded-xl border border-[#e8e2d5]">
                      <div>
                        <span className="text-stone-500 block font-medium">Products Requested</span>
                        <span className="font-bold text-[#1c1917]">{r.products || 'Not specified'}</span>
                      </div>
                      <div>
                        <span className="text-stone-500 block font-medium">Target Quantity</span>
                        <span className="font-bold text-[#b7860e]">{r.quantity || 'Not specified'}</span>
                      </div>
                    </div>

                    {r.message && (
                      <p className="text-xs text-stone-700 leading-relaxed italic bg-[#faf8f5] p-3 rounded-xl border border-[#e8e2d5]">
                        "{r.message}"
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#f0eae1] text-xs font-semibold">
                      <div className="flex items-center gap-3">
                        <a href={`tel:${r.phone}`} className="text-[#166534] hover:underline flex items-center gap-1 font-bold">
                          <Phone className="w-3.5 h-3.5" /> {r.phone}
                        </a>
                        <a href={`mailto:${r.email}`} className="text-blue-600 hover:underline flex items-center gap-1">
                          <Mail className="w-3.5 h-3.5" /> {r.email}
                        </a>
                      </div>

                      <a
                        href={`https://wa.me/${r.phone.replace(/[^0-9]/g, '')}`}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-[#25D366]/15 text-[#15803d] hover:bg-[#25D366]/25 px-3 py-1.5 rounded-xl flex items-center gap-1 border border-[#25D366]/40 font-bold transition-all shadow-sm"
                      >
                        Contact on WhatsApp <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* EDIT / ADD PRODUCT MODAL */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#e8e2d5] rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 space-y-6 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#f0eae1] pb-4">
              <div>
                <span className="badge badge-gold font-bold text-xs uppercase mb-1">
                  {isNewProduct ? 'Add Catalog Item' : 'Update Existing Product'}
                </span>
                <h2 className="font-serif text-2xl font-bold text-[#1c1917]">
                  {isNewProduct ? 'Create New Rice Product' : `Edit ${editingProduct.name}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="p-2 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveProduct} className="space-y-5">
              {/* Image Manager Section */}
              <div className="p-4 rounded-2xl bg-[#faf8f5] border border-[#e8e2d5] space-y-3">
                <div className="flex items-center justify-between">
                  <label className="label mb-0 text-sm font-bold flex items-center gap-2">
                    <ImageIcon className="w-4 h-4 text-[#b7860e]" /> Product Image
                  </label>
                  <div className="flex gap-1.5 bg-white p-1 rounded-xl border border-[#e8e2d5]">
                    <button
                      type="button"
                      onClick={() => setImageUploadTab('upload')}
                      className={`text-xs px-2.5 py-1 rounded-lg font-bold transition-all ${
                        imageUploadTab === 'upload'
                          ? 'bg-[#d4a017] text-[#1c1917] shadow-sm'
                          : 'text-stone-600 hover:text-[#1c1917]'
                      }`}
                    >
                      Upload File
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageUploadTab('url')}
                      className={`text-xs px-2.5 py-1 rounded-lg font-bold transition-all ${
                        imageUploadTab === 'url'
                          ? 'bg-[#d4a017] text-[#1c1917] shadow-sm'
                          : 'text-stone-600 hover:text-[#1c1917]'
                      }`}
                    >
                      Image URL
                    </button>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-center gap-4">
                  {/* Image Preview Box */}
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <div className="w-24 h-24 rounded-2xl overflow-hidden bg-white border border-[#e8e2d5] shadow-sm relative">
                      <img
                        src={editingProduct.image}
                        alt="Product preview"
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).src =
                            'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="96" height="96" fill="%23faf8f5"%3E%3Crect width="96" height="96"/%3E%3Ctext x="50%25" y="50%25" font-size="28" fill="%23d4a017" text-anchor="middle" dominant-baseline="middle"%3E🌾%3C/text%3E%3C/svg%3E';
                        }}
                      />
                    </div>
                    {editingProduct.image && editingProduct.image.startsWith('data:image/') && (
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                        ⚡ {formatFileSize(getDataUrlSizeBytes(editingProduct.image))}
                      </span>
                    )}
                  </div>

                  <div className="flex-1 w-full">
                    {imageUploadTab === 'upload' ? (
                      <div className="space-y-1">
                        <label className={`flex flex-col items-center justify-center border-2 border-dashed ${
                          compressingImage
                            ? 'border-amber-400 bg-amber-50/60 cursor-wait'
                            : 'border-[#d4a017] hover:border-[#b7860e] bg-white cursor-pointer'
                        } rounded-xl p-3 transition-colors shadow-sm`}>
                          {compressingImage ? (
                            <>
                              <RefreshCw className="w-5 h-5 text-[#b7860e] mb-1 animate-spin" />
                              <span className="text-xs font-bold text-[#1c1917]">
                                Auto-compressing image...
                              </span>
                              <span className="text-[10px] text-stone-500">
                                Optimizing quality & resolution
                              </span>
                            </>
                          ) : (
                            <>
                              <Upload className="w-5 h-5 text-[#b7860e] mb-1" />
                              <span className="text-xs font-bold text-[#1c1917]">
                                Click to select an image from your device
                              </span>
                              <span className="text-[10px] text-stone-500">
                                ⚡ Auto-compresses camera photos (JPG, PNG, WebP up to 30MB)
                              </span>
                            </>
                          )}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={compressingImage}
                            onChange={handleImageFileUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                    ) : (
                      <div className="space-y-1">
                        <input
                          type="url"
                          placeholder="https://example.com/product-image.jpg"
                          value={editingProduct.image}
                          onChange={(e) =>
                            setEditingProduct({
                              ...editingProduct,
                              image: e.target.value,
                              images: [e.target.value],
                            })
                          }
                          className="input bg-white text-xs py-2.5"
                        />
                        <p className="text-[10px] text-stone-500">Direct link to image file</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Product Basic Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Product Name (English) *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                    placeholder="e.g. Royal Bullet Basmati"
                    className="input bg-white"
                  />
                </div>

                <div>
                  <label className="label">Product Name (Tamil)</label>
                  <input
                    type="text"
                    value={editingProduct.nameTa || ''}
                    onChange={(e) => setEditingProduct({ ...editingProduct, nameTa: e.target.value })}
                    placeholder="e.g. ராயல் புல்லட் அரிசி"
                    className="input bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="label">Variety / Category *</label>
                  <input
                    type="text"
                    required
                    value={editingProduct.variety}
                    onChange={(e) => setEditingProduct({ ...editingProduct, variety: e.target.value })}
                    placeholder="Basmati, Ponni, Sona Masoori, etc."
                    className="input bg-white"
                  />
                </div>

                <div>
                  <label className="label">Stock Available (Bags) *</label>
                  <input
                    type="number"
                    min="0"
                    value={editingProduct.stock || 100}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                    className="input bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="label">Short Description *</label>
                <textarea
                  rows={2}
                  required
                  value={editingProduct.description}
                  onChange={(e) => setEditingProduct({ ...editingProduct, description: e.target.value })}
                  placeholder="Catchy 1-2 sentence description..."
                  className="input bg-white text-sm"
                />
              </div>

              {/* Pack Sizes & Prices Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="label mb-0">Pack Sizes &amp; Prices (Weight Variants) *</label>
                  <button
                    type="button"
                    onClick={handleAddPriceTier}
                    className="text-xs text-[#b7860e] font-bold hover:underline flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Size
                  </button>
                </div>

                <div className="space-y-2">
                  {editingProduct.prices.map((pr, idx) => (
                    <div
                      key={idx}
                      className="grid grid-cols-12 gap-2 items-center bg-[#faf8f5] p-2.5 rounded-xl border border-[#e8e2d5]"
                    >
                      <div className="col-span-3">
                        <input
                          type="text"
                          placeholder="e.g. 5 kg"
                          value={pr.weight}
                          onChange={(e) => handlePriceChange(idx, 'weight', e.target.value)}
                          className="input bg-white text-xs py-1.5 px-2.5 font-semibold"
                        />
                      </div>
                      <div className="col-span-2">
                        <input
                          type="number"
                          placeholder="Kg"
                          value={pr.weightKg}
                          onChange={(e) => handlePriceChange(idx, 'weightKg', Number(e.target.value))}
                          className="input bg-white text-xs py-1.5 px-2.5 font-mono"
                        />
                      </div>
                      <div className="col-span-3">
                        <div className="relative">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-stone-400">₹</span>
                          <input
                            type="number"
                            placeholder="Price"
                            value={pr.price}
                            onChange={(e) => handlePriceChange(idx, 'price', Number(e.target.value))}
                            className="input bg-white text-xs py-1.5 pl-5 pr-2 font-bold font-mono"
                          />
                        </div>
                      </div>
                      <div className="col-span-3">
                        <div className="relative">
                          <span className="absolute left-2 top-1/2 -translate-y-1/2 text-xs text-stone-400">₹</span>
                          <input
                            type="number"
                            placeholder="MRP"
                            value={pr.originalPrice || ''}
                            onChange={(e) =>
                              handlePriceChange(idx, 'originalPrice', e.target.value ? Number(e.target.value) : 0)
                            }
                            className="input bg-white text-xs py-1.5 pl-5 pr-2 font-mono text-stone-500"
                          />
                        </div>
                      </div>
                      <div className="col-span-1 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemovePriceTier(idx)}
                          className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                          title="Remove tier"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Grain Specifications */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs font-semibold text-stone-600 mb-1 block">Grain Length</label>
                  <input
                    type="text"
                    value={editingProduct.grainLength || '8.0mm'}
                    onChange={(e) => setEditingProduct({ ...editingProduct, grainLength: e.target.value })}
                    className="input bg-white text-xs py-2"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-600 mb-1 block">Aroma</label>
                  <input
                    type="text"
                    value={editingProduct.aroma || 'Natural'}
                    onChange={(e) => setEditingProduct({ ...editingProduct, aroma: e.target.value })}
                    className="input bg-white text-xs py-2"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-600 mb-1 block">Moisture</label>
                  <input
                    type="text"
                    value={editingProduct.moisture || '≤12.5%'}
                    onChange={(e) => setEditingProduct({ ...editingProduct, moisture: e.target.value })}
                    className="input bg-white text-xs py-2"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-stone-600 mb-1 block">Cook Time</label>
                  <input
                    type="text"
                    value={editingProduct.cookingTime || '18 min'}
                    onChange={(e) => setEditingProduct({ ...editingProduct, cookingTime: e.target.value })}
                    className="input bg-white text-xs py-2"
                  />
                </div>
              </div>

              {/* Badges / Highlights */}
              <div>
                <label className="label">Badges (comma-separated)</label>
                <input
                  type="text"
                  value={Array.isArray(editingProduct.badges) ? editingProduct.badges.join(', ') : ''}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      badges: e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    })
                  }
                  placeholder="Premium, Aged 12M, FSSAI Certified, 100% Sortex"
                  className="input bg-white text-xs"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-4 border-t border-[#f0eae1] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-5 py-2.5 rounded-xl border border-[#e8e2d5] text-stone-600 font-semibold text-sm hover:bg-[#faf8f5] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="btn-primary py-2.5 px-6 text-sm font-bold shadow-sm hover:shadow"
                >
                  {savingProduct ? (
                    'Saving...'
                  ) : (
                    <>
                      <Save className="w-4 h-4" /> Save Product
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* CHANGE CREDENTIALS MODAL */}
      {showCredentialsModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#e8e2d5] rounded-3xl max-w-md w-full shadow-2xl p-6 sm:p-8 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#f0eae1] pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#fefce8] border border-[#d4a017] flex items-center justify-center text-[#b7860e]">
                  <KeyRound className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif text-lg font-bold text-[#1c1917]">
                    Admin Credentials
                  </h3>
                  <p className="text-[11px] text-stone-500">
                    Change admin username and login password
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowCredentialsModal(false);
                  setCurrentPassword('');
                  setNewPassword('');
                  setConfirmPassword('');
                }}
                className="w-8 h-8 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-500 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Current user badge */}
            <div className="bg-[#faf8f5] border border-[#e8e2d5] rounded-xl p-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-stone-500" />
                <span className="text-xs text-stone-600 font-medium">Logged in as:</span>
              </div>
              <span className="text-xs font-bold text-[#b7860e] bg-amber-50 px-2.5 py-0.5 rounded border border-amber-200">
                {adminUsername}
              </span>
            </div>

            {/* Form */}
            <form onSubmit={handleChangeCredentials} className="space-y-4">
              {/* Current Password (Identity verification) */}
              <div>
                <label className="block text-xs font-bold text-[#1c1917] mb-1">
                  Current Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showCurrentPass ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                    placeholder="Enter current password to verify"
                    className="input bg-white text-xs py-2.5 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPass(!showCurrentPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                  >
                    {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-stone-500 mt-1">Required to authorize any credential changes</p>
              </div>

              <div className="pt-2 border-t border-[#f0eae1]"></div>

              {/* New Username */}
              <div>
                <label className="block text-xs font-bold text-[#1c1917] mb-1">
                  New Admin Username
                </label>
                <div className="relative">
                  <input
                    type="text"
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="Enter new admin username (min. 3 chars)"
                    className="input bg-white text-xs py-2.5 pl-8"
                  />
                  <User className="w-4 h-4 text-stone-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                </div>
                <p className="text-[10px] text-stone-500 mt-1">Leave as-is to keep your current username</p>
              </div>

              {/* New Password */}
              <div>
                <label className="block text-xs font-bold text-[#1c1917] mb-1">
                  New Password <span className="text-stone-400 font-normal">(optional)</span>
                </label>
                <div className="relative">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    minLength={6}
                    placeholder="Enter new password (leave blank to keep current)"
                    className="input bg-white text-xs py-2.5 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(!showNewPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                  >
                    {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-[10px] text-stone-500 mt-1">Minimum 6 characters</p>
              </div>

              {/* Confirm New Password (shown only if new password is typed) */}
              {newPassword && (
                <div>
                  <label className="block text-xs font-bold text-[#1c1917] mb-1">
                    Confirm New Password <span className="text-red-500">*</span>
                  </label>
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="Re-enter new password"
                    className="input bg-white text-xs py-2.5"
                  />
                </div>
              )}

              {/* Action Buttons */}
              <div className="pt-4 border-t border-[#f0eae1] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowCredentialsModal(false);
                    setCurrentPassword('');
                    setNewPassword('');
                    setConfirmPassword('');
                  }}
                  className="px-4 py-2 rounded-xl border border-[#e8e2d5] text-stone-600 font-semibold text-xs hover:bg-[#faf8f5] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={changingCredentials}
                  className="btn-primary py-2 px-5 text-xs font-bold shadow-sm"
                >
                  {changingCredentials ? 'Saving Changes...' : 'Save Credentials'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}