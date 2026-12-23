import React, { useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Database,
  FileSearch,
  Filter,
  Globe,
  HardDrive,
  Layers,
  Lock,
  Network,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  Callout,
  Panel,
  SectionHeader,
  SimpleTabs,
  StatCard,
  Tag,
} from '../components/ui';
import type { SimpleTabItem, TagVariant } from '../components/ui';

interface StorageBreakdownRow {
  source: string;
  rawSize: string;
  rawShare: number;
  barClass: string;
  pipeline: string;
  cleanText: string;
  ratio: string;
}

const STORAGE_ROWS: StorageBreakdownRow[] = [
  {
    source: 'Бинарники и CAD (DWG, ZIP, видео)',
    rawSize: '4,50 ТБ',
    rawShare: 37.5,
    barClass: 'bg-elevated border-r border-border-strong',
    pipeline: 'Не индексируются; только метаданные и путь',
    cleanText: '~0 ГБ',
    ratio: '—',
  },
  {
    source: 'Office-документы и текстовые PDF',
    rawSize: '3,00 ТБ',
    rawShare: 25.0,
    barClass: 'bg-accent/70 border-r border-canvas',
    pipeline: 'Docling, сохранение таблиц в Markdown',
    cleanText: '~210 ГБ',
    ratio: '15:1',
  },
  {
    source: 'Сканы PDF и TIFF',
    rawSize: '2,40 ТБ',
    rawShare: 20.0,
    barClass: 'bg-accent/45 border-r border-canvas',
    pipeline: 'PaddleOCR-VL + Docling (пакетно ночью)',
    cleanText: '~80 ГБ',
    ratio: '33:1',
  },
  {
    source: 'Confluence, SharePoint, Jira',
    rawSize: '1,00 ТБ',
    rawShare: 8.33,
    barClass: 'bg-status-ok/65 border-r border-canvas',
    pipeline: 'REST API, очистка HTML и вложений',
    cleanText: '~110 ГБ',
    ratio: '9:1',
  },
  {
    source: 'Git-репозитории (только HEAD)',
    rawSize: '0,85 ТБ',
    rawShare: 7.08,
    barClass: 'bg-status-warn/65 border-r border-canvas',
    pipeline: 'Без истории коммитов и артефактов сборки',
    cleanText: '~60 ГБ',
    ratio: '14:1',
  },
  {
    source: 'Реестры БД (выгрузки)',
    rawSize: '0,25 ТБ',
    rawShare: 2.09,
    barClass: 'bg-muted/70',
    pipeline: 'Сериализация карточек и нормализация',
    cleanText: '~20 ГБ',
    ratio: '13:1',
  },
];

interface LatencyBudgetItem {
  stage: string;
  ms: number;
  widthPct: number;
  barClass: string;
  detail: string;
}

const LATENCY_BUDGET: LatencyBudgetItem[] = [
  {
    stage: 'Router + OBO/SID',
    ms: 25,
    widthPct: 3.3,
    barClass: 'bg-muted',
    detail: 'Классификация запроса и разворот AD-групп',
  },
  {
    stage: 'Гибридный поиск + ACL',
    ms: 190,
    widthPct: 25.3,
    barClass: 'bg-accent',
    detail: 'Параллельно Qdrant BQ + BM25 + Visual RAG',
  },
  {
    stage: 'RRF Fusion',
    ms: 15,
    widthPct: 2.0,
    barClass: 'bg-status-ok',
    detail: 'Слияние рангов без межкластерных задержек',
  },
  {
    stage: 'Cross-Encoder Rerank',
    ms: 380,
    widthPct: 50.7,
    barClass: 'bg-status-warn',
    detail: 'Top-50 в Top-8 (bge-reranker-v2-m3 / VL)',
  },
  {
    stage: 'Сборка + Taint',
    ms: 60,
    widthPct: 8.0,
    barClass: 'bg-secondary/70',
    detail: 'Ссылки [D1] и перенос classification',
  },
  {
    stage: 'Запас до SLA',
    ms: 80,
    widthPct: 10.7,
    barClass: 'bg-elevated',
    detail: 'Буфер под всплески нагрузки',
  },
];

interface ConnectorRow {
  name: string;
  protocol: string;
  sync: string;
  aclSource: string;
  filter: string;
}

const CONNECTOR_ROWS: ConnectorRow[] = [
  {
    name: 'SharePoint',
    protocol: 'REST API / Change Log',
    sync: 'Инкремент 15 мин',
    aclSource: 'ACL библиотеки и файла -> AD SID',
    filter: 'Office, PDF; исключение черновиков > 2 лет',
  },
  {
    name: 'Confluence',
    protocol: 'REST API (spaces/pages)',
    sync: 'Инкремент 15 мин',
    aclSource: 'Space/Page restrictions -> AD-группы',
    filter: 'Только актуальные страницы без HTML-мусора',
  },
  {
    name: 'Jira',
    protocol: 'REST API (issues/comments)',
    sync: 'Инкремент 10 мин',
    aclSource: 'Project/Issue Security Level -> SID',
    filter: 'Ключевые поля, описание, решения, вложения PDF',
  },
  {
    name: 'Git (только HEAD)',
    protocol: 'Read-only clone / webhook',
    sync: 'По push / раз в час',
    aclSource: 'Права репозитория / проекта Git',
    filter: 'Исходный код, docs, IaC; без .git history и build/',
  },
  {
    name: 'SMB / NFS',
    protocol: 'Файловый краулер (RO)',
    sync: 'Ночной скан + delta mtime',
    aclSource: 'NTFS ACL / POSIX UID-GID маппинг',
    filter: 'Пропуск DWG, ZIP, EXE, видеофайлов',
  },
  {
    name: 'Реестры БД',
    protocol: 'Read-replica SQL / CDC',
    sync: 'Батч 1 раз в час',
    aclSource: 'Ролевые представления и row-level ACL',
    filter: 'Только справочные и договорные карточки',
  },
  {
    name: 'S3 / NAS',
    protocol: 'S3 ListObjects / event queue',
    sync: 'События + суточная сверка',
    aclSource: 'Bucket policy + metadata tags',
    filter: 'Архивные сканы и выгрузки для ночного OCR',
  },
];

