import React, { useEffect, useRef, useState } from 'react';
import { StateTone } from '../types/workbench';
import { workbenchIconPaths } from './workbenchIconPaths';

/** Shared Workbench icons with a Material Symbols fallback. */
export const Icon: React.FC<{
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ name, size = 'sm', className = '' }) => {
  const sizeClass =
    size === 'xs'
      ? 'text-[14px]'
      : size === 'sm'
        ? 'text-[16px]'
        : size === 'md'
          ? 'text-[18px]'
          : 'text-[22px]';
  const path = workbenchIconPaths.get(name);

  if (path) {
    return (
      <svg
        aria-hidden="true"
        focusable="false"
        className={`inline-block align-middle shrink-0 ${sizeClass} ${className}`}
        width="1em"
        height="1em"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
    );
  }

  return (
    <span aria-hidden="true" className={`material-symbols-outlined shrink-0 ${sizeClass} ${className}`}>
      {name}
    </span>
  );
};

/** Semantic icon representing a workflow state tone (replaces noisy decorative dots) */
export const StatusIcon: React.FC<{
  tone: StateTone;
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}> = ({ tone, size = 'sm', className = '' }) => {
  if (tone === 'saved') {
    return <Icon name="check_circle" size={size} className={`text-success ${className}`} />;
  }
  if (tone === 'attention') {
    return <Icon name="error" size={size} className={`text-warning ${className}`} />;
  }
  if (tone === 'wait') {
    return <Icon name="schedule" size={size} className={`text-warning ${className}`} />;
  }
  if (tone === 'ask') {
    return (
      <Icon
        name="visibility"
        size={size}
        className={`text-light-primary dark:text-dark-primary ${className}`}
      />
    );
  }
  if (tone === 'unavailable') {
    return (
      <Icon
        name="block"
        size={size}
        className={`text-light-on-surface-variant dark:text-dark-on-surface-variant opacity-75 ${className}`}
      />
    );
  }
  if (tone === 'empty') {
    return (
      <Icon
        name="radio_button_unchecked"
        size={size}
        className={`text-light-outline dark:text-dark-outline ${className}`}
      />
    );
  }
  return (
    <Icon
      name="remove"
      size={size}
      className={`text-light-outline dark:text-dark-outline opacity-70 ${className}`}
    />
  );
};

/** Minimal subtle dot reserved strictly for compact attention indicators */
export const StateDot: React.FC<{ tone: StateTone; className?: string }> = ({
  tone,
  className = '',
}) => {
  if (tone === 'saved') {
    return (
      <span
        aria-hidden="true"
        className={`inline-block w-2 h-2 rounded-full bg-success shrink-0 ${className}`}
      />
    );
  }
  if (tone === 'attention' || tone === 'wait') {
    return (
      <span
        aria-hidden="true"
        className={`inline-block w-2 h-2 rounded-full bg-warning shrink-0 ${className}`}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`inline-block w-1.5 h-1.5 rounded-full bg-light-outline/60 dark:bg-dark-outline/60 shrink-0 ${className}`}
    />
  );
};

/** Lightweight hover + focus tooltip wrapper for icon buttons, badges, and short terms */
export const Tooltip: React.FC<{
  content: string;
  position?: 'top' | 'bottom';
  align?: 'left' | 'center' | 'right';
  children: React.ReactNode;
  className?: string;
}> = ({ content, position = 'bottom', align = 'center', children, className = '' }) => {
  const posClass = position === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5';
  const alignClass =
    align === 'left'
      ? 'left-0'
      : align === 'right'
        ? 'right-0'
        : 'left-1/2 -translate-x-1/2';

  return (
    <span className={`group/tip relative inline-flex items-center ${className}`}>
      {children}
      <span
        role="tooltip"
        className={`pointer-events-none opacity-0 group-hover/tip:opacity-100 group-focus-within/tip:opacity-100 transition-opacity duration-150 absolute ${posClass} ${alignClass} z-50 w-max max-w-[260px] rounded-md bg-light-inverse-surface dark:bg-dark-inverse-surface text-light-inverse-on-surface dark:text-dark-inverse-on-surface px-2.5 py-1.5 shadow-md font-body text-body-sm leading-snug text-left whitespace-normal`}
      >
        {content}
      </span>
    </span>
  );
};

