import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { CheckIcon } from './Icons';

interface ParsedItem {
  kind: 'group' | 'option';
  label: string;
  value?: string;
  disabled?: boolean;
  selected?: boolean;
  optionIndex?: number;
}

interface MenuState {
  selectEl: HTMLSelectElement;
  items: ParsedItem[];
  top: number;
  left: number;
  width: number;
  maxHeight: number;
  highlightedOptionIndex: number;
}

function parseSelectItems(select: HTMLSelectElement): ParsedItem[] {
  const items: ParsedItem[] = [];
  let optIdx = 0;

  const pushOption = (opt: HTMLOptionElement) => {
    items.push({
      kind: 'option',
      label: opt.textContent?.trim() || opt.label || opt.value,
      value: opt.value,
      disabled: opt.disabled,
      selected: opt.value === select.value,
      optionIndex: optIdx++,
    });
  };

  for (const child of Array.from(select.children)) {
    if (child.tagName === 'OPTGROUP') {
      const group = child as HTMLOptGroupElement;
      if (group.label) {
        items.push({
          kind: 'group',
          label: group.label,
          disabled: true,
        });
      }
      for (const optChild of Array.from(group.children)) {
        if (optChild.tagName === 'OPTION') {
          const opt = optChild as HTMLOptionElement;
          items.push({
            kind: 'option',
            label: opt.textContent?.trim() || opt.label || opt.value,
            value: opt.value,
            disabled: group.disabled || opt.disabled,
            selected: opt.value === select.value,
            optionIndex: optIdx++,
          });
        }
      }
    } else if (child.tagName === 'OPTION') {
      pushOption(child as HTMLOptionElement);
    }
  }

  return items;
}

function shouldEnhanceSelect(el: EventTarget | null): HTMLSelectElement | null {
  if (!(el instanceof HTMLSelectElement)) return null;
  if (el.disabled) return null;
  if (el.multiple) return null;
  if (el.size && el.size > 1) return null;
  if (el.dataset.nativeSelect === 'true') return null;
  return el;
}

function commitSelectValue(select: HTMLSelectElement, nextValue: string) {
  if (!select.isConnected || select.disabled) return;
  const prevValue = select.value;

  const nativeSetter = Object.getOwnPropertyDescriptor(
    window.HTMLSelectElement.prototype,
    'value',
  )?.set;

  if (nativeSetter) {
    nativeSetter.call(select, nextValue);
  } else {
    select.value = nextValue;
  }

  const tracker = (select as any)._valueTracker;
  if (tracker && typeof tracker.setValue === 'function') {
    tracker.setValue(prevValue);
  }

  select.dispatchEvent(new Event('input', { bubbles: true }));
  select.dispatchEvent(new Event('change', { bubbles: true }));
}

