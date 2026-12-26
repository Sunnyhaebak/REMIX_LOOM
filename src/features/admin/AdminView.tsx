import { useEffect, useState, type FormEvent } from 'react';
import type { Session, SupabaseClient } from '@supabase/supabase-js';
import type { Product, ProductSizeOption } from '../../data/products.js';
import { formatMoney, type OrderConfirmation } from '../../utils/storeLogic.js';
import {
  ArrowLeft,
  ImagePlus,
  LockKeyhole,
  LogOut,
  Pencil,
  Plus,
  RotateCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';

interface AdminViewProps {
  supabaseClient: SupabaseClient | null;
  initialSetupMode?: boolean;
  initialAuthError?: string;
  onBack: () => void;
  onCatalogChanged: () => Promise<Product[]>;
}

interface AdminProduct {
  id: string;
  name: string;
  line: string;
  short_spec: string;
  description?: string;
  material_spec?: string;
  color_name?: string;
  price_usd: string | number;
  price_inr: string | number;
  price_eur: string | number;
  is_active: boolean;
  is_apparel: boolean;
  size_options: ProductSizeOption[];
  image_urls?: string[];
  created_at: string;
}

interface AdminPurchase {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  currency: OrderConfirmation['currency'];
  amount_minor: number;
  order_data: OrderConfirmation;
  paid_at: string;
  admin_notification_status: 'not_sent' | 'sending' | 'sent' | 'failed';
  admin_notification_error: string | null;
  admin_notification_sent_at: string | null;
}

interface CatalogAdmin {
  email: string;
  isOwner: boolean;
  createdAt?: string;
}

interface AdminSessionInfo {
  email: string;
  isOwner: boolean;
}

interface AdminProductImage {
  fileName: string;
  mimeType: string;
  dataBase64: string;
  altText: string;
}

async function readJsonSafely<T>(response: Response): Promise<{ error?: string; message?: string } & Partial<T>> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as { error?: string; message?: string } & Partial<T>;
  } catch {
    return {};
  }
}

async function adminRequest<T>(
  session: Session,
  path: string,
  init: RequestInit = {}
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...init.headers,
    },
  });
  const payload = await readJsonSafely<T>(response);
  if (!response.ok) {
    throw new Error(payload.error || `Admin request failed (HTTP ${response.status}).`);
  }
  return payload as T;
}

const MAX_IMAGE_DIMENSION = 1400;
const WEBP_QUALITY = 0.84;

function loadHtmlImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not decode ${file.name}.`));
    };
    img.src = objectUrl;
  });
}

async function compressImageToWebP(file: File): Promise<File> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) return file;
  try {
    const img = await loadHtmlImage(file);
    const maxSide = Math.max(img.naturalWidth, img.naturalHeight);
    if (!maxSide) return file;
    const scale = maxSide > MAX_IMAGE_DIMENSION ? MAX_IMAGE_DIMENSION / maxSide : 1;
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/webp', WEBP_QUALITY);
    });
    if (!blob || blob.type !== 'image/webp' || blob.size >= file.size) {
      return file;
    }
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'product-image';
    return new File([blob], `${baseName}.webp`, { type: 'image/webp' });
  } catch {
    return file;
  }
}

function readImage(file: File, index: number, productName: string): Promise<AdminProductImage> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error(`Could not read ${file.name}.`));
        return;
      }
      const comma = reader.result.indexOf(',');
      resolve({
        fileName: file.name,
        mimeType: file.type,
        dataBase64: reader.result.slice(comma + 1),
        altText: `${productName} image ${index + 1}`,
      });
    };
    reader.readAsDataURL(file);
  });
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function hasAdminSetupHash(): boolean {
  const type = new URLSearchParams(window.location.hash.slice(1)).get('type');
  return type === 'recovery' || type === 'invite';
}

export function AdminView({
  supabaseClient,
  initialSetupMode = false,
  initialAuthError = '',
  onBack,
  onCatalogChanged,
}: AdminViewProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoading, setSessionLoading] = useState(Boolean(supabaseClient));
  const [authLoading, setAuthLoading] = useState(false);
  const [recoveryMode, setRecoveryMode] = useState(
    () => initialSetupMode || hasAdminSetupHash()
  );
  const [emailInput, setEmailInput] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [authError, setAuthError] = useState(initialAuthError);
  const [adminInfo, setAdminInfo] = useState<AdminSessionInfo | null>(null);
  const [isCheckingAccess, setIsCheckingAccess] = useState(false);
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [productSizeOptions, setProductSizeOptions] = useState<
    Record<string, ProductSizeOption[]>
  >({});
  const [newSizeLabels, setNewSizeLabels] = useState<Record<string, string>>({});
  const [savingSizeId, setSavingSizeId] = useState<string | null>(null);
  const [savingProductStatusId, setSavingProductStatusId] = useState<string | null>(null);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editLine, setEditLine] = useState<'pants' | 'tee' | 'jacket'>('jacket');
  const [editMaterial, setEditMaterial] = useState('');
  const [editColorName, setEditColorName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editPriceUsd, setEditPriceUsd] = useState('');
  const [editPriceInr, setEditPriceInr] = useState('');
  const [editPriceEur, setEditPriceEur] = useState('');
  const [editImages, setEditImages] = useState<File[]>([]);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [confirmDeleteProductId, setConfirmDeleteProductId] = useState<string | null>(null);
  const [deletingProductId, setDeletingProductId] = useState<string | null>(null);
  const [orders, setOrders] = useState<AdminPurchase[]>([]);
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [retryingOrderId, setRetryingOrderId] = useState<string | null>(null);
  const [admins, setAdmins] = useState<CatalogAdmin[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState<'pants' | 'tee' | 'jacket'>('jacket');
  const [description, setDescription] = useState('');
  const [sizesInput, setSizesInput] = useState('');
  const [material, setMaterial] = useState('');
  const [colorName, setColorName] = useState('');
  const [priceUsd, setPriceUsd] = useState('');
  const [priceInr, setPriceInr] = useState('');
  const [priceEur, setPriceEur] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [imageInputKey, setImageInputKey] = useState(0);
  const [isSavingProduct, setIsSavingProduct] = useState(false);
  const [isSavingAdmin, setIsSavingAdmin] = useState(false);
  const [adminError, setAdminError] = useState('');
  const [adminMessage, setAdminMessage] = useState('');

  useEffect(() => {
    const robotsMeta = document.createElement('meta');
    robotsMeta.name = 'robots';
    robotsMeta.content = 'noindex, nofollow';
    document.head.append(robotsMeta);
    return () => robotsMeta.remove();
  }, []);

  useEffect(() => {
    if (!supabaseClient) {
      setSessionLoading(false);
      return;
    }

    let active = true;
    const { data: { subscription } } = supabaseClient.auth.onAuthStateChange(
      (event, nextSession) => {
        if (!active) return;
        setSession(nextSession);
        if (event === 'PASSWORD_RECOVERY') setRecoveryMode(true);
      }
    );
    void supabaseClient.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setAuthError(`Could not restore sign-in: ${error.message}`);
      setSession(data.session);
      setSessionLoading(false);
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabaseClient]);

  useEffect(() => {
    if (!session) {
      setAdminInfo(null);
      setProducts([]);
      setProductSizeOptions({});
      setNewSizeLabels({});
      setOrders([]);
      setAdmins([]);
      return;
    }

    let active = true;
    setIsCheckingAccess(true);
    setAdminError('');
    void (async () => {
      try {
        const info = await adminRequest<AdminSessionInfo>(session, '/api/admin/session');
        const [productResult, orderResult] = await Promise.all([
          adminRequest<{ products: AdminProduct[] }>(session, '/api/admin/products'),
          adminRequest<{ orders: AdminPurchase[] }>(session, '/api/admin/orders'),
        ]);
        const adminResult = info.isOwner
          ? await adminRequest<{ admins: CatalogAdmin[] }>(session, '/api/admin/admins')
          : { admins: [] };
        if (!active) return;
        setAdminInfo(info);
        setProducts(productResult.products);
        setProductSizeOptions(
          Object.fromEntries(
            productResult.products.map((product) => [product.id, product.size_options])
          )
        );
        setOrders(orderResult.orders);
        setAdmins(adminResult.admins);
      } catch (error) {
        if (!active) return;
        setAdminInfo(null);
        setAdminError(error instanceof Error ? error.message : 'Could not verify admin access.');
      } finally {
        if (active) setIsCheckingAccess(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [session]);

  useEffect(() => {
    if (!session || !adminInfo) return;
    const interval = window.setInterval(() => {
      void adminRequest<{ orders: AdminPurchase[] }>(session, '/api/admin/orders')
        .then((result) => setOrders(result.orders))
        .catch((error: unknown) => {
          setAdminError(error instanceof Error ? error.message : 'Could not refresh purchases.');
        });
    }, 30_000);
    return () => window.clearInterval(interval);
  }, [session, adminInfo]);

  const handleSignIn = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabaseClient) return;
    setAuthError('');
    setAuthMessage('');
    setAuthLoading(true);
    try {
      const { error } = await supabaseClient.auth.signInWithPassword({
        email: emailInput.trim(),
        password,
      });
      if (error) throw error;
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not sign in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!supabaseClient) return;
    setAuthError('');
    setAuthMessage('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.trim())) {
      setAuthError('Enter the authorized admin email address first.');
      return;
    }
    setAuthLoading(true);
    try {
      const response = await fetch('/api/admin/access-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: emailInput.trim() }),
      });
      const result = await readJsonSafely(response);
      if (!response.ok) {
        throw new Error(
          result.error || `Could not send the admin setup email (HTTP ${response.status}).`
        );
      }
      setAuthMessage(
        result.message ||
          'If this email is authorized for admin access, a setup email will be sent.'
      );
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not send the admin setup email.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSetPassword = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabaseClient) return;
    setAuthError('');
    setAuthMessage('');
    if (newPassword.length < 8) {
      setAuthError('Choose a password with at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setAuthError('The passwords do not match.');
      return;
    }
    setAuthLoading(true);
    try {
      const { error } = await supabaseClient.auth.updateUser({ password: newPassword });
      if (error) throw error;
      window.history.replaceState({}, '', '/admin');
      setRecoveryMode(false);
      setPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setAuthMessage('Password updated. You can now use it to sign in.');
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : 'Could not update the password.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabaseClient) return;
    const { error } = await supabaseClient.auth.signOut();
    if (error) setAdminError(`Could not sign out: ${error.message}`);
    else {
      setAdminInfo(null);
      setAdminMessage('');
    }
  };

  const reloadAdminData = async (currentSession: Session) => {
    const result = await adminRequest<{ products: AdminProduct[] }>(
      currentSession,
      '/api/admin/products'
    );
    setProducts(result.products);
    setProductSizeOptions(
      Object.fromEntries(result.products.map((product) => [product.id, product.size_options]))
    );
  };

  const reloadOrders = async (currentSession: Session) => {
    const result = await adminRequest<{ orders: AdminPurchase[] }>(
      currentSession,
      '/api/admin/orders'
    );
    setOrders(result.orders);
  };

  const handleRefreshOrders = async () => {
    if (!session) return;
    setRefreshingOrders(true);
    setAdminError('');
    try {
      await reloadOrders(session);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Could not refresh purchases.');
    } finally {
      setRefreshingOrders(false);
    }
  };

  const handleUpdateSizeOptions = async (product: AdminProduct) => {
    if (!session) return;
    setAdminError('');
    setAdminMessage('');
    setSavingSizeId(product.id);
    try {
      await adminRequest(session, `/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ sizeOptions: productSizeOptions[product.id] ?? [] }),
      });
      await reloadAdminData(session);
      await onCatalogChanged();
      setAdminMessage(`${product.name} size options were updated.`);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Could not update product sizes.');
    } finally {
      setSavingSizeId(null);
    }
  };

  const handleUpdateProductStatus = async (product: AdminProduct) => {
    if (!session) return;
    setAdminError('');
    setAdminMessage('');
    setSavingProductStatusId(product.id);
    try {
      await adminRequest(
        session,
        `/api/admin/products/${encodeURIComponent(product.id)}/status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ isActive: !product.is_active }),
        }
      );
      await reloadAdminData(session);
      await onCatalogChanged();
      setAdminMessage(
        `${product.name} is now ${product.is_active ? 'hidden' : 'available'} in the storefront.`
      );
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Could not update product availability.');
    } finally {
      setSavingProductStatusId(null);
    }
  };

  const handleStartEditProduct = (product: AdminProduct) => {
    setAdminError('');
    setAdminMessage('');
    setConfirmDeleteProductId(null);
    setEditingProductId(product.id);
    setEditName(product.name);
    setEditLine(
      product.line === 'pants' || product.line === 'tee' || product.line === 'jacket'
        ? product.line
        : 'jacket'
    );
    setEditMaterial(product.material_spec ?? '');
    setEditColorName(product.color_name ?? '');
    setEditDescription(product.description ?? '');
    setEditPriceUsd(String(product.price_usd));
    setEditPriceInr(String(product.price_inr));
    setEditPriceEur(String(product.price_eur));
    setEditImages([]);
  };

  const handleCancelEditProduct = () => {
    setEditingProductId(null);
    setEditImages([]);
  };

  const handleSaveEditProduct = async (event: FormEvent, product: AdminProduct) => {
    event.preventDefault();
    if (!session) return;
    setAdminError('');
    setAdminMessage('');
    if (editImages.length > 5) {
      setAdminError('Upload up to 5 replacement images.');
      return;
    }

    setIsSavingEdit(true);
    try {
      let imagePayload: AdminProductImage[] | undefined;
      if (editImages.length > 0) {
        const compressed = await Promise.all(editImages.map((file) => compressImageToWebP(file)));
        if (compressed.some((file) => file.size > 1_500_000)) {
          throw new Error('Each compressed image must be 1.5 MB or smaller.');
        }
        if (compressed.reduce((total, file) => total + file.size, 0) > 3_000_000) {
          throw new Error('The combined image size must be 3 MB or smaller.');
        }
        imagePayload = await Promise.all(
          compressed.map((file, index) => readImage(file, index, editName.trim() || product.name))
        );
      }

      await adminRequest(session, `/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: editName.trim(),
          line: product.is_apparel ? editLine : product.line,
          material: editMaterial.trim(),
          colorName: editColorName.trim(),
          description: editDescription.trim(),
          priceUsd: Number(editPriceUsd),
          priceInr: Number(editPriceInr),
          priceEur: Number(editPriceEur),
          ...(imagePayload ? { images: imagePayload } : {}),
        }),
      });
      await reloadAdminData(session);
      await onCatalogChanged();
      setEditingProductId(null);
      setEditImages([]);
      setAdminMessage(`${editName.trim() || product.name} was updated.`);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Could not update this product.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleDeleteProduct = async (product: AdminProduct) => {
    if (!session) return;
    setAdminError('');
    setAdminMessage('');
    setDeletingProductId(product.id);
    try {
      await adminRequest(session, `/api/admin/products/${encodeURIComponent(product.id)}`, {
        method: 'DELETE',
      });
      await reloadAdminData(session);
      await onCatalogChanged();
      setConfirmDeleteProductId(null);
      if (editingProductId === product.id) setEditingProductId(null);
      setAdminMessage(`${product.name} was deleted from the catalog.`);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Could not delete this product.');
    } finally {
      setDeletingProductId(null);
    }
  };

  const handleAddSizeOption = (product: AdminProduct) => {
    const label = newSizeLabels[product.id]?.trim();
    if (!label) return;
    setProductSizeOptions((current) => ({
      ...current,
      [product.id]: [...(current[product.id] ?? []), { label, isAvailable: true }],
    }));
    setNewSizeLabels((current) => ({ ...current, [product.id]: '' }));
  };

  const handleRetryOrderEmail = async (order: AdminPurchase) => {
    if (!session) return;
    setAdminError('');
    setAdminMessage('');
    setRetryingOrderId(order.id);
    try {
      const result = await adminRequest<{ status: string; message: string }>(
        session,
        '/api/admin/orders/notify',
        {
          method: 'POST',
          body: JSON.stringify({ orderId: order.id }),
        }
      );
      await reloadOrders(session);
      setAdminMessage(result.message);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Could not send the order email.');
    } finally {
      setRetryingOrderId(null);
    }
  };

  const handleAddProduct = async (event: FormEvent) => {
    event.preventDefault();
    if (!session) return;
    setAdminError('');
    setAdminMessage('');
    if (images.length === 0) {
      setAdminError('Add at least one product image.');
      return;
    }

    const sizeOptions = sizesInput
      .split(/[\n,]/)
      .map((label) => label.trim())
      .filter(Boolean)
      .map((label) => ({ label, isAvailable: true }));
    if (sizeOptions.length === 0) {
      setAdminError('Add at least one size / fit option.');
      return;
    }

    setIsSavingProduct(true);
    try {
      const compressedImages = await Promise.all(images.map((file) => compressImageToWebP(file)));
      if (compressedImages.some((file) => file.size > 1_500_000)) {
        throw new Error('Each compressed image must be 1.5 MB or smaller.');
      }
      if (compressedImages.reduce((total, file) => total + file.size, 0) > 3_000_000) {
        throw new Error('The combined image size must be 3 MB or smaller.');
      }
      const imageData = await Promise.all(
        compressedImages.map((file, index) => readImage(file, index, productName))
      );
      const created = await adminRequest<{ id: string }>(session, '/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          name: productName,
          line: category,
          description,
          sizeOptions,
          material,
          colorName,
          priceUsd: Number(priceUsd),
          priceInr: Number(priceInr),
          priceEur: Number(priceEur),
          images: imageData,
        }),
      });
      await reloadAdminData(session);
      const catalog = await onCatalogChanged();
      if (!catalog.some((product) => product.id === created.id)) {
        throw new Error('The product was saved, but the storefront could not load it. Refresh and check the catalog.');
      }
      setAdminMessage(`${productName} was added to the storefront.`);
      setProductName('');
      setDescription('');
      setSizesInput('');
      setMaterial('');
      setColorName('');
      setPriceUsd('');
      setPriceInr('');
      setPriceEur('');
      setImages([]);
      setImageInputKey((key) => key + 1);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Could not add this product.');
    } finally {
      setIsSavingProduct(false);
    }
  };

  const handleAddAdmin = async (event: FormEvent) => {
    event.preventDefault();
    if (!session || !newAdminEmail.trim()) return;
    setAdminError('');
    setAdminMessage('');
    setIsSavingAdmin(true);
    try {
      const invited = await adminRequest<{ email: string; message: string }>(
        session,
        '/api/admin/admins',
        {
          method: 'POST',
          body: JSON.stringify({ email: newAdminEmail }),
        }
      );
      const result = await adminRequest<{ admins: CatalogAdmin[] }>(
        session,
        '/api/admin/admins'
      );
      setAdmins(result.admins);
      setNewAdminEmail('');
      setAdminMessage(invited.message);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Could not add this admin.');
    } finally {
      setIsSavingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (email: string) => {
    if (!session) return;
    setAdminError('');
    setAdminMessage('');
    try {
      await adminRequest(session, `/api/admin/admins/${encodeURIComponent(email)}`, {
        method: 'DELETE',
      });
      setAdmins((current) => current.filter((admin) => admin.email !== email));
      setAdminMessage(`Admin access removed for ${email}.`);
    } catch (error) {
      setAdminError(error instanceof Error ? error.message : 'Could not remove admin access.');
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-[72px] sm:pt-[76px] pb-14">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 min-h-[44px] px-4 inline-flex items-center gap-2 rounded-full liquid-glass-btn text-[15px] font-medium cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Store
      </button>

      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.12em] text-[#6E6E73]">
            MEIN CRAFTR · PRIVATE
          </p>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-medium text-[#1D1D1F]">
            Catalog Admin
          </h1>
          <p className="mt-2 max-w-2xl text-[16px] leading-relaxed text-[#57534E]">
            Add new products without changing the existing catalog. Product photos are uploaded to the store media library.
          </p>
        </div>
        {session && (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="min-h-[44px] px-4 inline-flex items-center gap-2 self-start rounded-full liquid-glass-btn text-[15px] font-medium cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        )}
      </div>

      {sessionLoading || isCheckingAccess ? (
        <div role="status" className="liquid-glass-card rounded-3xl p-8 text-[#57534E]">
          Checking secure admin access…
        </div>
      ) : recoveryMode ? (
        <form onSubmit={(event) => void handleSetPassword(event)} className="liquid-glass-card max-w-xl rounded-3xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <LockKeyhole className="h-6 w-6" aria-hidden="true" />
            <h2 className="font-display text-2xl font-medium">Set a new password</h2>
          </div>
          {session?.user?.email && (
            <p className="text-sm text-[#57534E]">
              Setting password for <strong className="text-[#1D1D1F]">{session.user.email}</strong>.
            </p>
          )}
          <label className="block text-sm font-medium">
            New password
            <input required minLength={8} type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4" />
          </label>
          <label className="block text-sm font-medium">
            Confirm password
            <input required minLength={8} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4" />
          </label>
          {authError && <p role="alert" className="text-sm font-medium text-[#B42318]">{authError}</p>}
          <button type="submit" disabled={authLoading} className="min-h-12 rounded-full liquid-glass-btn px-6 font-semibold disabled:opacity-50">
            {authLoading ? 'Updating…' : 'Update password'}
          </button>
        </form>
      ) : !session || !adminInfo ? (
        <form onSubmit={(event) => void handleSignIn(event)} className="liquid-glass-card max-w-xl rounded-3xl p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
            <h2 className="font-display text-2xl font-medium">Admin sign in</h2>
          </div>
          <p className="text-[15px] text-[#57534E]">
            Only email addresses listed in the admin database can enter. First-time admins can set a password using the Supabase email link.
          </p>
          <label className="block text-sm font-medium">
            Email
            <input required type="email" autoComplete="username" value={emailInput} onChange={(event) => setEmailInput(event.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4" />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4" />
          </label>
          {authError && <p role="alert" className="text-sm font-medium text-[#B42318]">{authError}</p>}
          {adminError && <p role="alert" className="text-sm font-medium text-[#B42318]">{adminError}</p>}
          {authMessage && <p role="status" className="text-sm font-medium text-emerald-800">{authMessage}</p>}
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={authLoading || !supabaseClient} className="min-h-12 rounded-full liquid-glass-btn px-6 font-semibold disabled:opacity-50">
              {authLoading ? 'Signing in…' : 'Sign in'}
            </button>
            <button type="button" onClick={() => void handlePasswordReset()} disabled={authLoading || !supabaseClient} className="min-h-12 px-4 text-sm font-medium underline underline-offset-4 disabled:opacity-50">
              Send password setup link
            </button>
          </div>
          <p className="text-xs leading-relaxed text-[#6E6E73]">
            Enter the authorized admin email above. Supabase sends a setup or reset link only when that email is registered for admin access.
          </p>
        </form>
      ) : (
        <div className="space-y-8">
          <div className="liquid-glass-card flex flex-col gap-2 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-[15px] text-[#57534E]">
              Signed in as <strong className="text-[#1D1D1F]">{adminInfo.email}</strong>
            </p>
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              {adminInfo.isOwner ? 'Superuser' : 'Catalog admin'}
            </span>
          </div>

          {adminError && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-[#B42318]">{adminError}</p>}
          {adminMessage && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">{adminMessage}</p>}

          {(() => {
            const todayKey = new Date().toDateString();
            const todaysOrders = orders.filter(
              (order) => new Date(order.paid_at).toDateString() === todayKey
            ).length;
            const unshippedCount = orders.filter((order) => {
              const tracking = order.order_data?.trackingCode?.trim() ?? '';
              return !tracking || tracking.toLowerCase() === 'pending';
            }).length;
            const revenueByCurrency = orders.reduce<Record<'INR' | 'USD' | 'EUR', number>>(
              (acc, order) => {
                acc[order.currency] = (acc[order.currency] ?? 0) + order.amount_minor / 100;
                return acc;
              },
              { INR: 0, USD: 0, EUR: 0 }
            );
            const revenueEntries = (['INR', 'USD', 'EUR'] as const).filter(
              (code) => revenueByCurrency[code] > 0
            );
            const liveProductsCount = products.filter((product) => product.is_active).length;

            return (
              <section
                aria-label="Sales overview"
                className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
              >
                <div className="liquid-glass-card rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6E6E73]">
                    Today&apos;s orders
                  </p>
                  <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold tabular-nums text-[#1D1D1F]">
                    {todaysOrders}
                  </p>
                  <p className="mt-1 text-xs text-[#6E6E73]">{orders.length} paid total</p>
                </div>
                <div className="liquid-glass-card rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6E6E73]">
                    Pending dispatch
                  </p>
                  <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold tabular-nums text-[#1D1D1F]">
                    {unshippedCount}
                  </p>
                  <p className="mt-1 text-xs text-[#6E6E73]">Tracking pending</p>
                </div>
                <div className="liquid-glass-card rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6E6E73]">
                    Revenue
                  </p>
                  {revenueEntries.length === 0 ? (
                    <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold text-[#1D1D1F]">
                      —
                    </p>
                  ) : (
                    <div className="mt-2 space-y-0.5">
                      {revenueEntries.map((code) => (
                        <p
                          key={code}
                          className="font-display text-base sm:text-lg font-semibold tabular-nums text-[#1D1D1F]"
                        >
                          {formatMoney(revenueByCurrency[code], code)}
                        </p>
                      ))}
                    </div>
                  )}
                  <p className="mt-1 text-xs text-[#6E6E73]">From recent paid orders</p>
                </div>
                <div className="liquid-glass-card rounded-2xl p-4 sm:p-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#6E6E73]">
                    Live products
                  </p>
                  <p className="mt-2 font-display text-2xl sm:text-3xl font-semibold tabular-nums text-[#1D1D1F]">
                    {liveProductsCount} / {products.length}
                  </p>
                  <p className="mt-1 text-xs text-[#6E6E73]">Visible in storefront</p>
                </div>
              </section>
            );
          })()}

          <section className="liquid-glass-card rounded-3xl p-5 sm:p-8">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-medium">Paid purchases</h2>
                <p className="mt-1 text-sm text-[#6E6E73]">
                  Recent orders refresh automatically. Email notices go to the owner and approved admins.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRefreshOrders()}
                disabled={refreshingOrders}
                className="min-h-10 inline-flex items-center gap-2 rounded-full liquid-glass-btn px-4 text-sm font-semibold disabled:opacity-50"
              >
                <RotateCw className={`h-4 w-4 ${refreshingOrders ? 'animate-spin' : ''}`} aria-hidden="true" />
                Refresh
              </button>
            </div>
            {orders.length === 0 ? (
              <p className="rounded-2xl bg-white/35 px-4 py-5 text-sm text-[#6E6E73]">
                No paid purchases yet.
              </p>
            ) : (
              <div className="space-y-3">
                {orders.map((order) => (
                  <article key={order.id} className="rounded-2xl bg-white/35 p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-semibold text-[#1D1D1F]">{order.order_number}</h3>
                        <p className="mt-1 text-sm text-[#57534E]">
                          {order.customer_name} · {order.customer_email}
                        </p>
                        <p className="text-xs text-[#6E6E73]">
                          Paid {new Date(order.paid_at).toLocaleString()}
                        </p>
                      </div>
                      <strong className="tabular-nums text-[#1D1D1F]">
                        {formatMoney(order.amount_minor / 100, order.currency)}
                      </strong>
                    </div>
                    <ul className="my-3 space-y-1 border-y border-[#1D1D1F]/10 py-3 text-sm text-[#57534E]">
                      {order.order_data.items.map((item) => (
                        <li key={`${item.productId}:${item.size ?? ''}`} className="flex justify-between gap-3">
                          <span>{item.name}{item.size ? ` · ${item.sizeLabel ?? 'Size'} ${item.size}` : ''} × {item.quantity}</span>
                          <span className="shrink-0 tabular-nums">
                            {formatMoney(item.lineTotal, order.currency)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="text-xs leading-relaxed text-[#6E6E73]">
                      Ship to: {[
                        order.order_data.address.street,
                        order.order_data.address.city,
                        order.order_data.address.postalCode,
                        order.order_data.address.country,
                      ].filter(Boolean).join(', ')}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className={`text-xs font-semibold ${
                          order.admin_notification_status === 'sent'
                            ? 'text-emerald-800'
                            : order.admin_notification_status === 'failed'
                              ? 'text-[#B42318]'
                              : 'text-[#57534E]'
                        }`}>
                          Email: {order.admin_notification_status === 'sent'
                            ? 'sent'
                            : order.admin_notification_status === 'sending'
                              ? 'sending'
                              : order.admin_notification_status === 'failed'
                                ? 'failed'
                                : 'not sent'}
                        </p>
                        {order.admin_notification_error && (
                          <p className="mt-1 max-w-xl text-xs text-[#B42318]">
                            {order.admin_notification_error}
                          </p>
                        )}
                      </div>
                      {order.admin_notification_status !== 'sent' && (
                        <button
                          type="button"
                          onClick={() => void handleRetryOrderEmail(order)}
                          disabled={
                            retryingOrderId === order.id ||
                            order.admin_notification_status === 'sending'
                          }
                          className="min-h-10 rounded-full liquid-glass-btn px-4 text-sm font-semibold disabled:opacity-50"
                        >
                          {retryingOrderId === order.id
                            ? 'Sending…'
                            : order.admin_notification_status === 'failed'
                              ? 'Retry email'
                              : 'Send email'}
                        </button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <form onSubmit={(event) => void handleAddProduct(event)} className="liquid-glass-card rounded-3xl p-5 sm:p-8">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-medium">Add a product</h2>
              <p className="mt-1 text-sm text-[#6E6E73]">Creates a new active listing; existing items are not edited.</p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Product name
                <input required maxLength={120} value={productName} onChange={(event) => setProductName(event.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4" />
              </label>
              <label className="text-sm font-medium">
                Category
                <select value={category} onChange={(event) => setCategory(event.target.value as typeof category)} className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4">
                  <option value="pants">Pants</option>
                  <option value="tee">Shirts</option>
                  <option value="jacket">Jackets</option>
                </select>
              </label>
              <label className="text-sm font-medium">
                Material
                <input required maxLength={120} value={material} onChange={(event) => setMaterial(event.target.value)} placeholder="e.g. Cotton denim" className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4" />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                {category === 'pants' ? 'Waist sizes' : 'Sizes'} (comma- or line-separated)
                <textarea required maxLength={1000} rows={2} value={sizesInput} onChange={(event) => setSizesInput(event.target.value)} placeholder={category === 'pants' ? 'e.g. 30, 31, 32, 33, 34, 35, 36' : 'e.g. S, M, L'} className="mt-1.5 w-full rounded-xl border border-white/70 bg-white/55 px-4 py-3" />
              </label>
              <label className="text-sm font-medium">
                Colour
                <input required maxLength={80} value={colorName} onChange={(event) => setColorName(event.target.value)} placeholder="e.g. Dark denim" className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4" />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Description
                <textarea required maxLength={2000} rows={3} value={description} onChange={(event) => setDescription(event.target.value)} className="mt-1.5 w-full rounded-xl border border-white/70 bg-white/55 px-4 py-3" />
              </label>
              <label className="text-sm font-medium">
                Price (USD)
                <input required min="0.01" step="0.01" type="number" value={priceUsd} onChange={(event) => setPriceUsd(event.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4" />
              </label>
              <label className="text-sm font-medium">
                Price (INR)
                <input required min="0.01" step="0.01" type="number" value={priceInr} onChange={(event) => setPriceInr(event.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4" />
              </label>
              <label className="text-sm font-medium">
                Price (EUR)
                <input required min="0.01" step="0.01" type="number" value={priceEur} onChange={(event) => setPriceEur(event.target.value)} className="mt-1.5 min-h-12 w-full rounded-xl border border-white/70 bg-white/55 px-4" />
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Product images (up to 5; first image is the listing cover)
                <span className="mt-1.5 flex min-h-14 items-center gap-3 rounded-xl border border-dashed border-[#A8A29A] bg-white/35 px-4">
                  <ImagePlus className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <input
                    key={imageInputKey}
                    required
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    onChange={(event) => setImages(Array.from(event.target.files ?? []))}
                    className="min-w-0 flex-1 text-sm"
                  />
                </span>
                <span className="mt-1 block text-xs text-[#6E6E73]">
                  {images.length
                    ? `${images.length} image${images.length === 1 ? '' : 's'} selected (${formatFileSize(images.reduce((sum, file) => sum + file.size, 0))} before WebP compression)`
                    : 'Auto-compressed to WebP (max 1400 px) · JPEG, PNG or WebP · 1.5 MB max per image'}
                </span>
              </label>
            </div>
            <button type="submit" disabled={isSavingProduct} className="mt-6 min-h-12 inline-flex items-center gap-2 rounded-full liquid-glass-btn px-6 font-semibold disabled:opacity-50">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {isSavingProduct ? 'Saving product…' : 'Add product'}
            </button>
          </form>

          {adminInfo.isOwner && (
            <section className="liquid-glass-card rounded-3xl p-5 sm:p-8">
              <h2 className="font-display text-2xl font-medium">Admin access</h2>
              <p className="mt-1 text-sm text-[#6E6E73]">Added admins receive superuser access. A superuser can remove another, but at least one must remain.</p>
              <form onSubmit={(event) => void handleAddAdmin(event)} className="mt-5 flex flex-col gap-3 sm:flex-row">
                <input required type="email" value={newAdminEmail} onChange={(event) => setNewAdminEmail(event.target.value)} placeholder="admin@example.com" className="min-h-12 flex-1 rounded-xl border border-white/70 bg-white/55 px-4" />
                <button type="submit" disabled={isSavingAdmin} className="min-h-12 rounded-full liquid-glass-btn px-5 font-semibold disabled:opacity-50">
                  {isSavingAdmin ? 'Adding…' : 'Add superuser'}
                </button>
              </form>
              <ul className="mt-5 divide-y divide-[#1D1D1F]/10">
                {admins.map((admin) => (
                  <li key={admin.email} className="flex items-center justify-between gap-3 py-3">
                    <span className="text-sm font-medium">{admin.email}{admin.isOwner ? ' · Superuser' : ''}</span>
                    {admin.email.toLowerCase() !== adminInfo.email.toLowerCase() && (
                      <button type="button" onClick={() => void handleRemoveAdmin(admin.email)} aria-label={`Remove admin ${admin.email}`} className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-full hover:bg-white/50">
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className="liquid-glass-card rounded-3xl p-5 sm:p-8">
              <div className="mb-5 flex items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-medium">Store catalog</h2>
                <p className="mt-1 text-sm text-[#6E6E73]">Edit product details, prices, photos, availability, custom sizes, or delete listings.</p>
              </div>
              <span className="text-sm tabular-nums text-[#6E6E73]">{products.length} items</span>
            </div>
            <div className="space-y-3">
              {products.map((product) => (
                <article key={product.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/35 px-4 py-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {product.image_urls?.[0] && (
                      <img
                        src={product.image_urls[0]}
                        alt={product.name}
                        className="h-12 w-12 shrink-0 rounded-xl object-contain bg-white/60 p-1"
                      />
                    )}
                    <div className="min-w-0">
                      <h3 className="font-medium truncate">{product.name}</h3>
                      <p className="text-xs text-[#6E6E73]">{product.line} · {product.short_spec}</p>
                    </div>
                  </div>
                  <div className="text-right text-xs tabular-nums text-[#57534E]">
                    <p>${Number(product.price_usd).toFixed(2)} · ₹{Number(product.price_inr).toLocaleString('en-IN')} · €{Number(product.price_eur).toFixed(2)}</p>
                    <p>{product.is_active ? 'Live' : 'Hidden'}</p>
                    <div className="mt-1.5 flex flex-wrap justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          editingProductId === product.id
                            ? handleCancelEditProduct()
                            : handleStartEditProduct(product)
                        }
                        className="min-h-9 inline-flex items-center gap-1 rounded-full border border-[#1D1D1F]/20 px-3 font-semibold hover:bg-white/60"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        {editingProductId === product.id ? 'Close' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUpdateProductStatus(product)}
                        disabled={savingProductStatusId === product.id}
                        className="min-h-9 rounded-full border border-[#1D1D1F]/20 px-3 font-semibold disabled:opacity-50"
                      >
                        {savingProductStatusId === product.id
                          ? 'Saving…'
                          : product.is_active
                            ? 'Hide'
                            : 'Show'}
                      </button>
                      {confirmDeleteProductId === product.id ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleDeleteProduct(product)}
                            disabled={deletingProductId === product.id}
                            className="min-h-9 rounded-full bg-[#B42318] px-3 font-semibold text-white disabled:opacity-50"
                          >
                            {deletingProductId === product.id ? 'Deleting…' : 'Confirm delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteProductId(null)}
                            className="min-h-9 rounded-full border border-[#1D1D1F]/20 px-3 font-semibold"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteProductId(product.id)}
                          aria-label={`Delete ${product.name}`}
                          className="min-h-9 inline-flex items-center gap-1 rounded-full border border-[#B42318]/30 px-3 font-semibold text-[#B42318] hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                  {editingProductId === product.id && (
                    <form
                      onSubmit={(event) => void handleSaveEditProduct(event, product)}
                      className="w-full space-y-4 border-t border-[#1D1D1F]/10 pt-4 mt-1"
                    >
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <label className="text-xs font-medium">
                          Product name
                          <input
                            required
                            maxLength={120}
                            value={editName}
                            onChange={(event) => setEditName(event.target.value)}
                            className="mt-1 min-h-10 w-full rounded-xl border border-white/70 bg-white/65 px-3 text-sm"
                          />
                        </label>
                        {product.is_apparel && (
                          <label className="text-xs font-medium">
                            Category
                            <select
                              value={editLine}
                              onChange={(event) =>
                                setEditLine(event.target.value as 'pants' | 'tee' | 'jacket')
                              }
                              className="mt-1 min-h-10 w-full rounded-xl border border-white/70 bg-white/65 px-3 text-sm"
                            >
                              <option value="pants">Pants</option>
                              <option value="tee">Shirts</option>
                              <option value="jacket">Jackets</option>
                            </select>
                          </label>
                        )}
                        <label className="text-xs font-medium">
                          Material
                          <input
                            required
                            maxLength={120}
                            value={editMaterial}
                            onChange={(event) => setEditMaterial(event.target.value)}
                            className="mt-1 min-h-10 w-full rounded-xl border border-white/70 bg-white/65 px-3 text-sm"
                          />
                        </label>
                        <label className="text-xs font-medium">
                          Colour
                          <input
                            required
                            maxLength={80}
                            value={editColorName}
                            onChange={(event) => setEditColorName(event.target.value)}
                            className="mt-1 min-h-10 w-full rounded-xl border border-white/70 bg-white/65 px-3 text-sm"
                          />
                        </label>
                        <label className="text-xs font-medium sm:col-span-2">
                          Description
                          <textarea
                            required
                            maxLength={2000}
                            rows={3}
                            value={editDescription}
                            onChange={(event) => setEditDescription(event.target.value)}
                            className="mt-1 w-full rounded-xl border border-white/70 bg-white/65 px-3 py-2 text-sm"
                          />
                        </label>
                        <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                          <label className="text-xs font-medium">
                            Price (USD)
                            <input
                              required
                              min="0.01"
                              step="0.01"
                              type="number"
                              value={editPriceUsd}
                              onChange={(event) => setEditPriceUsd(event.target.value)}
                              className="mt-1 min-h-10 w-full rounded-xl border border-white/70 bg-white/65 px-3 text-sm"
                            />
                          </label>
                          <label className="text-xs font-medium">
                            Price (INR)
                            <input
                              required
                              min="0.01"
                              step="0.01"
                              type="number"
                              value={editPriceInr}
                              onChange={(event) => setEditPriceInr(event.target.value)}
                              className="mt-1 min-h-10 w-full rounded-xl border border-white/70 bg-white/65 px-3 text-sm"
                            />
                          </label>
                          <label className="text-xs font-medium">
                            Price (EUR)
                            <input
                              required
                              min="0.01"
                              step="0.01"
                              type="number"
                              value={editPriceEur}
                              onChange={(event) => setEditPriceEur(event.target.value)}
                              className="mt-1 min-h-10 w-full rounded-xl border border-white/70 bg-white/65 px-3 text-sm"
                            />
                          </label>
                        </div>
                        <label className="text-xs font-medium sm:col-span-2">
                          Replace photos (optional, up to 5; auto-compressed to WebP)
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            onChange={(event) => setEditImages(Array.from(event.target.files ?? []))}
                            className="mt-1 block w-full rounded-xl border border-dashed border-[#A8A29A] bg-white/45 px-3 py-2 text-xs"
                          />
                          {editImages.length > 0 && (
                            <span className="mt-1 block text-xs text-[#6E6E73]">
                              {editImages.length} replacement photo{editImages.length === 1 ? '' : 's'} selected (will replace current gallery)
                            </span>
                          )}
                        </label>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="submit"
                          disabled={isSavingEdit}
                          className="min-h-10 rounded-full liquid-glass-btn px-5 text-sm font-semibold disabled:opacity-50"
                        >
                          {isSavingEdit ? 'Saving…' : 'Save changes'}
                        </button>
                        <button
                          type="button"
                          onClick={handleCancelEditProduct}
                          className="min-h-10 rounded-full border border-[#1D1D1F]/20 px-4 text-sm font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  )}
                  {product.is_apparel && (
                    <div className="w-full space-y-3 border-t border-[#1D1D1F]/10 pt-3">
                      <div className="space-y-2">
                        {(productSizeOptions[product.id] ?? []).map((option, index) => (
                          <div key={`${product.id}-size-${index}`} className="flex flex-wrap items-center gap-2">
                            <input
                              aria-label={`${product.line === 'pants' ? 'Waist' : 'Size'} option ${index + 1}`}
                              maxLength={80}
                              value={option.label}
                              onChange={(event) =>
                                setProductSizeOptions((current) => ({
                                  ...current,
                                  [product.id]: (current[product.id] ?? []).map((entry, entryIndex) =>
                                    entryIndex === index
                                      ? { ...entry, label: event.target.value }
                                      : entry
                                  ),
                                }))
                              }
                              className="min-h-10 min-w-[160px] flex-1 rounded-xl border border-white/70 bg-white/55 px-3 text-sm text-[#1D1D1F]"
                            />
                            <button
                              type="button"
                              aria-pressed={option.isAvailable}
                              onClick={() =>
                                setProductSizeOptions((current) => ({
                                  ...current,
                                  [product.id]: (current[product.id] ?? []).map((entry, entryIndex) =>
                                    entryIndex === index
                                      ? { ...entry, isAvailable: !entry.isAvailable }
                                      : entry
                                  ),
                                }))
                              }
                              className={`min-h-10 rounded-full px-3 text-xs font-semibold ${
                                option.isAvailable
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-red-100 text-red-900'
                              }`}
                            >
                              {option.isAvailable ? 'Available' : 'Sold out'}
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove size option ${option.label || index + 1}`}
                              onClick={() =>
                                setProductSizeOptions((current) => ({
                                  ...current,
                                  [product.id]: (current[product.id] ?? []).filter(
                                    (_, entryIndex) => entryIndex !== index
                                  ),
                                }))
                              }
                              className="min-h-10 min-w-10 inline-flex items-center justify-center rounded-full hover:bg-white/50"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          aria-label={`Add ${product.line === 'pants' ? 'waist' : 'size'} option for ${product.name}`}
                          maxLength={80}
                          value={newSizeLabels[product.id] ?? ''}
                          onChange={(event) =>
                            setNewSizeLabels((current) => ({
                              ...current,
                              [product.id]: event.target.value,
                            }))
                          }
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') {
                              event.preventDefault();
                              handleAddSizeOption(product);
                            }
                          }}
                          placeholder={product.line === 'pants' ? 'Add waist size' : 'Add size'}
                          className="min-h-10 min-w-[160px] flex-1 rounded-xl border border-white/70 bg-white/55 px-3 text-sm text-[#1D1D1F]"
                        />
                        <button
                          type="button"
                          onClick={() => handleAddSizeOption(product)}
                          disabled={!newSizeLabels[product.id]?.trim()}
                          className="min-h-10 rounded-full border border-[#1D1D1F]/20 px-4 text-sm font-semibold disabled:opacity-50"
                        >
                          Add option
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleUpdateSizeOptions(product)}
                          disabled={
                            savingSizeId === product.id ||
                            JSON.stringify(productSizeOptions[product.id] ?? []) ===
                              JSON.stringify(product.size_options)
                          }
                          className="min-h-10 rounded-full liquid-glass-btn px-4 text-sm font-semibold disabled:opacity-50"
                        >
                          {savingSizeId === product.id ? 'Saving…' : 'Save options'}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
