import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CheckSquare,
  Clock,
  Cpu,
  ShieldCheck,
  Square,
  Terminal,
  Users,
} from 'lucide-react';
import {
  Callout,
  Panel,
  SectionHeader,
  SimpleTabs,
  StatCard,
  Tag,
} from '../components/ui';
import type { TagVariant } from '../components/ui';

interface PhaseSpec {
  id: string;
  code: string;
  title: string;
  shortTitle: string;
  startWeek: number;
  endWeek: number;
  scaleLabel: string;
  barTone: 'neutral' | 'accent' | 'ok' | 'warn';
  deliverables: string[];
  exitGates: string[];
  checks: string[];
}

type IntegrationCategory = 'all' | 'security' | 'data' | 'ops';

interface IntegrationRow {
  system: string;
  category: Exclude<IntegrationCategory, 'all'>;
  protocol: string;
  auth: string;
  owner: string;
  phase: string;
  phaseVariant: TagVariant;
  notes: string;
}

interface TeamRoleRow {
  role: string;
  fte: string;
  phases: string;
  focus: string;
}

interface ReadinessItem {
  id: string;
  title: string;
  criterion: string;
  verify: string;
}

const TOTAL_WEEKS = 24;
const WEEK_NUMBERS = Array.from({ length: TOTAL_WEEKS }, (_, idx) => idx + 1);

const PHASES: PhaseSpec[] = [
  {
    id: 'phase-0',
    code: 'Фаза 0',
    title: 'Инфраструктура, Kubernetes и Zero-Trust периметр',
    shortTitle: 'Инфраструктура и Zero-Trust',
    startWeek: 1,
    endWeek: 4,
    scaleLabel: 'Платформа / DevSecOps',
    barTone: 'neutral',
    deliverables: [
      'Сборка стоек, прошивки BMC/NIC, NVLink/PCIe-проверка и развёртывание Kubernetes с NVIDIA GPU Operator',
      'Нарезка профилей MIG под сервисные модели (embeddings, reranker, OCR) и выделенные GPU под LLM',
      'Локальные Harbor и MinIO (S3 + Object Lock WORM), OpenBao для секретов и KMS-ротации',
      'Сегментация Zero-Trust VLAN, сетевые политики Cilium/Calico, интеграция с AD и Keycloak (OIDC/RBAC)',
      'Карантинный контур загрузки и проверки весов Safetensors (SHA-256, подписи, запрет pickle)',
    ],
    exitGates: [
      'DCGM Level 3 (24 ч) без ошибок ECC, Xid и просадок по NVLink или температуре',
      'Закрыт прямой исходящий интернет из GPU- и data-неймспейсов (egress только через белый список)',
      'Успешный прогон карантина Safetensors и ротация тестового секрета в OpenBao',
    ],
    checks: [
      'dcgmi diag -r 3',
      'nvidia-smi mig -lgi',
      'kubectl auth can-i --as=...',
      'cosign verify + sha256sum',
    ],
  },
  {
    id: 'phase-1',
    code: 'Фаза 1',
    title: 'Базовый инференс, шлюз моделей и пилотный RAG',
    shortTitle: 'Инференс и пилотный RAG',
    startWeek: 5,
    endWeek: 8,
    scaleLabel: '50–100 пилотных пользователей',
    barTone: 'accent',
    deliverables: [
      'Запуск SGLang/vLLM с моделями Qwen4-35B-A3B (быстрый контур) и Qwen3.5-122B (аналитика и код)',
      'Единый шлюз LiteLLM с квотами, fallback-маршрутизацией и интеграцией с трассировкой Langfuse v3',
      'Корпоративный интерфейс LibreChat MIT с авторизацией через Keycloak/OIDC и историей внутри контура',
      'Пилотный RAG-пайплайн на 100–500 ГБ документов с жёсткой ACL-фильтрацией по группам AD до генерации',
      'Формирование Golden Dataset (100 кейсов) и онбординг пилотной группы 50–100 сотрудников',
    ],
    exitGates: [
      'TTFT p95 ≤ 1,5 с на коротких запросах; доступность шлюза LiteLLM ≥ 99,0% за 7 суток',
      'ACL-проверка на пилотных ролях показывает 0 несанкционированных фрагментов в контексте LLM',
      'Первичный срез качества RAG (Faithfulness ≥ 0,80 на 100 кейсах Golden Dataset)',
    ],
    checks: [
      'k6/guidellm p95 TTFT & TPS',
      'langfuse trace ACL audit',
      'ragas evaluate (n=100)',
      'LiteLLM fallback chaos test',
    ],
  },
  {
    id: 'phase-2',
    code: 'Фаза 2',
    title: 'IDE-помощники, полный RAG 10+ ТБ и аудит ИБ',
    shortTitle: 'IDE, RAG 10+ ТБ и ИБ',
    startWeek: 9,
    endWeek: 14,
    scaleLabel: '100+ разработчиков + подразделения',
    barTone: 'warn',
    deliverables: [
      'Раскатка IDE-ассистентов Continue.dev и Roo Code/Cline с принудительным роутингом через внутренний LiteLLM',
      'Полный ETL/OCR-конвейер для 10+ ТБ корпоративных архивов, таблиц и сканов с версионированием индексов',
      'Внедрение входных/выходных Guardrails, неизменяемого WORM-аудита и потоковой выгрузки событий в SIEM',
      'Аудит информационной безопасности и соответствия требованиям 152-ФЗ и режима коммерческой тайны (КТ)',
      'Подключение 100+ разработчиков и ключевых бизнес-отделов с ролевой матрицей доступа',
    ],
    exitGates: [
      'Полная индексация 10+ ТБ завершена, инкрементальный синк отстаёт не более чем на 4 часа',
      '100% запросов пользователей и вызовов моделей фиксируются в WORM-хранилище и коррелируются в SIEM',
      'Официальное заключение ИБ и DPO по 152-ФЗ/КТ без критических и высоких замечаний',
    ],
    checks: [
      'ETL lag < 4h / dedup ratio',
      'SIEM CEF/Syslog ingestion check',
      'MinIO Object Lock retention test',
      'ПМИ ИБ и 152-ФЗ / КТ',
    ],
  },
  {
    id: 'phase-3',
    code: 'Фаза 3',
    title: 'Мультиагентный контур, MCP и Fail-Closed Web DLP',
    shortTitle: 'Агенты, MCP и Web DLP',
    startWeek: 15,
    endWeek: 19,
    scaleLabel: 'Агентные сценарии + внешний поиск',
    barTone: 'accent',
    deliverables: [
      'Оркестратор LangGraph с профильными саб-агентами и явными лимитами шагов/токенов',
      'Подключение инструментов через MCP-серверы с передачей контекста пользователя по OBO JWT',
      'Изолированные песочницы выполнения кода и парсинга на базе Kata Containers / Firecracker',
      'Точки подтверждения человеком (HITL gates) для любых модифицирующих операций и запросов в учётные системы',
      'Внутренний SearXNG и 5-слойный Fail-Closed Web DLP, затем Red-Teaming с Promptfoo, Garak и PyRIT',
    ],
    exitGates: [
      '100% тестовых утечек маркеров КТ, ПДн и API-ключей заблокированы на всех 5 слоях Web DLP',
      'Успешность атак prompt injection / jailbreak (ASR) в Red-Team прогонах ниже согласованного порога',
      'Ни один MCP-вызов не проходит с привилегиями шире токена инициатора (OBO JWT verified)',
    ],
    checks: [
      'promptfoo / garak / pyrit suite',
      'Web DLP canary payload 100%',
      'Kata/Firecracker egress escape test',
      'HITL approval audit trail',
    ],
  },
  {
    id: 'phase-4',
    code: 'Фаза 4',
    title: 'FinOps, ночное окно Kueue, DR и масштабирование',
    shortTitle: 'FinOps, DR и тиражирование',
    startWeek: 20,
    endWeek: 24,
    scaleLabel: 'Вся компания + AI Champions',
    barTone: 'ok',
    deliverables: [
      'Квоты по департаментам, учёт стоимости GPU-часов/токенов и ежемесячный Showback в FinOps-панелях',
      'CI/CD Eval Gates на расширенном Golden Dataset (300+ кейсов) перед каждым обновлением модели или промпта',
      'Ввод ночного окна Kueue (22:00–07:00) с приоритетами P0–P3 и безопасным checkpoint/preemption',
      'Учения по аварийному восстановлению (DR drill) с симуляцией отказа GPU-узла и восстановлением сервисов',
      'Общекорпоративный rollout, база сценариев и запуск сети AI Champions внутри бизнес-подразделений',
    ],
    exitGates: [
      'RAG Faithfulness ≥ 0,85 и отсутствие регрессий на Golden Dataset 300+ в автоматическом CI-пайплайне',
      'Подтверждены целевые RTO/RPO на реальных DR-учениях без потери WORM-аудита',
      'Введена модель сопровождения 24/7, подписан пакет ЛНА и передан Showback-отчёт владельцам бюджетов',
    ],
    checks: [
      'CI/CD RAGAS >= 0,85 (n=300+)',
      'Kueue P0 preemption drill',
      'DR node-loss RTO/RPO timing',
      'FinOps Showback reconciliation',
    ],
  },
];

