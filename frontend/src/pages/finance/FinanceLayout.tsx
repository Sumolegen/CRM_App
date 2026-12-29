import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { Navbar } from '../../components/common/Navbar';
import { ChevronLeftIcon, ChevronRightIcon } from '../../components/common/Icons';

export const FINANCE_NAV_TABS = [
  { id: 'dashboard', label: 'Dashboard', path: '/finance' },
  { id: 'coa', label: 'Chart of Accounts', path: '/finance/coa' },
  { id: 'general-ledger', label: 'General Ledger', path: '/finance/general-ledger' },
  { id: 'journals', label: 'Journal Entries', path: '/finance/journals' },
  { id: 'vouchers-payment', label: 'Payment Vouchers', path: '/finance/vouchers/payment' },
  { id: 'vouchers-receipt', label: 'Receipt Vouchers', path: '/finance/vouchers/receipt' },
  { id: 'vouchers-contra', label: 'Contra Vouchers', path: '/finance/vouchers/contra' },
  { id: 'vouchers-debit-note', label: 'Debit Notes', path: '/finance/vouchers/debit-notes' },
  { id: 'vouchers-credit-note', label: 'Credit Notes', path: '/finance/vouchers/credit-notes' },
  { id: 'opening-balances', label: 'Opening Balances', path: '/finance/opening-balances' },
  { id: 'trial-balance', label: 'Trial Balance', path: '/finance/trial-balance' },
  { id: 'ap', label: 'Accounts Payable', path: '/finance/ap/outstanding' },
  { id: 'ar', label: 'Accounts Receivable', path: '/finance/ar/outstanding' },
  { id: 'banking', label: 'Banking & Cash', path: '/finance/banking/accounts' },
  { id: 'cost-centres', label: 'Cost Centres', path: '/finance/cost-centres' },
  { id: 'settings', label: 'Finance Settings', path: '/finance/settings' },
];

interface FinanceLayoutProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const FinanceLayout: React.FC<FinanceLayoutProps> = ({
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
          <div className="hrm-nav-bar-shell" role="navigation" aria-label="Finance Navigation">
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
              <nav className="erp-nav-tabs" aria-label="Finance Quick Navigation">
                {FINANCE_NAV_TABS.map((tab) => {
                  const isActive =
                    tab.path === '/finance'
                      ? location.pathname === '/finance' ||
                        location.pathname === '/finance/dashboard'
                      : tab.id === 'ap'
                        ? location.pathname.startsWith('/finance/ap')
                        : tab.id === 'ar'
                        ? location.pathname.startsWith('/finance/ar')
                        : tab.id === 'banking'
                          ? location.pathname.startsWith('/finance/banking')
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
              {subtitle && <p className="erp-subtitle">{subtitle}</p>}
            </div>
            {actions && <div className="erp-header-actions">{actions}</div>}
          </header>

          <div className="erp-body-flow">{children}</div>
        </div>
      </main>
    </div>
  );
};
