import React, { useRef, useState, useEffect, useCallback } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Navbar } from '../../components/common/Navbar';
import { ChevronLeftIcon, ChevronRightIcon } from '../../components/common/Icons';

export const INVENTORY_NAV_TABS = [
  { id: 'dashboard', label: 'Dashboard', path: '/inventory' },
  { id: 'products', label: 'Products', path: '/inventory/products' },
  { id: 'categories', label: 'Categories', path: '/inventory/categories' },
  { id: 'brands', label: 'Brands', path: '/inventory/brands' },
  { id: 'units', label: 'Units (UOM)', path: '/inventory/units' },
  { id: 'warehouses', label: 'Warehouses', path: '/inventory/warehouses' },
  { id: 'locations', label: 'Bin Locations', path: '/inventory/warehouse-locations' },
  { id: 'suppliers', label: 'Suppliers', path: '/inventory/suppliers' },
  { id: 'customers', label: 'Customers', path: '/inventory/customers' },
  { id: 'purchase-requisitions', label: 'Requisitions', path: '/inventory/purchase-requisitions' },
  { id: 'purchase-orders', label: 'Purchase Orders', path: '/inventory/purchase-orders' },
  { id: 'goods-receipts', label: 'GRN', path: '/inventory/goods-receipts' },
  { id: 'purchase-invoices', label: 'Purchase Invoices', path: '/inventory/purchase-invoices' },
  { id: 'purchase-returns', label: 'Purchase Returns', path: '/inventory/purchase-returns' },
  { id: 'sales-orders', label: 'Sales Orders', path: '/inventory/sales-orders' },
  { id: 'delivery-challans', label: 'Delivery Challans', path: '/inventory/delivery-challans' },
  { id: 'sales-invoices', label: 'Sales Invoices', path: '/inventory/sales-invoices' },
  { id: 'sales-returns', label: 'Sales Returns', path: '/inventory/sales-returns' },
  { id: 'stock-overview', label: 'Stock Overview', path: '/inventory/stock-overview' },
  { id: 'stock-inward', label: 'Stock Inward', path: '/inventory/stock-inward' },
  { id: 'stock-outward', label: 'Stock Outward', path: '/inventory/stock-outward' },
  { id: 'stock-transfers', label: 'Stock Transfers', path: '/inventory/stock-transfers' },
  { id: 'stock-adjustments', label: 'Adjustments', path: '/inventory/stock-adjustments' },
  { id: 'stock-ledger', label: 'Stock Ledger', path: '/inventory/stock-ledger' },
  { id: 'stock-reservations', label: 'Reservations', path: '/inventory/stock-reservations' },
  { id: 'settings', label: 'Settings', path: '/inventory/settings' },
];

interface InventoryLayoutProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const InventoryLayout: React.FC<InventoryLayoutProps> = ({
  title,
  subtitle,
  actions,
  children,
}) => {
  const location = useLocation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    checkScroll();
    window.addEventListener('resize', checkScroll);
    return () => window.removeEventListener('resize', checkScroll);
  }, [checkScroll, location.pathname]);

  const scrollTabs = (dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -240 : 240, behavior: 'smooth' });
    setTimeout(checkScroll, 200);
  };

  return (
    <div id="erp-enterprise-root" className="app-layout erp-shell">
      <Navbar />
      <main className="erp-main-content">
        <div className="erp-container">
          <div className="hrm-nav-bar-shell">
            {canScrollLeft && (
              <>
                <button
                  type="button"
                  className="hrm-nav-scroll-btn left"
                  onClick={() => scrollTabs('left')}
                  aria-label="Scroll tabs left"
                >
                  <ChevronLeftIcon size={15} />
                </button>
                <div className="hrm-nav-fade left" />
              </>
            )}

            <div ref={scrollRef} className="hrm-nav-scroll-viewport" onScroll={checkScroll}>
              <nav className="erp-nav-tabs" aria-label="Inventory Quick Navigation">
                {INVENTORY_NAV_TABS.map((tab) => {
                  const isActive =
                    tab.path === '/inventory'
                      ? location.pathname === '/inventory' || location.pathname === '/inventory/dashboard'
                      : location.pathname === tab.path;
                  return (
                    <NavLink
                      key={tab.id}
                      to={tab.path}
                      className={`erp-nav-item ${isActive ? 'is-active' : ''}`}
                    >
                      {tab.label}
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            {canScrollRight && (
              <>
                <div className="hrm-nav-fade right" />
                <button
                  type="button"
                  className="hrm-nav-scroll-btn right"
                  onClick={() => scrollTabs('right')}
                  aria-label="Scroll tabs right"
                >
                  <ChevronRightIcon size={15} />
                </button>
              </>
            )}
          </div>

          <header className="erp-header">
            <div className="erp-header-left">
              <h1 className="erp-title">{title}</h1>
              {subtitle && <p className="erp-subtitle">{subtitle}</p>}
            </div>
            {actions && <div className="erp-header-actions">{actions}</div>}
          </header>

          {children}
        </div>
      </main>
    </div>
  );
};
