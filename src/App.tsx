import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { LucideIcon } from 'lucide-react';
import {
  LayoutDashboard,
  Cpu,
  Database,
  ShieldCheck,
  Layers,
  Scale,
  CalendarRange,
  Network,
  Menu,
  X,
  Server,
} from 'lucide-react';
import { OverviewSection } from './sections/OverviewSection';
import { ModelsSection } from './sections/ModelsSection';
import { RagSearchSection } from './sections/RagSearchSection';
import { SecurityFinopsSection } from './sections/SecurityFinopsSection';
import { StackChallengesSection } from './sections/StackChallengesSection';
import { LegalComplianceSection } from './sections/LegalComplianceSection';
import { IntegrationRoadmapSection } from './sections/IntegrationRoadmapSection';
import { DependencyGraphSection } from './sections/DependencyGraphSection';

interface NavItem {
  id: string;
  code: string;
  label: string;
  shortDesc: string;
  icon: LucideIcon;
  component: React.FC;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'overview',
    code: '01',
    label: 'Обзор и архитектура',
    shortDesc: 'Бюджеты и топология 6× H100',
    icon: LayoutDashboard,
    component: OverviewSection,
  },
  {
    id: 'models',
    code: '02',
    label: 'Модели и движки',
    shortDesc: 'Qwen 4, спецмодели и тесты',
    icon: Cpu,
    component: ModelsSection,
  },
  {
    id: 'rag',
    code: '03',
    label: 'RAG и поиск 10+ ТБ',
    shortDesc: 'ACL, ETL и Web Search DMZ',
    icon: Database,
    component: RagSearchSection,
  },
  {
    id: 'security',
    code: '04',
    label: 'Безопасность и FinOps',
    shortDesc: 'RBAC, 5-layer DLP и квоты',
    icon: ShieldCheck,
    component: SecurityFinopsSection,
  },
  {
    id: 'stack',
    code: '05',
    label: 'Стек и сложности',
    shortDesc: 'Инструменты и 10 ловушек',
    icon: Layers,
    component: StackChallengesSection,
  },
  {
    id: 'legal',
    code: '06',
    label: 'Право и комплаенс РФ',
    shortDesc: 'Законы, ФСТЭК и пакет ЛНА',
    icon: Scale,
    component: LegalComplianceSection,
  },
  {
    id: 'roadmap',
    code: '07',
    label: 'План интеграции',
    shortDesc: 'Фазы 0–4, Kueue и команда',
    icon: CalendarRange,
    component: IntegrationRoadmapSection,
  },
  {
    id: 'dependencies',
    code: '08',
    label: 'Граф зависимостей',
    shortDesc: 'Связи узлов и Blast Radius',
    icon: Network,
    component: DependencyGraphSection,
  },
];

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const App: React.FC = () => {
  const [activeId, setActiveId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const hash = window.location.hash.replace('#', '');
      if (NAV_ITEMS.some((item) => item.id === hash)) {
        return hash;
      }
    }
    return 'overview';
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const activeItem = NAV_ITEMS.find((item) => item.id === activeId) ?? NAV_ITEMS[0];
  const ActiveSection = activeItem.component;

  const selectSection = (id: string) => {
    setActiveId(id);
    setMobileMenuOpen(false);
    if (typeof window !== 'undefined') {
      window.history.replaceState(null, '', `#${id}`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= NAV_ITEMS.length) {
        selectSection(NAV_ITEMS[num - 1].id);
      }
    };
    const onHashChange = () => {
      const hash = window.location.hash.replace('#', '');
      if (NAV_ITEMS.some((item) => item.id === hash)) {
        setActiveId(hash);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  return (
    <div className="min-h-screen bg-canvas text-primary">
      {/* Mobile Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border-hairline bg-surface/95 px-4 py-3 backdrop-blur-sm lg:hidden">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-control border border-border-strong bg-elevated text-accent">
            <Server size={16} strokeWidth={1.5} />
          </span>
          <div className="leading-tight">
            <div className="text-sm font-medium text-primary">Enterprise AI Cluster</div>
            <div className="font-mono text-[11px] text-muted tabular-nums">6× H100 NVL · 564 ГБ</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          aria-label={mobileMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
          aria-expanded={mobileMenuOpen}
          className="inline-flex h-10 w-10 items-center justify-center rounded-control border border-border-hairline bg-elevated text-secondary hover:text-primary"
        >
          {mobileMenuOpen ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
        </button>
      </header>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18, ease: EASE_OUT }}
            className="fixed inset-0 z-40 bg-black/60 lg:hidden"
            onClick={() => setMobileMenuOpen(false)}
          >
            <motion.nav
              initial={{ x: -260 }}
              animate={{ x: 0 }}
              exit={{ x: -260 }}
              transition={{ duration: 0.22, ease: EASE_OUT }}
              aria-label="Разделы архитектуры"
              onClick={(e) => e.stopPropagation()}
              className="flex h-full w-[264px] flex-col border-r border-border-hairline bg-surface p-4"
            >
              <div className="mb-6 flex items-center justify-between border-b border-border-hairline pb-4">
                <div className="text-sm font-medium text-primary">Навигация</div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Закрыть навигацию"
                  className="rounded-control p-1.5 text-secondary hover:bg-elevated hover:text-primary"
                >
                  <X size={16} strokeWidth={1.5} />
                </button>
              </div>
              <ul className="flex-1 space-y-1">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.id === activeId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => selectSection(item.id)}
                        className={`flex w-full items-center gap-2.5 rounded-control border px-3 py-2 text-left transition-colors duration-[120ms] ${
                          isActive
                            ? 'border-border-strong bg-elevated text-primary'
                            : 'border-transparent text-secondary hover:bg-elevated/60 hover:text-primary'
                        }`}
                      >
                        <span className="flex w-4 shrink-0 justify-center">
                          <Icon
                            size={16}
                            strokeWidth={1.5}
                            className={isActive ? 'text-accent' : 'text-muted'}
                          />
                        </span>
                        <span className="flex-1 truncate text-sm">{item.label}</span>
                        <span className="font-mono text-[11px] text-muted tabular-nums">
                          {item.code}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </motion.nav>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Desktop Shell */}
      <div className="flex min-h-screen">
        {/* Sidebar */}
        <aside className="fixed inset-y-0 left-0 hidden w-[264px] flex-col border-r border-border-hairline bg-surface lg:flex">
          <div className="border-b border-border-hairline px-5 py-5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-control border border-border-strong bg-elevated text-accent">
                <Server size={16} strokeWidth={1.5} />
              </span>
              <div className="min-w-0">
                <div className="truncate text-sm font-medium text-primary">
                  Enterprise AI Cluster
                </div>
                <div className="font-mono text-[11px] text-muted">On-Prem Specification</div>
              </div>
            </div>
          </div>

          <nav aria-label="Разделы архитектуры" className="flex-1 overflow-y-auto px-3 py-5">
            <div className="mb-2 px-2 text-xs text-muted">Разделы проекта</div>
            <ul className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = item.id === activeId;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => selectSection(item.id)}
                      className={`group flex w-full items-center gap-2.5 rounded-control border px-2.5 py-2 text-left transition-colors duration-[120ms] ${
                        isActive
                          ? 'border-border-strong bg-elevated text-primary'
                          : 'border-transparent text-secondary hover:bg-elevated/50 hover:text-primary'
                      }`}
                    >
                      <span className="flex w-4 shrink-0 justify-center">
                        <Icon
                          size={16}
                          strokeWidth={1.5}
                          className={
                            isActive ? 'text-accent' : 'text-muted group-hover:text-secondary'
                          }
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium leading-tight">
                          {item.label}
                        </span>
                        <span className="mt-0.5 block truncate text-[11px] text-muted">
                          {item.shortDesc}
                        </span>
                      </span>
                      <kbd
                        className={`hidden shrink-0 rounded-[4px] border px-1.5 py-0.5 font-mono text-[10px] tabular-nums xl:inline-block ${
                          isActive
                            ? 'border-accent/40 bg-accent-soft text-accent'
                            : 'border-border-hairline bg-canvas text-muted'
                        }`}
                      >
                        {item.code.replace('0', '')}
                      </kbd>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>

          {/* Hardware Summary Footer */}
          <div className="border-t border-border-hairline px-4 py-4">
            <div className="mb-2 flex items-center gap-1.5 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-status-ok" aria-hidden="true" />
              <span>Профиль кластера</span>
            </div>
            <dl className="space-y-1.5 font-mono text-[11px] tabular-nums">
              <div className="flex justify-between">
                <dt className="text-muted">GPU</dt>
                <dd className="text-secondary">6× H100 NVL (564 ГБ)</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">CPU</dt>
                <dd className="text-secondary">2× Intel Xeon Gold</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">RAM</dt>
                <dd className="text-secondary">1 024 ГБ DDR5 ECC</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">NVMe</dt>
                <dd className="text-secondary">30 ТБ usable RAID</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Модели</dt>
                <dd className="text-accent">Qwen 4 / Qwen 3.5</dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Main Content */}
        <div className="flex min-w-0 flex-1 flex-col lg:pl-[264px]">
          {/* Top Status Bar (Desktop) */}
          <div className="sticky top-0 z-20 hidden items-center justify-between border-b border-border-hairline bg-canvas/95 px-8 py-3 backdrop-blur-sm lg:flex">
            <div className="flex items-center gap-3 font-mono text-xs text-muted">
              <span className="text-secondary">
                {activeItem.code} / {activeItem.label}
              </span>
              <span className="text-border-strong">|</span>
              <span>Клавиши 1–8 для переключения</span>
            </div>
            <div className="flex items-center gap-4 font-mono text-xs tabular-nums">
              <span className="text-secondary">6× H100 NVL · 564 ГБ VRAM</span>
              <span className="text-border-strong">·</span>
              <span className="text-secondary">1 ТБ RAM</span>
              <span className="text-border-strong">·</span>
              <span className="text-secondary">30 ТБ NVMe</span>
              <span className="text-border-strong">·</span>
              <span className="inline-flex items-center gap-1.5 text-status-ok">
                <span className="h-1.5 w-1.5 rounded-full bg-status-ok" aria-hidden="true" />
                Ревизия 2026.12
              </span>
            </div>
          </div>

          <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeItem.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
                <ActiveSection />
              </motion.div>
            </AnimatePresence>
          </main>

          <footer className="border-t border-border-hairline px-4 py-5 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-[1360px] flex-col gap-2 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
              <span>Enterprise AI Cluster Architecture · Проектная спецификация под on-prem развёртывание</span>
              <span className="font-mono tabular-nums">Декабрь 2026 · Qwen 4 / 3.5 · 152-ФЗ / 98-ФЗ</span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
};

export default App;