interface MetadataField {
  field: string;
  values: string;
  role: string;
  variant: TagVariant;
}

const METADATA_FIELDS: MetadataField[] = [
  {
    field: 'status',
    values: 'active | obsolete | draft',
    role: 'По умолчанию в поиске только active; черновики и архив исключены из основного индекса выдачи.',
    variant: 'ok',
  },
  {
    field: 'effective_date',
    values: 'YYYY-MM-DD',
    role: 'Дата вступления нормы в силу. Используется для приоритезации свежей редакции в RRF и ответе.',
    variant: 'neutral',
  },
  {
    field: 'doc_version',
    values: 'v3.2 (semver / номер)',
    role: 'Явный индекс редакции; связывает цепочку заменённых документов между собой.',
    variant: 'neutral',
  },
  {
    field: 'allowed_sids',
    values: 'S-1-5-21-...',
    role: 'Обязательный pre-filter в Qdrant и OpenSearch по развёрнутому списку AD-групп из OBO JWT.',
    variant: 'accent',
  },
  {
    field: 'deny_sids',
    values: 'S-1-5-21-...',
    role: 'Явные запреты (deny overrides allow). Приоритетно отсекают доступ независимо от членства в группах.',
    variant: 'danger',
  },
];

interface WebPolicyRow {
  mode: string;
  badgeVariant: TagVariant;
  badgeText: string;
  roles: string;
  domains: string;
  ssrfControls: string;
  defaultState: string;
}

const WEB_POLICIES: WebPolicyRow[] = [
  {
    mode: 'Strict Allowlist',
    badgeVariant: 'ok',
    badgeText: 'По умолчанию',
    roles: 'Все пользователи и стандартные агенты',
    domains: 'consultant.ru, garant.ru, pravo.gov.ru, cbr.ru, официальная документация, cve.mitre.org',
    ssrfControls: 'Жёсткий белый список FQDN на Squid/Envoy egress; прямые IP и прочие домены отклоняются',
    defaultState: 'Активен для всех',
  },
  {
    mode: 'Filtered Open',
    badgeVariant: 'warn',
    badgeText: 'Ограниченный',
    roles: 'Только привилегированные роли (аудит, ИБ, R&D)',
    domains: 'Открытый веб минус denylist (соцсети, pastebin, файлообменники, рисковые TLD)',
    ssrfControls: 'Проверка IP после DNS-резолвинга и на каждом HTTP-редиректе; блок RFC 1918, loopback, link-local, metadata',
    defaultState: 'По заявке + аудит',
  },
];

const ETL_TABS: SimpleTabItem[] = [
  { id: 'connectors', label: 'Коннекторы', count: 7 },
  { id: 'parsing', label: 'Парсинг и OCR', count: '3 слоя' },
  { id: 'lifecycle', label: 'Версионность и ACL', count: '5 полей' },
];