const INTEGRATIONS: IntegrationRow[] = [
  {
    system: 'Active Directory / LDAP',
    category: 'security',
    protocol: 'LDAPS (636) / SAML 2.0 / OIDC',
    auth: 'Keycloak broker, mTLS, синхронизация групп для ACL RAG',
    owner: 'IAM / Инфраструктура',
    phase: 'Фаза 0',
    phaseVariant: 'neutral',
    notes: 'Источник истины для RBAC, отделов и пересчёта прав на документы при отзыве доступа.',
  },
  {
    system: 'SIEM (MaxPatrol / KUMA / Wazuh / Splunk)',
    category: 'security',
    protocol: 'Syslog TLS (6514) / CEF / JSON',
    auth: 'Client cert mTLS, однонаправленный экспорт, WORM-копия в MinIO',
    owner: 'SOC / ИБ',
    phase: 'Фаза 2',
    phaseVariant: 'warn',
    notes: 'Аудит запросов, срабатываний Guardrails, Web DLP, MCP OBO и административных действий K8s.',
  },
  {
    system: 'Корп. DLP (InfoWatch / Solar Dozor / SearchInform)',
    category: 'security',
    protocol: 'ICAP / REST webhook / Syslog',
    auth: 'Fail-Closed прокси, токенизированный сервис-аккаунт, без кэша ПДн',
    owner: 'ИБ / DPO',
    phase: 'Фаза 2–3',
    phaseVariant: 'accent',
    notes: 'Двойной контур: проверка исходящих веб-запросов SearXNG и блокировка утечек КТ/ПДн до egress.',
  },
  {
    system: 'SharePoint / Confluence / Jira',
    category: 'data',
    protocol: 'REST API / Webhooks / Graph API',
    auth: 'Read-only Service Principal, выгрузка ACL-матрицы каждого документа',
    owner: 'RAG & Data',
    phase: 'Фаза 1–2',
    phaseVariant: 'warn',
    notes: 'Инкрементальная индексация, учёт удалений/правок и разделение версий регламентов.',
  },
  {
    system: 'GitLab / GitHub Enterprise',
    category: 'data',
    protocol: 'HTTPS REST / Webhook / OIDC',
    auth: 'Scoped deploy tokens, OBO JWT для агентных MCP-инструментов',
    owner: 'DevOps / Platform',
    phase: 'Фаза 2–3',
    phaseVariant: 'accent',
    notes: 'Питает Continue.dev и Roo Code, а также запускает CI/CD Eval Gates и MR-проверки через HITL.',
  },
  {
    system: 'СПАРК / Контур.Фокус',
    category: 'data',
    protocol: 'HTTPS REST API (через DLP-шлюз)',
    auth: 'Секрет в OpenBao, OBO-авторизация, кэш с TTL и журналом обращений',
    owner: 'Финансы / Юристы',
    phase: 'Фаза 3',
    phaseVariant: 'accent',
    notes: 'Только целевые запросы по ИНН/ОГРН в рамках HITL-проверок контрагентов без массовой выгрузки.',
  },
  {
    system: 'Harbor Air-Gap Mirror',
    category: 'ops',
    protocol: 'OCI Registry HTTPS / Cosign',
    auth: 'Подписанные образы, скан CVE (Trivy), карантин Safetensors',
    owner: 'MLOps / DevSecOps',
    phase: 'Фаза 0',
    phaseVariant: 'neutral',
    notes: 'Единственный допустимый источник контейнеров, моделей и зависимостей в закрытом кластере.',
  },
  {
    system: 'ITSM / ChatOps (HITL)',
    category: 'ops',
    protocol: 'REST Webhook / Bot API (TLS)',
    auth: 'Подписанные callback-запросы, проверка роли согласующего в AD',
    owner: 'Эксплуатация / AI Product',
    phase: 'Фаза 3–4',
    phaseVariant: 'ok',
    notes: 'Подтверждение опасных действий агентов, маршрутизация инцидентов и SLA-уведомления on-call.',
  },
];

