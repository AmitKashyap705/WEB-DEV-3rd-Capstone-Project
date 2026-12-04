export type UserRole = 'customer' | 'vendor' | 'admin';
export type UserStatus = 'active' | 'suspended';
export type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';

export interface JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  fullName: string;
}

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  status: UserStatus;
  store_name: string | null;
  phone: string | null;
  shipping_address: string | null;
  created_at: string;
}

export interface ProductRow {
  id: string;
  sku: string;
  vendor_id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  description: string;
  materials: string;
  dimensions: string;
  image_url: string;
  featured: number;
  active: number;
  created_at: string;
}

export interface OrderRow {
  id: string;
  order_number: string;
  customer_id: string;
  total_amount: number;
  status: OrderStatus;
  payment_method: string;
  shipping_name: string;
  shipping_phone: string;
  shipping_address: string;
  postal_code: string;
  created_at: string;
  updated_at: string;
}

export interface OrderItemRow {
  id: string;
  order_id: string;
  product_id: string;
  vendor_id: string;
  product_name: string;
  unit_price: number;
  quantity: number;
}
