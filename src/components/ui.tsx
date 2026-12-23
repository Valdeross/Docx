import React from 'react';

export interface SectionHeaderProps {
  code: string;
  title: string;
  subtitle?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({ code, title, subtitle }) => (
  <header className="mb-8 border-b border-border-hairline pb-6">
    <div className="mb-2 flex items-center gap-2 font-mono text-xs text-muted">
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />
      <span>{code}</span>
    </div>
    <h1 className="text-2xl font-medium tracking-tight text-primary sm:text-3xl">{title}</h1>
    {subtitle && (
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-secondary">{subtitle}</p>
    )}
  </header>
);

export interface PanelProps {
  children: React.ReactNode;
  className?: string;
  padding?: 'sm' | 'md' | 'lg';
}

export const Panel: React.FC<PanelProps> = ({ children, className = '', padding = 'md' }) => {
  const padMap = {
    sm: 'p-4',
    md: 'p-5',
    lg: 'p-6',
  };
  return (
    <div
      className={`rounded-panel border border-border-hairline bg-surface ${padMap[padding]} ${className}`}
    >
      {children}
    </div>
  );
};

export interface StatCardProps {
  label: string;
  value: string;
  delta?: string;
  deltaTone?: 'ok' | 'warn' | 'danger' | 'neutral';
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  delta,
  deltaTone = 'neutral',
}) => {
  const toneMap = {
    ok: 'text-status-ok',
    warn: 'text-status-warn',
    danger: 'text-status-danger',
    neutral: 'text-muted',
  };
  return (
    <div className="rounded-panel border border-border-hairline bg-surface p-5">
      <div className="text-xs text-secondary">{label}</div>
      <div className="mt-2 font-mono text-2xl font-medium text-primary tabular-nums">{value}</div>
      {delta && <div className={`mt-1.5 font-mono text-xs ${toneMap[deltaTone]}`}>{delta}</div>}
    </div>
  );
};

export type TagVariant = 'neutral' | 'accent' | 'ok' | 'warn' | 'danger';

export interface TagProps {
  children: React.ReactNode;
  variant?: TagVariant;
  dot?: boolean;
  className?: string;
}

export const Tag: React.FC<TagProps> = ({
  children,
  variant = 'neutral',
  dot = false,
  className = '',
}) => {
  const styleMap: Record<TagVariant, { box: string; dot: string }> = {
    neutral: {
      box: 'border-border-hairline bg-elevated text-secondary',
      dot: 'bg-muted',
    },
    accent: {
      box: 'border-accent/30 bg-accent-soft text-accent',
      dot: 'bg-accent',
    },
    ok: {
      box: 'border-status-ok/30 bg-status-ok/10 text-status-ok',
      dot: 'bg-status-ok',
    },
    warn: {
      box: 'border-status-warn/30 bg-status-warn/10 text-status-warn',
      dot: 'bg-status-warn',
    },
    danger: {
      box: 'border-status-danger/30 bg-status-danger/10 text-status-danger',
      dot: 'bg-status-danger',
    },
  };
  const s = styleMap[variant];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-control border px-2 py-0.5 font-mono text-xs leading-tight ${s.box} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />}
      {children}
    </span>
  );
};

export interface CalloutProps {
  title: string;
  children: React.ReactNode;
  tone?: 'accent' | 'ok' | 'warn' | 'danger';
  className?: string;
}

export const Callout: React.FC<CalloutProps> = ({
  title,
  children,
  tone = 'accent',
  className = '',
}) => {
  const borderMap = {
    accent: 'border-l-accent bg-accent-soft/60',
    ok: 'border-l-status-ok bg-status-ok/10',
    warn: 'border-l-status-warn bg-status-warn/10',
    danger: 'border-l-status-danger bg-status-danger/10',
  };
  const titleMap = {
    accent: 'text-accent',
    ok: 'text-status-ok',
    warn: 'text-status-warn',
    danger: 'text-status-danger',
  };
  return (
    <aside
      className={`rounded-r-panel border border-border-hairline border-l-2 p-4 ${borderMap[tone]} ${className}`}
    >
      <div className={`text-xs font-medium ${titleMap[tone]}`}>{title}</div>
      <div className="mt-1.5 text-sm leading-relaxed text-secondary">{children}</div>
    </aside>
  );
};

export interface SimpleTabItem {
  id: string;
  label: string;
  count?: string | number;
}

export interface SimpleTabsProps {
  tabs: SimpleTabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}

export const SimpleTabs: React.FC<SimpleTabsProps> = ({
  tabs,
  activeId,
  onChange,
  className = '',
}) => (
  <div
    role="tablist"
    className={`inline-flex flex-wrap gap-1 rounded-control border border-border-hairline bg-canvas p-1 ${className}`}
  >
    {tabs.map((tab) => {
      const isActive = tab.id === activeId;
      return (
        <button
          key={tab.id}
          role="tab"
          type="button"
          aria-selected={isActive}
          onClick={() => onChange(tab.id)}
          className={`inline-flex items-center gap-2 rounded-[6px] px-3 py-1.5 text-xs font-medium transition-colors duration-[120ms] ${
            isActive
              ? 'border border-border-strong bg-elevated text-primary'
              : 'border border-transparent text-secondary hover:bg-surface hover:text-primary'
          }`}
        >
          <span>{tab.label}</span>
          {tab.count !== undefined && (
            <span className="font-mono text-[11px] text-muted tabular-nums">{tab.count}</span>
          )}
        </button>
      );
    })}
  </div>
);