/** Required field label with clear check/pending icon */
export const RequiredLabel: React.FC<{
  complete: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ complete, children, className = '' }) => (
  <span className={`inline-flex items-center gap-1.5 ${className}`}>
    {complete ? (
      <Icon name="check_circle" size="xs" className="text-success" />
    ) : (
      <Icon name="radio_button_unchecked" size="xs" className="text-warning" />
    )}
    <span>{children}</span>
    <span className="sr-only">
      {complete ? ' (Required field, complete)' : ' (Required field, incomplete)'}
    </span>
  </span>
);

/** Hover, focus, and click-to-pin contextual help hint */
export const InfoHint: React.FC<{
  label: string;
  message: string;
  align?: 'left' | 'right';
}> = ({ label, message, align = 'left' }) => {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const wrapRef = useRef<HTMLSpanElement>(null);
  const visible = pinned || hovered;

  useEffect(() => {
    if (!pinned) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPinned(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinned(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [pinned]);

  return (
    <span
      ref={wrapRef}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative inline-flex items-center align-middle"
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={visible}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setPinned((v) => !v);
        }}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
        className={`inline-flex items-center justify-center w-5 h-5 rounded-md transition-colors cursor-pointer ${
          pinned
            ? 'text-light-primary dark:text-dark-primary bg-light-primary-container/30 dark:bg-dark-secondary-container/40'
            : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary dark:hover:text-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high'
        }`}
      >
        <Icon name="help" size="xs" />
      </button>
      {visible && (
        <span
          role="tooltip"
          className={`absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } top-full mt-1.5 z-50 w-72 max-w-[calc(100vw-32px)] rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-3 py-2.5 shadow-lg font-body text-body-sm font-normal text-light-on-surface dark:text-dark-on-surface text-left leading-relaxed whitespace-normal`}
        >
          {message}
        </span>
      )}
    </span>
  );
};

/** Calm, consistent page header (replaces all-caps tracking-wider kickers) */
export const PageHeader: React.FC<{
  section: string;
  roleLabel: string;
  icon: string;
  title: string;
  subtitle?: string;
  hint?: string;
  actions?: React.ReactNode;
}> = ({ section, roleLabel, icon, title, subtitle, hint, actions }) => (
  <header className="flex flex-wrap items-start justify-between gap-gutter-md">
    <div className="flex flex-col gap-1 min-w-0">
      <div className="flex items-center gap-1.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <Icon name={icon} size="xs" className="text-light-primary dark:text-dark-primary" />
        <span>{section}</span>
        <span className="text-light-outline dark:text-dark-outline">/</span>
        <span>{roleLabel}</span>
      </div>
      <div className="flex items-center gap-2">
        <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          {title}
        </h1>
        {hint && <InfoHint label={`About ${title}`} message={hint} />}
      </div>
      {subtitle && (
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-2xl">
          {subtitle}
        </p>
      )}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
  </header>
);

export const FoldRegion: React.FC<{
  id: string;
  title: string;
  subtitle?: string;
  icon?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}> = ({ id, title, subtitle, icon, defaultOpen = false, children }) => (
  <section id={id} aria-labelledby={`heading-${id}`} className="scroll-mt-36">
    <details
      open={defaultOpen}
      className="group rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant"
    >
      <summary className="list-none cursor-pointer px-gutter-xl py-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md hover:bg-light-surface-container dark:hover:bg-dark-surface-container rounded-lg group-open:rounded-b-none group-open:border-b border-light-outline-variant dark:border-dark-outline-variant transition-colors">
        <div className="flex items-center gap-gutter-sm">
          <span
            aria-hidden="true"
            className="material-symbols-outlined text-title-md text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform group-open:rotate-90"
          >
            chevron_right
          </span>
          {icon && (
            <Icon
              name={icon}
              size="sm"
              className="text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
          )}
          <div>
            <h2
              id={`heading-${id}`}
              className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {subtitle}
              </p>
            )}
          </div>
        </div>
      </summary>
      <div className="p-gutter-xl flex flex-col gap-gutter-lg">{children}</div>
    </details>
  </section>
);
