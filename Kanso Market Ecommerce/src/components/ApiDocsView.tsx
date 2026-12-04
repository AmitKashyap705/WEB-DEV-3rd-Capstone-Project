import { useState } from 'react';
import { Play } from 'lucide-react';

interface ApiEndpointDoc {
  actor: 'Customer' | 'Vendor' | 'Admin' | 'Public';
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  endpoint: string;
  auth: string;
  description: string;
  requestExample?: string;
  responseExample: string;
}

const API_DOCS: ApiEndpointDoc[] = [
  {
    actor: 'Public',
    method: 'GET',
    endpoint: '/api/health',
    auth: 'None',
    description: 'Verify Express API server availability and timestamp.',
    responseExample: `{
  "success": true,
  "status": "healthy",
  "timestamp": "2026-12-04T08:40:00.000Z"
}`,
  },
  {
    actor: 'Public',
    method: 'GET',
    endpoint: '/api/products?search=&category=&sort=',
    auth: 'Optional Bearer JWT',
    description: 'Browse active catalog products with search, category, and sort parameters.',
    responseExample: `{
  "success": true,
  "data": [
    {
      "id": "prd_cantilever_brass_lamp",
      "sku": "KNS-LMP-01",
      "vendorName": "Atelier Lindqvist",
      "name": "Nero Brass Task Lamp",
      "category": "Lighting",
      "price": 285,
      "stock": 18
    }
  ]
}`,
  },
  {
    actor: 'Customer',
    method: 'POST',
    endpoint: '/api/users/register',
    auth: 'Public (Customer or Vendor role)',
    description: 'Register a new customer or vendor studio account and issue a Bearer JWT.',
    requestExample: `{
  "email": "alex@studio.example",
  "password": "StrongPassword123!",
  "fullName": "Alex Rivera",
  "role": "customer"
}`,
    responseExample: `{
  "success": true,
  "message": "Account registered successfully",
  "data": {
    "token": "<jwt-bearer-token>",
    "user": { "id": "usr_...", "role": "customer", "email": "alex@studio.example" }
  }
}`,
  },
  {
    actor: 'Customer',
    method: 'POST',
    endpoint: '/api/users/login',
    auth: 'Public',
    description: 'Authenticate an existing user and receive a signed JWT.',
    requestExample: `{
  "email": "maya@studio.example",
  "password": "CustomerDemo2026!"
}`,
    responseExample: `{
  "success": true,
  "message": "Signed in successfully",
  "data": { "token": "<jwt-bearer-token>", "user": { "id": "usr_customer_maya", "role": "customer" } }
}`,
  },
  {
    actor: 'Customer',
    method: 'GET',
    endpoint: '/api/users/profile',
    auth: 'Bearer JWT (Any Active Role)',
    description: 'Retrieve the authenticated user profile.',
    responseExample: `{
  "success": true,
  "data": { "id": "usr_customer_maya", "fullName": "Maya Lin", "role": "customer" }
}`,
  },
  {
    actor: 'Customer',
    method: 'PUT',
    endpoint: '/api/users/profile',
    auth: 'Bearer JWT (Any Active Role)',
    description: 'Update user name, phone, store name, or default shipping address.',
    requestExample: `{
  "fullName": "Maya Lin",
  "phone": "+1 (212) 555-0174",
  "shippingAddress": "88 Mercer Street, New York, NY"
}`,
    responseExample: `{
  "success": true,
  "message": "Profile updated successfully"
}`,
  },
  {
    actor: 'Customer',
    method: 'POST',
    endpoint: '/api/orders',
    auth: 'Bearer JWT (Authenticated)',
    description: 'Place a transactional order with server-side price lookup and atomic stock decrement.',
    requestExample: `{
  "items": [{ "productId": "prd_cantilever_brass_lamp", "quantity": 1 }],
  "shippingName": "Maya Lin",
  "shippingPhone": "+1 (212) 555-0174",
  "shippingAddress": "88 Mercer Street, New York, NY",
  "postalCode": "10012",
  "paymentMethod": "Cash on Delivery"
}`,
    responseExample: `{
  "success": true,
  "message": "Order placed successfully",
  "data": { "orderNumber": "ORD-1003", "status": "Pending", "totalAmount": 285 }
}`,
  },
  {
    actor: 'Customer',
    method: 'GET',
    endpoint: '/api/orders/my-orders',
    auth: 'Bearer JWT (Authenticated)',
    description: 'View personal order history and line items.',
    responseExample: `{
  "success": true,
  "data": [{ "orderNumber": "ORD-1001", "status": "Shipped", "totalAmount": 450 }]
}`,
  },
  {
    actor: 'Vendor',
    method: 'POST',
    endpoint: '/api/products',
    auth: 'Bearer JWT (Role: vendor | admin)',
    description: 'Create a new product listing under the authenticated vendor studio.',
    requestExample: `{
  "sku": "KNS-WRK-99",
  "name": "Milled Steel Bookends",
  "category": "Workspace",
  "price": 120,
  "stock": 14,
  "materials": "Brushed Stainless Steel",
  "dimensions": "140 × 120 × 160 mm",
  "description": "Precision laser-cut architectural bookends with cork base.",
  "imageUrl": "schematic:valet-tray"
}`,
    responseExample: `{
  "success": true,
  "message": "Product created successfully",
  "data": { "id": "prd_...", "sku": "KNS-WRK-99" }
}`,
  },
  {
    actor: 'Vendor',
    method: 'PUT',
    endpoint: '/api/products/:id',
    auth: 'Bearer JWT (Owning Vendor | Admin)',
    description: 'Update product pricing, stock level, or specification details.',
    requestExample: `{ "price": 275, "stock": 24 }`,
    responseExample: `{ "success": true, "message": "Product updated successfully" }`,
  },
  {
    actor: 'Vendor',
    method: 'DELETE',
    endpoint: '/api/products/:id',
    auth: 'Bearer JWT (Owning Vendor | Admin)',
    description: 'Delete unreferenced products or archive products with historical order items.',
    responseExample: `{ "success": true, "message": "Product deleted permanently." }`,
  },
  {
    actor: 'Vendor',
    method: 'GET',
    endpoint: '/api/orders/vendor-orders',
    auth: 'Bearer JWT (Role: vendor | admin)',
    description: 'List incoming orders containing items belonging to the vendor studio.',
    responseExample: `{ "success": true, "data": [{ "orderNumber": "ORD-1001", "status": "Shipped" }] }`,
  },
  {
    actor: 'Vendor',
    method: 'PATCH',
    endpoint: '/api/orders/:id/status',
    auth: 'Bearer JWT (Owning Vendor | Admin | Customer Pending-Cancel)',
    description: 'Transition order fulfillment status (Pending -> Confirmed -> Shipped -> Delivered -> Cancelled).',
    requestExample: `{ "status": "Confirmed" }`,
    responseExample: `{ "success": true, "message": "Order ORD-1002 updated to Confirmed" }`,
  },
  {
    actor: 'Admin',
    method: 'POST',
    endpoint: '/api/admin/claim',
    auth: 'One-Time Bootstrap (Locked once claimed)',
    description: 'Claim initial administrator governance credentials when ADMIN_PASSCODE env var is unset.',
    requestExample: `{ "email": "admin@kanso.example", "fullName": "Platform Admin", "password": "AdminPassword2026!" }`,
    responseExample: `{ "success": true, "message": "Admin governance account claimed and activated" }`,
  },
  {
    actor: 'Admin',
    method: 'GET',
    endpoint: '/api/admin/overview',
    auth: 'Bearer JWT (Role: admin)',
    description: 'Retrieve platform GMV, order counts, active catalog, and user statistics.',
    responseExample: `{ "success": true, "data": { "totalUsers": 3, "grossMerchandiseValue": 544 } }`,
  },
  {
    actor: 'Admin',
    method: 'GET',
    endpoint: '/api/admin/users',
    auth: 'Bearer JWT (Role: admin)',
    description: 'List all platform accounts across Customer, Vendor, and Admin roles.',
    responseExample: `{ "success": true, "data": [{ "id": "usr_vendor_lindqvist", "role": "vendor", "status": "active" }] }`,
  },
  {
    actor: 'Admin',
    method: 'PATCH',
    endpoint: '/api/admin/users/:id',
    auth: 'Bearer JWT (Role: admin)',
    description: 'Modify a user role or suspend/reactivate account access.',
    requestExample: `{ "role": "vendor", "status": "active" }`,
    responseExample: `{ "success": true, "message": "Updated Maya Lin (vendor, active)" }`,
  },
  {
    actor: 'Admin',
    method: 'PATCH',
    endpoint: '/api/admin/products/:id/moderate',
    auth: 'Bearer JWT (Role: admin)',
    description: 'Promote featured storefront listings or hide non-compliant catalog products.',
    requestExample: `{ "featured": true, "active": true }`,
    responseExample: `{ "success": true, "message": "Product governance state updated" }`,
  },
];

