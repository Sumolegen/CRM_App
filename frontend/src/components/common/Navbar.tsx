import React, { useEffect, useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/useWorkspace';
import { api } from '../../services/api';
import { Logo } from '../auth/Logo';
import { WorkspaceSwitcher } from '../workspace/WorkspaceSwitcher';
import { CreateWorkspaceModal } from '../workspace/CreateWorkspaceModal';
import {
  ActivityIcon,
  BarChart2Icon,
  BuildingIcon,
  UserIcon,
  UsersIcon,
  LogOutIcon,
  ShieldIcon,
  BriefcaseIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  SearchIcon,
  SettingsIcon,
  SlidersIcon,
  TagIcon,
  TargetIcon,
  LifeBuoyIcon,
  MenuIcon,
  XIcon,
  HomeIcon,
  BellIcon,
  DealsIcon,
  CalendarIcon,
  MailIcon,
  FileTextIcon,
  ZapIcon,
  PlusIcon,
  KeyRoundIcon,
} from './Icons';

interface NavModuleItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  basePath: string;
  badge?: string | number;
}

interface NeatSettingsGroup {
  title: string;
  items: {
    id: string;
    label: string;
    icon: React.ReactNode;
    path: string;
    badge?: string | number;
  }[];
}

/* 1. Main Navigation Modules in Main Left Column (Clean, Uncluttered) */
const MAIN_MODULES: NavModuleItem[] = [
  {
    id: 'home',
    label: 'Home',
    icon: <HomeIcon size={18} />,
    basePath: '/dashboard',
  },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: <BarChart2Icon size={18} />,
    basePath: '/analytics',
  },
  {
    id: 'users-teams',
    label: 'Users & Teams',
    icon: <UsersIcon size={18} />,
    basePath: '/users',
  },
  {
    id: 'leads',
    label: 'Leads',
    icon: <TargetIcon size={18} />,
    basePath: '/leads',
  },
  {
    id: 'contacts',
    label: 'Contacts',
    icon: <UserIcon size={18} />,
    basePath: '/contacts',
  },
  {
    id: 'pipelines',
    label: 'Sales Pipeline',
    icon: <SlidersIcon size={18} />,
    basePath: '/pipelines',
  },
  {
    id: 'deals',
    label: 'Deals',
    icon: <DealsIcon size={18} />,
    basePath: '/deals',
  },
  {
    id: 'lead-generation',
    label: 'Lead Generation',
    icon: <ZapIcon size={18} />,
    basePath: '/lead-generation',
  },
  {
    id: 'erp',
    label: 'ERP Suite',
    icon: <BuildingIcon size={18} />,
    basePath: '/erp',
  },
  {
    id: 'hrm',
    label: 'HRM Suite',
    icon: <UsersIcon size={18} />,
    basePath: '/hrm',
  },
];

interface InvNavSubGroup {
  key: 'purchase' | 'sales' | 'stock';
  label: string;
  items: { label: string; path: string; phase?: string }[];
}

const INVENTORY_FLAT_TOP_ITEMS = [
  { label: 'Dashboard', path: '/inventory' },
  { label: 'Products', path: '/inventory/products' },
  { label: 'Categories', path: '/inventory/categories' },
  { label: 'Brands', path: '/inventory/brands' },
  { label: 'Units of Measurement', path: '/inventory/units' },
  { label: 'Warehouses', path: '/inventory/warehouses' },
  { label: 'Warehouse Locations', path: '/inventory/warehouse-locations' },
  { label: 'Suppliers', path: '/inventory/suppliers' },
  { label: 'Customers', path: '/inventory/customers' },
];

const INVENTORY_SUB_GROUPS: InvNavSubGroup[] = [
  {
    key: 'purchase',
    label: 'Purchase Management',
    items: [
      { label: 'Purchase Requisitions', path: '/inventory/purchase-requisitions' },
      { label: 'Purchase Orders', path: '/inventory/purchase-orders' },
      { label: 'Goods Receipt Notes', path: '/inventory/goods-receipts' },
      { label: 'Purchase Invoices', path: '/inventory/purchase-invoices' },
      { label: 'Purchase Returns', path: '/inventory/purchase-returns' },
    ],
  },
  {
    key: 'sales',
    label: 'Sales Management',
    items: [
      { label: 'Sales Orders', path: '/inventory/sales-orders' },
      { label: 'Delivery Challans', path: '/inventory/delivery-challans' },
      { label: 'Sales Invoices', path: '/inventory/sales-invoices' },
      { label: 'Sales Returns', path: '/inventory/sales-returns' },
    ],
  },
  {
    key: 'stock',
    label: 'Stock Management',
    items: [
      { label: 'Stock Overview', path: '/inventory/stock-overview' },
      { label: 'Stock Inward', path: '/inventory/stock-inward' },
      { label: 'Stock Outward', path: '/inventory/stock-outward' },
      { label: 'Stock Transfers', path: '/inventory/stock-transfers' },
      { label: 'Stock Adjustments', path: '/inventory/stock-adjustments' },
      { label: 'Stock Ledger', path: '/inventory/stock-ledger' },
      { label: 'Stock Reservations', path: '/inventory/stock-reservations' },
    ],
  },
];

const INVENTORY_FLAT_BOTTOM_ITEMS = [
  { label: 'Batch and Serial Number Management', path: '/inventory/batches-serials' },
  { label: 'Inventory Reports', path: '/inventory/reports' },
  { label: 'Inventory Settings', path: '/inventory/settings' },
];

interface FinNavSubGroup {
  key:
    | 'accounting'
    | 'ap'
    | 'ar'
    | 'gst'
    | 'tds'
    | 'banking'
    | 'expenses'
    | 'assets'
    | 'budgets'
    | 'reports'
    | 'settings';
  label: string;
  items: { label: string; path: string; phase?: string }[];
}

const FINANCE_TOP_ITEMS = [
  { label: 'Finance Dashboard', path: '/finance' },
  { label: 'HRM & Inventory GL Sync', path: '/finance/integrations/payroll' },
];

