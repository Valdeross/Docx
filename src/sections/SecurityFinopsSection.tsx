import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Cpu,
  Database,
  Eye,
  FileCheck,
  Filter,
  Gauge,
  KeyRound,
  Lock,
  Network,
  RotateCcw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UserCheck,
  Wallet,
} from 'lucide-react';
import {
  Callout,
  Panel,
  SectionHeader,
  SimpleTabs,
  StatCard,
  Tag,
  type TagVariant,
} from '../components/ui';

interface AccessTierRow {
  tier: string;
  name: string;
  adGroup: string;
  models: string[];
  tools: string;
  queue: string;
  queueVariant: TagVariant;
  limits: string;
}

const ACCESS_TIERS: AccessTierRow[] = [
  {
    tier: 'Tier 0',
    name: 'Standard',
    adGroup: 'AI-Users-Standard',
    models: ['Qwen4-35B-A3B'],
    tools: 'Web UI, RAG по ACL. Без IDE API и оркестратора; Web Search выкл. или allowlist',
    queue: 'normal (shared)',
    queueVariant: 'neutral',
    limits: '20 RPM · 40K TPM · 2 conc · 16K ctx',
  },
  {
    tier: 'Tier 1',
    name: 'Developers',
    adGroup: 'AI-Users-Dev',
    models: ['Qwen4-35B-A3B', 'Glimmer-1.5-30B', 'Qwen3.5-9B FIM'],
    tools: 'Web UI, IDE Virtual API Keys (Continue/Cline), Sandbox Exec',
    queue: 'normal-high (FIM pool)',
    queueVariant: 'accent',
    limits: '60 RPM · 150K TPM · 4 conc · 32K ctx',
  },
  {
    tier: 'Tier 2',
    name: 'Analysts / Power',
    adGroup: 'AI-Users-Power',
    models: ['Qwen4-35B-A3B', 'Glimmer-1.5-30B', 'Qwen3.5-122B-A10B'],
    tools: 'Нормативный RAG, субагенты, Web Search через DLP-контур',
    queue: 'normal (heavy quota)',
    queueVariant: 'neutral',
    limits: '30 RPM · 100K TPM · 3 conc · 64K ctx',
  },
  {
    tier: 'Tier 3',
    name: 'VIP / Exec',
    adGroup: 'AI-Users-VIP',
    models: ['Qwen4-35B-A3B', 'Glimmer-1.5-30B', 'Qwen3.5-122B-A10B', 'Qwen3.5-9B FIM'],
    tools: 'Все разрешённые инструменты, приоритетные очереди GPU',
    queue: 'high (preemption)',
    queueVariant: 'ok',
    limits: '60 RPM · 200K TPM · 5 conc · 128K ctx',
  },
  {
    tier: 'Tier 4',
    name: 'Service / CI-CD',
    adGroup: 'AI-SVC-*',
    models: ['Allowlist на сервис'],
    tools: 'Только API (mTLS + Vault / Client Credentials), без Web UI',
    queue: 'low / batch',
    queueVariant: 'warn',
    limits: 'По контракту сервиса (без вытеснения)',
  },
];

interface DlpLayer {
  id: string;
  code: string;
  shortTitle: string;
  subtitle: string;
  fullTitle: string;
  latency: string;
  engine: string;
  x: number;
  accentVariant: TagVariant;
  threats: string[];
  actions: Array<{ label: string; variant: TagVariant }>;
  actionNote: string;
  failureBehavior: string;
}

