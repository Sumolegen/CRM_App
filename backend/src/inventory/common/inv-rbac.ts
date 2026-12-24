export enum InvRoleName {
  SUPER_ADMIN = 'SUPER_ADMIN',
  INVENTORY_MANAGER = 'INVENTORY_MANAGER',
  STOREKEEPER = 'STOREKEEPER',
  PURCHASE_MANAGER = 'PURCHASE_MANAGER',
  SALES_MANAGER = 'SALES_MANAGER',
  ACCOUNTANT = 'ACCOUNTANT',
  VIEWER = 'VIEWER',
}

export const INV_PERMISSION_DEFINITIONS = [
  { name: 'inv.dashboard:read', action: 'READ', resource: 'INV_DASHBOARD', description: 'View Inventory dashboard analytics and KPIs' },
  { name: 'inv.products:read', action: 'READ', resource: 'INV_PRODUCTS', description: 'View product catalog, barcodes, and pricing' },
  { name: 'inv.products:write', action: 'UPDATE', resource: 'INV_PRODUCTS', description: 'Create, edit, and upload images for products' },
  { name: 'inv.products:delete', action: 'DELETE', resource: 'INV_PRODUCTS', description: 'Deactivate or soft-delete products' },
  { name: 'inv.products:import_export', action: 'MANAGE', resource: 'INV_PRODUCTS', description: 'Bulk import CSV/Excel and export product catalog' },
  { name: 'inv.catalog:manage', action: 'MANAGE', resource: 'INV_CATALOG', description: 'Manage product categories, brands, and units of measurement' },
  { name: 'inv.warehouses:read', action: 'READ', resource: 'INV_WAREHOUSES', description: 'View warehouses and storage bin locations' },
  { name: 'inv.warehouses:manage', action: 'MANAGE', resource: 'INV_WAREHOUSES', description: 'Create and update warehouses and storage bins' },
  { name: 'inv.suppliers:read', action: 'READ', resource: 'INV_SUPPLIERS', description: 'View supplier directory and balances' },
  { name: 'inv.suppliers:manage', action: 'MANAGE', resource: 'INV_SUPPLIERS', description: 'Create, update, and manage suppliers' },
  { name: 'inv.customers:read', action: 'READ', resource: 'INV_CUSTOMERS', description: 'View inventory B2B/B2C customer tax profiles' },
  { name: 'inv.customers:manage', action: 'MANAGE', resource: 'INV_CUSTOMERS', description: 'Manage CRM-linked customer GST/credit profiles' },
  { name: 'inv.purchase:read', action: 'READ', resource: 'INV_PURCHASE', description: 'View requisitions, POs, GRNs, invoices, and purchase returns' },
  { name: 'inv.purchase:create', action: 'CREATE', resource: 'INV_PURCHASE', description: 'Create purchase requisitions, POs, and GRN drafts' },
  { name: 'inv.purchase:approve', action: 'UPDATE', resource: 'INV_PURCHASE', description: 'Approve purchase requisitions and purchase orders' },
  { name: 'inv.purchase:grn_post', action: 'MANAGE', resource: 'INV_PURCHASE', description: 'Inspect, approve, and post GRNs to stock' },
  { name: 'inv.purchase:invoice', action: 'MANAGE', resource: 'INV_PURCHASE', description: 'Record supplier purchase invoices and tax adjustments' },
  { name: 'inv.purchase:return', action: 'MANAGE', resource: 'INV_PURCHASE', description: 'Create and post purchase returns / debit notes' },
  { name: 'inv.sales:read', action: 'READ', resource: 'INV_SALES', description: 'View sales orders, delivery challans, invoices, and returns' },
  { name: 'inv.sales:create', action: 'CREATE', resource: 'INV_SALES', description: 'Create sales orders and delivery challans' },
  { name: 'inv.sales:approve', action: 'UPDATE', resource: 'INV_SALES', description: 'Approve sales orders and restocking decisions' },
  { name: 'inv.sales:dispatch', action: 'MANAGE', resource: 'INV_SALES', description: 'Post delivery challans and outward sales dispatches' },
  { name: 'inv.sales:invoice', action: 'MANAGE', resource: 'INV_SALES', description: 'Generate GST sales invoices and credit notes' },
  { name: 'inv.sales:return', action: 'MANAGE', resource: 'INV_SALES', description: 'Process sales returns and restocking' },
  { name: 'inv.stock:read', action: 'READ', resource: 'INV_STOCK', description: 'View warehouse stock balances and immutable stock ledger' },
  { name: 'inv.stock:move', action: 'CREATE', resource: 'INV_STOCK', description: 'Record stock inward and outward movements' },
  { name: 'inv.stock:transfer', action: 'MANAGE', resource: 'INV_STOCK', description: 'Create, dispatch, and receive warehouse transfers' },
  { name: 'inv.stock:adjust', action: 'MANAGE', resource: 'INV_STOCK', description: 'Perform and approve physical stock adjustments' },
  { name: 'inv.stock:reserve', action: 'MANAGE', resource: 'INV_STOCK', description: 'Reserve and release stock against orders' },
  { name: 'inv.batches_serials:read', action: 'READ', resource: 'INV_TRACEABILITY', description: 'View batch numbers, expiry alerts, and serial numbers' },
  { name: 'inv.batches_serials:manage', action: 'MANAGE', resource: 'INV_TRACEABILITY', description: 'Manage batch lots, expiry dates, and serial tracking' },
  { name: 'inv.reports:read', action: 'READ', resource: 'INV_REPORTS', description: 'View inventory analytical and statutory reports' },
  { name: 'inv.reports:export', action: 'READ', resource: 'INV_REPORTS', description: 'Export CSV, Excel, and printable PDF inventory reports' },
  { name: 'inv.settings:manage', action: 'MANAGE', resource: 'INV_SETTINGS', description: 'Configure valuation method, GST, numbering, and thresholds' },
] as const;