const INTEGRATION_TABS = [
  { id: 'all', label: 'Все системы', count: INTEGRATIONS.length },
  {
    id: 'security',
    label: 'ИБ и доступ',
    count: INTEGRATIONS.filter((i) => i.category === 'security').length,
  },
  {
    id: 'data',
    label: 'Данные и код',
    count: INTEGRATIONS.filter((i) => i.category === 'data').length,
  },
  {
    id: 'ops',
    label: 'Платформа и HITL',
    count: INTEGRATIONS.filter((i) => i.category === 'ops').length,
  },
];

const TEAM_ROLES: TeamRoleRow[] = [
  {
    role: 'AI / Platform Architect',
    fte: '0,5–1,0',
    phases: '0–4',
    focus: 'Архитектура, Exit Gates, SLA, выбор моделей и границ агентов',
  },
  {
    role: 'MLOps / K8s & GPU Engineer',
    fte: '1,5–2,0',
    phases: '0–4',
    focus: 'Кластер H100, GPU Operator, MIG, Kueue, Harbor, WORM и DR',
  },
  {
    role: 'Inference / LLM Engineer',
    fte: '1,0',
    phases: '1–4',
    focus: 'SGLang/vLLM, квантование, маршрутизация LiteLLM, LoRA/DPO',
  },
  {
    role: 'RAG & Data Engineer',
    fte: '1,0–1,5',
    phases: '1–4',
    focus: 'ETL/OCR 10+ ТБ, ACL-индексы, Golden Dataset и RAGAS',
  },
  {
    role: 'ИБ-архитектор / SecOps',
    fte: '1,0',
    phases: '0–4',
    focus: 'Zero-Trust, Web DLP, OpenBao, SIEM и Red-Teaming',
  },
  {
    role: 'DPO / Юрист (совм.)',
    fte: '0,5',
    phases: '0, 2, 4',
    focus: '152-ФЗ, КТ, согласование ЛНА и реестр рисков ИИ',
  },
  {
    role: 'AI Product / Champions Lead',
    fte: '0,5–1,0',
    phases: '1–4',
    focus: 'Пилотные группы, обучение, фидбек и FinOps Showback',
  },
];

const READINESS_ITEMS: ReadinessItem[] = [
  {
    id: 'dcgm',
    title: 'DCGM-стресс-тест и термопрофиль GPU',
    criterion: '24-часовой прогон на полной нагрузке без Xid, ECC-сбоев и троттлинга питания/NVLink.',
    verify: 'dcgmi diag -r 3',
  },
  {
    id: 'acl',
    title: 'ACL Red-Team: 0 утечек между отделами',
    criterion: 'Перекрёстные тесты от лица 15+ ролей AD/Keycloak не возвращают чужие чанки RAG.',
    verify: '0 / 300+ кросс-доменных утечек',
  },
  {
    id: 'webdlp',
    title: '100% блокировка тестового Web DLP',
    criterion: 'Все 5 слоёв Fail-Closed остановили синтетические маркеры КТ, ПДн и секретов перед SearXNG.',
    verify: '100% block rate (canary suite)',
  },
  {
    id: 'dr',
    title: 'DR-учения по RTO/RPO пройдены',
    criterion: 'Симуляция отказа GPU-узла, проверка автодеградации SLA и восстановления OpenBao/VectorDB.',
    verify: 'RTO/RPO в рамках SLA + отчёт',
  },
  {
    id: 'lna',
    title: 'Пакет ЛНА и 152-ФЗ / КТ подписаны',
    criterion: 'Утверждены регламент использования ИИ, перечень допустимых данных и матрица ответственности.',
    verify: 'Подписи ИБ, DPO и бизнеса',
  },
  {
    id: 'oncall',
    title: 'Мониторинг, SIEM и on-call активны',
    criterion: 'Настроены алерты Prometheus/Grafana/Langfuse, доставка в SIEM и регламент реакции 24/7.',
    verify: 'Тестовый инцидент закрыт по SLA',
  },
];