export function ApiDocsView() {
  const [actorFilter, setActorFilter] = useState<'All' | 'Public' | 'Customer' | 'Vendor' | 'Admin'>('All');
  const [selectedDoc, setSelectedDoc] = useState<ApiEndpointDoc>(API_DOCS[6]);
  const [liveOutput, setLiveOutput] = useState<string | null>(null);
  const [probing, setProbing] = useState(false);

  const visibleDocs =
    actorFilter === 'All' ? API_DOCS : API_DOCS.filter((d) => d.actor === actorFilter);

  async function runLiveProbe(path: string) {
    setProbing(true);
    try {
      const res = await fetch(path);
      const data = await res.json();
      setLiveOutput(JSON.stringify(data, null, 2));
    } catch (err) {
      setLiveOutput(err instanceof Error ? err.message : 'Probe failed');
    } finally {
      setProbing(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">REST API Specification · JWT Bearer Auth</p>
          <h1 className="font-display text-2xl font-bold text-slate-900 mt-0.5">
            Actor-Wise API Reference
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={probing}
            onClick={() => runLiveProbe('/api/health')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3 h-3" aria-hidden="true" />
            <span>Test GET /api/health</span>
          </button>
          <button
            type="button"
            disabled={probing}
            onClick={() => runLiveProbe('/api/products')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:border-slate-400 rounded-md cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3 h-3" aria-hidden="true" />
            <span>Test GET /api/products</span>
          </button>
        </div>
      </div>

      {liveOutput && (
        <div className="bg-slate-900 text-slate-100 rounded-lg p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Live Server JSON Response</span>
            <button
              type="button"
              onClick={() => setLiveOutput(null)}
              className="text-slate-300 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>
          <pre className="text-xs font-mono overflow-x-auto max-h-56 leading-relaxed">{liveOutput}</pre>
        </div>
      )}

      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-md w-fit">
        {(['All', 'Public', 'Customer', 'Vendor', 'Admin'] as const).map((actor) => (
          <button
            key={actor}
            type="button"
            onClick={() => setActorFilter(actor)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer whitespace-nowrap ${
              actorFilter === actor ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {actor}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                <th className="py-3 px-4">Actor</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Endpoint</th>
                <th className="py-3 px-4">Description</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {visibleDocs.map((doc) => {
                const isSelected = selectedDoc.endpoint === doc.endpoint && selectedDoc.method === doc.method;
                return (
                  <tr
                    key={`${doc.method}-${doc.endpoint}`}
                    onClick={() => setSelectedDoc(doc)}
                    className={`cursor-pointer transition-colors ${
                      isSelected ? 'bg-[#1D4ED8]/5' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-3 px-4 font-medium text-slate-700 whitespace-nowrap">{doc.actor}</td>
                    <td className="py-3 px-4 font-mono font-semibold text-[#1D4ED8] whitespace-nowrap">
                      {doc.method}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-900 whitespace-nowrap">{doc.endpoint}</td>
                    <td className="py-3 px-4 text-slate-600">{doc.description}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <aside className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="space-y-1 border-b border-slate-200 pb-4">
            <p className="text-xs text-slate-500">
              {selectedDoc.actor} · Auth: {selectedDoc.auth}
            </p>
            <h2 className="font-mono text-sm font-semibold text-slate-900 break-all">
              {selectedDoc.method} {selectedDoc.endpoint}
            </h2>
            <p className="text-xs text-slate-600 pt-1">{selectedDoc.description}</p>
          </div>

          {selectedDoc.requestExample && (
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-700">Example Request Body</p>
              <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-xs font-mono overflow-x-auto leading-relaxed">
                {selectedDoc.requestExample}
              </pre>
            </div>
          )}

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-700">Example Response</p>
            <pre className="p-3 bg-slate-50 border border-slate-200 text-slate-800 rounded-md text-xs font-mono overflow-x-auto leading-relaxed">
              {selectedDoc.responseExample}
            </pre>
          </div>
        </aside>
      </div>
    </div>
  );
}
