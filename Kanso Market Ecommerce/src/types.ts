export type UserRole = 'customer' | 'vendor' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';
export type ProductCategory = 'Lighting' | 'Tableware' | 'Workspace' | 'Acoustics';

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: UserStatus;
  storeName: string | null;
  phone: string | null;
  shippingAddress: string | null;
  createdAt: string;
}

export interface Product {
  id: string;
  sku: string;
  vendorId: string;
  vendorName: string;
  name: string;
  category: ProductCategory;
  price: number;
  stock: number;
  description: string;
  materials: string;
  dimensions: string;
  imageUrl: string;
  featured: boolean;
  active: boolean;
  createdAt: string;
}

export interface OrderItem {
  id: string;
  productId: string;
  vendorId: string;
  productName: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: string;
  shippingName: string;
  shippingPhone: string;
  shippingAddress: string;
  postalCode: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface AdminOverview {
  totalUsers: number;
  totalVendors: number;
  totalCustomers: number;
  totalProducts: number;
  activeProducts: number;
  totalUnitsInStock: number;
  totalOrders: number;
  grossMerchandiseValue: number;
  pendingOrders: number;
}

export interface AdminClaimStatus {
  configuredViaEnv: boolean;
  claimed: boolean;
}