export const GlobalSelectEnhancer: React.FC = () => {
  const [menu, setMenu] = useState<MenuState | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const activeSelectRef = useRef<HTMLSelectElement | null>(null);

  const closeMenu = useCallback(() => {
    if (activeSelectRef.current) {
      activeSelectRef.current.removeAttribute('data-crm-select-open');
      activeSelectRef.current = null;
    }
    setMenu(null);
  }, []);

  const openForSelect = useCallback(
    (select: HTMLSelectElement) => {
      if (activeSelectRef.current && activeSelectRef.current !== select) {
        activeSelectRef.current.removeAttribute('data-crm-select-open');
      }

      const items = parseSelectItems(select);
      const rect = select.getBoundingClientRect();
      const desiredWidth = Math.min(Math.max(rect.width, 180), window.innerWidth - 24);
      const left = Math.max(12, Math.min(rect.left, window.innerWidth - desiredWidth - 12));
      const top = rect.bottom + 6;
      const spaceBelow = window.innerHeight - rect.bottom - 14;
      const maxHeight = Math.max(120, Math.min(280, spaceBelow));

      const selectedItem = items.find((it) => it.kind === 'option' && it.selected && !it.disabled);
      const firstEnabled = items.find((it) => it.kind === 'option' && !it.disabled);
      const highlightedOptionIndex = selectedItem?.optionIndex ?? firstEnabled?.optionIndex ?? -1;

      select.setAttribute('data-crm-select-open', 'true');
      activeSelectRef.current = select;
      setMenu({
        selectEl: select,
        items,
        top,
        left,
        width: desiredWidth,
        maxHeight,
        highlightedOptionIndex,
      });
    },
    [],
  );

  useEffect(() => {
    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      const target = e.target as Node | null;

      // Ignore clicks inside our custom menu
      if (target && menuRef.current?.contains(target)) {
        return;
      }

      const select = shouldEnhanceSelect(target);
      if (select) {
        e.preventDefault();
        if (activeSelectRef.current === select) {
          closeMenu();
        } else {
          select.focus({ preventScroll: true });
          openForSelect(select);
        }
        return;
      }

      if (activeSelectRef.current) {
        closeMenu();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const current = activeSelectRef.current;

      if (!current) {
        const focusedSelect = shouldEnhanceSelect(document.activeElement);
        if (
          focusedSelect &&
          (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp')
        ) {
          e.preventDefault();
          openForSelect(focusedSelect);
        }
        return;
      }

      if (e.key === 'Escape' || e.key === 'Tab') {
        if (e.key === 'Escape') e.preventDefault();
        closeMenu();
        return;
      }

      setMenu((prev) => {
        if (!prev) return prev;
        const enabledOptions = prev.items.filter(
          (it): it is ParsedItem & { optionIndex: number; value: string } =>
            it.kind === 'option' && !it.disabled && it.optionIndex !== undefined,
        );
        if (enabledOptions.length === 0) return prev;

        const curPos = enabledOptions.findIndex(
          (it) => it.optionIndex === prev.highlightedOptionIndex,
        );

        if (e.key === 'ArrowDown') {
          e.preventDefault();
          const next = enabledOptions[(curPos + 1) % enabledOptions.length];
          return { ...prev, highlightedOptionIndex: next.optionIndex };
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          const next =
            enabledOptions[(curPos - 1 + enabledOptions.length) % enabledOptions.length];
          return { ...prev, highlightedOptionIndex: next.optionIndex };
        }
        if (e.key === 'Home') {
          e.preventDefault();
          return { ...prev, highlightedOptionIndex: enabledOptions[0].optionIndex };
        }
        if (e.key === 'End') {
          e.preventDefault();
          return {
            ...prev,
            highlightedOptionIndex: enabledOptions[enabledOptions.length - 1].optionIndex,
          };
        }
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          const chosen = enabledOptions[curPos] || enabledOptions[0];
          if (chosen) {
            commitSelectValue(prev.selectEl, chosen.value);
          }
          if (activeSelectRef.current) {
            activeSelectRef.current.removeAttribute('data-crm-select-open');
            activeSelectRef.current = null;
          }
          return null;
        }
        return prev;
      });
    };

    const onScrollOrResize = (e: Event) => {
      if (!activeSelectRef.current) return;
      const target = e.target as Node | null;
      if (target && menuRef.current?.contains(target)) return;
      closeMenu();
    };

    document.addEventListener('mousedown', onMouseDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);

    return () => {
      document.removeEventListener('mousedown', onMouseDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
      if (activeSelectRef.current) {
        activeSelectRef.current.removeAttribute('data-crm-select-open');
        activeSelectRef.current = null;
      }
    };
  }, [closeMenu, openForSelect]);

  // Scroll selected/highlighted option into view inside the menu
  useEffect(() => {
    if (!menu || !menuRef.current) return;
    const el = menuRef.current.querySelector<HTMLElement>(
      `[data-option-index="${menu.highlightedOptionIndex}"]`,
    );
    el?.scrollIntoView({ block: 'nearest' });
  }, [menu?.highlightedOptionIndex, menu?.selectEl]);

  if (!menu) return null;

  return createPortal(
    <div
      ref={menuRef}
      className="hrm-select-menu crm-global-select-menu"
      role="listbox"
      style={{
        top: menu.top,
        left: menu.left,
        width: menu.width,
        maxHeight: menu.maxHeight,
      }}
    >
      {menu.items.length === 0 ? (
        <div className="hrm-select-empty">No options available</div>
      ) : (
        menu.items.map((item, idx) => {
          if (item.kind === 'group') {
            return (
              <div key={`g-${idx}`} className="hrm-select-group-label">
                {item.label}
              </div>
            );
          }

          const isSelected = Boolean(item.selected);
          const isHighlighted = item.optionIndex === menu.highlightedOptionIndex;

          return (
            <button
              key={`o-${item.optionIndex}-${item.value}`}
              type="button"
              role="option"
              aria-selected={isSelected}
              data-option-index={item.optionIndex}
              disabled={item.disabled}
              className={`hrm-select-option ${isSelected ? 'is-selected' : ''} ${
                !isSelected && isHighlighted ? 'is-highlighted' : ''
              }`}
              onMouseEnter={() => {
                if (item.disabled || item.optionIndex === undefined) return;
                setMenu((prev) =>
                  prev ? { ...prev, highlightedOptionIndex: item.optionIndex! } : prev,
                );
              }}
              onClick={() => {
                if (item.disabled || item.value === undefined) return;
                commitSelectValue(menu.selectEl, item.value);
                closeMenu();
              }}
            >
              <span className="hrm-select-option-label">{item.label}</span>
              {isSelected && <CheckIcon size={14} />}
            </button>
          );
        })
      )}
    </div>,
    document.body,
  );
};