const FINANCE_SUB_GROUPS: FinNavSubGroup[] = [
  {
    key: 'accounting',
    label: 'Accounting',
    items: [
      { label: 'Chart of Accounts', path: '/finance/coa' },
      { label: 'General Ledger', path: '/finance/general-ledger' },
      { label: 'Journal Entries', path: '/finance/journals' },
      { label: 'Payment Vouchers', path: '/finance/vouchers/payment' },
      { label: 'Receipt Vouchers', path: '/finance/vouchers/receipt' },
      { label: 'Contra Vouchers', path: '/finance/vouchers/contra' },
      { label: 'Debit Notes', path: '/finance/vouchers/debit-notes' },
      { label: 'Credit Notes', path: '/finance/vouchers/credit-notes' },
      { label: 'Opening Balances', path: '/finance/opening-balances' },
      { label: 'Trial Balance', path: '/finance/trial-balance' },
    ],
  },
  {
    key: 'ap',
    label: 'Accounts Payable',
    items: [
      { label: 'Supplier Outstanding', path: '/finance/ap/outstanding' },
      { label: 'Purchase Invoices', path: '/finance/ap/invoices' },
      { label: 'Supplier Payments', path: '/finance/ap/payments' },
      { label: 'Advance Payments', path: '/finance/ap/advances' },
      { label: 'Payment Allocation', path: '/finance/ap/allocations' },
      { label: 'Supplier Credit Notes', path: '/finance/ap/credit-notes' },
      { label: 'Payable Ageing', path: '/finance/ap/ageing' },
    ],
  },
  {
    key: 'ar',
    label: 'Accounts Receivable',
    items: [
      { label: 'Customer Outstanding', path: '/finance/ar/outstanding' },
      { label: 'Sales Invoices', path: '/finance/ar/invoices' },
      { label: 'Customer Receipts', path: '/finance/ar/receipts' },
      { label: 'Advance Receipts', path: '/finance/ar/advances' },
      { label: 'Receipt Allocation', path: '/finance/ar/allocations' },
      { label: 'Customer Credit Notes', path: '/finance/ar/credit-notes' },
      { label: 'Receivable Ageing', path: '/finance/ar/ageing' },
    ],
  },
  {
    key: 'gst',
    label: 'GST Management',
    items: [
      { label: 'GST Dashboard', path: '/finance/gst/dashboard' },
      { label: 'GST Configuration', path: '/finance/gst/config' },
      { label: 'Input GST', path: '/finance/gst/input' },
      { label: 'Output GST', path: '/finance/gst/output' },
      { label: 'Input Tax Credit', path: '/finance/gst/itc' },
      { label: 'GST Reconciliation', path: '/finance/gst/reconciliation' },
      { label: 'GSTR-1 Preparation', path: '/finance/gst/gstr1' },
      { label: 'GSTR-3B Preparation', path: '/finance/gst/gstr3b' },
      { label: 'GSTR-2B Reconciliation', path: '/finance/gst/gstr2b' },
      { label: 'E-Invoice Management', path: '/finance/gst/e-invoice' },
      { label: 'E-Way Bill References', path: '/finance/gst/e-way-bill' },
      { label: 'GST Reports', path: '/finance/gst/reports' },
    ],
  },
  {
    key: 'tds',
    label: 'TDS and TCS Management',
    items: [
      { label: 'TDS Configuration', path: '/finance/tds/config' },
      { label: 'TDS Payable', path: '/finance/tds/payable' },
      { label: 'TDS Receivable', path: '/finance/tds/receivable' },
      { label: 'TDS Transactions', path: '/finance/tds/transactions' },
      { label: 'TDS Challans', path: '/finance/tds/challans' },
      { label: 'TDS Return Preparation', path: '/finance/tds/returns' },
      { label: 'TDS Certificates', path: '/finance/tds/certificates' },
      { label: 'TCS Management', path: '/finance/tcs' },
      { label: 'TDS/TCS Reports', path: '/finance/tds/reports' },
    ],
  },
  {
    key: 'banking',
    label: 'Banking and Cash Management',
    items: [
      { label: 'Bank Accounts', path: '/finance/banking/accounts' },
      { label: 'Cash Accounts', path: '/finance/banking/cash' },
      { label: 'Bank Transactions', path: '/finance/banking/transactions' },
      { label: 'Bank Reconciliation', path: '/finance/banking/reconciliation' },
      { label: 'Cheque Management', path: '/finance/banking/cheques' },
      { label: 'Deposits', path: '/finance/banking/deposits' },
      { label: 'Withdrawals', path: '/finance/banking/withdrawals' },
      { label: 'Bank Charges', path: '/finance/banking/charges' },
      { label: 'Cash Flow', path: '/finance/banking/cash-flow' },
    ],
  },
  {
    key: 'expenses',
    label: 'Expense Management',
    items: [
      { label: 'Expense Categories', path: '/finance/expenses/categories' },
      { label: 'Expense Entries', path: '/finance/expenses/entries' },
      { label: 'Employee Expense Claims', path: '/finance/expenses/claims' },
      { label: 'Expense Approvals', path: '/finance/expenses/approvals' },
      { label: 'Expense Reimbursements', path: '/finance/expenses/reimbursements' },
      { label: 'Travel Expenses', path: '/finance/expenses/travel' },
      { label: 'Recurring Expenses', path: '/finance/expenses/recurring' },
      { label: 'Expense Reports', path: '/finance/expenses/reports' },
    ],
  },
  {
    key: 'assets',
    label: 'Fixed Asset Management',
    items: [
      { label: 'Asset Register', path: '/finance/assets/register' },
      { label: 'Asset Categories', path: '/finance/assets/categories' },
      { label: 'Asset Acquisition', path: '/finance/assets/acquisition' },
      { label: 'Asset Allocation', path: '/finance/assets/allocation' },
      { label: 'Depreciation', path: '/finance/assets/depreciation' },
      { label: 'Asset Transfer', path: '/finance/assets/transfer' },
      { label: 'Asset Disposal', path: '/finance/assets/disposal' },
      { label: 'Depreciation Reports', path: '/finance/assets/reports' },
    ],
  },
  {
    key: 'budgets',
    label: 'Budget Management',
    items: [
      { label: 'Annual Budget', path: '/finance/budgets/annual' },
      { label: 'Department Budget', path: '/finance/budgets/department' },
      { label: 'Branch Budget', path: '/finance/budgets/branch' },
      { label: 'Cost Centres', path: '/finance/cost-centres' },
      { label: 'Budget Allocation', path: '/finance/budgets/allocation' },
      { label: 'Budget Approval', path: '/finance/budgets/approval' },
      { label: 'Budget vs Actual', path: '/finance/budgets/variance' },
    ],
  },
  {
    key: 'reports',
    label: 'Financial Reports',
    items: [
      { label: 'Profit and Loss', path: '/finance/reports/pnl' },
      { label: 'Balance Sheet', path: '/finance/reports/balance-sheet' },
      { label: 'Cash Flow Statement', path: '/finance/reports/cash-flow' },
      { label: 'Trial Balance', path: '/finance/trial-balance' },
      { label: 'General Ledger Report', path: '/finance/general-ledger' },
      { label: 'Accounting Registers', path: '/finance/reports/registers' },
      { label: 'Accounts Payable Report', path: '/finance/reports/ap' },
      { label: 'Accounts Receivable Report', path: '/finance/reports/ar' },
      { label: 'GST Reports', path: '/finance/reports/gst' },
      { label: 'TDS Reports', path: '/finance/reports/tds' },
      { label: 'Expense Reports', path: '/finance/reports/expenses' },
      { label: 'Bank Reconciliation Report', path: '/finance/reports/brs' },
      { label: 'Fixed Asset Reports', path: '/finance/reports/assets' },
    ],
  },
  {
    key: 'settings',
    label: 'Finance Settings',
    items: [
      { label: 'Company Financial Settings', path: '/finance/settings' },
      { label: 'Financial Year', path: '/finance/settings?tab=fiscal' },
      { label: 'Accounting Periods', path: '/finance/settings?tab=fiscal' },
      { label: 'Voucher Numbering', path: '/finance/settings?tab=accounts' },
      { label: 'Tax Configuration', path: '/finance/gst/config' },
      { label: 'Approval Workflows', path: '/finance/budgets/approval' },
      { label: 'Financial Preferences', path: '/finance/settings' },
    ],
  },
];

/* 2. Remaining Modules inside Right-Side Settings Flyout Panel (Neat & Categorized) */
const SETTINGS_FLYOUT_GROUPS: NeatSettingsGroup[] = [
  {
    title: 'Governance & Access',
    items: [
      { id: 'roles', label: 'Roles & RBAC', icon: <ShieldIcon size={16} />, path: '/roles' },
      { id: 'workspace-settings', label: 'Workspace Settings', icon: <BriefcaseIcon size={16} />, path: '/workspaces/settings' },
      { id: 'audit-logs', label: 'Audit Logs', icon: <FileTextIcon size={16} />, path: '/audit-logs' },
    ],
  },
  {
    title: 'Activities & Operations',
    items: [
      { id: 'activities', label: 'Activities & Tasks', icon: <ActivityIcon size={16} />, path: '/activities' },
      { id: 'calendar', label: 'Calendar & Scheduling', icon: <CalendarIcon size={16} />, path: '/calendar' },
      { id: 'communications', label: 'Communications & Inbox', icon: <MailIcon size={16} />, path: '/communications' },
    ],
  },
  {
    title: 'Fields & Customization',
    items: [
      { id: 'custom-fields', label: 'Custom Fields', icon: <SlidersIcon size={16} />, path: '/custom-fields' },
      { id: 'tags', label: 'Tags & Labels', icon: <TagIcon size={16} />, path: '/tags' },
    ],
  },
  {
    title: 'System & Preferences',
    items: [
      { id: 'general-settings', label: 'General Settings', icon: <SettingsIcon size={16} />, path: '/settings' },
      { id: 'notifications', label: 'Notifications', icon: <BellIcon size={16} />, path: '/settings/notifications' },
      { id: 'account', label: 'Profile & Security', icon: <UserIcon size={16} />, path: '/profile' },
      { id: 'help', label: 'Help & Support', icon: <LifeBuoyIcon size={16} />, path: '/help' },
    ],
  },
];


interface SearchableModuleItem {
  id: string;
  title: string;
  category: string;
  path: string;
  keywords: string[];
  description: string;
  icon: React.ReactNode;
}