export type InvPermissionName = (typeof INV_PERMISSION_DEFINITIONS)[number]['name'];

export const INV_ROLE_PERMISSION_MATRIX: Record<string, string[]> = {
  ADMIN: ['*'],
  SUPER_ADMIN: ['*'],

  INVENTORY_MANAGER: [
    'inv.dashboard:read',
    'inv.products:read',
    'inv.products:write',
    'inv.products:delete',
    'inv.products:import_export',
    'inv.catalog:manage',
    'inv.warehouses:read',
    'inv.warehouses:manage',
    'inv.suppliers:read',
    'inv.suppliers:manage',
    'inv.customers:read',
    'inv.customers:manage',
    'inv.purchase:read',
    'inv.purchase:approve',
    'inv.purchase:grn_post',
    'inv.purchase:return',
    'inv.sales:read',
    'inv.sales:approve',
    'inv.sales:dispatch',
    'inv.sales:return',
    'inv.stock:read',
    'inv.stock:move',
    'inv.stock:transfer',
    'inv.stock:adjust',
    'inv.stock:reserve',
    'inv.batches_serials:read',
    'inv.batches_serials:manage',
    'inv.reports:read',
    'inv.reports:export',
    'inv.settings:manage',
  ],

  STOREKEEPER: [
    'inv.dashboard:read',
    'inv.products:read',
    'inv.warehouses:read',
    'inv.purchase:read',
    'inv.purchase:grn_post',
    'inv.sales:read',
    'inv.sales:dispatch',
    'inv.stock:read',
    'inv.stock:move',
    'inv.stock:transfer',
    'inv.stock:adjust',
    'inv.stock:reserve',
    'inv.batches_serials:read',
    'inv.batches_serials:manage',
    'inv.reports:read',
  ],

  PURCHASE_MANAGER: [
    'inv.dashboard:read',
    'inv.products:read',
    'inv.catalog:manage',
    'inv.warehouses:read',
    'inv.suppliers:read',
    'inv.suppliers:manage',
    'inv.purchase:read',
    'inv.purchase:create',
    'inv.purchase:approve',
    'inv.purchase:grn_post',
    'inv.purchase:invoice',
    'inv.purchase:return',
    'inv.stock:read',
    'inv.batches_serials:read',
    'inv.reports:read',
    'inv.reports:export',
  ],

  SALES_MANAGER: [
    'inv.dashboard:read',
    'inv.products:read',
    'inv.warehouses:read',
    'inv.customers:read',
    'inv.customers:manage',
    'inv.sales:read',
    'inv.sales:create',
    'inv.sales:approve',
    'inv.sales:dispatch',
    'inv.sales:invoice',
    'inv.sales:return',
    'inv.stock:read',
    'inv.stock:reserve',
    'inv.batches_serials:read',
    'inv.reports:read',
    'inv.reports:export',
  ],

  ACCOUNTANT: [
    'inv.dashboard:read',
    'inv.products:read',
    'inv.warehouses:read',
    'inv.suppliers:read',
    'inv.customers:read',
    'inv.purchase:read',
    'inv.purchase:invoice',
    'inv.purchase:return',
    'inv.sales:read',
    'inv.sales:invoice',
    'inv.sales:return',
    'inv.stock:read',
    'inv.reports:read',
    'inv.reports:export',
  ],

  VIEWER: [
    'inv.dashboard:read',
    'inv.products:read',
    'inv.warehouses:read',
    'inv.suppliers:read',
    'inv.customers:read',
    'inv.purchase:read',
    'inv.sales:read',
    'inv.stock:read',
    'inv.batches_serials:read',
    'inv.reports:read',
  ],

  // Existing CRM Manager role receives operational inventory oversight
  MANAGER: [
    'inv.dashboard:read',
    'inv.products:read',
    'inv.products:write',
    'inv.catalog:manage',
    'inv.warehouses:read',
    'inv.suppliers:read',
    'inv.customers:read',
    'inv.customers:manage',
    'inv.purchase:read',
    'inv.purchase:create',
    'inv.purchase:approve',
    'inv.sales:read',
    'inv.sales:create',
    'inv.sales:approve',
    'inv.stock:read',
    'inv.stock:reserve',
    'inv.batches_serials:read',
    'inv.reports:read',
    'inv.reports:export',
  ],

  // Existing CRM Sales Rep role can browse stock and create customer orders
  SALES_REP: [
    'inv.dashboard:read',
    'inv.products:read',
    'inv.warehouses:read',
    'inv.customers:read',
    'inv.customers:manage',
    'inv.sales:read',
    'inv.sales:create',
    'inv.stock:read',
    'inv.batches_serials:read',
  ],
};

export function hasInvPermission(user: any, permission: string): boolean {
  if (!user) return false;
  const roleName: string = String(user.role?.name || user.role || 'VIEWER').toUpperCase();
  if (roleName === 'ADMIN' || roleName === 'SUPER_ADMIN') return true;

  const dbPermissions: string[] = Array.isArray(user.role?.permissions)
    ? user.role.permissions.map((rp: any) => rp?.permission?.name).filter(Boolean)
    : [];
  if (dbPermissions.includes('*') || dbPermissions.includes(permission)) {
    return true;
  }

  const matrixPerms = INV_ROLE_PERMISSION_MATRIX[roleName] || INV_ROLE_PERMISSION_MATRIX.VIEWER;
  return matrixPerms.includes('*') || matrixPerms.includes(permission);
}
