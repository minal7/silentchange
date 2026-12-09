import {
  useEffect,
  useId,
  useRef,
  type ReactNode,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import {
  X,
  Check,
  AlertTriangle,
  CircleAlert,
  Wrench,
  Truck,
  Undo2,
  Percent,
  Code2,
  ArrowUpRight,
} from 'lucide-react';
import type { Category, ResultStatus } from '../../core/types';
import { statusLabels } from '../lib';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="logo">
      <svg viewBox="0 0 30 32" aria-hidden="true">
        <path d="M9 3H3v26h6M21 3h6v26h-6" />
      </svg>
      {!compact && (
        <span>
          silentchange<span className="logo-dot">.</span>
        </span>
      )}
    </span>
  );
}
export function Status({
  status,
  small = false,
}: {
  status: ResultStatus;
  small?: boolean;
}) {
  const Icon =
    status === 'pass'
      ? Check
      : status === 'fixed'
        ? Wrench
        : status === 'error'
          ? CircleAlert
          : AlertTriangle;
  return (
    <span className={`status status-${status} ${small ? 'small' : ''}`}>
      <Icon size={13} strokeWidth={2} />
      {statusLabels[status]}
    </span>
  );
}
export function CategoryIcon({
  category,
  size = 19,
}: {
  category: Category;
  size?: number;
}) {
  const Icon =
    category === 'shipping' ? Truck : category === 'returns' ? Undo2 : category === 'discounts' ? Percent : Code2;
  return <Icon size={size} strokeWidth={1.65} />;
}
export function Modal({
  title,
  subtitle,
  children,
  onClose,
  wide = false,
  closeDisabled = false,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  closeDisabled?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const backdropStart = useRef(false);
  const id = useId();
  const titleId = `modal-${id}-title`;
  const descriptionId = `modal-${id}-description`;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    if (!dialog.open) dialog.showModal();
    // Start at the heading so long evidence dialogs are announced from their beginning.
    titleRef.current?.focus({ preventScroll: true });
    return () => {
      if (dialog.open) dialog.close();
      if (opener?.isConnected && !opener.closest('[inert]'))
        opener.focus({ preventScroll: true });
      else if (
        document.activeElement === document.body ||
        dialog.contains(document.activeElement)
      ) {
        document.getElementById('main-content')?.focus({ preventScroll: true });
      }
    };
  }, []);

  function isBackdrop(
    event: MouseEvent<HTMLDialogElement> | PointerEvent<HTMLDialogElement>
  ) {
    if (event.target !== ref.current) return false;
    const bounds = event.currentTarget.getBoundingClientRect();
    return (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    );
  }

  return (
    <dialog
      ref={ref}
      className={`modal ${wide ? 'wide' : ''}`}
      aria-labelledby={titleId}
      aria-describedby={subtitle ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!closeDisabled) onClose();
      }}
      onPointerDown={(event) => {
        backdropStart.current = isBackdrop(event);
      }}
      onPointerCancel={() => {
        backdropStart.current = false;
      }}
      onClick={(event) => {
        const shouldClose = backdropStart.current && isBackdrop(event);
        backdropStart.current = false;
        if (shouldClose && !closeDisabled) onClose();
      }}
    >
      <div className="modal-header">
        <div>
          <h2 ref={titleRef} id={titleId} tabIndex={-1}>
            {title}
          </h2>
          {subtitle && <p id={descriptionId}>{subtitle}</p>}
        </div>
        <button
          type="button"
          className="icon-button"
          aria-label="Close dialog"
          disabled={closeDisabled}
          onClick={onClose}
        >
          <X size={20} />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function EmptyState({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="empty-state">
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      {children}
    </div>
  );
}
export function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-link">
      {children}
      <ArrowUpRight size={14} />
    </a>
  );
}