const DLP_LAYERS: DlpLayer[] = [
  {
    id: 'l0',
    code: 'L0',
    shortTitle: 'Taint Gate',
    subtitle: 'session_taint',
    fullTitle: 'L0 · Session Taint & Shape Gate',
    latency: '< 1 мс',
    engine: 'AI / Tool Gateway + OPA (ext_authz)',
    x: 17,
    accentVariant: 'danger',
    threats: [
      'Активная сессия с меткой confidential / kt после обращения к закрытому RAG',
      'Попытка передачи произвольных URL или query-параметров от модели (fetch_url)',
      'Превышение лимита длины поискового запроса (> 200 символов) для эксфильтрации',
    ],
    actions: [
      { label: 'Hard Block + SIEM', variant: 'danger' },
      { label: 'Route to СПАРК/Контур.Фокус', variant: 'accent' },
    ],
    actionNote:
      'При session_taint = HIGH инструмент web_search жёстко блокируется до старта новой чистой сессии.',
    failureBehavior:
      'Fail-Closed HTTP 503: при недоступности состояния сессии или OPA вызов внешнего поиска отклонён без fallback.',
  },
  {
    id: 'l1',
    code: 'L1',
    shortTitle: 'Regex / Sums',
    subtitle: 'ИНН / Gitleaks',
    fullTitle: 'L1 · Детерминированный движок и пре-нормализатор',
    latency: '< 5 мс',
    engine: 'Regex + Checksums, Gitleaks/TruffleHog, Aho-Corasick (Read-Only Redis)',
    x: 175,
    accentVariant: 'warn',
    threats: [
      'ПДн и реквизиты: ИНН (10/12), СНИЛС, ОГРН/ОГРНИП, КПП, БИК/счёт, паспорт РФ, карты (Luhn)',
      'Секреты и код: API-ключи, JWT, приватные ключи, RFC1918 IP, *.corp.local, пути ФС',
      'Корпоративный словарь: кодовые имена проектов, контрагенты, номера договоров (ERP/CRM)',
      'Обфускация: Base64, Hex, URL-encoding, homoglyphs и разбивка символов пробелами',
    ],
    actions: [
      { label: 'Hard Block + SIEM', variant: 'danger' },
      { label: 'Route to СПАРК/Контур.Фокус', variant: 'accent' },
    ],
    actionNote:
      'Обнаружение намеренной обфускации классифицируется как инсайдерский индикатор и немедленно уходит в SOC.',
    failureBehavior:
      'Fail-Closed HTTP 503: при недоступности Redis-словаря Aho-Corasick или сбое парсера запрос не покидает контур.',
  },
  {
    id: 'l2',
    code: 'L2',
    shortTitle: 'Presidio + NER',
    subtitle: 'Natasha / NER',
    fullTitle: 'L2 · Microsoft Presidio и русскоязычный NER',
    latency: '20–50 мс',
    engine: 'Microsoft Presidio + Natasha / Slovnet / ruBERT-NER (ONNX на CPU Xeon Gold)',
    x: 333,
    accentVariant: 'warn',
    threats: [
      'ФИО, должности и контактные данные в падежах русской морфологии',
      'Наименования юрлиц и клиентов вне статических словарей',
      'Суммы сделок, адреса, локации и комбинации квази-идентификаторов',
    ],
    actions: [
      { label: 'Auto-Sanitize', variant: 'warn' },
      { label: 'Hard Block + SIEM', variant: 'danger' },
    ],
    actionNote:
      'Единичное упоминание юрлица или ФИО без КТ обезличивается через Presidio Anonymizer с уведомлением пользователя.',
    failureBehavior:
      'Fail-Closed HTTP 503: при таймауте ONNX-воркера или ошибке Presidio Analyzer возвращается отказ политики безопасности.',
  },
  {
    id: 'l3',
    code: 'L3',
    shortTitle: 'Semantic SLM',
    subtitle: 'SLM 3B–8B',
    fullTitle: 'L3 · Семантический DLP-классификатор',
    latency: '80–150 мс',
    engine: 'Локальная SLM (3B–8B, политики КТ и коммерческой тайны)',
    x: 491,
    accentVariant: 'accent',
    threats: [
      'Контекстная коммерческая тайна без явных реквизитов (маржа, условия тендеров, планы M&A)',
      'Описание внутренних архитектурных уязвимостей и сбоев биллинга',
      'Косвенное раскрытие стратегии или результатов неопубликованной отчётности',
    ],
    actions: [
      { label: 'Auto-Sanitize', variant: 'warn' },
      { label: 'Hard Block + SIEM', variant: 'danger' },
      { label: 'HITL Approval', variant: 'accent' },
    ],
    actionNote:
      'Спорные запросы Tier 2/3 можно направить на ручное подтверждение без раскрытия правил детекции в UI.',
    failureBehavior:
      'Fail-Closed HTTP 503: при OOM, перегрузке очереди или таймауте SLM-судьи внешний поиск временно отключается.',
  },
  {
    id: 'l4',
    code: 'L4',
    shortTitle: 'Policy Engine',
    subtitle: 'Verdict / HITL',
    fullTitle: 'L4 · Движок решений и маршрутизации исключений',
    latency: '< 5 мс',
    engine: 'OPA Policy Bundle + ITSM/ChatOps Workflow (TTL 15 мин)',
    x: 649,
    accentVariant: 'ok',
    threats: [
      'Агрегация вердиктов L0–L3, проверка clearance_level и тира пользователя',
      'Проверка подписи одноразового токена HITL (TTL 15 мин) при исключениях',
      'Перехват запросов на проверку контрагентов для увода во внутренние API',
    ],
    actions: [
      { label: 'Auto-Sanitize', variant: 'warn' },
      { label: 'Hard Block + SIEM', variant: 'danger' },
      { label: 'HITL Approval', variant: 'accent' },
      { label: 'Route to СПАРК/Контур.Фокус', variant: 'ok' },
    ],
    actionNote:
      'Чистые запросы идут в L5, средний риск — через автообезличивание, высокий — в Hard Block и зашифрованный Audit Vault.',
    failureBehavior:
      'Fail-Closed HTTP 503: при рассинхронизации bundle политик или ошибке Audit Vault принимается запрещающий вердикт.',
  },
  {
    id: 'l5',
    code: 'L5',
    shortTitle: 'Egress ICAP',
    subtitle: 'Squid → SearXNG',
    fullTitle: 'L5 · Outbound Egress DMZ Proxy и штатная DLP',
    latency: '15–40 мс',
    engine: 'Squid / Envoy DMZ + ICAP (InfoWatch / Solar Dozor / SearchInform) → SearXNG',
    x: 807,
    accentVariant: 'ok',
    threats: [
      'Контроль defence-in-depth перед фактическим выходом трафика во внешний интернет',
      'Проверка заголовков, целевых доменов allowlist и остаточных скрытых полей',
      'Неизменяемая запись события в SIEM: user_id, sanitized_query, dlp_verdict, target_domain',
    ],
    actions: [
      { label: 'Hard Block + SIEM', variant: 'danger' },
      { label: 'Auto-Sanitize', variant: 'warn' },
    ],
    actionNote:
      'Прямой egress мимо DMZ-прокси запрещён межсетевым экраном. Исходный raw_query хранится только в Audit Vault для ИБ.',
    failureBehavior:
      'Fail-Closed HTTP 503: при обрыве связи с ICAP-сервером корпоративной DLP исходящее соединение немедленно разрывается.',
  },
];

