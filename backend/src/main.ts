import * as net from 'net';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { createValidationPipe } from './common/pipes/validation.pipe';

async function selectReachableDatabaseUrl(): Promise<void> {
  const directUrl = process.env.DIRECT_URL;
  const poolerUrl = process.env.SUPABASE_POOLER_URL;

  if (!directUrl && !poolerUrl) return;

  const parseHostPort = (urlStr?: string, defaultPort = 5432) => {
    if (!urlStr) return null;
    try {
      const match = urlStr.match(/@([^:/]+)(?::(\d+))?/);
      if (match) {
        return { host: match[1], port: match[2] ? parseInt(match[2], 10) : defaultPort };
      }
    } catch {}
    return null;
  };

  const direct = parseHostPort(directUrl, 5432);
  const pooler = parseHostPort(poolerUrl, 6543);

  const checkSocket = (target: { host: string; port: number } | null, timeoutMs = 4000): Promise<boolean> => {
    if (!target) return Promise.resolve(false);
    return new Promise((resolve) => {
      const s = new net.Socket();
      s.setTimeout(timeoutMs);
      s.on('connect', () => {
        s.destroy();
        resolve(true);
      });
      s.on('timeout', () => {
        s.destroy();
        resolve(false);
      });
      s.on('error', () => {
        resolve(false);
      });
      s.connect(target.port, target.host);
    });
  };

  const [poolerOk, directOk] = await Promise.all([
    checkSocket(pooler, 4000),
    checkSocket(direct, 4000),
  ]);

  if (poolerOk && poolerUrl) {
    console.log(`📡 Database route: pooler connection [${pooler?.host}:${pooler?.port}] is reachable.`);
    process.env.DATABASE_URL = poolerUrl;
  } else if (directOk && directUrl) {
    console.log(`📡 Database route: direct connection [${direct?.host}:${direct?.port}] is reachable.`);
    process.env.DATABASE_URL = directUrl;
  } else if (poolerUrl) {
    console.log(`📡 Database route: defaulting to pooler connection [${pooler?.host}:${pooler?.port}].`);
    process.env.DATABASE_URL = poolerUrl;
  }
}