const BAR_STYLES: Record<PhaseSpec['barTone'], { active: string; idle: string; marker: string }> = {
  neutral: {
    active: 'border-border-strong bg-elevated text-primary',
    idle: 'border-border-hairline bg-canvas text-secondary hover:border-border-strong hover:bg-elevated',
    marker: 'bg-secondary',
  },
  accent: {
    active: 'border-accent bg-accent-soft text-primary',
    idle: 'border-accent/35 bg-accent-soft/45 text-secondary hover:border-accent/70 hover:bg-accent-soft/75',
    marker: 'bg-accent',
  },
  warn: {
    active: 'border-status-warn bg-status-warn/15 text-primary',
    idle: 'border-status-warn/35 bg-status-warn/10 text-secondary hover:border-status-warn/70',
    marker: 'bg-status-warn',
  },
  ok: {
    active: 'border-status-ok bg-status-ok/15 text-primary',
    idle: 'border-status-ok/35 bg-status-ok/10 text-secondary hover:border-status-ok/70',
    marker: 'bg-status-ok',
  },
};

export const IntegrationRoadmapSection: React.FC = () => {
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>(PHASES[0].id);
  const [integrationFilter, setIntegrationFilter] = useState<string>('all');
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});

  const activePhase = useMemo(
    () => PHASES.find((p) => p.id === selectedPhaseId) ?? PHASES[0],
    [selectedPhaseId]
  );

  const filteredIntegrations = useMemo(() => {
    if (integrationFilter === 'all') {
      return INTEGRATIONS;
    }
    return INTEGRATIONS.filter((row) => row.category === integrationFilter);
  }, [integrationFilter]);

  const completedChecks = useMemo(
    () => READINESS_ITEMS.reduce((acc, item) => acc + (checkedIds[item.id] ? 1 : 0), 0),
    [checkedIds]
  );

  const toggleReadiness = (id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const progressPct = Math.round((completedChecks / READINESS_ITEMS.length) * 100);

  return (
    <section id="roadmap" className="space-y-6">
      <SectionHeader
        code="07 / План интеграции"
        title="Дорожная карта внедрения, интеграции и команда"
        subtitle="Поэтапное развёртывание защищённого ИИ-кластера за 20–24 недели: от базовой пусконаладки bare-metal H100 и Zero-Trust сети до корпоративного RAG, агентов с Fail-Closed Web DLP и FinOps-масштабирования."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Срок внедрения"
          value="24 недели"
          delta="5 фаз с жёсткими Exit Gates"
          deltaTone="neutral"
        />
        <StatCard
          label="Ядро команды"
          value="6–8 FTE"
          delta="архитектура, MLOps, RAG, ИБ, DPO"
          deltaTone="neutral"
        />
        <StatCard
          label="Целевой SLA (1×6)"
          value="99,0–99,5%"
          delta="с автодеградацией и 4h NBD ЗИП"
          deltaTone="ok"
        />
        <StatCard
          label="Quality Gate RAG"
          value="≥ 0,85"
          delta="Faithfulness на Golden Dataset 300+"
          deltaTone="ok"
        />
      </div>

      {/* Interactive Gantt Timeline */}
      <Panel padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-hairline pb-4">
          <div>
            <h2 className="text-base font-medium text-primary">
              График фаз 0–4 (недели 1–24)
            </h2>
            <p className="mt-1 text-xs text-secondary">
              Нажмите на любую полосу фазы, чтобы открыть состав задач, критерии приёмки и команды проверки.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rotate-45 bg-accent" aria-hidden="true" />
              Exit Gate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-sm border border-border-strong bg-elevated" aria-hidden="true" />
              Неделя проекта
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[780px] space-y-2">
            {/* Week ruler */}
            <div className="grid grid-cols-[220px_1fr] items-center gap-3 pb-1">
              <div className="text-xs font-medium text-muted">Фаза и контур</div>
              <div
                className="grid gap-px"
                style={{ gridTemplateColumns: `repeat(${TOTAL_WEEKS}, minmax(0, 1fr))` }}
              >
                {WEEK_NUMBERS.map((week) => {
                  const isMajor = week === 1 || week % 4 === 0;
                  return (
                    <div
                      key={week}
                      className={`text-center font-mono text-[11px] tabular-nums ${
                        isMajor ? 'text-secondary' : 'text-muted/60'
                      }`}
                    >
                      {week}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Phase bars */}
            {PHASES.map((phase) => {
              const isActive = phase.id === activePhase.id;
              const style = BAR_STYLES[phase.barTone];
              const duration = phase.endWeek - phase.startWeek + 1;

              return (
                <button
                  key={phase.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setSelectedPhaseId(phase.id)}
                  className={`grid w-full grid-cols-[220px_1fr] items-center gap-3 rounded-control border px-2.5 py-2 text-left transition-colors duration-[120ms] ${
                    isActive
                      ? 'border-border-strong bg-elevated/80'
                      : 'border-transparent hover:border-border-hairline hover:bg-canvas/70'
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-medium text-primary tabular-nums">
                        {phase.code}
                      </span>
                      <span className="font-mono text-[11px] text-muted tabular-nums">
                        Нед. {phase.startWeek}–{phase.endWeek}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-xs text-secondary">
                      {phase.shortTitle}
                    </div>
                  </div>

                  <div className="relative h-9">
                    {/* Background week grid */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 grid"
                      style={{ gridTemplateColumns: `repeat(${TOTAL_WEEKS}, minmax(0, 1fr))` }}
                    >
                      {WEEK_NUMBERS.map((week) => (
                        <div
                          key={week}
                          className={`border-l ${
                            week % 4 === 1 ? 'border-border-strong/70' : 'border-border-hairline/70'
                          }`}
                        />
                      ))}
                    </div>

                    {/* Gantt bar */}
                    <div
                      className="relative grid h-full items-center"
                      style={{ gridTemplateColumns: `repeat(${TOTAL_WEEKS}, minmax(0, 1fr))` }}
                    >
                      <div
                        className="relative h-7 overflow-hidden rounded-[6px] bg-surface"
                        style={{
                          gridColumn: `${phase.startWeek} / ${phase.endWeek + 1}`,
                        }}
                      >
                        <div
                          className={`flex h-full w-full items-center justify-between rounded-[6px] border px-2.5 transition-colors duration-[120ms] ${
                            isActive ? style.active : style.idle
                          }`}
                        >
                          <span className="truncate font-mono text-[11px] font-medium tabular-nums">
                            {duration} нед.
                          </span>
                          <span
                            aria-hidden="true"
                            className={`ml-1.5 h-2 w-2 shrink-0 rotate-45 ${style.marker}`}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Phase Detail Breakdown */}
        <div className="rounded-panel border border-border-strong bg-canvas p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-hairline pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Tag variant={activePhase.barTone === 'ok' ? 'ok' : activePhase.barTone === 'warn' ? 'warn' : activePhase.barTone === 'accent' ? 'accent' : 'neutral'} dot>
                  {activePhase.code}
                </Tag>
                <span className="font-mono text-xs text-secondary tabular-nums">
                  Сроки: недели {activePhase.startWeek}–{activePhase.endWeek} ({activePhase.endWeek - activePhase.startWeek + 1} нед.)
                </span>
              </div>
              <h3 className="mt-2 text-base font-medium text-primary">{activePhase.title}</h3>
            </div>
            <Tag variant="neutral">{activePhase.scaleLabel}</Tag>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-medium text-primary">
                <Cpu size={16} strokeWidth={1.5} className="text-accent" />
                <span>Задачи и Deliverables</span>
              </div>
              <ul className="space-y-2">
                {activePhase.deliverables.map((item) => (
                  <li key={item} className="flex items-start gap-2 text-xs leading-relaxed text-secondary">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-border-strong"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-4">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-medium text-primary">
                <ShieldCheck size={16} strokeWidth={1.5} className="text-status-ok" />
                <span>Критерии приёмки (Exit Gate)</span>
              </div>
              <ul className="space-y-2">
                {activePhase.exitGates.map((gate) => (
                  <li key={gate} className="flex items-start gap-2 text-xs leading-relaxed text-secondary">
                    <CheckCircle2
                      size={16}
                      strokeWidth={1.5}
                      className="mt-0.5 shrink-0 text-status-ok"
                    />
                    <span>{gate}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-3">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-medium text-primary">
                <Terminal size={16} strokeWidth={1.5} className="text-secondary" />
                <span>Команды и метрики проверки</span>
              </div>
              <div className="space-y-2">
                {activePhase.checks.map((cmd) => (
                  <div
                    key={cmd}
                    className="rounded-control border border-border-hairline bg-surface px-2.5 py-2 font-mono text-[11px] text-primary tabular-nums"
                  >
                    {cmd}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <Callout tone="accent" title="Принцип жёстких Phase Gates">
          Переход на следующую фазу запрещён при невыполнении хотя бы одного Exit Gate по безопасности, качеству RAG или устойчивости GPU. Расширение аудитории происходит только после подтверждения результатов на контрольном наборе метрик.
        </Callout>
      </Panel>

      {/* Corporate Systems Integration Matrix */}
      <Panel padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-medium text-primary">
              Матрица интеграции корпоративных систем
            </h2>
            <p className="mt-1 text-xs text-secondary">
              Протоколы, схема аутентификации и распределение ответственности по всем внешним контурам предприятия.
            </p>
          </div>
          <SimpleTabs
            tabs={INTEGRATION_TABS}
            activeId={integrationFilter}
            onChange={setIntegrationFilter}
          />
        </div>

        <div className="overflow-x-auto rounded-control border border-border-hairline">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border-hairline bg-canvas text-muted">
                <th className="px-4 py-3 font-medium">Система</th>
                <th className="px-4 py-3 font-medium">Протокол / стандарт</th>
                <th className="px-4 py-3 font-medium">Аутентификация / ИБ</th>
                <th className="px-4 py-3 font-medium">Владелец</th>
                <th className="px-4 py-3 font-medium">Фаза</th>
                <th className="px-4 py-3 font-medium">Примечания</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {filteredIntegrations.map((row) => (
                <tr
                  key={row.system}
                  className="bg-surface transition-colors duration-[120ms] hover:bg-elevated/60"
                >
                  <td className="px-4 py-3 align-top font-medium text-primary">{row.system}</td>
                  <td className="px-4 py-3 align-top font-mono text-[11px] text-secondary tabular-nums">
                    {row.protocol}
                  </td>
                  <td className="px-4 py-3 align-top text-secondary">{row.auth}</td>
                  <td className="px-4 py-3 align-top whitespace-nowrap text-secondary">{row.owner}</td>
                  <td className="px-4 py-3 align-top whitespace-nowrap">
                    <Tag variant={row.phaseVariant}>{row.phase}</Tag>
                  </td>
                  <td className="px-4 py-3 align-top leading-relaxed text-secondary">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* 24h GPU Scheduling Diagram (Kueue Nightly Window) */}
      <Panel padding="lg" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Clock size={18} strokeWidth={1.5} className="text-accent" />
              <h2 className="text-base font-medium text-primary">
                Суточное планирование GPU (ночное окно Kueue 22:00–07:00)
              </h2>
            </div>
            <p className="mt-1 text-xs text-secondary">
              Днём весь кластер (GPU0–5) обслуживает интерактивные сессии. Ночью часть карт сохраняет критичный P0-инференс, а GPU0–1 и GPU3 автоматически отдаются пакетным очередям P1–P3.
            </p>
          </div>
          <Tag variant="accent" dot>
            Preemption: P3 → P2 → P1
          </Tag>
        </div>

        <div className="overflow-x-auto rounded-control border border-border-hairline bg-canvas p-4">
          <svg
            viewBox="0 0 960 304"
            className="h-auto w-full min-w-[700px]"
            role="img"
            aria-label="Диаграмма суточного планирования 6 GPU через Kueue с 07:00 до 07:00 следующего дня"
          >
            {/* Mode header bands (timeline starts at x=128, width=808 -> 33.666px/hour) */}
            <rect
              x="128"
              y="12"
              width="505"
              height="30"
              rx="6"
              fill="#1C2029"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="1"
            />
            <text
              x="380.5"
              y="31"
              textAnchor="middle"
              fill="#ECEFF4"
              fontSize="12"
              fontWeight="500"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Дневной режим · 07:00–22:00 (15 ч) · Интерактивный инференс 100% онлайн
            </text>

            <rect
              x="637"
              y="12"
              width="299"
              height="30"
              rx="6"
              fill="rgba(224,142,43,0.12)"
              stroke="rgba(224,142,43,0.45)"
              strokeWidth="1"
            />
            <text
              x="786.5"
              y="31"
              textAnchor="middle"
              fill="#E08E2B"
              fontSize="12"
              fontWeight="500"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Ночное окно Kueue · 22:00–07:00 (9 ч)
            </text>

            {/* Vertical grid lines (hours: 0, 3, 6, 9, 12, 15=22:00, 17=00:00, 20=03:00, 24=07:00) */}
            {[
              { h: 0, label: '07:00', major: true },
              { h: 3, label: '10:00', major: false },
              { h: 6, label: '13:00', major: false },
              { h: 9, label: '16:00', major: false },
              { h: 12, label: '19:00', major: false },
              { h: 15, label: '22:00', major: true },
              { h: 17.5, label: '00:30', major: false },
              { h: 20.5, label: '03:30', major: false },
              { h: 24, label: '07:00', major: true },
            ].map((tick) => {
              const x = 128 + tick.h * (808 / 24);
              return (
                <g key={`${tick.h}-${tick.label}`}>
                  <line
                    x1={x}
                    y1={48}
                    x2={x}
                    y2={252}
                    stroke={tick.major ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)'}
                    strokeWidth="1"
                    strokeDasharray={tick.major ? '4 4' : '2 4'}
                  />
                  <text
                    x={x}
                    y={272}
                    textAnchor={tick.h === 0 ? 'start' : tick.h === 24 ? 'end' : 'middle'}
                    fill={tick.major ? '#ECEFF4' : '#6E7787'}
                    fontSize="11"
                    fontFamily="IBM Plex Mono, ui-monospace, monospace"
                  >
                    {tick.label}
                  </text>
                </g>
              );
            })}

            {/* Row 1: GPU0-1 (Flex at night) */}
            <text
              x="12"
              y="81"
              fill="#ECEFF4"
              fontSize="12"
              fontWeight="500"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              GPU 0–1
            </text>
            <text
              x="12"
              y="97"
              fill="#6E7787"
              fontSize="11"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Flex-пул (2× H100)
            </text>
            <rect
              x="128"
              y="60"
              width="505"
              height="48"
              rx="6"
              fill="rgba(52,179,126,0.12)"
              stroke="rgba(52,179,126,0.45)"
              strokeWidth="1"
            />
            <text
              x="380.5"
              y="82"
              textAnchor="middle"
              fill="#ECEFF4"
              fontSize="12"
              fontWeight="500"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Интерактивный инференс онлайн
            </text>
            <text
              x="380.5"
              y="98"
              textAnchor="middle"
              fill="#A6B0C2"
              fontSize="11"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              Qwen3.5-122B / высокий параллелизм
            </text>

            {/* Night flex blocks on GPU0-1 */}
            <rect
              x="635"
              y="60"
              width="82"
              height="48"
              rx="6"
              fill="rgba(224,142,43,0.18)"
              stroke="rgba(224,142,43,0.65)"
              strokeWidth="1"
            />
            <text
              x="676"
              y="81"
              textAnchor="middle"
              fill="#ECEFF4"
              fontSize="11"
              fontWeight="500"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              P1: Evals
            </text>
            <text
              x="676"
              y="97"
              textAnchor="middle"
              fill="#E08E2B"
              fontSize="10"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              RAGAS
            </text>

            <rect
              x="720"
              y="60"
              width="98"
              height="48"
              rx="6"
              fill="rgba(217,155,38,0.14)"
              stroke="rgba(217,155,38,0.55)"
              strokeWidth="1"
            />
            <text
              x="769"
              y="81"
              textAnchor="middle"
              fill="#ECEFF4"
              fontSize="11"
              fontWeight="500"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              P2: OCR/VLM
            </text>
            <text
              x="769"
              y="97"
              textAnchor="middle"
              fill="#D99B26"
              fontSize="10"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Bulk backfill
            </text>

            <rect
              x="821"
              y="60"
              width="115"
              height="48"
              rx="6"
              fill="#1C2029"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
            />
            <text
              x="878.5"
              y="81"
              textAnchor="middle"
              fill="#ECEFF4"
              fontSize="11"
              fontWeight="500"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              P3: LoRA/DPO
            </text>
            <text
              x="878.5"
              y="97"
              textAnchor="middle"
              fill="#A6B0C2"
              fontSize="10"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Дообучение
            </text>

            {/* Row 2: GPU3 (Flex at night) */}
            <text
              x="12"
              y="141"
              fill="#ECEFF4"
              fontSize="12"
              fontWeight="500"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              GPU 3
            </text>
            <text
              x="12"
              y="157"
              fill="#6E7787"
              fontSize="11"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Flex-пул (1× H100)
            </text>
            <rect
              x="128"
              y="120"
              width="505"
              height="48"
              rx="6"
              fill="rgba(52,179,126,0.12)"
              stroke="rgba(52,179,126,0.45)"
              strokeWidth="1"
            />
            <text
              x="380.5"
              y="142"
              textAnchor="middle"
              fill="#ECEFF4"
              fontSize="12"
              fontWeight="500"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Интерактивный инференс / IDE-контур
            </text>
            <text
              x="380.5"
              y="158"
              textAnchor="middle"
              fill="#A6B0C2"
              fontSize="11"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              Qwen4-35B-A3B / агентные вызовы
            </text>

            <rect
              x="635"
              y="120"
              width="82"
              height="48"
              rx="6"
              fill="rgba(224,142,43,0.18)"
              stroke="rgba(224,142,43,0.65)"
              strokeWidth="1"
            />
            <text
              x="676"
              y="141"
              textAnchor="middle"
              fill="#ECEFF4"
              fontSize="11"
              fontWeight="500"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              P1: Evals
            </text>
            <text
              x="676"
              y="157"
              textAnchor="middle"
              fill="#E08E2B"
              fontSize="10"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              DeepEval
            </text>

            <rect
              x="720"
              y="120"
              width="98"
              height="48"
              rx="6"
              fill="rgba(217,155,38,0.14)"
              stroke="rgba(217,155,38,0.55)"
              strokeWidth="1"
            />
            <text
              x="769"
              y="141"
              textAnchor="middle"
              fill="#ECEFF4"
              fontSize="11"
              fontWeight="500"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              P2: OCR/VLM
            </text>
            <text
              x="769"
              y="157"
              textAnchor="middle"
              fill="#D99B26"
              fontSize="10"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Архивы 10+ ТБ
            </text>

            <rect
              x="821"
              y="120"
              width="115"
              height="48"
              rx="6"
              fill="#1C2029"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1"
            />
            <text
              x="878.5"
              y="141"
              textAnchor="middle"
              fill="#ECEFF4"
              fontSize="11"
              fontWeight="500"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              P3: LoRA/DPO
            </text>
            <text
              x="878.5"
              y="157"
              textAnchor="middle"
              fill="#A6B0C2"
              fontSize="10"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Checkpoint-safe
            </text>

            {/* Row 3: GPU2, GPU4-5 (P0 Critical 24/7) */}
            <text
              x="12"
              y="206"
              fill="#ECEFF4"
              fontSize="12"
              fontWeight="500"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              GPU 2, 4–5
            </text>
            <text
              x="12"
              y="222"
              fill="#6E7787"
              fontSize="11"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Always-on (3× H100)
            </text>
            <rect
              x="128"
              y="180"
              width="808"
              height="60"
              rx="6"
              fill="rgba(52,179,126,0.12)"
              stroke="rgba(52,179,126,0.5)"
              strokeWidth="1"
            />
            <line
              x1="635"
              y1="184"
              x2="635"
              y2="236"
              stroke="rgba(52,179,126,0.35)"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
            <text
              x="380.5"
              y="206"
              textAnchor="middle"
              fill="#ECEFF4"
              fontSize="12"
              fontWeight="500"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              P0 · Инференс, RAG, MIG-сервисы 100% онлайн
            </text>
            <text
              x="380.5"
              y="224"
              textAnchor="middle"
              fill="#A6B0C2"
              fontSize="11"
              fontFamily="IBM Plex Mono, ui-monospace, monospace"
            >
              Embeddings / Reranker / Guardrails / OCR-поток
            </text>

            <text
              x="785.5"
              y="206"
              textAnchor="middle"
              fill="#34B37E"
              fontSize="12"
              fontWeight="500"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              P0 остаётся онлайн 24/7
            </text>
            <text
              x="785.5"
              y="224"
              textAnchor="middle"
              fill="#A6B0C2"
              fontSize="11"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Дежурные сессии и SLA-чаты без простоев
            </text>

            {/* Caption */}
            <text
              x="128"
              y="296"
              fill="#6E7787"
              fontSize="11"
              fontFamily="Golos Text, system-ui, sans-serif"
            >
              Возврат GPU 0–1 и GPU 3 в дневной пул выполняется плавно до 06:55 с сохранением чекпойнтов обучения и незавершённых OCR-партий.
            </text>
          </svg>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-start gap-2 rounded-control border border-border-hairline bg-canvas px-3 py-2 text-xs">
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px] bg-status-ok" aria-hidden="true" />
            <div>
              <div className="font-mono font-medium text-primary">P0 · Critical</div>
              <div className="text-muted">Не вытесняется, GPU 2/4/5 круглосуточно</div>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-control border border-border-hairline bg-canvas px-3 py-2 text-xs">
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px] bg-accent" aria-hidden="true" />
            <div>
              <div className="font-mono font-medium text-primary">P1 · CI Evals</div>
              <div className="text-muted">RAGAS / DeepEval на Golden Dataset 300+</div>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-control border border-border-hairline bg-canvas px-3 py-2 text-xs">
            <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px] bg-status-warn" aria-hidden="true" />
            <div>
              <div className="font-mono font-medium text-primary">P2 · Bulk OCR/VLM</div>
              <div className="text-muted">Фоновая индексация и дооцифровка архивов</div>
            </div>
          </div>
          <div className="flex items-start gap-2 rounded-control border border-border-hairline bg-canvas px-3 py-2 text-xs">
            <span
              className="mt-1 h-2.5 w-2.5 shrink-0 rounded-[3px] border border-border-strong bg-elevated"
              aria-hidden="true"
            />
            <div>
              <div className="font-mono font-medium text-primary">P3 · LoRA / DPO</div>
              <div className="text-muted">Первым ставится на паузу при росте P0</div>
            </div>
          </div>
        </div>
      </Panel>

      {/* Team Roles & Production Go-Live Checklist */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <Panel padding="lg" className="space-y-4 xl:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Users size={18} strokeWidth={1.5} className="text-accent" />
                <h2 className="text-base font-medium text-primary">
                  Роли команды и загрузка (FTE)
                </h2>
              </div>
              <p className="mt-1 text-xs text-secondary">
                Компактное ядро эксплуатации и внедрения без раздувания штата.
              </p>
            </div>
            <Tag variant="neutral">Итого: 6,0–8,0 FTE</Tag>
          </div>

          <div className="overflow-x-auto rounded-control border border-border-hairline">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline bg-canvas text-muted">
                  <th className="px-3.5 py-2.5 font-medium">Роль</th>
                  <th className="px-3.5 py-2.5 font-medium">FTE</th>
                  <th className="px-3.5 py-2.5 font-medium">Фазы</th>
                  <th className="px-3.5 py-2.5 font-medium">Зона ответственности</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {TEAM_ROLES.map((item) => (
                  <tr
                    key={item.role}
                    className="bg-surface transition-colors duration-[120ms] hover:bg-elevated/60"
                  >
                    <td className="px-3.5 py-2.5 font-medium text-primary">{item.role}</td>
                    <td className="px-3.5 py-2.5 font-mono text-primary tabular-nums whitespace-nowrap">
                      {item.fte}
                    </td>
                    <td className="px-3.5 py-2.5 font-mono text-secondary tabular-nums whitespace-nowrap">
                      {item.phases}
                    </td>
                    <td className="px-3.5 py-2.5 text-secondary">{item.focus}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border-strong bg-canvas">
                  <td className="px-3.5 py-2.5 font-medium text-primary">Итого ядро команды</td>
                  <td className="px-3.5 py-2.5 font-mono font-medium text-accent tabular-nums">
                    6,0–8,0
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-muted tabular-nums">0–4</td>
                  <td className="px-3.5 py-2.5 text-secondary">
                    После Go-Live переходит в режим сопровождения и on-call 24/7.
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </Panel>

        <Panel padding="lg" className="space-y-4 xl:col-span-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck size={18} strokeWidth={1.5} className="text-status-ok" />
                <h2 className="text-base font-medium text-primary">
                  Чек-лист готовности к Go-Live
                </h2>
              </div>
              <p className="mt-1 text-xs text-secondary">
                Обязательные 6 проверок перед открытием контура на всю компанию.
              </p>
            </div>
            <span className="shrink-0 font-mono text-xs font-medium text-primary tabular-nums">
              {completedChecks} / {READINESS_ITEMS.length}
            </span>
          </div>

          <div
            className="h-1.5 w-full overflow-hidden rounded-full bg-canvas"
            aria-label={`Выполнено проверок: ${completedChecks} из ${READINESS_ITEMS.length}`}
          >
            <div
              className="h-full bg-status-ok transition-[width] duration-[220ms] ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <ul className="space-y-2.5">
            {READINESS_ITEMS.map((item) => {
              const checked = Boolean(checkedIds[item.id]);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={checked}
                    onClick={() => toggleReadiness(item.id)}
                    className={`flex w-full items-start gap-2.5 rounded-control border p-3 text-left transition-colors duration-[120ms] ${
                      checked
                        ? 'border-status-ok/40 bg-status-ok/10'
                        : 'border-border-hairline bg-canvas hover:border-border-strong'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare
                        size={16}
                        strokeWidth={1.5}
                        className="mt-0.5 shrink-0 text-status-ok"
                      />
                    ) : (
                      <Square
                        size={16}
                        strokeWidth={1.5}
                        className="mt-0.5 shrink-0 text-muted"
                      />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-medium text-primary">
                        {item.title}
                      </span>
                      <span className="mt-0.5 block text-[11px] leading-relaxed text-secondary">
                        {item.criterion}
                      </span>
                      <span className="mt-1 inline-block font-mono text-[11px] text-muted tabular-nums">
                        {item.verify}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </section>
  );
};