interface RateCardRow {
  alias: string;
  model: string;
  multiplier: string;
  role: string;
  tierNote: string;
}

const RATE_CARD: RateCardRow[] = [
  {
    alias: 'corp-code-fim',
    model: 'Qwen3.5-9B',
    multiplier: '0.5×',
    role: 'Автодополнение в IDE (FIM), минимальный TTFT',
    tierNote: 'Tier 1, 3, 4',
  },
  {
    alias: 'corp-fast / chat',
    model: 'Qwen4-35B-A3B',
    multiplier: '1.0×',
    role: 'Базовый корпоративный чат, RAG, быстрые субагенты',
    tierNote: 'Все тиры',
  },
  {
    alias: 'corp-agent-code',
    model: 'Muse-Glimmer-1.5-30B (+ DFlash-2)',
    multiplier: '1.5×',
    role: 'Автономные IDE/CLI-агенты, рефакторинг, терминал и автоматизация',
    tierNote: 'Tier 1–3',
  },
  {
    alias: 'corp-orchestrator',
    model: 'Qwen3.5-122B-A10B',
    multiplier: '5–6×',
    role: 'Планирование, reasoning, оркестрация субагентов',
    tierNote: 'Tier 2–3',
  },
];

const AGENT_CAPABILITIES = [
  {
    agent: 'rag-agent',
    allowed: 'kb_search, doc_read (в пределах OBO SIDs)',
    denied: 'Внешний egress, web_search, запись',
  },
  {
    agent: 'code-agent',
    allowed: 'sandbox_exec, git_read (в пределах OBO)',
    denied: 'web_search, git_push без HITL',
  },
  {
    agent: 'web-research-agent',
    allowed: 'scoped_web_search (через L0–L5 DLP)',
    denied: 'Прямой доступ к RAG с меткой confidential / kt и внутренним БД',
  },
];

const REPORTING_TABS = [
  { id: 'showback', label: 'Showback', count: 'M1–6' },
  { id: 'chargeback', label: 'Chargeback', count: 'M7+' },
];