const SEARCHABLE_ITEMS: SearchableModuleItem[] = [
  // 1. Core Modules
  {
    id: 'home',
    title: 'Home',
    category: 'Core Module',
    path: '/dashboard',
    keywords: ['home', 'dashboard', 'overview', 'summary', 'main'],
    description: 'Executive KPI metrics, activity stream, and business overview',
    icon: <HomeIcon size={16} />,
  },
  {
    id: 'analytics',
    title: 'Analytics',
    category: 'Core Module',
    path: '/analytics',
    keywords: ['analytics', 'metrics', 'kpi', 'reports', 'charts', 'performance', 'insights', 'explorer'],
    description: 'Visual analytics, trends, and conversion funnels',
    icon: <BarChart2Icon size={16} />,
  },
  {
    id: 'workspaces',
    title: 'Workspace',
    category: 'Core Module',
    path: '/workspaces',
    keywords: ['workspace', 'workspaces', 'organization', 'tenant', 'enterprise'],
    description: 'Switch and manage enterprise workspaces and contexts',
    icon: <BriefcaseIcon size={16} />,
  },
  {
    id: 'users',
    title: 'Users & Teams',
    category: 'Core Module',
    path: '/users',
    keywords: ['users', 'teams', 'members', 'staff', 'employees', 'people', 'collaborators'],
    description: 'Manage team directory, invitations, and assigned groups',
    icon: <UsersIcon size={16} />,
  },
  {
    id: 'leads',
    title: 'Leads',
    category: 'Core Module',
    path: '/leads',
    keywords: ['leads', 'prospects', 'inquiries', 'sales leads', 'qualification'],
    description: 'Track, score, qualify, and convert new inbound prospects',
    icon: <TargetIcon size={16} />,
  },
  {
    id: 'contacts',
    title: 'Contacts',
    category: 'Core Module',
    path: '/contacts',
    keywords: ['contacts', 'clients', 'customers', 'people', 'directory', 'accounts'],
    description: 'Centralized directory of client relationships and stakeholders',
    icon: <UserIcon size={16} />,
  },
  {
    id: 'pipelines',
    title: 'Sales Pipeline',
    category: 'Core Module',
    path: '/pipelines',
    keywords: ['pipeline', 'sales pipeline', 'funnel', 'stages', 'kanban', 'sales stages'],
    description: 'Visual deal stages, probability forecasting, and opportunities',
    icon: <SlidersIcon size={16} />,
  },
  {
    id: 'deals',
    title: 'Deals',
    category: 'Core Module',
    path: '/deals',
    keywords: ['deals', 'revenue', 'won', 'lost', 'opportunities', 'sales value'],
    description: 'Manage active sales opportunities, contracts, and revenue',
    icon: <DealsIcon size={16} />,
  },
  {
    id: 'lead-generation',
    title: 'Lead Generation',
    category: 'Core Module',
    path: '/lead-generation',
    keywords: ['lead generation', 'capture', 'forms', 'generation', 'inbound', 'automation'],
    description: 'Automated capture workflows, routing rules, and inbound engines',
    icon: <ZapIcon size={16} />,
  },
  {
    id: 'erp',
    title: 'ERP Suite',
    category: 'Enterprise Operations',
    path: '/erp',
    keywords: ['erp', 'enterprise', 'procurement', 'workflows', 'approvals', 'supply chain', 'inventory', 'manufacturing', 'bom', 'quality', 'integrations'],
    description: 'Enterprise resource planning: procurement, work orders, logistics, and workflows',
    icon: <BuildingIcon size={16} />,
  },
  {
    id: 'hrm',
    title: 'HRM Suite',
    category: 'Enterprise Operations',
    path: '/hrm',
    keywords: ['hrm', 'hr', 'human resources', 'employees', 'departments', 'payroll', 'attendance', 'leaves', 'recruitment', 'onboarding', 'performance', 'expenses', 'assets', 'shifts'],
    description: 'Human resource management: employees, payroll, attendance, leave, performance & assets',
    icon: <UsersIcon size={16} />,
  },
  {
    id: 'inv-dashboard',
    title: 'Inventory Dashboard',
    category: 'Inventory Module',
    path: '/inventory',
    keywords: ['inventory', 'stock', 'valuation', 'warehouse dashboard', 'low stock'],
    description: 'Real-time Inventory valuation, low stock alerts & warehouse overview',
    icon: <BriefcaseIcon size={16} />,
  },
  {
    id: 'inv-products',
    title: 'Inventory Products',
    category: 'Inventory Module',
    path: '/inventory/products',
    keywords: ['products', 'sku', 'barcode', 'qr code', 'hsn', 'gst', 'catalog'],
    description: 'Manage product master, SKUs, HSN/GST rates, pricing & CSV/Excel import',
    icon: <TagIcon size={16} />,
  },
  {
    id: 'inv-categories',
    title: 'Product Categories',
    category: 'Inventory Module',
    path: '/inventory/categories',
    keywords: ['categories', 'subcategories', 'hierarchy', 'inventory'],
    description: 'Hierarchical product categories and subcategories',
    icon: <TagIcon size={16} />,
  },
  {
    id: 'inv-brands',
    title: 'Inventory Brands',
    category: 'Inventory Module',
    path: '/inventory/brands',
    keywords: ['brands', 'manufacturer', 'inventory'],
    description: 'Manage product brands and manufacturers',
    icon: <TagIcon size={16} />,
  },
  {
    id: 'inv-units',
    title: 'Units of Measurement',
    category: 'Inventory Module',
    path: '/inventory/units',
    keywords: ['uom', 'units', 'kg', 'pcs', 'nos', 'conversion'],
    description: 'Configurable measurement units and compatible conversion factors',
    icon: <SlidersIcon size={16} />,
  },
  {
    id: 'inv-warehouses',
    title: 'Warehouses',
    category: 'Inventory Module',
    path: '/inventory/warehouses',
    keywords: ['warehouses', 'godown', 'branch', 'gstin', 'storage'],
    description: 'Multi-warehouse management integrated with CRM branches',
    icon: <BuildingIcon size={16} />,
  },
  {
    id: 'inv-locations',
    title: 'Warehouse Locations',
    category: 'Inventory Module',
    path: '/inventory/warehouse-locations',
    keywords: ['bins', 'racks', 'shelves', 'zones', 'warehouse locations'],
    description: 'Zone, Rack, Shelf and Bin storage location codes',
    icon: <BuildingIcon size={16} />,
  },
  {
    id: 'inv-suppliers',
    title: 'Inventory Suppliers',
    category: 'Inventory Module',
    path: '/inventory/suppliers',
    keywords: ['suppliers', 'vendors', 'gstin', 'pan', 'payables'],
    description: 'Supplier directory, GSTIN/PAN validation & payable balances',
    icon: <BriefcaseIcon size={16} />,
  },
  {
    id: 'inv-customers',
    title: 'Inventory Customers',
    category: 'Inventory Module',
    path: '/inventory/customers',
    keywords: ['customers', 'credit limit', 'gst', 'crm contacts', 'b2b'],
    description: 'CRM-integrated B2B/B2C customer GST & credit profiles',
    icon: <UsersIcon size={16} />,
  },
  {
    id: 'inv-po',
    title: 'Purchase Orders & GRN',
    category: 'Inventory Module',
    path: '/inventory/purchase-orders',
    keywords: ['purchase orders', 'grn', 'requisitions', 'purchase invoices', 'debit note'],
    description: 'Supplier POs, Goods Receipt Notes, Bills & Purchase Returns',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'inv-so',
    title: 'Sales Orders & Challans',
    category: 'Inventory Module',
    path: '/inventory/sales-orders',
    keywords: ['sales orders', 'delivery challans', 'e-way bill', 'sales invoices', 'credit notes'],
    description: 'Customer GST orders, E-Way challans, Tax Invoices & Returns',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'inv-stock',
    title: 'Stock Overview & Ledger',
    category: 'Inventory Module',
    path: '/inventory/stock-overview',
    keywords: ['stock overview', 'inward', 'outward', 'transfers', 'adjustments', 'ledger', 'reservations'],
    description: 'Real-time warehouse stock, transfers, physical counts & immutable ledger',
    icon: <BriefcaseIcon size={16} />,
  },
  {
    id: 'inv-batches',
    title: 'Batches, Serials & Valuation',
    category: 'Inventory Module',
    path: '/inventory/batches-serials',
    keywords: ['batch', 'expiry', 'fefo', 'serial number', 'warranty', 'barcode', 'qr', 'valuation'],
    description: 'FEFO expiry tracking, serial warranties, barcode scanner & FIFO layers',
    icon: <TagIcon size={16} />,
  },
  {
    id: 'inv-reports',
    title: 'Inventory Reports & Alerts',
    category: 'Inventory Module',
    path: '/inventory/reports',
    keywords: ['reports', 'stock summary', 'gst register', 'dead stock', 'expiry report', 'alerts'],
    description: '20 real-database Inventory & GST reports with CSV/Excel/PDF exports',
    icon: <BarChart2Icon size={16} />,
  },
  {
    id: 'inv-settings',
    title: 'Inventory Settings',
    category: 'Inventory Module',
    path: '/inventory/settings',
    keywords: ['inventory settings', 'fifo', 'weighted average', 'prefixes', 'gst'],
    description: 'Valuation policy, numbering prefixes, approval gates & financial year',
    icon: <SettingsIcon size={16} />,
  },

  // 2. Settings & Operations
  {
    id: 'roles',
    title: 'Roles & RBAC',
    category: 'Settings',
    path: '/roles',
    keywords: ['roles', 'rbac', 'permissions', 'access control', 'privileges', 'admin rights'],
    description: 'Define role-based granular permissions and access policies',
    icon: <ShieldIcon size={16} />,
  },
  {
    id: 'workspace-settings',
    title: 'Workspace Settings',
    category: 'Settings',
    path: '/workspaces/settings',
    keywords: ['workspace settings', 'company profile', 'domain', 'tenant config'],
    description: 'Configure workspace profile, branding, and domain configuration',
    icon: <BriefcaseIcon size={16} />,
  },
  {
    id: 'audit-logs',
    title: 'Audit Logs',
    category: 'Settings',
    path: '/audit-logs',
    keywords: ['audit logs', 'compliance', 'history', 'security log', 'system events'],
    description: 'Immutable record of security events, changes, and user actions',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'activities',
    title: 'Activities & Tasks',
    category: 'Settings',
    path: '/activities',
    keywords: ['activities', 'tasks', 'to-do', 'follow-ups', 'events', 'calls', 'meetings'],
    description: 'Operational task assignments, call logs, and customer follow-ups',
    icon: <ActivityIcon size={16} />,
  },
  {
    id: 'calendar',
    title: 'Calendar & Scheduling',
    category: 'Settings',
    path: '/calendar',
    keywords: ['calendar', 'scheduling', 'agenda', 'meetings', 'appointments'],
    description: 'Schedule team appointments, customer demos, and timeline events',
    icon: <CalendarIcon size={16} />,
  },
  {
    id: 'communications',
    title: 'Communications & Inbox',
    category: 'Settings',
    path: '/communications',
    keywords: ['communications', 'email', 'inbox', 'messages', 'outreach', 'chat'],
    description: 'Unified customer correspondence, emails, and conversation threads',
    icon: <MailIcon size={16} />,
  },
  {
    id: 'custom-fields',
    title: 'Custom Fields',
    category: 'Settings',
    path: '/custom-fields',
    keywords: ['custom fields', 'fields', 'attributes', 'schema', 'properties'],
    description: 'Extend entity models with custom fields, validations, and options',
    icon: <SlidersIcon size={16} />,
  },
  {
    id: 'tags',
    title: 'Tags & Labels',
    category: 'Settings',
    path: '/tags',
    keywords: ['tags', 'labels', 'categorization', 'tagging', 'badges'],
    description: 'Organize and segment records with custom color-coded labels',
    icon: <TagIcon size={16} />,
  },
  {
    id: 'general-settings',
    title: 'General Settings',
    category: 'Settings',
    path: '/settings',
    keywords: ['general settings', 'system preferences', 'configuration', 'defaults'],
    description: 'Manage system-wide defaults, localization, and preferences',
    icon: <SettingsIcon size={16} />,
  },
  {
    id: 'notifications',
    title: 'Notifications',
    category: 'Preferences',
    path: '/settings/notifications',
    keywords: ['notifications', 'alerts', 'email alerts', 'bell', 'push notices'],
    description: 'Configure notification preferences and subscription triggers',
    icon: <BellIcon size={16} />,
  },
  {
    id: 'profile',
    title: 'Profile & Account',
    category: 'Preferences',
    path: '/profile',
    keywords: ['profile', 'account', 'my profile', 'me', 'personal information'],
    description: 'Update your display name, contact email, and avatar info',
    icon: <UserIcon size={16} />,
  },
  {
    id: 'change-password',
    title: 'Change Password',
    category: 'Preferences',
    path: '/change-password',
    keywords: ['change password', 'password', 'security', 'credentials', 'reset password'],
    description: 'Update security password with multi-factor verification',
    icon: <KeyRoundIcon size={16} />,
  },
  {
    id: 'sessions',
    title: 'Active Sessions',
    category: 'Preferences',
    path: '/sessions',
    keywords: ['sessions', 'devices', 'active logins', 'security tokens', 'ip address'],
    description: 'Review active browser sessions and connected devices',
    icon: <ShieldIcon size={16} />,
  },
  {
    id: 'help',
    title: 'Help & Support',
    category: 'Preferences',
    path: '/help',
    keywords: ['help', 'support', 'documentation', 'tickets', 'faqs', 'knowledgebase'],
    description: 'Get support assistance, view guides, and submit tickets',
    icon: <LifeBuoyIcon size={16} />,
  },
  {
    id: 'finance-dashboard',
    title: 'Finance & Accounting Dashboard',
    category: 'Finance Management',
    path: '/finance',
    keywords: ['finance', 'accounting', 'revenue', 'net profit', 'ledger', 'double entry'],
    description: 'Indian Ind AS / IGAAP accounting command center and live KPIs',
    icon: <BarChart2Icon size={16} />,
  },
  {
    id: 'finance-coa',
    title: 'Chart of Accounts',
    category: 'Finance Management',
    path: '/finance/coa',
    keywords: ['coa', 'chart of accounts', 'schedule iii', 'account groups', 'ledgers'],
    description: 'Hierarchical Assets, Liabilities, Equity, Income & Expense accounts',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'finance-journals',
    title: 'Journal Entries',
    category: 'Finance Management',
    path: '/finance/journals',
    keywords: ['journal entries', 'debit', 'credit', 'maker checker', 'reversal', 'voucher'],
    description: 'Balanced double-entry journals, approvals & counter-reversals',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'finance-gl',
    title: 'General Ledger',
    category: 'Finance Management',
    path: '/finance/general-ledger',
    keywords: ['general ledger', 'running balance', 'account statement', 'opening balance'],
    description: 'Account-wise chronological posted entries & running balance',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'finance-trial-balance',
    title: 'Trial Balance',
    category: 'Finance Management',
    path: '/finance/trial-balance',
    keywords: ['trial balance', 'closing balance', 'opening balance', 'debit credit check'],
    description: 'Real-time Trial Balance verification across all accounts',
    icon: <BarChart2Icon size={16} />,
  },
  {
    id: 'finance-vouchers',
    title: 'Accounting Vouchers',
    category: 'Finance Management',
    path: '/finance/vouchers/payment',
    keywords: ['payment voucher', 'receipt voucher', 'contra voucher', 'debit note', 'credit note'],
    description: 'Payment, Receipt, Contra, Debit Note & Credit Note vouchers',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'finance-settings',
    title: 'Finance Settings & Fiscal Years',
    category: 'Finance Management',
    path: '/finance/settings',
    keywords: ['financial year', 'accounting period lock', 'year end close', 'gstin', 'pan', 'tan'],
    description: 'Indian FY (Apr-Mar), period locks, retained earnings & tax IDs',
    icon: <SettingsIcon size={16} />,
  },
  {
    id: 'finance-ap',
    title: 'Accounts Payable (Suppliers)',
    category: 'Finance Management',
    path: '/finance/ap/outstanding',
    keywords: ['accounts payable', 'supplier payments', 'purchase invoices', 'payable ageing', 'vendor balance'],
    description: 'Supplier outstanding, Purchase Invoice GL posting, payments & ageing',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'finance-ar',
    title: 'Accounts Receivable (Customers)',
    category: 'Finance Management',
    path: '/finance/ar/outstanding',
    keywords: ['accounts receivable', 'customer receipts', 'sales invoices', 'receivable ageing', 'collections'],
    description: 'Customer outstanding, Sales Invoice GL posting, receipts & ageing',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'finance-banking',
    title: 'Banking, Cash & BRS',
    category: 'Finance Management',
    path: '/finance/banking/accounts',
    keywords: ['bank accounts', 'ifsc', 'bank reconciliation', 'brs', 'cheques', 'cash flow', 'deposits'],
    description: 'Masked bank accounts, cash boxes, bank transfers, cheques & BRS',
    icon: <BarChart2Icon size={16} />,
  },
  {
    id: 'finance-gst',
    title: 'Indian GST Management (GSTR-1/3B/2B)',
    category: 'Finance Management',
    path: '/finance/gst/dashboard',
    keywords: ['gst', 'itc', 'gstr1', 'gstr3b', 'gstr2b', 'e-invoice', 'e-way bill', 'rcm', 'hsn', 'igst', 'cgst', 'sgst'],
    description: 'Input/Output GST, ITC eligibility & reversals, GSTR-1/3B/2B, E-Invoice IRN & E-Way Bills',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'finance-tds',
    title: 'Indian TDS & TCS Management',
    category: 'Finance Management',
    path: '/finance/tds/config',
    keywords: ['tds', 'tcs', 'income-tax act 2025', 'challan', 'itns 281', '26q', '24q', 'form 16a', 'pan'],
    description: 'Effective-dated TDS/TCS rules, ITNS 281 challans, quarterly returns & Form 16A certificates',
    icon: <ShieldIcon size={16} />,
  },
  {
    id: 'finance-expenses',
    title: 'Expense Management & Claims',
    category: 'Finance Management',
    path: '/finance/expenses/entries',
    keywords: ['expenses', 'reimbursements', 'employee claims', 'travel', 'recurring bills', 'hrm expenses'],
    description: 'Expense categories, recurring bills, HRM-integrated employee claims & approvals',
    icon: <FileTextIcon size={16} />,
  },
  {
    id: 'finance-assets',
    title: 'Fixed Assets & Depreciation',
    category: 'Finance Management',
    path: '/finance/assets/register',
    keywords: ['fixed assets', 'depreciation', 'slm', 'wdv', 'tax wdv', 'disposal', 'asset transfer'],
    description: 'Fixed asset register, SLM/WDV book vs Income-tax block WDV depreciation & disposals',
    icon: <BriefcaseIcon size={16} />,
  },
  {
    id: 'finance-budgets',
    title: 'Budgets & Approval Workflows',
    category: 'Finance Management',
    path: '/finance/budgets/variance',
    keywords: ['budgets', 'variance', 'budget vs actual', 'maker checker', 'approval workflows'],
    description: 'Annual/department/branch budgets, Budget vs Actual GL variance & Maker-Checker governance',
    icon: <ActivityIcon size={16} />,
  },
  {
    id: 'finance-integrations',
    title: 'HRM Payroll, Inventory & CRM GL Sync',
    category: 'Finance Management',
    path: '/finance/integrations/payroll',
    keywords: ['payroll gl', 'salary payable', 'inventory cogs', 'fifo valuation', 'purchase return', 'sales return', 'stock adjustment'],
    description: 'Cross-module GL posting for HRM Payroll runs, Inventory Returns/COGS & CRM Branch/Customer reconciliation',
    icon: <ZapIcon size={16} />,
  },
  {
    id: 'finance-reports',
    title: 'Financial Statements & Reports Hub',
    category: 'Finance Management',
    path: '/finance/reports/pnl',
    keywords: ['profit and loss', 'balance sheet', 'cash flow', 'schedule iii', 'registers', 'brs report', 'csv', 'excel', 'pdf'],
    description: 'Schedule III Profit & Loss, Balance Sheet, Cash Flow, Registers & CSV/Excel/Print exports',
    icon: <FileTextIcon size={16} />,
  },
];

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const { currentWorkspace, myWorkspaces, switchWorkspace, isSwitching } = useWorkspace();
  const [isWorkspaceDropdownOpen, setIsWorkspaceDropdownOpen] = useState(false);
  const [isCreateWorkspaceOpen, setIsCreateWorkspaceOpen] = useState(false);
  const [switchingWorkspaceId, setSwitchingWorkspaceId] = useState<string | null>(null);
  const workspaceDropdownRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();

  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [isSwitcherOpen, setIsSwitcherOpen] = useState(false);
  const [sidebarSearchQuery, setSidebarSearchQuery] = useState('');
  const [isSearchDropdownOpen, setIsSearchDropdownOpen] = useState(false);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [selectedSearchIndex, setSelectedSearchIndex] = useState(0);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [settingsSearchQuery, setSettingsSearchQuery] = useState('');
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0);
  const [isInventoryExpanded, setIsInventoryExpanded] = useState<boolean>(() =>
    location.pathname.startsWith('/inventory')
  );
  const [invExpandedGroups, setInvExpandedGroups] = useState<Record<string, boolean>>(() => ({
    purchase: location.pathname.includes('/inventory/purchase') || location.pathname.includes('/inventory/goods-receipts'),
    sales: location.pathname.includes('/inventory/sales') || location.pathname.includes('/inventory/delivery-challans'),
    stock: location.pathname.includes('/inventory/stock'),
  }));
  const [isFinanceExpanded, setIsFinanceExpanded] = useState<boolean>(() =>
    location.pathname.startsWith('/finance')
  );
  const [finExpandedGroups, setFinExpandedGroups] = useState<Record<string, boolean>>(() => ({
    accounting:
      location.pathname.startsWith('/finance/coa') ||
      location.pathname.startsWith('/finance/general-ledger') ||
      location.pathname.startsWith('/finance/journals') ||
      location.pathname.startsWith('/finance/vouchers') ||
      location.pathname.startsWith('/finance/opening-balances') ||
      location.pathname.startsWith('/finance/trial-balance'),
    ap: location.pathname.startsWith('/finance/ap'),
    ar: location.pathname.startsWith('/finance/ar'),
    gst: location.pathname.startsWith('/finance/gst'),
    tds: location.pathname.startsWith('/finance/tds') || location.pathname.startsWith('/finance/tcs'),
    banking: location.pathname.startsWith('/finance/banking'),
    expenses: location.pathname.startsWith('/finance/expenses'),
    assets: location.pathname.startsWith('/finance/assets'),
    budgets: location.pathname.startsWith('/finance/budgets') || location.pathname.startsWith('/finance/cost-centres'),
    reports: location.pathname.startsWith('/finance/reports'),
    settings: location.pathname.startsWith('/finance/settings'),
  }));

  // Poll / fetch actual unread notifications count from backend
  useEffect(() => {
    if (!user) {
      setUnreadNotificationsCount(0);
      return;
    }

    let isMounted = true;
    const fetchUnreadCount = async () => {
      try {
        const res = await api.get<any>('/notifications/unread');
        if (!isMounted) return;
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        setUnreadNotificationsCount(list.length);
      } catch {
        if (isMounted) setUnreadNotificationsCount(0);
      }
    };

    fetchUnreadCount();
    const interval = setInterval(fetchUnreadCount, 30000);

    const handleNotificationsUpdated = () => {
      void fetchUnreadCount();
    };
    window.addEventListener('crm:notifications-updated', handleNotificationsUpdated);

    return () => {
      isMounted = false;
      clearInterval(interval);
      window.removeEventListener('crm:notifications-updated', handleNotificationsUpdated);
    };
  }, [user, location.pathname]);

  // Check if current route is part of settings
  const isCurrentRouteInSettings = (pathname: string): boolean => {
    return (
      pathname.startsWith('/settings') ||
      pathname.startsWith('/roles') ||
      pathname.startsWith('/activities') ||
      pathname.startsWith('/calendar') ||
      pathname.startsWith('/communications') ||
      pathname.startsWith('/custom-fields') ||
      pathname.startsWith('/tags') ||
      pathname.startsWith('/audit-logs') ||
      pathname.startsWith('/help') ||
      pathname === '/profile' ||
      pathname === '/change-password' ||
      pathname === '/sessions' ||
      pathname.startsWith('/workspaces/settings') ||
      pathname.startsWith('/workspaces/roles')
    );
  };

  // Right-side Settings flyout panel open state (opens to the right of sidebar!)
  const [isSettingsFlyoutOpen, setIsSettingsFlyoutOpen] = useState<boolean>(false);
  const flyoutRef = useRef<HTMLDivElement>(null);
  const settingsBtnRef = useRef<HTMLButtonElement>(null);

  // Automatically close settings flyout & search dropdown whenever navigating to any module
  useEffect(() => {
    setIsSettingsFlyoutOpen(false);
    setIsMobileSidebarOpen(false);
    setIsSearchDropdownOpen(false);
    if (location.pathname.startsWith('/inventory')) {
      setIsInventoryExpanded(true);
    }
    if (location.pathname.startsWith('/finance')) {
      setIsFinanceExpanded(true);
    }
  }, [location.pathname]);

  // Close workspace dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (!isWorkspaceDropdownOpen) return;
      const target = e.target as Node;
      if (
        workspaceDropdownRef.current &&
        !workspaceDropdownRef.current.contains(target)
      ) {
        setIsWorkspaceDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isWorkspaceDropdownOpen]);

  // Close workspace dropdown on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isWorkspaceDropdownOpen) {
        setIsWorkspaceDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isWorkspaceDropdownOpen]);

  // Close flyout on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (!isSettingsFlyoutOpen) return;
      const target = e.target as Node;
      if (
        flyoutRef.current &&
        !flyoutRef.current.contains(target) &&
        settingsBtnRef.current &&
        !settingsBtnRef.current.contains(target)
      ) {
        setIsSettingsFlyoutOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isSettingsFlyoutOpen]);

  // Close flyout & search dropdown on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isSearchDropdownOpen) {
          setIsSearchDropdownOpen(false);
          searchInputRef.current?.blur();
        }
        if (isSettingsFlyoutOpen) {
          setIsSettingsFlyoutOpen(false);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isSearchDropdownOpen, isSettingsFlyoutOpen]);

  // Global Ctrl+K / Cmd+K focuses the inline search input directly in the search area
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsMobileSidebarOpen(true);
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        setIsSearchFocused(true);
        if (sidebarSearchQuery.trim()) {
          setIsSearchDropdownOpen(true);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarSearchQuery]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (!isSearchDropdownOpen) return;
      const target = e.target as Node;
      if (searchContainerRef.current && !searchContainerRef.current.contains(target)) {
        setIsSearchDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isSearchDropdownOpen]);

  // Filtered search results when typing directly into search area
  const filteredSearchResults = useMemo(() => {
    const query = sidebarSearchQuery.trim().toLowerCase();
    if (!query) return [];
    return SEARCHABLE_ITEMS.filter((item) => {
      return (
        item.title.toLowerCase().includes(query) ||
        item.category.toLowerCase().includes(query) ||
        item.keywords.some((kw) => kw.toLowerCase().includes(query)) ||
        (item.description && item.description.toLowerCase().includes(query))
      );
    });
  }, [sidebarSearchQuery]);

  const handleSelectSearchResult = (item: SearchableModuleItem) => {
    navigate(item.path);
    setSidebarSearchQuery('');
    setIsSearchDropdownOpen(false);
    setIsMobileSidebarOpen(false);
    setIsSettingsFlyoutOpen(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isSearchDropdownOpen && sidebarSearchQuery.trim()) {
        setIsSearchDropdownOpen(true);
        return;
      }
      setSelectedSearchIndex((prev) =>
        prev < filteredSearchResults.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedSearchIndex((prev) =>
        prev > 0 ? prev - 1 : Math.max(filteredSearchResults.length - 1, 0)
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (
        isSearchDropdownOpen &&
        filteredSearchResults.length > 0 &&
        filteredSearchResults[selectedSearchIndex]
      ) {
        handleSelectSearchResult(filteredSearchResults[selectedSearchIndex]);
      }
    } else if (e.key === 'Escape') {
      setIsSearchDropdownOpen(false);
      searchInputRef.current?.blur();
    }
  };

  const getWorkspaceInitial = (name?: any) => {
    if (!name || typeof name !== 'string') return 'W';
    const trimmed = name.trim();
    return trimmed ? trimmed.charAt(0).toUpperCase() : 'W';
  };

  const switchableWorkspaces = useMemo(() => {
    if (!Array.isArray(myWorkspaces)) return [];
    return myWorkspaces.filter((ws) => {
      if (!ws) return false;
      // Exclude currently active workspace so user only sees other workspaces to switch to
      if (currentWorkspace?.id && ws.id === currentWorkspace.id) return false;
      if (
        currentWorkspace?.name &&
        ws.name &&
        ws.name.trim().toLowerCase() === currentWorkspace.name.trim().toLowerCase()
      ) {
        return false;
      }
      return true;
    });
  }, [myWorkspaces, currentWorkspace]);

  const handleSelectWorkspace = async (wsId: string) => {
    if (wsId === currentWorkspace?.id) {
      setIsWorkspaceDropdownOpen(false);
      return;
    }
    // Immediately close dropdown for instant feedback
    setIsWorkspaceDropdownOpen(false);
    try {
      setSwitchingWorkspaceId(wsId);
      await switchWorkspace(wsId);
    } catch (err) {
      console.error('Failed to switch workspace:', err);
    } finally {
      setSwitchingWorkspaceId(null);
    }
  };

  const handleLogout = async () => {
    try {
      setIsLoggingOut(true);
      await logout();
      navigate('/login');
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setIsLoggingOut(false);
    }
  };

  const getInitials = (name?: string) => {
    if (!name) return 'OC';
    return name
      .split(' ')
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  };

  const isModuleActive = (basePath: string) => {
    if (basePath === '/dashboard') {
      return location.pathname === '/dashboard' || location.pathname === '/';
    }
    return location.pathname.startsWith(basePath);
  };

  // Filtered settings for Search in Settings flyout
  const filteredSettingsGroups = useMemo(() => {
    if (!settingsSearchQuery.trim()) return SETTINGS_FLYOUT_GROUPS;
    const query = settingsSearchQuery.toLowerCase();
    return SETTINGS_FLYOUT_GROUPS.map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        item.label.toLowerCase().includes(query)
      ),
    })).filter((group) => group.items.length > 0);
  }, [settingsSearchQuery]);

  return (
    <>
      {/* 1. TOP NAVBAR (Clean, fixed, uncrowded header with search icon & quick actions) */}
      <header className="app-top-navbar" id="app-navbar" role="banner">
        <div className="navbar-container">
          <div className="navbar-brand-section">
            {/* Sidebar toggle button (for mobile or toggle) */}
            <button
              type="button"
              className="navbar-sidebar-toggle-btn"
              onClick={() => setIsMobileSidebarOpen((prev) => !prev)}
              title="Toggle Navigation Menu"
              aria-label="Toggle Navigation Menu"
              id="navbar-sidebar-toggle-btn"
            >
              {isMobileSidebarOpen ? <XIcon size={20} /> : <MenuIcon size={20} />}
            </button>

            <Logo size="small" linkTo="/dashboard" showTagline={false} />

            {/* Active Workspace Selector Pill + Anchored Popover Dropdown */}
            <div
              className="relative inline-flex items-center"
              style={{ marginLeft: '16px' }}
              ref={workspaceDropdownRef}
            >
              <button
                type="button"
                className={`navbar-workspace-pill ${isWorkspaceDropdownOpen ? 'is-active' : ''}`}
                style={{ marginLeft: 0 }}
                onClick={() => setIsWorkspaceDropdownOpen((prev) => !prev)}
                title="Workspace Options"
                id="navbar-workspace-switcher-trigger"
                aria-expanded={isWorkspaceDropdownOpen}
              >
                <div
                  className="ws-pill-icon"
                  style={
                    currentWorkspace?.avatar && currentWorkspace.avatar.startsWith('#')
                      ? ({
                          '--ws-avatar-bg': currentWorkspace.avatar,
                          '--ws-avatar-color': currentWorkspace.avatar,
                          backgroundColor: currentWorkspace.avatar,
                          background: currentWorkspace.avatar,
                        } as React.CSSProperties)
                      : ({
                          '--ws-avatar-bg': 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                          '--ws-avatar-color': '#10B981',
                          backgroundColor: '#10B981',
                          background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                        } as React.CSSProperties)
                  }
                >
                  {currentWorkspace?.avatar && !currentWorkspace.avatar.startsWith('#') ? (
                    <img
                      src={currentWorkspace.avatar}
                      alt={currentWorkspace.name}
                    />
                  ) : (
                    <span>
                      {(currentWorkspace?.name || 'O').trim().charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>
                <div className="ws-pill-details">
                  <span className="ws-pill-label">WORKSPACE</span>
                  <span className="ws-pill-name">{currentWorkspace?.name || 'Onseclick Workspace'}</span>
                </div>
                <ChevronDownIcon
                  size={14}
                  className={`ws-pill-chevron transition-transform duration-200 ${
                    isWorkspaceDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isWorkspaceDropdownOpen && (
                <div
                  id="navbar-workspace-dropdown-menu"
                  className="absolute left-0 w-80 bg-white border border-emerald-500/30 rounded-2xl shadow-2xl p-4.5 z-50 flex flex-col font-sans text-left box-border"
                  style={{
                    top: 'calc(100% + 8px)',
                    marginTop: 0,
                    backgroundColor: '#FFFFFF',
                    border: '1.5px solid rgba(16, 185, 129, 0.35)',
                    boxShadow: '0 20px 40px -8px rgba(0, 0, 0, 0.12), 0 0 0 1px rgba(16, 185, 129, 0.15)',
                    width: '330px',
                    padding: '18px',
                    boxSizing: 'border-box',
                  }}
                >
                  {/* 1. Active Workspace Header with clear separation below logo */}
                  <div
                    className="ws-dropdown-header flex items-center gap-3.5"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '14px',
                      marginBottom: '16px',
                    }}
                  >
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center text-white font-extrabold text-base shadow-sm shrink-0 select-none"
                      style={{
                        width: '44px',
                        height: '44px',
                        minWidth: '44px',
                        borderRadius: '12px',
                        background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                        color: '#FFFFFF',
                        boxShadow: '0 2px 8px rgba(16, 185, 129, 0.25)',
                      }}
                      aria-hidden="true"
                    >
                      {getWorkspaceInitial(currentWorkspace?.name)}
                    </div>
                    <div className="flex flex-col min-w-0 flex-1 justify-center gap-1">
                      <span
                        className="text-sm font-bold text-slate-900 leading-tight truncate"
                        style={{ color: '#0F172A', fontSize: '15px', fontWeight: 700 }}
                      >
                        {currentWorkspace?.name || 'Onseclick Workspace'}
                      </span>
                      <span
                        className="text-xs text-slate-500 font-medium truncate"
                        style={{ color: '#64748B', fontSize: '12px' }}
                      >
                        {currentWorkspace?._count?.members ?? currentWorkspace?.memberCount ?? 1} member
                        {(currentWorkspace?._count?.members ?? currentWorkspace?.memberCount ?? 1) !== 1 ? 's' : ''} •{' '}
                        {currentWorkspace?.plan === 'ENTERPRISE' ? 'Enterprise' : 'Free Forever'}
                      </span>
                    </div>
                  </div>

                  {/* 2. Side-by-side Settings and People Actions */}
                  <div
                    className="ws-dropdown-actions grid grid-cols-2 gap-2.5"
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                      gap: '10px',
                      marginBottom: '14px',
                    }}
                  >
                    <button
                      type="button"
                      id="ws-dropdown-settings-btn"
                      onClick={() => {
                        setIsWorkspaceDropdownOpen(false);
                        navigate('/workspaces/settings');
                      }}
                      className="h-10 flex items-center justify-center gap-2 px-3 rounded-lg border border-emerald-500 bg-[#F4FAF6] hover:bg-[#E6F5EC] text-slate-800 text-xs font-bold transition cursor-pointer select-none"
                      style={{
                        height: '38px',
                        backgroundColor: '#F4FAF6',
                        border: '1.5px solid #10B981',
                        color: '#0F172A',
                        borderRadius: '9px',
                        fontSize: '13px',
                        fontWeight: 700,
                      }}
                    >
                      <SettingsIcon size={16} className="text-[#059669] shrink-0" />
                      <span>Settings</span>
                    </button>

                    <button
                      type="button"
                      id="ws-dropdown-people-btn"
                      onClick={() => {
                        setIsWorkspaceDropdownOpen(false);
                        navigate('/workspaces/members');
                      }}
                      className="h-10 flex items-center justify-center gap-2 px-3 rounded-lg border border-emerald-500 bg-[#F4FAF6] hover:bg-[#E6F5EC] text-slate-800 text-xs font-bold transition cursor-pointer select-none"
                      style={{
                        height: '38px',
                        backgroundColor: '#F4FAF6',
                        border: '1.5px solid #10B981',
                        color: '#0F172A',
                        borderRadius: '9px',
                        fontSize: '13px',
                        fontWeight: 700,
                      }}
                    >
                      <UsersIcon size={16} className="text-[#059669] shrink-0" />
                      <span>People</span>
                    </button>
                  </div>

                  {/* Divider */}
                  <div
                    className="ws-dropdown-divider"
                    style={{
                      borderTop: '1px solid rgba(0, 0, 0, 0.08)',
                      marginBottom: '12px',
                    }}
                  />

                  {/* 3. Workspaces List (Only displays workspaces user is not already in) */}
                  <div
                    className="text-[11px] font-bold text-slate-500 uppercase tracking-wider px-1 mb-2.5 select-none"
                    style={{
                      color: '#64748B',
                      fontSize: '11px',
                      letterSpacing: '0.06em',
                      fontWeight: 700,
                      marginBottom: '10px',
                    }}
                  >
                    Workspaces ({switchableWorkspaces.length})
                  </div>

                  <div className="flex flex-col gap-2 max-h-52 overflow-y-auto pr-0.5">
                    {switchableWorkspaces.length === 0 ? (
                      <div
                        className="text-xs text-slate-400 py-3 px-3 text-center rounded-xl bg-slate-50/60 border border-slate-100 select-none font-medium"
                        style={{
                          color: '#94A3B8',
                          fontSize: '12px',
                          backgroundColor: '#F8FAFC',
                          border: '1px solid #E2E8F0',
                          padding: '10px 12px',
                          borderRadius: '10px',
                          textAlign: 'center',
                        }}
                      >
                        No other workspaces
                      </div>
                    ) : (
                      switchableWorkspaces.map((ws: any) => {
                        const isSwitchingThis = isSwitching && switchingWorkspaceId === ws.id;
                        const memberCount = ws._count?.members || ws?.memberCount || 1;
                        const roleLabel =
                          ws.myRole ||
                          (ws.ownerId === currentWorkspace?.ownerId ? 'OWNER' : 'MEMBER');

                        return (
                          <button
                            key={ws.id || ws.name}
                            type="button"
                            onClick={() => handleSelectWorkspace(ws.id)}
                            disabled={isSwitching}
                            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl transition cursor-pointer text-left select-none hover:bg-emerald-50/50 hover:border-emerald-300 text-slate-800"
                            style={{
                              backgroundColor: '#FFFFFF',
                              border: '1px solid rgba(0, 0, 0, 0.09)',
                              color: '#0F172A',
                              borderRadius: '11px',
                              minHeight: '50px',
                              padding: '10px 12px',
                              cursor: isSwitching ? 'not-allowed' : 'pointer',
                            }}
                          >
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              <div
                                className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                                style={{
                                  width: '32px',
                                  height: '32px',
                                  minWidth: '32px',
                                  backgroundColor: '#E6F5EC',
                                  border: '1px solid rgba(16, 185, 129, 0.4)',
                                  color: '#059669',
                                  borderRadius: '8px',
                                  fontSize: '12px',
                                  fontWeight: 800,
                                }}
                              >
                                {getWorkspaceInitial(ws.name)}
                              </div>
                              <div className="flex flex-col min-w-0 flex-1 justify-center gap-1">
                                <span
                                  className="text-xs font-bold text-slate-900 truncate leading-tight"
                                  style={{ color: '#0F172A', fontSize: '13px', fontWeight: 700 }}
                                >
                                  {ws.name || 'Workspace'}
                                </span>
                                <span
                                  className="text-[11px] text-slate-500 truncate"
                                  style={{ color: '#64748B', fontSize: '11px', fontWeight: 500 }}
                                >
                                  {memberCount} member{memberCount !== 1 ? 's' : ''} • {roleLabel}
                                </span>
                              </div>
                            </div>
                            <div className="shrink-0 ml-2.5 flex items-center">
                              {isSwitchingThis && (
                                <span
                                  className="text-xs text-emerald-600 font-bold animate-pulse"
                                  style={{ color: '#059669', fontSize: '11px' }}
                                >
                                  Switching...
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>

                  {/* Divider before Create Workspace with clean vertical clearance */}
                  <div
                    className="ws-dropdown-divider"
                    style={{
                      borderTop: '1px solid rgba(0, 0, 0, 0.08)',
                      marginTop: '14px',
                      marginBottom: '12px',
                    }}
                  />

                  {/* 4. Bottom Action: + Create Workspace with visible border */}
                  <button
                    type="button"
                    id="ws-dropdown-create-btn"
                    onClick={() => {
                      setIsWorkspaceDropdownOpen(false);
                      setIsCreateWorkspaceOpen(true);
                    }}
                    className="w-full flex items-center justify-center gap-2 px-3 rounded-lg border border-dashed border-emerald-500 hover:border-emerald-600 bg-[#F4FAF6] hover:bg-[#E6F5EC] text-emerald-700 text-xs font-bold transition cursor-pointer select-none"
                    style={{
                      height: '40px',
                      backgroundColor: '#F4FAF6',
                      border: '1.5px dashed #059669',
                      color: '#059669',
                      borderRadius: '9px',
                      fontSize: '13px',
                      fontWeight: 700,
                      marginTop: '2px',
                      cursor: 'pointer',
                    }}
                  >
                    <PlusIcon size={16} className="text-[#059669] shrink-0" />
                    <span>Create Workspace</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* 2. MAIN LEFT SIDEBAR (Light Mint color from before - NOT black) */}
      <aside
        className={`app-sidebar ${isMobileSidebarOpen ? 'is-mobile-open' : ''}`}
        id="app-sidebar"
        aria-label="Sidebar Navigation"
      >
        {/* A. Quick Search directly typed in search area (No separate box/modal) */}
        <div className="sidebar-search-container" ref={searchContainerRef}>
          <div
            className={`sidebar-search-bar ${isSearchFocused ? 'is-focused' : ''}`}
            onClick={() => searchInputRef.current?.focus()}
            role="search"
          >
            <div className="search-bar-left">
              <SearchIcon size={15} className="search-bar-icon" />
              <input
                ref={searchInputRef}
                type="text"
                className="sidebar-search-inline-input"
                placeholder="Search"
                value={sidebarSearchQuery}
                onChange={(e) => {
                  setSidebarSearchQuery(e.target.value);
                  setIsSearchDropdownOpen(true);
                  setSelectedSearchIndex(0);
                }}
                onFocus={() => {
                  setIsSearchFocused(true);
                  if (sidebarSearchQuery.trim()) {
                    setIsSearchDropdownOpen(true);
                  }
                }}
                onBlur={() => setIsSearchFocused(false)}
                onKeyDown={handleSearchKeyDown}
                aria-label="Search modules"
                id="sidebar-search-input"
              />
            </div>
            {sidebarSearchQuery ? (
              <button
                type="button"
                className="sidebar-search-clear-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setSidebarSearchQuery('');
                  setIsSearchDropdownOpen(false);
                  searchInputRef.current?.focus();
                }}
                title="Clear search"
                aria-label="Clear search"
              >
                <XIcon size={12} />
              </button>
            ) : (
              <kbd className="search-bar-kbd">Ctrl K</kbd>
            )}
          </div>

          {/* Attached Dropdown Menu directly below Search Input */}
          {isSearchDropdownOpen && sidebarSearchQuery.trim().length > 0 && (
            <div className="sidebar-search-dropdown" role="listbox" id="sidebar-search-results-dropdown">
              {filteredSearchResults.length > 0 ? (
                <div className="sidebar-search-results-list">
                  {filteredSearchResults.map((item, index) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`sidebar-search-result-item ${
                        selectedSearchIndex === index ? 'is-selected' : ''
                      }`}
                      onClick={() => handleSelectSearchResult(item)}
                      onMouseEnter={() => setSelectedSearchIndex(index)}
                      id={`search-result-${item.id}`}
                    >
                      <div className="result-item-icon-box">
                        {item.icon}
                      </div>
                      <div className="result-item-content">
                        <div className="result-item-title-row">
                          <span className="result-item-title">{item.title}</span>
                          <span className="result-item-category-pill">{item.category}</span>
                        </div>
                        {item.description && (
                          <span className="result-item-desc">{item.description}</span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="sidebar-search-not-found" id="sidebar-search-not-found">
                  <div className="not-found-icon-wrap">
                    <SearchIcon size={20} />
                  </div>
                  <span className="not-found-title">Not found</span>
                  <span className="not-found-subtitle">
                    No results match "{sidebarSearchQuery}"
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* B. Main 9 CRM Modules in First Column */}
        <nav className="sidebar-modules-list" aria-label="Main CRM Modules">
          {MAIN_MODULES.map((module) => {
            const active = isModuleActive(module.basePath);
            return (
              <Link
                key={module.id}
                to={module.basePath}
                className={`sidebar-module-link ${active ? 'is-active-module' : ''}`}
                id={`sidebar-module-${module.id}`}
                title={module.label}
                onClick={() => {
                  setIsSettingsFlyoutOpen(false);
                  setIsMobileSidebarOpen(false);
                }}
              >
                <div className="module-link-main">
                  <span className="module-link-icon">{module.icon}</span>
                  <span className="module-link-title">{module.label}</span>
                </div>
                {module.badge && (
                  <span className="module-badge">{module.badge}</span>
                )}
              </Link>
            );
          })}

          {/* Expandable Inventory Management Module */}
          <button
            type="button"
            id="sidebar-module-inventory"
            className={`sidebar-module-link sidebar-accordion-trigger ${isModuleActive('/inventory') ? 'is-active-module' : ''}`}
            onClick={() => setIsInventoryExpanded((prev) => !prev)}
            aria-expanded={isInventoryExpanded}
            title="Inventory Management"
          >
            <div className="module-link-main">
              <span className="module-link-icon">
                <BriefcaseIcon size={18} />
              </span>
              <span className="module-link-title">Inventory</span>
            </div>
            {isInventoryExpanded ? <ChevronDownIcon size={14} /> : <ChevronRightIcon size={14} />}
          </button>

          {isInventoryExpanded && (
            <div className="sidebar-submenu" role="region" aria-label="Inventory Navigation">
              {INVENTORY_FLAT_TOP_ITEMS.map((item) => {
                const isExact =
                  item.path === '/inventory'
                    ? location.pathname === '/inventory' || location.pathname === '/inventory/dashboard'
                    : location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`sidebar-submenu-link ${isExact ? 'is-active' : ''}`}
                    onClick={() => {
                      setIsSettingsFlyoutOpen(false);
                      setIsMobileSidebarOpen(false);
                    }}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {INVENTORY_SUB_GROUPS.map((grp) => {
                const isOpen = !!invExpandedGroups[grp.key];
                return (
                  <div key={grp.key}>
                    <button
                      type="button"
                      className="sidebar-sub-group-trigger"
                      onClick={() =>
                        setInvExpandedGroups((prev) => ({ ...prev, [grp.key]: !prev[grp.key] }))
                      }
                      aria-expanded={isOpen}
                    >
                      <span>{grp.label}</span>
                      {isOpen ? <ChevronDownIcon size={12} /> : <ChevronRightIcon size={12} />}
                    </button>
                    {isOpen && (
                      <div className="sidebar-sub-group-list">
                        {grp.items.map((sub) => {
                          const isActive = location.pathname === sub.path;
                          return (
                            <Link
                              key={sub.path}
                              to={sub.path}
                              className={`sidebar-submenu-link ${isActive ? 'is-active' : ''}`}
                              onClick={() => {
                                setIsSettingsFlyoutOpen(false);
                                setIsMobileSidebarOpen(false);
                              }}
                            >
                              <span>{sub.label}</span>
                              {sub.phase && <span className="sidebar-phase-pill">{sub.phase}</span>}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}

              {INVENTORY_FLAT_BOTTOM_ITEMS.map((item) => {
                const isActive = location.pathname === item.path;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`sidebar-submenu-link ${isActive ? 'is-active' : ''}`}
                    onClick={() => {
                      setIsSettingsFlyoutOpen(false);
                      setIsMobileSidebarOpen(false);
                    }}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Expandable Finance Management Module */}
          <button
            type="button"
            id="sidebar-module-finance"
            className={`sidebar-module-link sidebar-accordion-trigger ${isModuleActive('/finance') ? 'is-active-module' : ''}`}
            onClick={() => setIsFinanceExpanded((prev) => !prev)}
            aria-expanded={isFinanceExpanded}
            title="Finance Management"
          >
            <div className="module-link-main">
              <span className="module-link-icon">
                <BarChart2Icon size={18} />
              </span>
              <span className="module-link-title">Finance Management</span>
            </div>
            {isFinanceExpanded ? <ChevronDownIcon size={14} /> : <ChevronRightIcon size={14} />}
          </button>

          {isFinanceExpanded && (
            <div className="sidebar-submenu" role="region" aria-label="Finance Navigation">
              {FINANCE_TOP_ITEMS.map((item) => {
                const isExact =
                  location.pathname === '/finance' ||
                  location.pathname === '/finance/dashboard';
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`sidebar-submenu-link ${isExact ? 'is-active' : ''}`}
                    onClick={() => {
                      setIsSettingsFlyoutOpen(false);
                      setIsMobileSidebarOpen(false);
                    }}
                  >
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {FINANCE_SUB_GROUPS.map((grp) => {
                const isOpen = !!finExpandedGroups[grp.key];
                return (
                  <div key={grp.key}>
                    <button
                      type="button"
                      className="sidebar-sub-group-trigger"
                      onClick={() =>
                        setFinExpandedGroups((prev) => ({ ...prev, [grp.key]: !prev[grp.key] }))
                      }
                      aria-expanded={isOpen}
                    >
                      <span>{grp.label}</span>
                      {isOpen ? <ChevronDownIcon size={12} /> : <ChevronRightIcon size={12} />}
                    </button>
                    {isOpen && (
                      <div className="sidebar-sub-group-list">
                        {grp.items.map((sub, sIdx) => {
                          const baseSubPath = sub.path.split('?')[0];
                          const isActive = location.pathname === baseSubPath;
                          return (
                            <Link
                              key={`${sub.path}-${sIdx}`}
                              to={sub.path}
                              className={`sidebar-submenu-link ${isActive ? 'is-active' : ''}`}
                              onClick={() => {
                                setIsSettingsFlyoutOpen(false);
                                setIsMobileSidebarOpen(false);
                              }}
                            >
                              <span>{sub.label}</span>
                              {sub.phase && <span className="sidebar-phase-pill">{sub.phase}</span>}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </nav>

        {/* C. Bottom Section: Settings Link, User Profile, Notifications & Sign Out (Pinned down!) */}
        <div className="sidebar-bottom-section">
          {/* Settings Trigger: opens neat menu on the RIGHT */}
          <button
            ref={settingsBtnRef}
            type="button"
            className={`sidebar-module-link sidebar-settings-trigger ${isSettingsFlyoutOpen || isCurrentRouteInSettings(location.pathname) ? 'is-active-module' : ''}`}
            onClick={() => setIsSettingsFlyoutOpen((prev) => !prev)}
            title="Open Settings Menu"
            id="sidebar-settings-menu-btn"
          >
            <div className="module-link-main">
              <span className="module-link-icon">
                <SettingsIcon size={18} />
              </span>
              <span className="module-link-title">Settings</span>
            </div>
            <ChevronRightIcon
              size={14}
              className={`settings-chevron ${isSettingsFlyoutOpen ? 'is-open' : ''}`}
            />
          </button>

          {/* User Profile Card with Avatar, Name, Notifications and Sign Out */}
          <div className="sidebar-profile-card">
            <Link
              to="/profile"
              className="sidebar-profile-info"
              title={`Logged in as ${user?.name || 'Onseclick User'}`}
              onClick={() => {
                setIsSettingsFlyoutOpen(false);
                setIsMobileSidebarOpen(false);
              }}
            >
              <div className="sidebar-avatar-pill" aria-hidden="true">
                <span>{getInitials(user?.name)}</span>
              </div>
              <div className="sidebar-user-details">
                <span className="sidebar-user-name">{user?.name || 'Onseclick Admin'}</span>
                <span className="sidebar-user-meta">
                  {user?.role?.name ? user.role.name.toLowerCase() : 'admin'}
                </span>
              </div>
            </Link>

            <div className="sidebar-profile-actions">
              {/* Notification Bell (Only shows red badge when there are actual unread notifications) */}
              <Link
                to="/notifications"
                className="sidebar-action-btn notif-btn"
                title={unreadNotificationsCount > 0 ? `Notifications (${unreadNotificationsCount} new)` : 'Notifications'}
                aria-label="Notifications"
                onClick={() => {
                  setIsSettingsFlyoutOpen(false);
                  setIsMobileSidebarOpen(false);
                }}
              >
                <BellIcon size={16} />
                {unreadNotificationsCount > 0 && (
                  <span className="sidebar-notif-badge">
                    {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                  </span>
                )}
              </Link>

              {/* Sign Out Button */}
              <button
                type="button"
                onClick={handleLogout}
                disabled={isLoggingOut}
                className="sidebar-action-btn logout-btn"
                title="Sign Out"
                aria-label="Sign Out"
              >
                <LogOutIcon size={16} />
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* 3. RIGHT-SIDE SETTINGS FLYOUT PANEL (Opens neatly on the RIGHT of the sidebar) */}
      {isSettingsFlyoutOpen && (
        <>
          <div
            ref={flyoutRef}
            className="sidebar-settings-flyout"
            role="region"
            aria-label="Settings Submenu"
            id="sidebar-settings-flyout-panel"
          >
            {/* Flyout Header with Close Button */}
            <div className="settings-flyout-header">
              <div className="settings-flyout-title">
                <SettingsIcon size={18} />
                <span>Settings</span>
              </div>
              <button
                type="button"
                className="settings-flyout-close-btn"
                onClick={() => setIsSettingsFlyoutOpen(false)}
                title="Close settings menu"
                aria-label="Close settings menu"
              >
                <XIcon size={16} />
              </button>
            </div>

            {/* Neat Search input */}
            <div className="settings-flyout-search">
              <div className="settings-search-input-box" style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                <SearchIcon
                  size={15}
                  className="crm-filter-search-icon settings-search-icon"
                  style={{
                    position: 'absolute',
                    left: '12px',
                    top: '50%',
                    transform: 'translateY(-50%)',
                    pointerEvents: 'none',
                    zIndex: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                />
                <input
                  type="text"
                  placeholder="Search settings..."
                  value={settingsSearchQuery}
                  onChange={(e) => setSettingsSearchQuery(e.target.value)}
                  className="settings-search-input"
                  aria-label="Search settings modules"
                  style={{
                    paddingLeft: '38px',
                    paddingRight: settingsSearchQuery ? '32px' : '12px',
                  }}
                />
                {settingsSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setSettingsSearchQuery('')}
                    className="settings-search-clear-btn"
                    title="Clear search"
                    style={{
                      position: 'absolute',
                      right: '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                    }}
                  >
                    <XIcon size={12} />
                  </button>
                )}
              </div>
            </div>

            {/* Neat, Categorized Settings Modules */}
            <div className="settings-flyout-body">
              {filteredSettingsGroups.map((group) => (
                <div key={group.title} className="neat-settings-group">
                  <div className="neat-group-label">
                    <span>{group.title}</span>
                  </div>
                  <div className="neat-group-items">
                    {group.items.map((item) => {
                      const active =
                        location.pathname === item.path ||
                        (item.path !== '/settings' && location.pathname.startsWith(item.path));
                      return (
                        <Link
                          key={item.id}
                          to={item.path}
                          className={`neat-settings-item ${active ? 'is-active-module' : ''}`}
                          id={`settings-item-${item.id}`}
                          title={item.label}
                          onClick={() => {
                            setIsSettingsFlyoutOpen(false);
                            setIsMobileSidebarOpen(false);
                          }}
                        >
                          <div className="neat-item-icon-box">
                            {item.icon}
                          </div>
                          <span className="neat-item-title">{item.label}</span>
                          {item.badge && (
                            <span className="neat-item-badge">{item.badge}</span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Backdrop for mobile or quick outside click */}
          <div
            className="settings-flyout-backdrop"
            onClick={() => setIsSettingsFlyoutOpen(false)}
            aria-hidden="true"
          />
        </>
      )}

      {/* Mobile Backdrop for main sidebar drawer */}
      {isMobileSidebarOpen && (
        <div
          className="sidebar-mobile-backdrop"
          onClick={() => setIsMobileSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Create Workspace Modal Popup */}
      <CreateWorkspaceModal
        isOpen={isCreateWorkspaceOpen}
        onClose={() => setIsCreateWorkspaceOpen(false)}
      />

      {/* Global Workspace Switcher Modal */}
      <WorkspaceSwitcher
        isOpen={isSwitcherOpen}
        onClose={() => setIsSwitcherOpen(false)}
      />

      
    </>
  );
};