async function bootstrap() {
  await selectReachableDatabaseUrl();
  const app = await NestFactory.create(AppModule);

  // Enable CORS
  app.enableCors({
    origin: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
  });

  // Global Validation Pipe
  app.useGlobalPipes(createValidationPipe());

  // Swagger Documentation Setup
  const config = new DocumentBuilder()
    .setTitle('CRM Backend REST API')
    .setDescription('Complete enterprise CRM REST API built with NestJS, Prisma ORM, and SQLite database.')
    .setVersion('1.0.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        name: 'JWT',
        description: 'Enter your JWT token',
        in: 'header',
      },
      'JWT-auth',
    )
    .addTag('Auth', 'Authentication, user registration, token refresh, and password management')
    .addTag('Users', 'User management, status updates, roles, and related activities/deals')
    .addTag('Organizations', 'Company and customer account management')
    .addTag('Roles & Permissions', 'Role-based access control and permission management')
    .addTag('Contacts', 'Contact management and conversion to deals')
    .addTag('Leads', 'Lead tracking, scoring, pipeline assignment, and conversion')
    .addTag('Deals', 'Opportunity and revenue pipeline stages')
    .addTag('Pipelines & Stages', 'Customizable sales pipelines and stage management')
    .addTag('Activities', 'Calls, meetings, emails, and follow-ups')
    .addTag('Tasks', 'Task assignment, due dates, and completion tracking')
    .addTag('Notes', 'Notes attached to contacts, leads, and deals')
    .addTag('Products', 'Product catalog and deal pricing')
    .addTag('Notifications', 'In-app user notifications')
    .addTag('Dashboard & Reports', 'Business analytics, revenue stats, and sales reports')
    .addTag('Files', 'Attachment and file upload management')
    .addTag('Settings', 'System and user preference settings')
    .addTag('Calendar', 'Calendar events, meetings, and schedule overview')
    .addTag('Workspaces', 'Multi-tenant workspace isolation, members, invitations, roles, and settings')
    .addTag('Teams', 'Team management, members, activities, and performance metrics')
    .addTag('Lead Generation', 'Lead capture, lead sources, web forms, landing pages, scoring, qualification, routing, and analytics')
    .addTag('Custom Fields', 'Module 23: Dynamic custom fields, layout, validation, options management, entity integration, and safe type migration')
    .addTag('Tags', 'Module 24: Reusable tagging system for Leads, Contacts, Companies, Deals, Activities, and Documents with workspace isolation and usage statistics')
    .addTag('Audit Logs', 'Module 25: Comprehensive audit trail, entity change history, compliance export, and data governance')
    .addTag('Help & Support', 'Module 28: Help center, documentation, FAQs, contact support tickets, and user feedback')
    .addTag('HRM - Human Resource Management', 'Enterprise Indian HRMS: employee lifecycle, payroll, attendance, shifts, leave, statutory compliance, and talent')
    .addTag('HRM - Central Statutory Rule Engine', 'Database-driven versioned Indian statutory rules (EPF, ESI, PT, LWF, TDS, Gratuity, Bonus, Minimum Wages)')
    .addTag('HRM - Branches, Cost Centres & Job Roles', 'Multi-state Indian establishments, cost centres, and job roles')
    .addTag('HRM - Overtime Management', 'Central & State Shops & Establishments 2x overtime tracking and approvals')
    .addTag('HRM - Indian Statutory Compliance', 'EPF ECR, ESIC, State PT/LWF, Income-tax Act 2025 TDS/Form 16, Gratuity, Bonus & Minimum Wages')
    .addTag('HRM - Maternity, POSH & Exit F&F', 'Maternity Benefit Act, Confidential POSH IC & Resignation Full & Final Settlement')
    .addTag('HRM - Alerts & Notifications', 'Real-time HR, payroll, statutory due date & expiry alerts')
    .addTag('Inventory - Dashboard', 'Real-time Inventory KPIs, valuation, warehouse distribution & alerts')
    .addTag('Inventory - Products Catalog', 'Product master CRUD, unique SKU/barcodes, images, CSV/Excel import & export')
    .addTag('Inventory - Categories & Brands', 'Hierarchical product categories and brand management')
    .addTag('Inventory - Units of Measurement', 'Configurable Indian UOM catalog & compatible unit conversions')
    .addTag('Inventory - Warehouses & Locations', 'Branch-integrated multi-warehouse and Zone/Rack/Shelf/Bin locations')
    .addTag('Inventory - Suppliers', 'Supplier directory with Indian GSTIN/PAN validation & payable balances')
    .addTag('Inventory - Customers (CRM Linked)', 'CRM-integrated B2B/B2C customer GST & credit profiles')
    .addTag('Inventory - Settings & RBAC', 'FIFO/Weighted-Average valuation policy, GST defaults, document prefixes & RBAC matrix')
    .addTag('Inventory - Purchase Requisitions', 'Internal material indent & approval workflows with PO conversion')
    .addTag('Inventory - Purchase Orders', 'Supplier Purchase Orders with CGST/SGST/IGST split & partial/full receipt lifecycle')
    .addTag('Inventory - Goods Receipt Notes (GRN)', 'QC receiving, batch/serial capture & atomic stock ledger posting')
    .addTag('Inventory - Purchase Invoices', 'Supplier tax invoices with duplicate invoice check & attachment upload')
    .addTag('Inventory - Purchase Returns & Debit Notes', 'Vendor return authorizations with atomic stock deduction & ledger audit')
    .addTag('Inventory - Core Stock & Immutable Ledger', 'Warehouse stock overview, opening stock, inward/outward & append-only stock ledger')
    .addTag('Inventory - Stock Transfers', 'Inter-warehouse transfer approvals, dispatch, in-transit tracking & receipt')
    .addTag('Inventory - Stock Adjustments', 'Cycle counts, excess/shortage, damaged/expired adjustments & approval posting')
    .addTag('Inventory - Stock Reservations', 'Order stock reservations (Available = Physical - Reserved) & release workflows')
    .addTag('Inventory - Sales Orders', 'Customer GST Sales Orders with automatic stock reservation & release on cancel')
    .addTag('Inventory - Delivery Challans', 'E-Way bill dispatch, FEFO batch picking, SO reservation settlement & stock deduction')
    .addTag('Inventory - Sales Invoices', 'Indian GST Tax Invoices with CGST/SGST vs IGST breakup & receivable sync')
    .addTag('Inventory - Sales Returns & Credit Notes', 'Customer returns with condition inspection, restock vs quarantine & Credit Notes')
    .addTag('Inventory - Batches & FEFO Expiry', 'Batch tracking, FEFO picking allocation & near-expiry/expired alerts')
    .addTag('Inventory - Serial Numbers & Warranty', 'Serialized unit lifecycle traceability & warranty tracking')
    .addTag('Inventory - Barcode, QR & Stock Valuation', 'GS1-India EAN-13 barcode generation, unified scanner & FIFO/Weighted valuation layers')
    .addTag('Inventory - Reports & Operational Alerts', '20 database-driven analytical/GST reports (CSV/Excel export) & real-time Inventory notifications')
    .addTag('Finance - Settings & Audit Trail', 'Indian Finance configuration (IND_AS/IGAAP), GSTIN/PAN/TAN, RBAC, Shared Lookups & Immutable Audit Log')
    .addTag('Finance - Financial Years & Accounting Periods', 'Indian Financial Year (1 April - 31 March), period lock/reopen & year-end closing')
    .addTag('Finance - Chart of Accounts, Cost Centres & Opening Balances', 'Hierarchical Indian Schedule III COA, Cost Centres & Balanced Opening Balances')
    .addTag('Finance - Double-Entry Journal Entries', 'Balanced double-entry journal workflows, Maker-Checker approval & counter-reversals')
    .addTag('Finance - General Ledger & Trial Balance', 'Real-time account ledger with running balance, Trial Balance & accounting summary KPIs')
    .addTag('Finance - Accounting Vouchers', 'Payment, Receipt, Contra, Debit Note, Credit Note & Journal Vouchers with GL posting')
    .addTag('Finance - Accounts Payable (AP)', 'Supplier outstanding, Purchase Invoice GL posting, Supplier Payments, Advances, Allocations & Ageing')
    .addTag('Finance - Accounts Receivable (AR)', 'Customer outstanding, Sales Invoice GL posting, Customer Receipts, Advances, Credit Notes & Ageing')
    .addTag('Finance - Banking, Cash & Cheque Management', 'Masked Indian Bank Accounts (IFSC), Cash Accounts, Transfers, Cheques & Cash Flow')
    .addTag('Finance - Bank Reconciliation (BRS)', 'CSV statement import, smart matching suggestions & BRS completion without mutating posted GL')
    .addTag('Finance - Indian GST Management', 'Configurable GST rates, Input/Output GST, ITC reversal, GSTR-1, GSTR-3B, GSTR-2B reconciliation, E-Invoice & E-Way Bill')
    .addTag('Finance - Indian TDS & TCS Management', 'Effective-dated Income-tax Act, 2025 & historical TDS/TCS rules, ITNS 281 challans, returns (24Q/26Q/27Q/27EQ) & certificates')
    .addTag('Finance - Expense Management & Employee Claims', 'Expense categories, recurring bills, HRM-synced Employee Expense Claims & reimbursements')
    .addTag('Finance - Fixed Assets & Dual Depreciation (Book vs Income-Tax Act)', 'Fixed asset register, SLM/WDV book depreciation, separate Tax WDV blocks, transfers & disposals')
    .addTag('Finance - Budget Management & Variance Analytics', 'Annual, Department, Branch & Cost-Centre budgets with live Budget vs Actual GL variance')
    .addTag('Finance - Configurable Approval Workflows (Maker-Checker)', 'Threshold & Maker-Checker governance rules and central financial approval inbox')
    .addTag('Finance - Cross-Module Integrations (HRM Payroll, Inventory & CRM)', 'HRM Payroll GL & payout sync, Inventory Returns/Adjustments/COGS valuation & CRM unified reconciliation')
    .addTag('Finance - Financial Statements, Analytics & Reports', 'Schedule III P&L, Balance Sheet, Cash Flow, Live Dashboard Analytics & Registers')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  const swaggerCustomOptions = {
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
      showRequestDuration: true,
    },
    customSiteTitle: 'CRM Backend REST API Documentation',
  };

  SwaggerModule.setup('docs', app, document, swaggerCustomOptions);
  SwaggerModule.setup('api/docs', app, document, swaggerCustomOptions);
  SwaggerModule.setup('swagger', app, document, swaggerCustomOptions);

  const defaultPort = parseInt(String(process.env.PORT || 3000), 10);

  const listenWithRetry = async (portToTry: number, maxPortAttempts = 5): Promise<number> => {
    for (let attempt = 0; attempt < maxPortAttempts; attempt++) {
      const currentPort = portToTry + attempt;
      for (let retry = 0; retry < 3; retry++) {
        try {
          await app.listen(currentPort, '0.0.0.0');
          return currentPort;
        } catch (err: any) {
          if (err.code === 'EADDRINUSE') {
            if (retry < 2) {
              await new Promise((resolve) => setTimeout(resolve, 600));
              continue;
            }
            if (attempt < maxPortAttempts - 1) {
              console.warn(`⚠️ Port ${currentPort} is busy (EADDRINUSE). Trying port ${currentPort + 1}...`);
            }
            break;
          }
          throw err;
        }
      }
    }
    throw new Error(`Unable to bind server: all ports from ${portToTry} to ${portToTry + maxPortAttempts - 1} are in use.`);
  };

  const port = await listenWithRetry(defaultPort);
  console.log(`🚀 CRM Backend Server running at: http://localhost:${port}`);
  console.log(`📚 Swagger Documentation available at: http://localhost:${port}/docs, http://localhost:${port}/api/docs, and http://localhost:${port}/swagger`);
}

bootstrap();