export const RagSearchSection: React.FC = () => {
  const [activeEtlTab, setActiveEtlTab] = useState<string>('connectors');

  return (
    <section className="space-y-8" aria-label="RAG и поиск по корпоративным данным">
      <SectionHeader
        code="03 / RAG и поиск по 10+ ТБ"
        title="Гибридный поиск, ETL и ограниченный веб-поиск"
        subtitle="Архитектура укладки 12 ТБ сырого корпоративного корпуса в 4,0 ТБ индексов на локальных NVMe с обязательным AD ACL pre-filtering, переранжированием и изолированным контуром веб-поиска при p95 < 750 мс."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Сырой корпус"
          value="12 ТБ"
          delta="остаётся на NAS/S3 и в источниках"
          deltaTone="neutral"
        />
        <StatCard
          label="Чистый текст после дедупл."
          value="350 ГБ"
          delta="~200 млн чанков · 30% дублей убрано"
          deltaTone="ok"
        />
        <StatCard
          label="Индексы на NVMe"
          value="4,0 ТБ"
          delta="Qdrant 1,6 + OpenSearch 0,9 + ETL 1,5"
          deltaTone="neutral"
        />
        <StatCard
          label="Латентность p95"
          value="< 750 мс"
          delta="p50 ~220–350 мс с reranking"
          deltaTone="ok"
        />
      </div>

      {/* Storage & Compression Math */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-medium text-primary">
            <HardDrive size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
            <span>Математика сжатия и раскладка 12 ТБ корпуса</span>
          </h2>
          <Tag variant="neutral">Исходники не дублируются на NVMe</Tag>
        </div>

        <Panel padding="md" className="space-y-5">
          {/* Proportional stacked bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-secondary">
              <span>Структура сырого корпуса (12,00 ТБ)</span>
              <span className="font-mono text-muted tabular-nums">480 ГБ текста → 350 ГБ после дедупликации</span>
            </div>
            <div
              className="flex h-3 w-full overflow-hidden rounded-control border border-border-hairline bg-canvas"
              role="img"
              aria-label="Доли источников в 12 ТБ: бинарники и CAD 37,5%, Office и PDF 25%, сканы 20%, вики и трекер 8,3%, Git 7,1%, реестры БД 2,1%"
            >
              {STORAGE_ROWS.map((row) => (
                <div
                  key={row.source}
                  className={row.barClass}
                  style={{ width: `${row.rawShare}%` }}
                  title={`${row.source}: ${row.rawSize} (${row.rawShare.toFixed(1)}%)`}
                />
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-hairline text-xs text-muted">
                  <th className="pb-2.5 pr-4 font-medium">Категория источника</th>
                  <th className="pb-2.5 pr-4 text-right font-medium">Сырой объём</th>
                  <th className="pb-2.5 pr-4 text-right font-medium">Доля</th>
                  <th className="pb-2.5 pr-4 font-medium">Обработка в ETL</th>
                  <th className="pb-2.5 pr-4 text-right font-medium">Чистый текст</th>
                  <th className="pb-2.5 text-right font-medium">Сжатие</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {STORAGE_ROWS.map((row) => (
                  <tr key={row.source} className="text-secondary">
                    <td className="py-2.5 pr-4 text-primary">{row.source}</td>
                    <td className="py-2.5 pr-4 text-right font-mono text-xs text-primary tabular-nums">
                      {row.rawSize}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono text-xs text-muted tabular-nums">
                      {row.rawShare.toFixed(1).replace('.', ',')}%
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-secondary">{row.pipeline}</td>
                    <td className="py-2.5 pr-4 text-right font-mono text-xs text-primary tabular-nums">
                      {row.cleanText}
                    </td>
                    <td className="py-2.5 text-right font-mono text-xs text-muted tabular-nums">
                      {row.ratio}
                    </td>
                  </tr>
                ))}
                <tr className="bg-canvas/60 text-primary">
                  <td className="py-2.5 pl-2 pr-4 text-xs font-medium">Итого до дедупликации</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs font-medium tabular-nums">
                    12,00 ТБ
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs text-muted tabular-nums">
                    100,0%
                  </td>
                  <td className="py-2.5 pr-4 text-xs text-secondary">
                    Сырой извлечённый текст и разметка таблиц
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs font-medium tabular-nums">
                    ~480 ГБ
                  </td>
                  <td className="py-2.5 pr-2 text-right font-mono text-xs text-muted tabular-nums">
                    25:1
                  </td>
                </tr>
                <tr className="bg-accent-soft/50 text-primary">
                  <td className="py-2.5 pl-2 pr-4 text-xs font-medium">После 3-уровневой дедупликации</td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs text-muted tabular-nums">
                    —
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs text-status-ok tabular-nums">
                    −27…30%
                  </td>
                  <td className="py-2.5 pr-4 text-xs text-secondary">
                    SHA-256 + MinHash/SimHash + near-dup · ~200 млн чанков
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono text-xs font-medium text-accent tabular-nums">
                    ~350 ГБ
                  </td>
                  <td className="py-2.5 pr-2 text-right font-mono text-xs text-accent tabular-nums">
                    34:1
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </Panel>

        {/* Naive vs Reconciled Memory Math */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Panel padding="md" className="border-status-danger/25">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <XCircle size={18} strokeWidth={1.5} className="text-status-danger" aria-hidden="true" />
                <h3 className="text-sm font-medium text-primary">Наивный подход: FP32 HNSW в RAM</h3>
              </div>
              <Tag variant="danger">Не влезает в RAM</Tag>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-medium text-status-danger tabular-nums">
                ~1 ТБ RAM
              </span>
              <span className="text-xs text-muted">только под плотные векторы</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-secondary">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-status-danger" aria-hidden="true" />
                <span>200 млн × 1024 dim × 4 байта = ~819 ГБ сырых векторов плюс оверхед графа HNSW и метаданных.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-status-danger" aria-hidden="true" />
                <span>Нет разделения «горячего» квантованного поиска и хранения точных векторов на NVMe.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-status-danger" aria-hidden="true" />
                <span>Высок риск OOM во время перестроения сегментов и параллельного инкрементального ETL.</span>
              </li>
            </ul>
          </Panel>

          <Panel padding="md" className="border-status-ok/25">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 size={18} strokeWidth={1.5} className="text-status-ok" aria-hidden="true" />
                <h3 className="text-sm font-medium text-primary">
                  Согласованный: BQ 1-bit + FP16 memmap + BM25
                </h3>
              </div>
              <Tag variant="ok">~25,6 ГБ RAM</Tag>
            </div>
            <div className="mt-4 flex items-baseline gap-2">
              <span className="font-mono text-2xl font-medium text-status-ok tabular-nums">
                25,6 ГБ RAM
              </span>
              <span className="text-xs text-muted">для 200 млн векторов · Recall@10 &gt; 95–97%</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-secondary">
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-status-ok" aria-hidden="true" />
                <span>1-bit Binary Quantization (128 Б на вектор) держит весь грубый индекс в оперативной памяти.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-status-ok" aria-hidden="true" />
                <span>Исходные FP16-векторы читаются через <span className="font-mono text-primary">memmap</span> с NVMe при <span className="font-mono text-primary">oversampling 3–4x</span>, восстанавливая точность.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-status-ok" aria-hidden="true" />
                <span>Бюджет 4,0 ТБ NVMe: Qdrant <span className="font-mono text-primary">1,6 ТБ</span> + OpenSearch BM25 <span className="font-mono text-primary">0,9 ТБ</span> + staging/ETL/кэш <span className="font-mono text-primary">1,5 ТБ</span>.</span>
              </li>
            </ul>
          </Panel>
        </div>
      </div>

      {/* Hybrid Retrieval + ACL Pre-Filtering SVG Pipeline */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-medium text-primary">
            <Filter size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
            <span>Конвейер гибридного поиска и ACL pre-filtering</span>
          </h2>
          <Tag variant="accent" dot>
            ACL проверяется до скоринга
          </Tag>
        </div>

        <Panel padding="md" className="space-y-5">
          <div className="overflow-x-auto">
            <svg
              viewBox="0 0 960 280"
              className="block h-auto w-full min-w-[820px]"
              role="img"
              aria-label="Диаграмма гибридного поиска: Запрос с OBO JWT проходит через Query Router, параллельно попадает в Qdrant, OpenSearch BM25 и Visual RAG с обязательным AD SID pre-filter, объединяется через RRF Fusion, переранжируется Cross-Encoder и формирует контекст с метками D1 и classification для Session Taint Tracking."
            >
              <defs>
                <marker
                  id="rag-arrow-muted"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#6E7787" />
                </marker>
                <marker
                  id="rag-arrow-accent"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#E08E2B" />
                </marker>
                <marker
                  id="rag-arrow-ok"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="6"
                  markerHeight="6"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#34B37E" />
                </marker>
              </defs>

              {/* Background subtle canvas frame */}
              <rect
                x="1"
                y="1"
                width="958"
                height="278"
                rx="10"
                fill="#0E1014"
                stroke="rgba(255,255,255,0.08)"
              />

              {/* Mandatory ACL Pre-filter Boundary */}
              <rect
                x="314"
                y="14"
                width="242"
                height="252"
                rx="10"
                fill="rgba(224,142,43,0.05)"
                stroke="#E08E2B"
                strokeWidth="1.25"
                strokeDasharray="5 4"
              />
              {/* ACL Header Badge */}
              <rect
                x="328"
                y="24"
                width="214"
                height="24"
                rx="6"
                fill="rgba(224,142,43,0.14)"
                stroke="rgba(224,142,43,0.45)"
              />
              <text
                x="435"
                y="40"
                textAnchor="middle"
                fill="#E08E2B"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="10.5"
                fontWeight="500"
              >
                AD SID / allowed_sids pre-filter
              </text>

              {/* ACL Footer Chip */}
              <rect
                x="336"
                y="238"
                width="198"
                height="20"
                rx="5"
                fill="#15181F"
                stroke="rgba(255,255,255,0.10)"
              />
              <text
                x="435"
                y="251.5"
                textAnchor="middle"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                deny_sids · status=active
              </text>

              {/* Node 1: User Query + OBO JWT */}
              <rect
                x="18"
                y="98"
                width="124"
                height="84"
                rx="8"
                fill="#15181F"
                stroke="rgba(255,255,255,0.14)"
              />
              <text
                x="80"
                y="124"
                textAnchor="middle"
                fill="#ECEFF4"
                fontFamily="Golos Text, sans-serif"
                fontSize="12"
                fontWeight="500"
              >
                Запрос
              </text>
              <text
                x="80"
                y="141"
                textAnchor="middle"
                fill="#E08E2B"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="10.5"
              >
                + OBO JWT
              </text>
              <text
                x="80"
                y="162"
                textAnchor="middle"
                fill="#6E7787"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                SID группы · роль
              </text>

              {/* Node 2: Query Router */}
              <rect
                x="170"
                y="92"
                width="116"
                height="96"
                rx="8"
                fill="#15181F"
                stroke="rgba(255,255,255,0.14)"
              />
              <text
                x="228"
                y="116"
                textAnchor="middle"
                fill="#ECEFF4"
                fontFamily="Golos Text, sans-serif"
                fontSize="12"
                fontWeight="500"
              >
                Query Router
              </text>
              <text
                x="228"
                y="137"
                textAnchor="middle"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                normative · code
              </text>
              <text
                x="228"
                y="152"
                textAnchor="middle"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                visual · general
              </text>
              <text
                x="228"
                y="174"
                textAnchor="middle"
                fill="#6E7787"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                ~25 мс
              </text>

              {/* Lane 1: Qdrant Dense */}
              <rect
                x="332"
                y="58"
                width="206"
                height="52"
                rx="7"
                fill="#1C2029"
                stroke="rgba(255,255,255,0.14)"
              />
              <text
                x="346"
                y="79"
                fill="#ECEFF4"
                fontFamily="Golos Text, sans-serif"
                fontSize="11.5"
                fontWeight="500"
              >
                Qdrant Dense
              </text>
              <text
                x="524"
                y="79"
                textAnchor="end"
                fill="#E08E2B"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                1,6 ТБ
              </text>
              <text
                x="346"
                y="97"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                BQ 1-bit + FP16 memmap (3–4x)
              </text>

              {/* Lane 2: OpenSearch BM25 */}
              <rect
                x="332"
                y="118"
                width="206"
                height="52"
                rx="7"
                fill="#1C2029"
                stroke="rgba(255,255,255,0.14)"
              />
              <text
                x="346"
                y="139"
                fill="#ECEFF4"
                fontFamily="Golos Text, sans-serif"
                fontSize="11.5"
                fontWeight="500"
              >
                OpenSearch BM25
              </text>
              <text
                x="524"
                y="139"
                textAnchor="end"
                fill="#34B37E"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                0,9 ТБ
              </text>
              <text
                x="346"
                y="157"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                RU морфология + точные коды
              </text>

              {/* Lane 3: Visual RAG */}
              <rect
                x="332"
                y="178"
                width="206"
                height="52"
                rx="7"
                fill="#1C2029"
                stroke="rgba(255,255,255,0.14)"
              />
              <text
                x="346"
                y="199"
                fill="#ECEFF4"
                fontFamily="Golos Text, sans-serif"
                fontSize="11.5"
                fontWeight="500"
              >
                Visual RAG (VL)
              </text>
              <text
                x="524"
                y="199"
                textAnchor="end"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                сканы/схемы
              </text>
              <text
                x="346"
                y="217"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                Qwen3-VL-Embedding
              </text>

              {/* Node 4: RRF Fusion */}
              <rect
                x="584"
                y="98"
                width="96"
                height="84"
                rx="8"
                fill="#15181F"
                stroke="rgba(255,255,255,0.14)"
              />
              <text
                x="632"
                y="128"
                textAnchor="middle"
                fill="#ECEFF4"
                fontFamily="Golos Text, sans-serif"
                fontSize="12"
                fontWeight="500"
              >
                RRF Fusion
              </text>
              <text
                x="632"
                y="148"
                textAnchor="middle"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                top-50 merge
              </text>
              <text
                x="632"
                y="167"
                textAnchor="middle"
                fill="#6E7787"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                ~15 мс
              </text>

              {/* Node 5: Cross-Encoder Rerank */}
              <rect
                x="706"
                y="88"
                width="126"
                height="104"
                rx="8"
                fill="#15181F"
                stroke="rgba(217,155,38,0.45)"
              />
              <text
                x="769"
                y="112"
                textAnchor="middle"
                fill="#ECEFF4"
                fontFamily="Golos Text, sans-serif"
                fontSize="11.5"
                fontWeight="500"
              >
                Cross-Encoder
              </text>
              <text
                x="769"
                y="127"
                textAnchor="middle"
                fill="#ECEFF4"
                fontFamily="Golos Text, sans-serif"
                fontSize="11.5"
                fontWeight="500"
              >
                Rerank
              </text>
              <text
                x="769"
                y="148"
                textAnchor="middle"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9"
              >
                bge-reranker-v2-m3
              </text>
              <text
                x="769"
                y="162"
                textAnchor="middle"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9"
              >
                Qwen3-VL-Reranker-8B
              </text>
              <text
                x="769"
                y="181"
                textAnchor="middle"
                fill="#D99B26"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9.5"
              >
                ~380 мс · top-8
              </text>

              {/* Node 6: Context Assembly */}
              <rect
                x="858"
                y="80"
                width="86"
                height="120"
                rx="8"
                fill="#15181F"
                stroke="rgba(52,179,126,0.45)"
              />
              <text
                x="901"
                y="104"
                textAnchor="middle"
                fill="#ECEFF4"
                fontFamily="Golos Text, sans-serif"
                fontSize="11.5"
                fontWeight="500"
              >
                Контекст
              </text>
              <text
                x="901"
                y="126"
                textAnchor="middle"
                fill="#34B37E"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="10"
              >
                [D1..Dn]
              </text>
              <text
                x="901"
                y="144"
                textAnchor="middle"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="9"
              >
                classification
              </text>
              <line
                x1="870"
                y1="156"
                x2="932"
                y2="156"
                stroke="rgba(255,255,255,0.10)"
              />
              <text
                x="901"
                y="173"
                textAnchor="middle"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="8.8"
              >
                Session Taint
              </text>
              <text
                x="901"
                y="186"
                textAnchor="middle"
                fill="#A6B0C2"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="8.8"
              >
                Tracking
              </text>

              {/* Connectors */}
              <line
                x1="142"
                y1="140"
                x2="168"
                y2="140"
                stroke="#E08E2B"
                strokeWidth="1.5"
                markerEnd="url(#rag-arrow-accent)"
              />

              {/* Router -> 3 parallel lanes */}
              <path
                d="M 286 140 L 302 140 L 302 84 L 330 84"
                fill="none"
                stroke="#E08E2B"
                strokeWidth="1.4"
                markerEnd="url(#rag-arrow-accent)"
              />
              <line
                x1="286"
                y1="144"
                x2="330"
                y2="144"
                stroke="#E08E2B"
                strokeWidth="1.4"
                markerEnd="url(#rag-arrow-accent)"
              />
              <path
                d="M 286 140 L 302 140 L 302 204 L 330 204"
                fill="none"
                stroke="#E08E2B"
                strokeWidth="1.4"
                markerEnd="url(#rag-arrow-accent)"
              />

              {/* 3 lanes -> RRF */}
              <path
                d="M 538 84 L 568 84 L 568 128 L 582 128"
                fill="none"
                stroke="#6E7787"
                strokeWidth="1.4"
                markerEnd="url(#rag-arrow-muted)"
              />
              <line
                x1="538"
                y1="144"
                x2="582"
                y2="144"
                stroke="#6E7787"
                strokeWidth="1.4"
                markerEnd="url(#rag-arrow-muted)"
              />
              <path
                d="M 538 204 L 568 204 L 568 156 L 582 156"
                fill="none"
                stroke="#6E7787"
                strokeWidth="1.4"
                markerEnd="url(#rag-arrow-muted)"
              />

              {/* RRF -> Rerank */}
              <line
                x1="680"
                y1="140"
                x2="704"
                y2="140"
                stroke="#6E7787"
                strokeWidth="1.5"
                markerEnd="url(#rag-arrow-muted)"
              />

              {/* Rerank -> Context */}
              <line
                x1="832"
                y1="140"
                x2="856"
                y2="140"
                stroke="#34B37E"
                strokeWidth="1.5"
                markerEnd="url(#rag-arrow-ok)"
              />
            </svg>
          </div>

          {/* Latency Budget Bar */}
          <div className="space-y-3 border-t border-border-hairline pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-medium text-primary">
                Бюджет латентности (целевой SLA p95 &lt; 750 мс)
              </div>
              <div className="font-mono text-xs text-muted tabular-nums">
                Расчётная сумма: <span className="text-primary">670 мс</span> · резерв{' '}
                <span className="text-status-ok">80 мс</span> · p50 ~220–350 мс
              </div>
            </div>

            <div
              className="flex h-3 w-full overflow-hidden rounded-control border border-border-hairline bg-canvas"
              role="img"
              aria-label="Бюджет 750 мс: Router 25 мс, поиск 190 мс, RRF 15 мс, Rerank 380 мс, сборка 60 мс, резерв 80 мс"
            >
              {LATENCY_BUDGET.map((item) => (
                <div
                  key={item.stage}
                  className={`${item.barClass} border-r border-canvas last:border-r-0`}
                  style={{ width: `${item.widthPct}%` }}
                  title={`${item.stage}: ${item.ms} мс`}
                />
              ))}
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {LATENCY_BUDGET.map((item) => (
                <div
                  key={item.stage}
                  className="flex items-start justify-between gap-3 rounded-control border border-border-hairline bg-canvas px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs text-primary">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-[2px] ${item.barClass}`}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium">{item.stage}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] leading-snug text-muted">{item.detail}</div>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-primary tabular-nums">
                    {item.ms} мс
                  </span>
                </div>
              ))}
            </div>
          </div>

          <p className="text-xs leading-relaxed text-secondary">
            Фильтрация по <span className="font-mono text-primary">allowed_sids</span> и{' '}
            <span className="font-mono text-primary">deny_sids</span> выполняется внутри каждого поискового
            индекса до ранжирования (pre-filter). Пост-фильтрация после top-K запрещена: она приводила бы к
            «выпадению» релевантных разрешённых документов и утечке метаданных через распределение скоров.
          </p>
        </Panel>
      </div>

      {/* ETL, OCR & Document Lifecycle */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-medium text-primary">
            <Layers size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
            <span>ETL, OCR и жизненный цикл документов</span>
          </h2>
          <SimpleTabs
            tabs={ETL_TABS}
            activeId={activeEtlTab}
            onChange={setActiveEtlTab}
          />
        </div>

        <Panel padding="md">
          {activeEtlTab === 'connectors' && (
            <div className="space-y-3" role="tabpanel" aria-label="Коннекторы источников">
              <p className="text-xs leading-relaxed text-secondary">
                Все коннекторы работают в режиме read-only под выделенными сервисными учётными записями и
                принудительно переносят права доступа источника в индекс. Бинарные архивы, видео и история Git
                отсекаются на этапе обхода.
              </p>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border-hairline text-xs text-muted">
                      <th className="pb-2.5 pr-4 font-medium">Источник</th>
                      <th className="pb-2.5 pr-4 font-medium">Протокол / режим</th>
                      <th className="pb-2.5 pr-4 font-medium">Синхронизация</th>
                      <th className="pb-2.5 pr-4 font-medium">Источник ACL</th>
                      <th className="pb-2.5 font-medium">Правило отбора</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-hairline">
                    {CONNECTOR_ROWS.map((conn) => (
                      <tr key={conn.name} className="text-xs text-secondary">
                        <td className="py-2.5 pr-4 font-medium text-primary">{conn.name}</td>
                        <td className="py-2.5 pr-4 font-mono text-secondary">{conn.protocol}</td>
                        <td className="py-2.5 pr-4 text-primary">{conn.sync}</td>
                        <td className="py-2.5 pr-4">{conn.aclSource}</td>
                        <td className="py-2.5">{conn.filter}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {activeEtlTab === 'parsing' && (
            <div className="space-y-5" role="tabpanel" aria-label="Парсинг, OCR и чанкинг">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="rounded-control border border-border-hairline bg-canvas p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-primary">
                    <FileSearch size={16} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
                    <span>Docling + PaddleOCR-VL</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-secondary">
                    Извлекают структуру заголовков, сносок, списков и многостраничных таблиц в Markdown с
                    привязкой к номеру страницы и bbox. Для чертежей, схем и нечитаемых сканов дополнительно
                    строятся визуальные эмбеддинги Qwen3-VL-Embedding.
                  </p>
                </div>

                <div className="rounded-control border border-border-hairline bg-canvas p-4">
                  <div className="flex items-center gap-2 text-sm font-medium text-primary">
                    <RefreshCw size={16} strokeWidth={1.5} className="text-status-ok" aria-hidden="true" />
                    <span>Планировщик Kueue: день и ночь</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-secondary">
                    Днём выполняется только инкрементальный CPU-парсинг свежих правок. Массовый GPU backfill
                    сканов и переиндексация архива запускаются строго в ночное окно{' '}
                    <span className="font-mono text-primary">22:00–07:00</span>, не конкурируя с рабочими
                    диалогами за VRAM.
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-medium text-primary">
                  3-уровневая дедупликация (−27…30% объёма)
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div className="rounded-control border border-border-hairline bg-elevated/50 p-3.5">
                    <div className="font-mono text-xs text-accent">Уровень 1 · Exact</div>
                    <div className="mt-1 text-xs font-medium text-primary">SHA-256 файла</div>
                    <div className="mt-1 text-xs text-secondary">
                      Убирает полные копии на разных шарах, объединяя их <span className="font-mono text-primary">allowed_sids</span> по правилам пересечения и источника.
                    </div>
                  </div>
                  <div className="rounded-control border border-border-hairline bg-elevated/50 p-3.5">
                    <div className="font-mono text-xs text-accent">Уровень 2 · Near-exact</div>
                    <div className="mt-1 text-xs font-medium text-primary">MinHash / SimHash</div>
                    <div className="mt-1 text-xs text-secondary">
                      Схлопывает пересохранённые копии с правкой колонтитулов, форматирования и дат печати.
                    </div>
                  </div>
                  <div className="rounded-control border border-border-hairline bg-elevated/50 p-3.5">
                    <div className="font-mono text-xs text-accent">Уровень 3 · Structural</div>
                    <div className="mt-1 text-xs font-medium text-primary">Семантический near-dup</div>
                    <div className="mt-1 text-xs text-secondary">
                      Отсекает типовые юридические оговорки, повторяющиеся шапки бланков и копии писем-шаблонов.
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-control border border-border-hairline bg-canvas p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-medium text-primary">
                    Иерархический parent-child чанкинг
                  </div>
                  <Tag variant="neutral">Семантические границы разделов</Tag>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                  Индексация строится по компактным дочерним чанкам (для высокого recall и точного попадания
                  по артикулу или пункту), а в контекст LLM вместе с цитатой{' '}
                  <span className="font-mono text-primary">[D1]</span> подаётся родительский раздел или
                  полная таблица целиком, чтобы модель не теряла исключения и условия применения.
                </p>
              </div>
            </div>
          )}

          {activeEtlTab === 'lifecycle' && (
            <div className="space-y-4" role="tabpanel" aria-label="Версионность, удаление и ACL">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
                {METADATA_FIELDS.map((item) => (
                  <div
                    key={item.field}
                    className="rounded-control border border-border-hairline bg-canvas p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs font-medium text-primary">{item.field}</span>
                      <Tag variant={item.variant}>{item.values}</Tag>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-secondary">{item.role}</p>
                  </div>
                ))}
                <div className="rounded-control border border-border-hairline bg-canvas p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-medium text-primary">
                      <Archive size={16} strokeWidth={1.5} className="text-status-warn" aria-hidden="true" />
                      Deletion propagation
                    </span>
                    <Tag variant="warn">Tombstone</Tag>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-secondary">
                    Удаление файла в источнике или отзыв прав помечает чанки tombstone-записью и синхронно
                    вычищает их из Qdrant, OpenSearch и кэша в ближайший цикл delta sync.
                  </p>
                </div>
              </div>

              <Callout
                tone="warn"
                title="Защита от «зомби-документов»: пример Регламент_v2_финал_2021.pdf"
              >
                В корпоративных шарах часто остаются устаревшие копии рядом с действующим регламентом 2025
                года. Без явной схемы жизненного цикла векторный поиск возвращает старую редакцию из-за
                близкой лексики. Поэтому любой найденный документ без свежего{' '}
                <span className="font-mono text-primary">effective_date</span> или со статусом{' '}
                <span className="font-mono text-primary">obsolete</span> исключается из обычной выдачи и
                показывается только при явном запросе к архиву с предупреждением о неактуальности.
              </Callout>

              <div className="flex flex-wrap items-center gap-4 border-t border-border-hairline pt-3 text-xs text-secondary">
                <span className="flex items-center gap-1.5">
                  <Database size={16} strokeWidth={1.5} className="text-muted" aria-hidden="true" />
                  <span>Инкремент ACL: каждые 15 мин для wiki/трекера и событийно для S3</span>
                </span>
                <span className="flex items-center gap-1.5">
                  <Lock size={16} strokeWidth={1.5} className="text-muted" aria-hidden="true" />
                  <span>Полная сверка прав и удалённых объектов: 1 раз в сутки</span>
                </span>
              </div>
            </div>
          )}
        </Panel>
      </div>

      {/* Restricted / Scoped Web Search */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-medium text-primary">
            <Globe size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
            <span>Ограниченный и защищённый веб-поиск</span>
          </h2>
          <Tag variant="ok" dot>
            SearXNG в DMZ · без выхода GPU-нод в интернет
          </Tag>
        </div>

        {/* Architecture Flow Strip */}
        <Panel padding="md" className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                step: '01',
                title: 'SearXNG (DMZ)',
                desc: 'Self-hosted метапоиск, включён только JSON API, без веб-интерфейса для клиентов.',
                icon: Network,
              },
              {
                step: '02',
                title: 'Squid / Envoy Egress',
                desc: 'Единственная точка выхода наружу: политика доменов, TLS, лимиты портов и скорости.',
                icon: ShieldCheck,
              },
              {
                step: '03',
                title: 'Trafilatura Extractor',
                desc: 'Очистка HTML, жёсткие лимиты MIME, размера и таймаута; опция headless-песочницы.',
                icon: FileSearch,
              },
              {
                step: '04',
                title: 'Anti-Injection (3 слоя)',
                desc: 'Нормализация, Prompt Guard 2 и карантинная суммаризация без инструментов.',
                icon: ShieldAlert,
              },
              {
                step: '05',
                title: 'Цитаты [W1..Wn]',
                desc: 'Проброс URL, даты выборки и taint-метки недоверенного источника в сессию.',
                icon: AlertTriangle,
              },
            ].map((node) => {
              const Icon = node.icon;
              return (
                <div
                  key={node.step}
                  className="rounded-control border border-border-hairline bg-canvas p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-muted">{node.step}</span>
                    <Icon size={16} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
                  </div>
                  <div className="mt-2 text-xs font-medium text-primary">{node.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-secondary">{node.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Two-mode policy table */}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-hairline text-xs text-muted">
                  <th className="pb-2.5 pr-4 font-medium">Режим доступа</th>
                  <th className="pb-2.5 pr-4 font-medium">Роли</th>
                  <th className="pb-2.5 pr-4 font-medium">Допустимые домены</th>
                  <th className="pb-2.5 pr-4 font-medium">Защита egress / SSRF</th>
                  <th className="pb-2.5 font-medium">Статус</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {WEB_POLICIES.map((pol) => (
                  <tr key={pol.mode} className="align-top text-xs text-secondary">
                    <td className="py-3 pr-4">
                      <div className="font-medium text-primary">{pol.mode}</div>
                      <Tag variant={pol.badgeVariant} className="mt-1.5">
                        {pol.badgeText}
                      </Tag>
                    </td>
                    <td className="py-3 pr-4 text-primary">{pol.roles}</td>
                    <td className="py-3 pr-4 font-mono leading-relaxed text-secondary">
                      {pol.domains}
                    </td>
                    <td className="py-3 pr-4 leading-relaxed">{pol.ssrfControls}</td>
                    <td className="py-3 text-primary">{pol.defaultState}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 3-layer Indirect Prompt Injection Defense */}
          <div className="space-y-3 border-t border-border-hairline pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-primary">
                3-слойная защита от Indirect Prompt Injection
              </h3>
              <Tag variant="danger">Внешние страницы всегда недоверены</Tag>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              <div className="rounded-control border border-border-hairline bg-canvas p-4">
                <div className="font-mono text-xs text-accent">Слой 1 · Санитайзинг</div>
                <div className="mt-1 text-xs font-medium text-primary">Нормализация Unicode</div>
                <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                  Удаление невидимых символов, zero-width пробелов, bidi-управления и скрытого HTML/CSS-текста
                  до любой токенизации. Ограничение MIME и максимального размера страницы в Trafilatura.
                </p>
              </div>
              <div className="rounded-control border border-border-hairline bg-canvas p-4">
                <div className="font-mono text-xs text-accent">Слой 2 · Классификация</div>
                <div className="mt-1 text-xs font-medium text-primary">Prompt Guard 2 (CPU)</div>
                <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                  Локальная модель обнаружения инъекций на CPU-пуле проверяет извлечённые фрагменты на
                  директивы переопределения системных инструкций и попытки вызова инструментов.
                </p>
              </div>
              <div className="rounded-control border border-border-hairline bg-canvas p-4">
                <div className="font-mono text-xs text-accent">Слой 3 · Изоляция</div>
                <div className="mt-1 text-xs font-medium text-primary">
                  Spotlighting + Quarantined Summarizer
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-secondary">
                  Текст оборачивается в{' '}
                  <span className="font-mono text-primary">&lt;untrusted_web_source&gt;</span> и сжимается
                  карантинной моделью с нулевыми инструментами (zero tools). В ответ попадает только выжимка
                  с цитатой <span className="font-mono text-primary">[W1]</span>.
                </p>
              </div>
            </div>
          </div>

          <Callout tone="accent" title="Совместная работа меток [D1] и [W1] с Session Taint Tracking">
            Как только в сессию попадает внешний фрагмент <span className="font-mono text-primary">[W1]</span>{' '}
            или внутренний документ повышенного грифа <span className="font-mono text-primary">[D1]</span>,
            политика сессии обновляет taint-уровень: агент теряет право передавать внутренние данные во
            внешние поисковые запросы или вызывать побочные действия без явного подтверждения.
          </Callout>
        </Panel>
      </div>
    </section>
  );
};