export const SecurityFinopsSection: React.FC = () => {
  const [selectedLayerId, setSelectedLayerId] = useState<string>('l0');
  const [reportingPhase, setReportingPhase] = useState<string>('showback');

  const selectedLayer = DLP_LAYERS.find((layer) => layer.id === selectedLayerId) ?? DLP_LAYERS[0];

  const handleLayerKeyDown = (event: React.KeyboardEvent<SVGGElement>, id: string) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      setSelectedLayerId(id);
    }
  };

  return (
    <section id="security-finops" className="space-y-10">
      <SectionHeader
        code="04 / Безопасность, DLP и FinOps"
        title="RBAC/ABAC, изоляция агентов, антифрод Web DLP и квоты"
        subtitle="Zero-Trust идентификация с автоматическим offboarding, границы наименьших привилегий для оркестратора и субагентов, 5-уровневый fail-closed конвейер предотвращения утечек при внешнем поиске и внутренняя юнит-экономика кластера 6×H100."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Синхронизация offboarding"
          value="≤ 5 мин"
          delta="AD LDAPS → отзыв токенов и ключей"
          deltaTone="ok"
        />
        <StatCard
          label="Бюджет задержки Web DLP"
          value="105–205 мс"
          delta="L0–L4 до egress DMZ (ICAP +15–40 мс)"
          deltaTone="neutral"
        />
        <StatCard
          label="Поведение при сбое DLP"
          value="HTTP 503"
          delta="Строгий Fail-Closed, нулевой обход"
          deltaTone="danger"
        />
        <StatCard
          label="Circuit Breaker агентов"
          value="10 шагов"
          delta="50K output-токенов · 180 с на задачу"
          deltaTone="warn"
        />
      </div>

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Shield className="text-accent" size={18} strokeWidth={1.5} />
            <h2 className="text-lg font-medium tracking-tight text-primary">
              Контроль доступа и изоляция вычислительных очередей
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Tag variant="neutral">Keycloak HA</Tag>
            <Tag variant="neutral">AD LDAPS 5m sync</Tag>
            <Tag variant="accent">Envoy + OPA ABAC</Tag>
            <Tag variant="neutral">LiteLLM Proxy</Tag>
          </div>
        </div>

        <Panel padding="sm">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] md:items-center">
            <div className="rounded-control border border-border-hairline bg-canvas p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-primary">
                <Database size={16} strokeWidth={1.5} className="text-secondary" />
                <span>Active Directory</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-muted">
                LDAPS sync · SCIM · SIDs
              </div>
            </div>

            <div className="hidden justify-center md:flex">
              <ArrowRight size={16} strokeWidth={1.5} className="text-muted" />
            </div>

            <div className="rounded-control border border-border-hairline bg-canvas p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-primary">
                <KeyRound size={16} strokeWidth={1.5} className="text-secondary" />
                <span>Keycloak IdP</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-muted">
                OIDC+PKCE · SAML2 · TTL 5–15м
              </div>
            </div>

            <div className="hidden justify-center md:flex">
              <ArrowRight size={16} strokeWidth={1.5} className="text-muted" />
            </div>

            <div className="rounded-control border border-border-strong bg-elevated p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-primary">
                <ShieldCheck size={16} strokeWidth={1.5} className="text-accent" />
                <span>Envoy + OPA</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-muted">
                mTLS · JWT · ABAC ext_authz
              </div>
            </div>

            <div className="hidden justify-center md:flex">
              <ArrowRight size={16} strokeWidth={1.5} className="text-muted" />
            </div>

            <div className="rounded-control border border-border-hairline bg-canvas p-3">
              <div className="flex items-center gap-2 text-xs font-medium text-primary">
                <Network size={16} strokeWidth={1.5} className="text-secondary" />
                <span>LiteLLM Proxy</span>
              </div>
              <div className="mt-1 font-mono text-[11px] text-muted">
                Virtual Keys · WFQ · Бюджеты
              </div>
            </div>
          </div>
        </Panel>

        <Panel padding="sm" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline text-muted">
                  <th className="px-3 py-2.5 font-medium">Тир и группа AD</th>
                  <th className="px-3 py-2.5 font-medium">Разрешённые модели</th>
                  <th className="px-3 py-2.5 font-medium">Инструменты и каналы</th>
                  <th className="px-3 py-2.5 font-medium">Очередь GPU (WFQ)</th>
                  <th className="px-3 py-2.5 font-medium">Стартовые лимиты</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {ACCESS_TIERS.map((row) => (
                  <tr key={row.tier} className="transition-colors duration-[120ms] hover:bg-elevated/50">
                    <td className="px-3 py-3 align-top">
                      <div className="font-medium text-primary">
                        {row.tier} · {row.name}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-muted">{row.adGroup}</div>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <div className="flex flex-wrap gap-1.5">
                        {row.models.map((model) => (
                          <span
                            key={model}
                            className="inline-flex rounded-[6px] border border-border-hairline bg-canvas px-2 py-0.5 font-mono text-[11px] text-secondary"
                          >
                            {model}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="max-w-[260px] px-3 py-3 align-top leading-relaxed text-secondary">
                      {row.tools}
                    </td>
                    <td className="px-3 py-3 align-top">
                      <Tag variant={row.queueVariant} dot>
                        {row.queue}
                      </Tag>
                    </td>
                    <td className="px-3 py-3 align-top font-mono text-[11px] text-primary tabular-nums">
                      {row.limits}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border-hairline px-3 pt-3 text-[11px] text-muted">
            <span>
              <span className="font-medium text-secondary">No Direct LLM Access:</span> NetworkPolicy
              разрешает трафик к vLLM/SGLang только от LiteLLM Proxy.
            </span>
            <span>
              <span className="font-medium text-secondary">Virtual API Keys:</span> TTL 30–90 дн.,
              автоматическая деактивация при блокировке учётной записи в AD.
            </span>
            <span>
              <span className="font-medium text-secondary">Graceful Fallback:</span> заголовок{' '}
              <code className="font-mono text-secondary">X-AI-Fallback: true</code> при перегрузке
              heavy-модели.
            </span>
          </div>
        </Panel>
      </div>

      <div className="space-y-5">
        <div className="flex items-center gap-2.5">
          <Lock className="text-accent" size={18} strokeWidth={1.5} />
          <h2 className="text-lg font-medium tracking-tight text-primary">
            Границы прав моделей и субагентов (Least Privilege)
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <Panel padding="md" className="flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <UserCheck size={16} strokeWidth={1.5} className="text-accent" />
                <h3 className="text-sm font-medium text-primary">On-Behalf-Of (OBO JWT)</h3>
              </div>
              <Tag variant="accent">RFC 8693</Tag>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-secondary">
              Полный запрет god-mode сервисных аккаунтов. Коннекторы и MCP-серверы никогда не
              обращаются к источникам от имени суперадминистратора.
            </p>
            <ul className="mt-4 space-y-2 border-t border-border-hairline pt-3 text-xs text-secondary">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                <span>
                  Обмен пользовательского OIDC JWT на короткоживущий OBO-токен (TTL{' '}
                  <span className="font-mono text-primary tabular-nums">60–120 с</span>).
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                <span>
                  Суженные <code className="font-mono text-primary">aud</code> и{' '}
                  <code className="font-mono text-primary">scope</code> под конкретный шаг агента.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                <span>
                  Передача AD SIDs в RAG pre-filter: недоступные документы не попадают в контекст.
                </span>
              </li>
            </ul>
          </Panel>

          <Panel padding="md" className="flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <FileCheck size={16} strokeWidth={1.5} className="text-accent" />
                <h3 className="text-sm font-medium text-primary">HITL Approval Gates</h3>
              </div>
              <Tag variant="warn">Class A / B / C</Tag>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-secondary">
              Инструменты разделены по уровню риска на уровне MCP Gateway. Мутирующие операции
              всегда требуют явного подтверждения человека.
            </p>
            <div className="mt-4 space-y-2.5 border-t border-border-hairline pt-3 text-xs">
              <div className="rounded-control border border-border-hairline bg-canvas px-2.5 py-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-primary">Class A · Read-Only</span>
                  <span className="font-mono text-[11px] text-status-ok">auto</span>
                </div>
                <div className="mt-0.5 text-[11px] text-muted">
                  Автоисполнение в рамках OBO-прав
                </div>
              </div>
              <div className="rounded-control border border-border-hairline bg-canvas px-2.5 py-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-primary">Class B · Sensitive / Web</span>
                  <span className="font-mono text-[11px] text-status-warn">dlp + audit</span>
                </div>
                <div className="mt-0.5 text-[11px] text-muted">
                  Конвейер L0–L5, квоты и журналирование
                </div>
              </div>
              <div className="rounded-control border border-border-hairline bg-canvas px-2.5 py-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-primary">Class C · Write / Mutating</span>
                  <span className="font-mono text-[11px] text-status-danger">hitl gate</span>
                </div>
                <div className="mt-0.5 text-[11px] text-muted">
                  Jira, Git, Email, DB: checkpoint LangGraph,{' '}
                  <span className="font-mono text-secondary">SHA-256(tool+args)</span>, одноразовый
                  токен TTL 5 мин
                </div>
              </div>
            </div>
          </Panel>

          <Panel padding="md" className="flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <Terminal size={16} strokeWidth={1.5} className="text-accent" />
                <h3 className="text-sm font-medium text-primary">Sandboxed Execution</h3>
              </div>
              <Tag variant="ok">KVM Isolation</Tag>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-secondary">
              Код и анализ данных выполняются в аппаратно изолированных микро-ВМ{' '}
              <span className="text-primary">Kata Containers / Firecracker</span> на Xeon Gold.
              Обычный <code className="font-mono text-primary">runc</code> запрещён (fallback:{' '}
              <code className="font-mono text-primary">gVisor</code>).
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-border-hairline pt-3 font-mono text-[11px] tabular-nums">
              <div className="rounded-control border border-border-hairline bg-canvas p-2">
                <div className="text-muted">Файловая система</div>
                <div className="mt-0.5 text-primary">readOnlyRoot</div>
              </div>
              <div className="rounded-control border border-border-hairline bg-canvas p-2">
                <div className="text-muted">Сеть</div>
                <div className="mt-0.5 text-primary">--network=none</div>
              </div>
              <div className="rounded-control border border-border-hairline bg-canvas p-2">
                <div className="text-muted">Эфемерный /workspace</div>
                <div className="mt-0.5 text-primary">1–2 ГБ (tmpfs)</div>
              </div>
              <div className="rounded-control border border-border-hairline bg-canvas p-2">
                <div className="text-muted">Compute (cgroups v2)</div>
                <div className="mt-0.5 text-primary">2–4 vCPU · 2–4 ГБ</div>
              </div>
              <div className="rounded-control border border-border-hairline bg-canvas p-2">
                <div className="text-muted">Таймаут шага</div>
                <div className="mt-0.5 text-primary">30–60 с</div>
              </div>
              <div className="rounded-control border border-border-hairline bg-canvas p-2">
                <div className="text-muted">Ограничения</div>
                <div className="mt-0.5 text-primary">pids 128 · drop ALL</div>
              </div>
            </div>
          </Panel>
        </div>

        <Panel padding="sm">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-medium text-primary">
              Capability Manifest субагентов (разрыв «Lethal Trifecta»)
            </div>
            <span className="font-mono text-[11px] text-muted">
              Защита от сочетания «секреты + недоверенный ввод + внешний egress»
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
            {AGENT_CAPABILITIES.map((cap) => (
              <div
                key={cap.agent}
                className="rounded-control border border-border-hairline bg-canvas p-3 text-xs"
              >
                <div className="font-mono font-medium text-accent">{cap.agent}</div>
                <div className="mt-1.5 text-secondary">
                  <span className="text-status-ok">Разрешено:</span> {cap.allowed}
                </div>
                <div className="mt-1 text-secondary">
                  <span className="text-status-danger">Запрещено:</span> {cap.denied}
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="text-accent" size={18} strokeWidth={1.5} />
            <h2 className="text-lg font-medium tracking-tight text-primary">
              5-уровневый Fail-Closed конвейер Web Search DLP
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Tag variant="warn">Auto-Sanitize</Tag>
            <Tag variant="danger">Hard Block + SIEM</Tag>
            <Tag variant="accent">HITL Approval</Tag>
            <Tag variant="danger" dot>
              Fail-Closed 503
            </Tag>
          </div>
        </div>

        <Panel padding="md">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Filter size={16} strokeWidth={1.5} className="text-accent" />
              Нажмите на любой слой схемы, чтобы просмотреть движок, угрозы и поведение при сбое
            </span>
            <span className="font-mono text-[11px] text-secondary tabular-nums">
              Выбран: {selectedLayer.code} · {selectedLayer.latency}
            </span>
          </div>

          <div className="overflow-x-auto pb-2">
            <svg
              viewBox="0 0 960 220"
              className="h-auto w-full min-w-[780px] select-none"
              role="group"
              aria-label="Схема 5-уровневого конвейера Web Search DLP"
            >
              <defs>
                <marker
                  id="dlp-arrow-main"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--border-strong)" />
                </marker>
                <marker
                  id="dlp-arrow-danger"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="var(--status-danger)" />
                </marker>
              </defs>

              <text
                x="17"
                y="22"
                fill="var(--text-muted)"
                fontSize="11"
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
              >
                Вход: query ≤ 200 символов (User / Orchestrator)
              </text>
              <text
                x="943"
                y="22"
                textAnchor="end"
                fill="var(--status-ok)"
                fontSize="11"
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
              >
                Выход: Scoped Web Search (SearXNG)
              </text>

              {DLP_LAYERS.slice(0, -1).map((layer) => {
                const startX = layer.x + 136;
                const endX = layer.x + 156;
                return (
                  <line
                    key={`conn-${layer.id}`}
                    x1={startX}
                    y1={86}
                    x2={endX}
                    y2={86}
                    stroke="var(--border-strong)"
                    strokeWidth={1.5}
                    markerEnd="url(#dlp-arrow-main)"
                  />
                );
              })}

              <line
                x1={85}
                y1={164}
                x2={875}
                y2={164}
                stroke="var(--status-danger)"
                strokeOpacity={0.55}
                strokeWidth={1.2}
                strokeDasharray="4 4"
              />

              {DLP_LAYERS.map((layer) => {
                const isActive = layer.id === selectedLayerId;
                const centerX = layer.x + 68;
                const badgeColor =
                  layer.accentVariant === 'danger'
                    ? 'var(--status-danger)'
                    : layer.accentVariant === 'warn'
                      ? 'var(--status-warn)'
                      : layer.accentVariant === 'ok'
                        ? 'var(--status-ok)'
                        : 'var(--accent)';

                return (
                  <g
                    key={layer.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isActive}
                    aria-label={`${layer.code}: ${layer.shortTitle}, бюджет задержки ${layer.latency}`}
                    onClick={() => setSelectedLayerId(layer.id)}
                    onKeyDown={(e) => handleLayerKeyDown(e, layer.id)}
                    className="cursor-pointer focus:outline-none"
                  >
                    <line
                      x1={centerX}
                      y1={134}
                      x2={centerX}
                      y2={160}
                      stroke="var(--status-danger)"
                      strokeOpacity={isActive ? 0.95 : 0.4}
                      strokeWidth={isActive ? 1.5 : 1}
                      strokeDasharray="3 3"
                      markerEnd="url(#dlp-arrow-danger)"
                    />

                    <rect
                      x={layer.x}
                      y={38}
                      width={136}
                      height={96}
                      rx={10}
                      fill={isActive ? 'var(--bg-elevated)' : 'var(--bg-canvas)'}
                      stroke={isActive ? 'var(--accent)' : 'var(--border-hairline)'}
                      strokeWidth={isActive ? 1.75 : 1}
                    />

                    <rect
                      x={layer.x + 12}
                      y={38}
                      width={112}
                      height={2}
                      rx={1}
                      fill={isActive ? 'var(--accent)' : badgeColor}
                      fillOpacity={isActive ? 1 : 0.45}
                    />

                    <text
                      x={layer.x + 12}
                      y={59}
                      fill={isActive ? 'var(--accent)' : badgeColor}
                      fontSize="11"
                      fontWeight={600}
                      fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                    >
                      {layer.code}
                    </text>

                    <text
                      x={layer.x + 124}
                      y={59}
                      textAnchor="end"
                      fill="var(--text-muted)"
                      fontSize="10"
                      fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                    >
                      {layer.latency}
                    </text>

                    <line
                      x1={layer.x + 12}
                      y1={69}
                      x2={layer.x + 124}
                      y2={69}
                      stroke="var(--border-hairline)"
                      strokeWidth={1}
                    />

                    <text
                      x={centerX}
                      y={93}
                      textAnchor="middle"
                      fill="var(--text-primary)"
                      fontSize="12"
                      fontWeight={500}
                      fontFamily='"Golos Text", system-ui, sans-serif'
                    >
                      {layer.shortTitle}
                    </text>

                    <text
                      x={centerX}
                      y={114}
                      textAnchor="middle"
                      fill="var(--text-secondary)"
                      fontSize="10"
                      fontFamily='"IBM Plex Mono", ui-monospace, monospace'
                    >
                      {layer.subtitle}
                    </text>
                  </g>
                );
              })}

              <rect
                x={208}
                y={176}
                width={544}
                height={30}
                rx={8}
                fill="rgba(224, 90, 90, 0.1)"
                stroke="rgba(224, 90, 90, 0.35)"
                strokeWidth={1}
              />
              <text
                x={480}
                y={195}
                textAnchor="middle"
                fill="var(--status-danger)"
                fontSize="11"
                fontWeight={500}
                fontFamily='"IBM Plex Mono", ui-monospace, monospace'
              >
                Сбой или таймаут любого слоя L0–L5 → Fail-Closed HTTP 503 + SIEM Alert
              </text>
            </svg>
          </div>

          <div className="mt-4 rounded-control border border-border-hairline bg-canvas p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-hairline pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Tag variant={selectedLayer.accentVariant} dot>
                    {selectedLayer.code}
                  </Tag>
                  <h3 className="text-sm font-medium text-primary">{selectedLayer.fullTitle}</h3>
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-secondary">
                  <Cpu size={16} strokeWidth={1.5} className="shrink-0 text-muted" />
                  <span>{selectedLayer.engine}</span>
                </div>
              </div>

              <div className="rounded-control border border-border-hairline bg-surface px-3 py-2 text-right">
                <div className="text-[11px] text-muted">Бюджет задержки</div>
                <div className="mt-0.5 font-mono text-sm font-medium text-primary tabular-nums">
                  {selectedLayer.latency}
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div>
                <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-primary">
                  <Eye size={16} strokeWidth={1.5} className="text-accent" />
                  <span>Выявляемые угрозы и паттерны</span>
                </div>
                <ul className="space-y-2 text-xs leading-relaxed text-secondary">
                  {selectedLayer.threats.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <span
                        className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-primary">
                    <Activity size={16} strokeWidth={1.5} className="text-accent" />
                    <span>Действия и политика реагирования</span>
                  </div>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {selectedLayer.actions.map((action) => (
                      <Tag key={action.label} variant={action.variant}>
                        {action.label}
                      </Tag>
                    ))}
                  </div>
                  <p className="text-xs leading-relaxed text-secondary">
                    {selectedLayer.actionNote}
                  </p>
                </div>

                <div className="rounded-control border border-status-danger/30 bg-status-danger/10 p-3">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-status-danger">
                    <AlertTriangle size={16} strokeWidth={1.5} />
                    <span>Поведение при отказе (Fail-Closed 503)</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-secondary">
                    {selectedLayer.failureBehavior}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Panel>

        <Callout
          tone="danger"
          title="Fail-Closed принцип и Session Taint Tracking"
        >
          При отказе или таймауте Presidio, NER, SLM-классификатора либо ICAP-DLP инструмент{' '}
          <code className="font-mono text-primary">web_search</code> немедленно возвращает{' '}
          <code className="font-mono text-primary">503 Temporarily Disabled by Security Policy</code>{' '}
          — трафик никогда не проходит в обход проверок. Если в контекст сессии попал хотя бы один
          фрагмент из RAG с меткой <code className="font-mono text-primary">confidential</code> или{' '}
          <code className="font-mono text-primary">kt</code>, выставляется неотменяемый флаг{' '}
          <code className="font-mono text-primary">session_taint = HIGH</code>, который
          перманентно блокирует <code className="font-mono text-primary">web_search</code> до
          создания новой чистой сессии. Попытки обфускации (Base64, Hex, URL-encoding, homoglyphs)
          завершаются немедленным Hard Block и алертом в SIEM.
        </Callout>
      </div>

      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Wallet className="text-accent" size={18} strokeWidth={1.5} />
            <h2 className="text-lg font-medium tracking-tight text-primary">
              On-Prem FinOps и управление квотами GPU
            </h2>
          </div>
          <Tag variant="neutral">LiteLLM + PostgreSQL / ClickHouse + DCGM</Tag>
        </div>

        <Panel padding="md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-primary">
              Формула стоимости 1 GPU-часа (TCO on-prem)
            </h3>
            <span className="text-xs text-muted">Ежеквартальная сверка с DCGM GPU-seconds</span>
          </div>
          <div className="mt-3 overflow-x-auto rounded-control border border-border-hairline bg-canvas px-4 py-3.5">
            <code className="whitespace-nowrap font-mono text-sm text-primary tabular-nums">
              Cost_GPU-hr = (CapEx / 36 мес + OpEx (~7 кВт × PUE 1.4 + ЦОД + ФОТ)) / (6 × 730 ч × 0.65)
            </code>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
            <div className="rounded-control border border-border-hairline bg-canvas px-3 py-2">
              <div className="text-[11px] text-muted">Амортизация CapEx</div>
              <div className="mt-0.5 font-mono text-primary tabular-nums">36 мес</div>
            </div>
            <div className="rounded-control border border-border-hairline bg-canvas px-3 py-2">
              <div className="text-[11px] text-muted">Энергопотребление</div>
              <div className="mt-0.5 font-mono text-primary tabular-nums">~7 кВт × PUE 1.4</div>
            </div>
            <div className="rounded-control border border-border-hairline bg-canvas px-3 py-2">
              <div className="text-[11px] text-muted">Пул GPU</div>
              <div className="mt-0.5 font-mono text-primary tabular-nums">6 × 730 ч/мес</div>
            </div>
            <div className="rounded-control border border-border-hairline bg-canvas px-3 py-2">
              <div className="text-[11px] text-muted">Целевая утилизация</div>
              <div className="mt-0.5 font-mono text-primary tabular-nums">65% (0.65)</div>
            </div>
          </div>
        </Panel>

        <Panel padding="sm" className="overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-3 pt-2">
            <h3 className="text-sm font-medium text-primary">Virtual Rate Card (коэффициенты)</h3>
            <span className="font-mono text-[11px] text-muted">База: 1.0× = corp-fast / chat</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline text-muted">
                  <th className="px-3 py-2.5 font-medium">Виртуальная модель</th>
                  <th className="px-3 py-2.5 font-medium">Вес / модель</th>
                  <th className="px-3 py-2.5 font-medium">Коэффициент</th>
                  <th className="px-3 py-2.5 font-medium">Назначение</th>
                  <th className="px-3 py-2.5 font-medium">Доступ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {RATE_CARD.map((row) => (
                  <tr key={row.alias} className="transition-colors duration-[120ms] hover:bg-elevated/50">
                    <td className="px-3 py-3 font-mono font-medium text-primary">{row.alias}</td>
                    <td className="px-3 py-3 font-mono text-secondary">{row.model}</td>
                    <td className="px-3 py-3 font-mono text-accent tabular-nums">
                      {row.multiplier}
                    </td>
                    <td className="px-3 py-3 text-secondary">{row.role}</td>
                    <td className="px-3 py-3 font-mono text-[11px] text-muted">{row.tierNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2.5 border-t border-border-hairline px-3 pb-1 pt-3 sm:grid-cols-3">
            <div className="flex items-center justify-between rounded-control border border-border-hairline bg-canvas px-3 py-2 text-xs">
              <span className="text-secondary">Long Context (&gt; 32K)</span>
              <span className="font-mono font-medium text-status-warn tabular-nums">+50%</span>
            </div>
            <div className="flex items-center justify-between rounded-control border border-border-hairline bg-canvas px-3 py-2 text-xs">
              <span className="text-secondary">Output vs Input</span>
              <span className="font-mono font-medium text-primary tabular-nums">3–5×</span>
            </div>
            <div className="flex items-center justify-between rounded-control border border-border-hairline bg-canvas px-3 py-2 text-xs">
              <span className="text-secondary">Cached tokens</span>
              <span className="font-mono font-medium text-status-ok tabular-nums">-70%</span>
            </div>
          </div>
        </Panel>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel padding="md">
            <div className="flex items-center gap-2">
              <Gauge size={16} strokeWidth={1.5} className="text-accent" />
              <h3 className="text-sm font-medium text-primary">
                Иерархия бюджетов и Graceful Downgrade
              </h3>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-control border border-border-hairline bg-canvas px-3 py-2.5 font-mono text-xs text-primary">
              <span>Org</span>
              <ArrowRight size={16} strokeWidth={1.5} className="text-muted" />
              <span>Dept</span>
              <ArrowRight size={16} strokeWidth={1.5} className="text-muted" />
              <span>Team</span>
              <ArrowRight size={16} strokeWidth={1.5} className="text-muted" />
              <span>User / Key</span>
            </div>
            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-3 rounded-control border border-border-hairline bg-canvas p-3">
                <div>
                  <div className="font-medium text-status-warn">80% · Soft Limit Alert</div>
                  <div className="mt-0.5 text-secondary">
                    Уведомление пользователю и руководителю в UI и мессенджере без прерывания работы.
                  </div>
                </div>
                <Tag variant="warn" className="shrink-0">
                  80%
                </Tag>
              </div>
              <div className="flex items-start justify-between gap-3 rounded-control border border-border-hairline bg-canvas p-3">
                <div>
                  <div className="font-medium text-accent">100% · Graceful Downgrade</div>
                  <div className="mt-0.5 text-secondary">
                    Отключается оркестратор <span className="font-mono text-primary">122B</span> и
                    субагенты; сохраняется доступ к <span className="font-mono text-primary">corp-fast</span>.
                  </div>
                </div>
                <Tag variant="accent" className="shrink-0">
                  100%
                </Tag>
              </div>
              <div className="flex items-start justify-between gap-3 rounded-control border border-border-hairline bg-canvas p-3">
                <div>
                  <div className="font-medium text-status-danger">120% · Аварийная остановка</div>
                  <div className="mt-0.5 text-secondary">
                    Полная блокировка до пересмотра квоты (для CI/CD-ботов остановка сразу на 100%).
                  </div>
                </div>
                <Tag variant="danger" className="shrink-0">
                  120%
                </Tag>
              </div>
            </div>
          </Panel>

          <Panel padding="md" className="flex flex-col justify-between gap-5">
            <div>
              <div className="flex items-center gap-2">
                <RotateCcw size={16} strokeWidth={1.5} className="text-accent" />
                <h3 className="text-sm font-medium text-primary">
                  Agent Loop Circuit Breaker и WFQ
                </h3>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-secondary">
                Аппаратная защита от зациклившихся субагентов и «noisy neighbors» при пиковой
                загрузке 6×H100.
              </p>
              <div className="mt-3 grid grid-cols-3 gap-2 font-mono tabular-nums">
                <div className="rounded-control border border-border-hairline bg-canvas p-3">
                  <div className="text-[11px] text-muted">Макс. шагов</div>
                  <div className="mt-1 text-lg font-medium text-primary">10</div>
                </div>
                <div className="rounded-control border border-border-hairline bg-canvas p-3">
                  <div className="text-[11px] text-muted">Output-токены</div>
                  <div className="mt-1 text-lg font-medium text-primary">50K</div>
                </div>
                <div className="rounded-control border border-border-hairline bg-canvas p-3">
                  <div className="text-[11px] text-muted">Таймаут</div>
                  <div className="mt-1 text-lg font-medium text-primary">180 с</div>
                </div>
              </div>
            </div>

            <div className="border-t border-border-hairline pt-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-primary">
                  Эволюция финансовой отчётности
                </span>
                <SimpleTabs
                  tabs={REPORTING_TABS}
                  activeId={reportingPhase}
                  onChange={setReportingPhase}
                />
              </div>
              {reportingPhase === 'showback' ? (
                <p className="rounded-control border border-border-hairline bg-canvas p-3 text-xs leading-relaxed text-secondary">
                  <span className="font-medium text-primary">Этап 1 (месяцы 1–6) — Showback:</span>{' '}
                  ежемесячные отчёты в Grafana/Superset по департаментам: токены, виртуальная
                  стоимость, экономия от кэширования и сравнение с эквивалентом внешних API для
                  подтверждения ROI кластера.
                </p>
              ) : (
                <p className="rounded-control border border-border-hairline bg-canvas p-3 text-xs leading-relaxed text-secondary">
                  <span className="font-medium text-primary">Этап 2 (месяц 7+) — Chargeback:</span>{' '}
                  перераспределение квот и приоритетных слотов по фактическому бизнес-эффекту,
                  динамический WFQ throttling (при &gt; 20% активных слотов в ненулевой очереди) и
                  обоснование докупки GPU при пиковой загрузке &gt; 75%.
                </p>
              )}
            </div>
          </Panel>
        </div>
      </div>
    </section>
  );
};
