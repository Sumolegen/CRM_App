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
  { id: 'batches-serials', label: 'Batches & Serials', path: '/inventory/batches-serials' },
  { id: 'reports', label: 'Reports', path: '/inventory/reports' },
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
    const el = scrollRef.current;
    if (!el) return;

    const handleResize = () => checkScroll();
    window.addEventListener('resize', handleResize);
    el.addEventListener('scroll', checkScroll, { passive: true });

    return () => {
      window.removeEventListener('resize', handleResize);
      el.removeEventListener('scroll', checkScroll);
    };
  }, [checkScroll, location.pathname]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const centerActiveTab = () => {
      const activeEl = el.querySelector('.erp-nav-item.is-active') as HTMLElement | null;
      if (!activeEl) return;
      const targetLeft = activeEl.offsetLeft - el.clientWidth / 2 + activeEl.offsetWidth / 2;
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      el.scrollTo({
        left: Math.min(maxScroll, Math.max(0, targetLeft)),
        behavior: 'smooth',
      });
    };

    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        centerActiveTab();
        checkScroll();
      });
    });

    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [location.pathname, checkScroll]);

  const scrollTabs = (dir: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({ left: dir === 'left' ? -240 : 240, behavior: 'smooth' });
  };

  const handleWheelScroll = (e: React.WheelEvent<HTMLDivElement>) => {
    const el = scrollRef.current;
    if (!el) return;
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && el.scrollWidth > el.clientWidth) {
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    }
  };

  return (
    <div id="erp-enterprise-root" className="app-layout erp-shell">
      <Navbar />
      <main className="app-main-content lg-page ld-page erp-main-content">
        <div className="erp-container">
          <div className="hrm-nav-bar-shell" role="navigation" aria-label="Inventory Navigation">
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
                <div className="hrm-nav-fade left" aria-hidden="true" />
              </>
            )}

            <div
              ref={scrollRef}
              className="erp-nav-scroll-wrapper"
              onWheel={handleWheelScroll}
            >
              <nav className="erp-nav-tabs" aria-label="Inventory Quick Navigation">
                {INVENTORY_NAV_TABS.map((tab) => {
                  const isActive =
                    tab.path === '/inventory'
                      ? location.pathname === '/inventory' ||
                        location.pathname === '/inventory/dashboard'
                      : location.pathname === tab.path;
                  return (
                    <NavLink
                      key={tab.id}
                      to={tab.path}
                      className={`erp-nav-item ${isActive ? 'is-active' : ''}`}
                    >
                      <span>{tab.label}</span>
                    </NavLink>
                  );
                })}
              </nav>
            </div>

            {canScrollRight && (
              <>
                <div className="hrm-nav-fade right" aria-hidden="true" />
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
            </div>
            {actions && <div className="erp-header-actions">{actions}</div>}
          </header>

          <div className="erp-body-flow">{children}</div>
        </div>
      </main>
    </div>
  );
};
