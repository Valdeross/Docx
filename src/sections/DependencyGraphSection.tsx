import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  GitBranch,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import { Callout, Panel, SectionHeader, SimpleTabs, StatCard, Tag } from '../components/ui';
import type { TagVariant } from '../components/ui';

type ContourId = 'all' | 'inference' | 'rag' | 'security' | 'ops';
type ViewMode = 'deps' | 'blast';
type EdgeKind = 'sync' | 'async' | 'security';
type Criticality = 'tier0' | 'critical' | 'degradable' | 'async';
type ImpactLevel = 'failed' | 'outage' | 'degraded' | 'ok';

interface GraphNode {
  id: string;
  label: string;
  sublabel: string;
  col: number; // 0..5
  row: number; // visual y slot
  layerName: string;
  protocol: string;
  criticality: Criticality;
  contours: Exclude<ContourId, 'all'>[];
  description: string;
  failureMode: string;
  fallbackAction: string;
  slaNote: string;
  failClosed?: boolean;
}

interface GraphEdge {
  id: string;
  from: string; // dependent (caller / consumer)
  to: string; // dependency (target / provider)
  kind: EdgeKind;
  label?: string;
  contours: Exclude<ContourId, 'all'>[];
  /** Impact on `from` when `to` goes down */
  failureImpact: 'outage' | 'degraded' | 'none';
}

const COLUMNS = [
  { col: 0, title: 'Клиенты', x: 18 },
  { col: 1, title: 'Доступ и шлюз', x: 226 },
  { col: 2, title: 'Оркестрация', x: 434 },
  { col: 3, title: 'Знания и DMZ', x: 642 },
  { col: 4, title: 'GPU 6× H100', x: 850 },
  { col: 5, title: 'Фундамент и Ops', x: 1058 },
];

const NODE_W = 174;
const NODE_H = 64;

const getNodePos = (node: GraphNode): { x: number; y: number } => {
  const colDef = COLUMNS[node.col];
  // 4-slot vertical rhythm inside 620px canvas (header at y=0..44)
  const slotYs: Record<number, number> = {
    0: 76,
    1: 196,
    2: 316,
    3: 436,
    // centered variants for 2-node and 3-node columns
    10: 166,
    11: 346,
    20: 112,
    21: 256,
    22: 400,
  };
  return { x: colDef.x, y: slotYs[node.row] ?? 76 };
};

const NODES: GraphNode[] = [
  // Col 0: Клиенты
  {
    id: 'librechat',
    label: 'LibreChat MIT',
    sublabel: 'Web UI · OIDC / MCP',
    col: 0,
    row: 10,
    layerName: 'Клиенты',
    protocol: 'HTTPS 443 · SSE',
    criticality: 'critical',
    contours: ['inference', 'rag', 'security'],
    description:
      'Корпоративный веб-чат сотрудников: вопросы по нормативке, загрузка фото/сканов, цитаты [D1]/[W1] и встроенный MCP-клиент.',
    failureMode: 'Сотрудники теряют веб-интерфейс; IDE/CLI и программные API продолжают работать.',
    fallbackAction: 'Вторая stateless-реплика LibreChat за Envoy; пересоздание контейнера за < 30 с.',
    slaNote: 'RTO < 2 мин · stateless + PostgreSQL',
  },
  {
    id: 'ide',
    label: 'IDE / CLI агенты',
    sublabel: 'Continue · Roo · CLI',
    col: 0,
    row: 11,
    layerName: 'Клиенты',
    protocol: 'HTTPS 443 · Virtual Key',
    criticality: 'degradable',
    contours: ['inference', 'security'],
    description:
      'Плагины VS Code/JetBrains и CLI-агенты с раздельной маршрутизацией ролей (FIM, chat/edit, plan/architect) через LiteLLM.',
    failureMode: 'При потере шлюза недоступны автодополнение и генерация кода; локальные IDE работают штатно.',
    fallbackAction: 'Локальный таймаут FIM 300 мс без блокировки редактора; переход на резервный алиас.',
    slaNote: 'Неблокирующий fallback для разработчиков',
  },

  // Col 1: Доступ и шлюз
  {
    id: 'keycloak',
    label: 'Keycloak + AD',
    sublabel: 'OIDC · LDAPS 5 мин',
    col: 1,
    row: 20,
    layerName: 'Доступ и шлюз',
    protocol: 'LDAPS 636 · OIDC',
    criticality: 'tier0',
    contours: ['security', 'ops'],
    description:
      'Брокер идентификации поверх Active Directory. Выдаёт JWT с claims (AD SIDs, department, clearance_level) и обеспечивает offboarding ≤ 5 мин.',
    failureMode: 'Новые входы и обновление JWT останавливаются; активные сессии живут до истечения TTL (5–15 мин).',
    fallbackAction: 'HA-пара Keycloak + локальный кэш JWKS в Envoy на период короткого переключения AD.',
    slaNote: 'RTO < 5 мин · HA PostgreSQL backend',
  },
  {
    id: 'envoy-opa',
    label: 'Envoy + OPA',
    sublabel: 'mTLS · ABAC · Fail-Closed',
    col: 1,
    row: 21,
    layerName: 'Доступ и шлюз',
    protocol: 'gRPC ext_authz · mTLS',
    criticality: 'tier0',
    contours: ['inference', 'rag', 'security'],
    description:
      'Единая L7-точка входа: TLS/mTLS, проверка JWT, политики ABAC по тирам 0–4 и обмен OBO-токенов (RFC 8693).',
    failureMode: 'Строгий Fail-Closed: при недоступности OPA ни один запрос не проходит к LiteLLM, моделям или RAG.',
    fallbackAction: 'Репликация Envoy + встроенный sidecar OPA с локальным bundle политик в памяти.',
    slaNote: 'Точка Fail-Closed #1 · HA ≥ 2 реплики',
    failClosed: true,
  },
  {
    id: 'litellm',
    label: 'LiteLLM Proxy',
    sublabel: 'Квоты · WFQ · Keys',
    col: 1,
    row: 22,
    layerName: 'Доступ и шлюз',
    protocol: 'OpenAI REST · HTTP/2',
    criticality: 'tier0',
    contours: ['inference', 'security', 'ops'],
    description:
      'AI Gateway с виртуальными ключами, маршрутизацией алиасов моделей, FinOps-бюджетами, Graceful Downgrade и callback в Guardrails.',
    failureMode: 'Централизованный доступ к LLM/FIM/VLM прерывается (прямой трафик к SGLang/vLLM запрещён NetworkPolicy).',
    fallbackAction: 'Stateless HA-реплики за Envoy; общий лимитер в Redis + журнал биллинга в PostgreSQL.',
    slaNote: 'RTO < 1 мин · HA ≥ 2 реплики',
  },

  // Col 2: Оркестрация и защита
  {
    id: 'guard',
    label: 'Qwen3Guard-4B',
    sublabel: 'MIG 1g.12gb · Safety',
    col: 2,
    row: 20,
    layerName: 'Оркестрация',
    protocol: 'HTTP · FP8 (< 60 мс)',
    criticality: 'critical',
    contours: ['inference', 'security'],
    description:
      'Синхронные Input/Output Guardrails на изолированном MIG D вместе с CPU Prompt Guard 2: защита от jailbreak, токсичности и утечки системного промпта.',
    failureMode: 'Режим Fail-Closed для внешних/недоверенных потоков: выдача блокируется с HTTP 503 до восстановления слайса.',
    fallbackAction: 'При отказе GPU5 временно переключается на CPU-классификатор Prompt Guard 2 + regex safety только для Tier 0/1.',
    slaNote: 'Точка Fail-Closed #2 · GPU5 MIG D',
    failClosed: true,
  },
  {
    id: 'langgraph',
    label: 'LangGraph + MCP',
    sublabel: 'Оркестратор · HITL · OBO',
    col: 2,
    row: 21,
    layerName: 'Оркестрация',
    protocol: 'HTTP/SSE · MCP JSON-RPC',
    criticality: 'critical',
    contours: ['inference', 'rag', 'security'],
    description:
      'Выполнение графов Оркестратор → Субагенты, Circuit Breaker (10 шагов / 180 с), чекпоинты HITL в PostgreSQL и проброс OBO JWT в инструменты.',
    failureMode: 'Агентные сценарии, RAG-оркестрация и HITL останавливаются; прямой базовый чат без инструментов может сохраняться.',
    fallbackAction: 'Возобновление прерванных графов с последнего checkpoint в PostgreSQL после перезапуска worker.',
    slaNote: 'Circuit Breaker · 50K output limit',
  },
  {
    id: 'sandbox',
    label: 'Kata / Firecracker',
    sublabel: 'microVM · network=none',
    col: 2,
    row: 22,
    layerName: 'Оркестрация',
    protocol: 'KVM · gRPC Runner',
    criticality: 'degradable',
    contours: ['inference', 'security'],
    description:
      'Аппаратно изолированные эфемерные песочницы для кода и анализа таблиц: read-only root, tmpfs 1–2 ГБ, лимит 30–60 с, без доступа в LAN.',
    failureMode: 'Запуск Python/скриптов субагентами отключается; чат, RAG и IDE работают без перебоев.',
    fallbackAction: 'Автоматический откат инструмента execute_code в статус unavailable; обычный runc/Docker запрещён.',
    slaNote: 'Изоляция ядра KVM · zero persistence',
  },

  // Col 3: Знания и Web DMZ
  {
    id: 'rag-qdrant',
    label: 'Qdrant Hybrid',
    sublabel: 'BQ RAM + FP16 memmap',
    col: 3,
    row: 0,
    layerName: 'Знания и DMZ',
    protocol: 'gRPC 6334 · Pre-filter',
    criticality: 'critical',
    contours: ['rag'],
    description:
      'Векторное хранилище (~200 млн чанков, 1,6 ТБ NVMe) для текстовых BGE-M3 и визуальных Qwen3-VL-Embedding векторов с жёсткой фильтрацией allowed_sids.',
    failureMode: 'Семантический и визуальный поиск недоступны; нормативный RAG деградирует до точного BM25 в OpenSearch.',
    fallbackAction: 'Восстановление из локального снапшота NVMe (< 15 мин) + временный fallback на OpenSearch BM25.',
    slaNote: 'p95 < 180 мс · 96 ГБ RAM limit',
  },
  {
    id: 'rag-os',
    label: 'OpenSearch BM25',
    sublabel: 'Только RAG · 0,9 ТБ NVMe',
    col: 3,
    row: 1,
    layerName: 'Знания и DMZ',
    protocol: 'HTTPS 9200 · Pre-filter',
    criticality: 'degradable',
    contours: ['rag'],
    description:
      'Полнотекстовый поиск с русской морфологией по номерам приказов, статьям, кодам ошибок и точным формулировкам (изолирован от логов Loki).',
    failureMode: 'Гибридный RAG переходит в режим dense-only через Qdrant (теряется точность поиска по артикулам/номерам актов).',
    fallbackAction: 'Уведомление в UI о деградированном поиске + автоматический RRF fallback только на Qdrant.',
    slaNote: 'p95 < 140 мс · 80 ГБ RAM limit',
  },
  {
    id: 'web-dlp',
    label: '5-Layer Web DLP',
    sublabel: 'L0–L5 · Fail-Closed 503',
    col: 3,
    row: 2,
    layerName: 'Знания и DMZ',
    protocol: 'HTTP · ICAP · NER',
    criticality: 'critical',
    contours: ['rag', 'security'],
    description:
      'Конвейер антифрода перед выходом в интернет: Taint Gate → Regex/Gitleaks/Aho-Corasick → Presidio+Natasha → SLM Judge → Egress ICAP.',
    failureMode: 'Жёсткий Fail-Closed: при сбое любого слоя web_search возвращает 503 и никогда не выпускает запрос в обход проверки.',
    fallbackAction: 'Полная блокировка внешнего поиска; внутренний RAG, чат и IDE работают в штатном режиме.',
    slaNote: 'Точка Fail-Closed #3 · 105–205 мс',
    failClosed: true,
  },
  {
    id: 'searxng',
    label: 'SearXNG DMZ',
    sublabel: 'Allowlist · Trafilatura',
    col: 3,
    row: 3,
    layerName: 'Знания и DMZ',
    protocol: 'HTTPS Egress Proxy',
    criticality: 'degradable',
    contours: ['rag', 'security'],
    description:
      'Изолированный метапоиск в DMZ (только JSON API) с allowlist доменов, SSRF-блокировкой после DNS, очисткой HTML и Spotlighting.',
    failureMode: 'Внешний веб-поиск недоступен; все корпоративные сценарии внутри периметра работают без ограничений.',
    fallbackAction: 'Возврат статуса «веб-поиск недоступен» и предложение использовать внутренний RAG / СПАРК.',
    slaNote: 'DMZ VLAN · без cookie и LAN',
  },

  // Col 4: GPU Инференс 6× H100
  {
    id: 'gpu-orch',
    label: 'GPU0–1 · 122B',
    sublabel: 'Qwen3.5-122B · TP=2 NVL',
    col: 4,
    row: 0,
    layerName: 'GPU 6× H100',
    protocol: 'SGLang FP8 · 188 ГБ',
    criticality: 'degradable',
    contours: ['inference'],
    description:
      'Флагман-оркестратор на NVLink-паре (600 GB/s): сложный анализ нормативки, многошаговое планирование и архитектурный режим IDE.',
    failureMode: 'Режим Degraded Mode: сложные задачи перенаправляются без потери сервиса; падает потолок качества сложных рассуждений.',
    fallbackAction: 'Автоматический переезд алиаса corp-orchestrator на GPU4 (Glimmer-1.5-30B) или реплику Qwen4-35B (GPU2–3).',
    slaNote: 'Upgrade-ready под Qwen4-100B+',
  },
  {
    id: 'gpu-qwen4',
    label: 'GPU2–3 · Qwen4×2',
    sublabel: 'Qwen4-35B-A3B · 1M ctx',
    col: 4,
    row: 1,
    layerName: 'GPU 6× H100',
    protocol: 'SGLang FP8 · 2× 94 ГБ',
    criticality: 'critical',
    contours: ['inference', 'security'],
    description:
      'Две реплики нативно мультимодальной модели (чат, описание фото/схем, субагенты, IDE, а также L3 Semantic DLP Judge на GPU3).',
    failureMode: 'При отказе 1 карты сохраняется 50% ёмкости; при отказе обеих чат/IDE/L3 DLP временно уходят на GPU4 (L3 DLP → Fail-Closed для веба).',
    fallbackAction: 'Балансировщик LiteLLM выводит сбойную реплику за < 5 с; L3 DLP допускает только локальную проверку при живой GPU.',
    slaNote: 'Active-Active 2 реплики · Apache 2.0',
  },
  {
    id: 'gpu-dense',
    label: 'GPU4 · Glimmer 30B',
    sublabel: 'Glimmer-1.5 · DFlash-2',
    col: 4,
    row: 2,
    layerName: 'GPU 6× H100',
    protocol: 'vLLM FP8 + DFlash-2 · 94 ГБ',
    criticality: 'degradable',
    contours: ['inference'],
    description:
      'Muse-Glimmer-1.5-30B (29,6B dense, 1M+ ctx, GQA 32Q/2KV, ViT-G/14) для автономных IDE/CLI-агентов, терминала и автоматизации. Требует согласования ИБ/РФ (Meta).',
    failureMode: 'Нагрузка распределяется на GPU2–3 (Qwen4-35B-A3B); снижается качество автономного кодинга в терминале и резерв на случай аварии оркестратора.',
    fallbackAction: 'Автоматический fallback маршрута corp-agent-code на corp-fast (GPU2–3) или drop-in замена на Qwen3.5-27B Dense.',
    slaNote: 'Горячий резерв · 49 ГБ KV-cache',
  },
  {
    id: 'gpu-mig',
    label: 'GPU5 · MIG Слайсы',
    sublabel: 'VL-8B · BGE-M3 · FIM 9B',
    col: 4,
    row: 3,
    layerName: 'GPU 6× H100',
    protocol: 'HF TEI + SGLang · 94 ГБ',
    criticality: 'critical',
    contours: ['inference', 'rag'],
    description:
      'Аппаратная нарезка Hopper MIG: 3g.47gb (Qwen3-VL-Emb/Rerank-8B), 2g.24gb (Qwen3.5-9B FIM), 1g.12gb (BGE-M3 + Rerank), 1g.12gb (Guard).',
    failureMode: 'Теряются эмбеддинги, реранкинг, FIM и аппаратный слайс Guard; обычный чат (GPU2–3) и BM25 остаются доступны при CPU-fallback.',
    fallbackAction: 'IDE FIM переключается на GPU2–3 с лимитом квоты; текстовый RAG переходит на BM25; Guard — на CPU Prompt Guard 2.',
    slaNote: '7/7 GPC · 8/8 mem slices',
  },

  // Col 5: Фундамент и LLMOps
  {
    id: 'pg-redis',
    label: 'PostgreSQL + Redis',
    sublabel: 'State · Квоты · Чекпоинты',
    col: 5,
    row: 0,
    layerName: 'Фундамент и Ops',
    protocol: 'TLS 5432 · 6379',
    criticality: 'tier0',
    contours: ['inference', 'security', 'ops'],
    description:
      'Единое хранилище состояния: чаты LibreChat, Keycloak, бюджеты/ключи LiteLLM, чекпоинты LangGraph, token buckets и Aho-Corasick словари DLP.',
    failureMode: 'Остановка записи новых сессий, аутентификации, проверок квот и словаря DLP → каскадная деградация / Fail-Closed.',
    fallbackAction: 'Patroni HA + Redis Sentinel; бэкап каждые 15 мин (WAL archiving) + локальный снапшот на NVMe.',
    slaNote: 'RPO ≤ 15 мин · RTO < 10 мин',
  },
  {
    id: 'openbao',
    label: 'OpenBao + Harbor',
    sublabel: 'Секреты · Safetensors',
    col: 5,
    row: 1,
    layerName: 'Фундамент и Ops',
    protocol: 'HTTPS 8200 · OCI 443',
    criticality: 'async',
    contours: ['security', 'ops'],
    description:
      'Хранилище секретов/PKI (OpenBao) и приватное air-gap зеркало контейнеров и весов моделей (Harbor + ModelScan/Trivy, Safetensors-only).',
    failureMode: 'Работающие поды продолжают обслуживать трафик; блокируются новые деплои, ротация сертификатов и загрузка моделей.',
    fallbackAction: 'Локальный кэш образов на ноде и продлённые TTL сертификатов (автоматическая ротация при восстановлении).',
    slaNote: 'Не влияет на live-трафик',
  },
  {
    id: 'langfuse',
    label: 'Langfuse + DCGM',
    sublabel: 'ClickHouse · VM · Loki',
    col: 5,
    row: 2,
    layerName: 'Фундамент и Ops',
    protocol: 'OTLP 4317 · Async',
    criticality: 'async',
    contours: ['ops'],
    description:
      'Асинхронная наблюдаемость: трассировка агентов и RAG (Langfuse v3 с OTel-редакцией ПДн), метрики H100 (DCGM/VictoriaMetrics) и логи (Loki).',
    failureMode: 'Пропадают дашборды, алерты и сбор трейсов; пользовательский чат, IDE, RAG и DLP продолжают работать без замедления.',
    fallbackAction: 'Буферизация OTel Collector в памяти/диске (ring buffer) с доотправкой после подъёма ClickHouse.',
    slaNote: 'Асинхронный контур · 0% impact',
  },
  {
    id: 'siem',
    label: 'WORM MinIO → SIEM',
    sublabel: 'Object Lock · 152-ФЗ',
    col: 5,
    row: 3,
    layerName: 'Фундамент и Ops',
    protocol: 'S3 TLS · Syslog / CEF',
    criticality: 'async',
    contours: ['security', 'ops'],
    description:
      'Неизменяемый журнал аудита (кто спросил, какие doc_id, вердикты DLP, HITL-подписи) с буфером WORM Object Lock и потоковой выгрузкой в SIEM.',
    failureMode: 'События временно копятся в локальном WORM-буфере NVMe; при переполнении буфера Web Search блокируется политикой аудита.',
    fallbackAction: 'Локальная очередь Fluent Bit / Vector (7 дней на NVMe); обязательный алерт в SOC при задержке > 5 мин.',
    slaNote: 'Хранение 365+ дн. · 4,0 ТБ буфер',
  },
];

const EDGES: GraphEdge[] = [
  // Clients -> Access
  { id: 'e-lc-env', from: 'librechat', to: 'envoy-opa', kind: 'sync', contours: ['inference', 'rag', 'security'], failureImpact: 'outage' },
  { id: 'e-ide-env', from: 'ide', to: 'envoy-opa', kind: 'sync', contours: ['inference', 'security'], failureImpact: 'outage' },
  { id: 'e-env-kc', from: 'envoy-opa', to: 'keycloak', kind: 'security', contours: ['security'], failureImpact: 'outage' },
  { id: 'e-env-llm', from: 'envoy-opa', to: 'litellm', kind: 'sync', contours: ['inference', 'rag', 'security'], failureImpact: 'outage' },

  // Gateway -> Orchestration & Guard
  { id: 'e-llm-guard', from: 'litellm', to: 'guard', kind: 'security', contours: ['inference', 'security'], failureImpact: 'outage' },
  { id: 'e-llm-lg', from: 'litellm', to: 'langgraph', kind: 'sync', contours: ['inference', 'rag'], failureImpact: 'outage' },
  { id: 'e-llm-qwen4', from: 'litellm', to: 'gpu-qwen4', kind: 'sync', contours: ['inference'], failureImpact: 'degraded' },
  { id: 'e-llm-mig', from: 'litellm', to: 'gpu-mig', kind: 'sync', label: 'FIM', contours: ['inference'], failureImpact: 'degraded' },

  // Guard -> GPU5 MIG
  { id: 'e-guard-mig', from: 'guard', to: 'gpu-mig', kind: 'security', contours: ['security', 'inference'], failureImpact: 'degraded' },

  // Orchestrator -> Tools, RAG, DLP, GPUs
  { id: 'e-lg-sb', from: 'langgraph', to: 'sandbox', kind: 'sync', contours: ['inference', 'security'], failureImpact: 'degraded' },
  { id: 'e-lg-qd', from: 'langgraph', to: 'rag-qdrant', kind: 'sync', contours: ['rag'], failureImpact: 'degraded' },
  { id: 'e-lg-os', from: 'langgraph', to: 'rag-os', kind: 'sync', contours: ['rag'], failureImpact: 'degraded' },
  { id: 'e-lg-dlp', from: 'langgraph', to: 'web-dlp', kind: 'security', contours: ['rag', 'security'], failureImpact: 'degraded' },
  { id: 'e-lg-orch', from: 'langgraph', to: 'gpu-orch', kind: 'sync', contours: ['inference'], failureImpact: 'degraded' },
  { id: 'e-lg-dense', from: 'langgraph', to: 'gpu-dense', kind: 'sync', contours: ['inference'], failureImpact: 'degraded' },

  // RAG & DLP dependencies
  { id: 'e-dlp-sx', from: 'web-dlp', to: 'searxng', kind: 'sync', contours: ['rag', 'security'], failureImpact: 'outage' },
  { id: 'e-dlp-qwen4', from: 'web-dlp', to: 'gpu-qwen4', kind: 'security', label: 'L3', contours: ['security', 'inference'], failureImpact: 'outage' },
  { id: 'e-qd-mig', from: 'rag-qdrant', to: 'gpu-mig', kind: 'sync', contours: ['rag'], failureImpact: 'degraded' },

  // Foundation / State
  { id: 'e-kc-pg', from: 'keycloak', to: 'pg-redis', kind: 'sync', contours: ['security', 'ops'], failureImpact: 'outage' },
  { id: 'e-llm-pg', from: 'litellm', to: 'pg-redis', kind: 'sync', contours: ['inference', 'security', 'ops'], failureImpact: 'degraded' },
  { id: 'e-lg-pg', from: 'langgraph', to: 'pg-redis', kind: 'sync', contours: ['inference', 'ops'], failureImpact: 'degraded' },
  { id: 'e-dlp-pg', from: 'web-dlp', to: 'pg-redis', kind: 'security', contours: ['security', 'ops'], failureImpact: 'outage' },

  // Secrets / Supply Chain (async / boot)
  { id: 'e-env-bao', from: 'envoy-opa', to: 'openbao', kind: 'async', contours: ['security', 'ops'], failureImpact: 'none' },
  { id: 'e-orch-bao', from: 'gpu-orch', to: 'openbao', kind: 'async', contours: ['ops'], failureImpact: 'none' },

  // Telemetry & Immutable Audit (async)
  { id: 'e-llm-lf', from: 'litellm', to: 'langfuse', kind: 'async', contours: ['ops'], failureImpact: 'none' },
  { id: 'e-lg-lf', from: 'langgraph', to: 'langfuse', kind: 'async', contours: ['ops'], failureImpact: 'none' },
  { id: 'e-qwen4-lf', from: 'gpu-qwen4', to: 'langfuse', kind: 'async', contours: ['ops'], failureImpact: 'none' },
  { id: 'e-dlp-siem', from: 'web-dlp', to: 'siem', kind: 'async', contours: ['security', 'ops'], failureImpact: 'none' },
  { id: 'e-env-siem', from: 'envoy-opa', to: 'siem', kind: 'async', contours: ['security', 'ops'], failureImpact: 'none' },
  { id: 'e-guard-siem', from: 'guard', to: 'siem', kind: 'async', contours: ['security', 'ops'], failureImpact: 'none' },
];

interface FailureMatrixRow {
  nodeId: string;
  title: string;
  reaction: string;
  reactionVariant: TagVariant;
  keepsWorking: string;
  stopsOrDegrades: string;
  autoAction: string;
}

const FAILURE_MATRIX: FailureMatrixRow[] = [
  {
    nodeId: 'gpu-orch',
    title: 'GPU0–1 (Qwen3.5-122B)',
    reaction: 'Degraded Mode',
    reactionVariant: 'warn',
    keepsWorking: 'Чат, RAG, IDE, FIM, DLP, песочницы',
    stopsOrDegrades: 'Снижается глубина сложных рассуждений и архитектуры',
    autoAction: 'Переключение алиаса corp-orchestrator на GPU4 (Glimmer 30B) или GPU2–3',
  },
  {
    nodeId: 'web-dlp',
    title: '5-Layer Web DLP',
    reaction: 'Fail-Closed 503',
    reactionVariant: 'danger',
    keepsWorking: 'Внутренний RAG, корпоративный чат, IDE/CLI, локальные агенты',
    stopsOrDegrades: 'Внешний веб-поиск полностью остановлен',
    autoAction: 'Блокировка egress + High Alert в SIEM до восстановления L0–L5',
  },
  {
    nodeId: 'keycloak',
    title: 'Keycloak + Active Directory',
    reaction: 'Auth Gate Hold',
    reactionVariant: 'danger',
    keepsWorking: 'Активные сессии до истечения JWT TTL (5–15 мин)',
    stopsOrDegrades: 'Блокируются новые логины и обновление OBO-токенов',
    autoAction: 'Переключение на HA-реплику Keycloak + временный кэш JWKS в Envoy',
  },
  {
    nodeId: 'rag-os',
    title: 'OpenSearch BM25',
    reaction: 'Dense Fallback',
    reactionVariant: 'warn',
    keepsWorking: 'Гибридный RAG через Qdrant, чат, IDE, Web Search',
    stopsOrDegrades: 'Снижается точность поиска по номерам приказов и кодам ошибок',
    autoAction: 'Автопереход RRF на dense-only Qdrant + баннер деградации в UI',
  },
  {
    nodeId: 'langfuse',
    title: 'Langfuse / ClickHouse',
    reaction: 'Async Zero-Impact',
    reactionVariant: 'ok',
    keepsWorking: '100% пользовательского трафика, RAG, DLP и агентов',
    stopsOrDegrades: 'Временно недоступны дашборды трассировки и сбор метрик',
    autoAction: 'Локальная буферизация в OTel Collector и доотправка после рестарта',
  },
  {
    nodeId: 'pg-redis',
    title: 'PostgreSQL + Redis',
    reaction: 'Tier-0 Incident',
    reactionVariant: 'danger',
    keepsWorking: 'Только stateless-вызовы с валидными локальными токенами',
    stopsOrDegrades: 'Остановка чатов, квот, HITL-чекпоинтов и словаря DLP (web_search → 503)',
    autoAction: 'Автоматический failover Patroni HA / Redis Sentinel (< 10 мин)',
  },
];

const CRITICALITY_META: Record<Criticality, { label: string; variant: TagVariant }> = {
  tier0: { label: 'Tier-0 (Критический)', variant: 'danger' },
  critical: { label: 'Critical (Основной)', variant: 'accent' },
  degradable: { label: 'Degradable (Fallback)', variant: 'warn' },
  async: { label: 'Async (Фоновый)', variant: 'ok' },
};

const CONTOUR_TABS = [
  { id: 'all', label: 'Все связи' },
  { id: 'inference', label: 'Инференс и агенты' },
  { id: 'rag', label: 'RAG 10+ ТБ' },
  { id: 'security', label: 'Безопасность и DLP' },
  { id: 'ops', label: 'Инфра и LLMOps' },
];

const BLAST_PRESETS = [
  { id: 'gpu-orch', label: 'Отказ GPU0–1 (122B)' },
  { id: 'web-dlp', label: 'Отказ Web DLP' },
  { id: 'rag-os', label: 'Отказ OpenSearch' },
  { id: 'keycloak', label: 'Отказ Keycloak/AD' },
  { id: 'langfuse', label: 'Отказ Langfuse' },
];

function computeDependencies(selectedId: string, edges: GraphEdge[]) {
  const directUp = new Set<string>();
  const directDown = new Set<string>();
  const allUp = new Set<string>();
  const allDown = new Set<string>();
  const activeEdgeIds = new Set<string>();

  for (const e of edges) {
    if (e.from === selectedId) directUp.add(e.to);
    if (e.to === selectedId) directDown.add(e.from);
  }

  // Upstream BFS: follow from -> to
  const upQueue = [selectedId];
  while (upQueue.length > 0) {
    const cur = upQueue.shift() as string;
    for (const e of edges) {
      if (e.from === cur) {
        activeEdgeIds.add(e.id);
        if (!allUp.has(e.to) && e.to !== selectedId) {
          allUp.add(e.to);
          upQueue.push(e.to);
        }
      }
    }
  }

  // Downstream BFS: follow to -> from
  const downQueue = [selectedId];
  while (downQueue.length > 0) {
    const cur = downQueue.shift() as string;
    for (const e of edges) {
      if (e.to === cur) {
        activeEdgeIds.add(e.id);
        if (!allDown.has(e.from) && e.from !== selectedId) {
          allDown.add(e.from);
          downQueue.push(e.from);
        }
      }
    }
  }

  return { directUp, directDown, allUp, allDown, activeEdgeIds };
}

function computeBlastRadius(failedId: string, nodes: GraphNode[], edges: GraphEdge[]) {
  const impactMap = new Map<string, ImpactLevel>();
  const impactedEdgeIds = new Set<string>();

  for (const n of nodes) {
    impactMap.set(n.id, n.id === failedId ? 'failed' : 'ok');
  }

  const severityRank: Record<ImpactLevel, number> = {
    ok: 0,
    degraded: 1,
    outage: 2,
    failed: 3,
  };

  // Fixed-point propagation downstream (to -> from)
  let changed = true;
  let guard = 0;
  while (changed && guard < 16) {
    changed = false;
    guard += 1;
    for (const e of edges) {
      const targetImpact = impactMap.get(e.to) ?? 'ok';
      if (targetImpact === 'ok' || e.failureImpact === 'none') continue;

      let propagated: ImpactLevel = 'ok';
      if (targetImpact === 'failed' || targetImpact === 'outage') {
        propagated = e.failureImpact;
      } else if (targetImpact === 'degraded') {
        propagated = 'degraded';
      }

      if (propagated !== 'ok') {
        impactedEdgeIds.add(e.id);
        const cur = impactMap.get(e.from) ?? 'ok';
        if (severityRank[propagated] > severityRank[cur]) {
          impactMap.set(e.from, propagated);
          changed = true;
        }
      }
    }
  }

  return { impactMap, impactedEdgeIds };
}

function buildEdgePath(fromNode: GraphNode, toNode: GraphNode): string {
  const p1 = getNodePos(fromNode);
  const p2 = getNodePos(toNode);

  // Horizontal forward (left -> right)
  if (p2.x > p1.x) {
    const x1 = p1.x + NODE_W;
    const y1 = p1.y + NODE_H / 2;
    const x2 = p2.x;
    const y2 = p2.y + NODE_H / 2;
    const dx = Math.max(36, (x2 - x1) * 0.55);
    return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
  }

  // Same column vertical edge (e.g., Envoy -> Keycloak, Envoy -> LiteLLM)
  if (p2.x === p1.x) {
    const goingDown = p2.y > p1.y;
    const x1 = p1.x + NODE_W / 2;
    const y1 = goingDown ? p1.y + NODE_H : p1.y;
    const x2 = p2.x + NODE_W / 2;
    const y2 = goingDown ? p2.y : p2.y + NODE_H;
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }

  // Backward edge fallback
  const x1 = p1.x;
  const y1 = p1.y + NODE_H / 2;
  const x2 = p2.x + NODE_W;
  const y2 = p2.y + NODE_H / 2;
  const dx = Math.max(36, (x1 - x2) * 0.5);
  return `M ${x1} ${y1} C ${x1 - dx} ${y1}, ${x2 + dx} ${y2}, ${x2} ${y2}`;
}

export const DependencyGraphSection: React.FC = () => {
  const [contour, setContour] = useState<ContourId>('all');
  const [mode, setMode] = useState<ViewMode>('deps');
  const [selectedId, setSelectedId] = useState<string>('langgraph');

  const nodeMap = useMemo(() => {
    const map = new Map<string, GraphNode>();
    for (const n of NODES) map.set(n.id, n);
    return map;
  }, []);

  const visibleEdges = useMemo(() => {
    if (contour === 'all') return EDGES;
    return EDGES.filter((e) => e.contours.includes(contour));
  }, [contour]);

  const visibleNodeIds = useMemo(() => {
    if (contour === 'all') return new Set(NODES.map((n) => n.id));
    const set = new Set<string>();
    for (const n of NODES) {
      if (n.contours.includes(contour)) set.add(n.id);
    }
    for (const e of visibleEdges) {
      set.add(e.from);
      set.add(e.to);
    }
    return set;
  }, [contour, visibleEdges]);

  const selectedNode = nodeMap.get(selectedId) ?? NODES[0];

  const depsAnalysis = useMemo(
    () => computeDependencies(selectedNode.id, EDGES),
    [selectedNode.id],
  );

  const blastAnalysis = useMemo(
    () => computeBlastRadius(selectedNode.id, NODES, EDGES),
    [selectedNode.id],
  );

  const blastCounts = useMemo(() => {
    let outage = 0;
    let degraded = 0;
    let ok = 0;
    blastAnalysis.impactMap.forEach((level) => {
      if (level === 'outage') outage += 1;
      else if (level === 'degraded') degraded += 1;
      else if (level === 'ok') ok += 1;
    });
    return { outage, degraded, ok };
  }, [blastAnalysis.impactMap]);

  const failClosedCount = useMemo(() => NODES.filter((n) => n.failClosed).length, []);
  const syncCount = useMemo(() => EDGES.filter((e) => e.kind === 'sync').length, []);
  const secCount = useMemo(() => EDGES.filter((e) => e.kind === 'security').length, []);
  const asyncCount = useMemo(() => EDGES.filter((e) => e.kind === 'async').length, []);

  const directUpNodes = useMemo(
    () => Array.from(depsAnalysis.directUp).map((id) => nodeMap.get(id)).filter(Boolean) as GraphNode[],
    [depsAnalysis.directUp, nodeMap],
  );

  const directDownNodes = useMemo(
    () => Array.from(depsAnalysis.directDown).map((id) => nodeMap.get(id)).filter(Boolean) as GraphNode[],
    [depsAnalysis.directDown, nodeMap],
  );

  const handleNodeKeyDown = (e: React.KeyboardEvent<SVGGElement>, id: string) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setSelectedId(id);
    }
  };

  return (
    <section id="dependencies" className="space-y-6">
      <SectionHeader
        code="08 / Граф зависимостей"
        title="Граф зависимостей и анализ отказов (Blast Radius)"
        subtitle="Интерактивная карта межсервисных связей кластера 6× H100 NVL. Выберите любой узел, чтобы увидеть его прямые и транзитивные зависимости или смоделировать аварию и оценить радиус поражения."
      />

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Узлов в графе"
          value={String(NODES.length)}
          delta="6 архитектурных слоёв"
          deltaTone="neutral"
        />
        <StatCard
          label="Связей зависимостей"
          value={String(EDGES.length)}
          delta={`${syncCount} синхр. · ${secCount} policy · ${asyncCount} асинхр.`}
          deltaTone="neutral"
        />
        <StatCard
          label="Точек Fail-Closed"
          value={String(failClosedCount)}
          delta="OPA · Qwen3Guard · 5-Layer DLP"
          deltaTone="warn"
        />
        <StatCard
          label={mode === 'blast' ? 'Поражено при отказе' : 'Сценариев Degraded'}
          value={
            mode === 'blast'
              ? `${blastCounts.outage} / ${blastCounts.degraded}`
              : '4'
          }
          delta={
            mode === 'blast'
              ? `остановка / деградация · штатно ${blastCounts.ok}`
              : 'автопереключение без простоя чата'
          }
          deltaTone={
            mode === 'blast'
              ? blastCounts.outage > 0
                ? 'danger'
                : blastCounts.degraded > 0
                  ? 'warn'
                  : 'ok'
              : 'ok'
          }
        />
      </div>

      {/* Controls Bar */}
      <Panel padding="md" className="space-y-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <SimpleTabs
            tabs={CONTOUR_TABS}
            activeId={contour}
            onChange={(id) => setContour(id as ContourId)}
          />

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="group"
              aria-label="Режим анализа графа"
              className="inline-flex rounded-control border border-border-hairline bg-canvas p-1"
            >
              <button
                type="button"
                aria-pressed={mode === 'deps'}
                onClick={() => setMode('deps')}
                className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium transition-colors duration-[120ms] ${
                  mode === 'deps'
                    ? 'border border-border-strong bg-elevated text-primary'
                    : 'border border-transparent text-secondary hover:text-primary'
                }`}
              >
                <GitBranch size={16} strokeWidth={1.5} className={mode === 'deps' ? 'text-accent' : 'text-muted'} />
                <span>Зависимости</span>
              </button>
              <button
                type="button"
                aria-pressed={mode === 'blast'}
                onClick={() => setMode('blast')}
                className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-xs font-medium transition-colors duration-[120ms] ${
                  mode === 'blast'
                    ? 'border border-status-danger/40 bg-status-danger/10 text-primary'
                    : 'border border-transparent text-secondary hover:text-primary'
                }`}
              >
                <ShieldAlert
                  size={16}
                  strokeWidth={1.5}
                  className={mode === 'blast' ? 'text-status-danger' : 'text-muted'}
                />
                <span>Имитация отказа</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                setContour('all');
                setMode('deps');
                setSelectedId('langgraph');
              }}
              className="inline-flex items-center gap-1.5 rounded-control border border-border-hairline bg-elevated px-2.5 py-2 text-xs text-secondary transition-colors duration-[120ms] hover:border-border-strong hover:text-primary"
            >
              <RotateCcw size={16} strokeWidth={1.5} className="text-muted" />
              <span>Сброс</span>
            </button>
          </div>
        </div>

        {mode === 'blast' && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border-hairline pt-3">
            <span className="text-xs text-muted">Быстрые сценарии аварии:</span>
            {BLAST_PRESETS.map((preset) => {
              const isActive = selectedNode.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedId(preset.id)}
                  className={`rounded-control border px-2.5 py-1 font-mono text-xs transition-colors duration-[120ms] ${
                    isActive
                      ? 'border-status-danger/50 bg-status-danger/15 text-primary'
                      : 'border-border-hairline bg-canvas text-secondary hover:border-border-strong hover:text-primary'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Main Graph + Legend */}
      <Panel padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-3">
          <div className="text-xs text-secondary">
            {mode === 'deps' ? (
              <span>
                Выбран узел <span className="font-mono text-primary">{selectedNode.label}</span> — подсвечены входящие (кто зависит) и исходящие (от кого зависит) цепочки
              </span>
            ) : (
              <span>
                Симуляция отказа <span className="font-mono text-status-danger">{selectedNode.label}</span> — красным отмечена остановка/Fail-Closed, янтарным — работа в Degraded Mode
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-secondary" aria-hidden="true" />
              Синхр. вызов
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-accent" aria-hidden="true" />
              Policy / DLP
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-0 w-4 border-t border-dashed border-muted"
                aria-hidden="true"
              />
              Асинхр.
            </span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <svg
            viewBox="0 0 1250 540"
            className="h-auto w-full min-w-[960px] select-none"
            role="img"
            aria-label="Интерактивный граф зависимостей сервисов кластера 6x H100 NVL"
          >
            <defs>
              <marker
                id="dep-arrow-neutral"
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#6E7787" />
              </marker>
              <marker
                id="dep-arrow-accent"
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#E08E2B" />
              </marker>
              <marker
                id="dep-arrow-light"
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#ECEFF4" />
              </marker>
              <marker
                id="dep-arrow-danger"
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#E05A5A" />
              </marker>
              <marker
                id="dep-arrow-ok"
                viewBox="0 0 10 10"
                refX="8.5"
                refY="5"
                markerWidth="5.5"
                markerHeight="5.5"
                orient="auto-start-reverse"
              >
                <path d="M 0 1.5 L 8.5 5 L 0 8.5 z" fill="#34B37E" />
              </marker>
            </defs>

            {/* Column tracks & headers */}
            {COLUMNS.map((c) => (
              <g key={c.col}>
                <rect
                  x={c.x - 8}
                  y={16}
                  width={NODE_W + 16}
                  height={504}
                  rx={10}
                  fill="#11141A"
                  stroke="rgba(255,255,255,0.05)"
                  strokeWidth={1}
                />
                <text
                  x={c.x + NODE_W / 2}
                  y={42}
                  textAnchor="middle"
                  fill="#A6B0C2"
                  fontSize="12"
                  fontWeight="500"
                  fontFamily="Golos Text, sans-serif"
                >
                  {c.title}
                </text>
                <line
                  x1={c.x + 8}
                  y1={56}
                  x2={c.x + NODE_W - 8}
                  y2={56}
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth={1}
                />
              </g>
            ))}

            {/* Edges */}
            <g>
              {EDGES.map((edge) => {
                const fromNode = nodeMap.get(edge.from);
                const toNode = nodeMap.get(edge.to);
                if (!fromNode || !toNode) return null;

                const isInContour =
                  contour === 'all' || edge.contours.includes(contour);
                const isDirectUp =
                  mode === 'deps' && edge.from === selectedNode.id;
                const isDirectDown =
                  mode === 'deps' && edge.to === selectedNode.id;
                const isInChain =
                  mode === 'deps' && depsAnalysis.activeEdgeIds.has(edge.id);
                const isBlastEdge =
                  mode === 'blast' && blastAnalysis.impactedEdgeIds.has(edge.id);

                let stroke = 'rgba(166,176,194,0.34)';
                let marker = 'url(#dep-arrow-neutral)';
                let strokeWidth = 1.25;
                let opacity = isInContour ? 0.65 : 0.1;

                if (edge.kind === 'security') {
                  stroke = '#E08E2B';
                  marker = 'url(#dep-arrow-accent)';
                }

                if (mode === 'deps') {
                  if (isDirectUp) {
                    stroke = '#E08E2B';
                    marker = 'url(#dep-arrow-accent)';
                    strokeWidth = 2;
                    opacity = 1;
                  } else if (isDirectDown) {
                    stroke = '#34B37E';
                    marker = 'url(#dep-arrow-ok)';
                    strokeWidth = 2;
                    opacity = 1;
                  } else if (isInChain) {
                    stroke = edge.kind === 'security' ? '#E08E2B' : '#A6B0C2';
                    marker =
                      edge.kind === 'security'
                        ? 'url(#dep-arrow-accent)'
                        : 'url(#dep-arrow-light)';
                    strokeWidth = 1.5;
                    opacity = 0.85;
                  } else {
                    opacity = isInContour ? 0.16 : 0.06;
                  }
                } else {
                  if (isBlastEdge) {
                    const isHard = edge.failureImpact === 'outage';
                    stroke = isHard ? '#E05A5A' : '#D99B26';
                    marker = isHard
                      ? 'url(#dep-arrow-danger)'
                      : 'url(#dep-arrow-accent)';
                    strokeWidth = isHard ? 2.1 : 1.7;
                    opacity = 1;
                  } else {
                    opacity = isInContour ? 0.16 : 0.06;
                  }
                }

                const d = buildEdgePath(fromNode, toNode);
                const p1 = getNodePos(fromNode);
                const p2 = getNodePos(toNode);
                const midX = p2.x > p1.x ? (p1.x + NODE_W + p2.x) / 2 : p1.x + NODE_W / 2;
                const midY = (p1.y + p2.y) / 2 + NODE_H / 2;

                return (
                  <g
                    key={edge.id}
                    style={{ opacity, transition: 'opacity 180ms cubic-bezier(0.22,1,0.36,1)' }}
                  >
                    <path
                      d={d}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeDasharray={edge.kind === 'async' ? '4 4' : undefined}
                      markerEnd={marker}
                    />
                    {edge.label && (
                      <g transform={`translate(${midX}, ${midY})`}>
                        <rect
                          x={-16}
                          y={-8}
                          width={32}
                          height={15}
                          rx={4}
                          fill="#0E1014"
                          stroke="rgba(255,255,255,0.12)"
                          strokeWidth={0.8}
                        />
                        <text
                          x={0}
                          y={2.5}
                          textAnchor="middle"
                          fill="#A6B0C2"
                          fontSize="9.5"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Nodes */}
            <g>
              {NODES.map((node) => {
                const { x, y } = getNodePos(node);
                const isSelected = node.id === selectedNode.id;
                const isInContour = visibleNodeIds.has(node.id);

                let fill = '#15181F';
                let stroke = 'rgba(255,255,255,0.10)';
                let strokeWidth = 1;
                let dotColor = '#6E7787';
                let opacity = isInContour ? 1 : 0.22;

                if (node.criticality === 'tier0') dotColor = '#E05A5A';
                else if (node.criticality === 'critical') dotColor = '#E08E2B';
                else if (node.criticality === 'degradable') dotColor = '#D99B26';
                else dotColor = '#34B37E';

                if (mode === 'deps') {
                  const isUp = depsAnalysis.allUp.has(node.id);
                  const isDown = depsAnalysis.allDown.has(node.id);
                  if (isSelected) {
                    fill = '#1C2029';
                    stroke = '#E08E2B';
                    strokeWidth = 1.8;
                    opacity = 1;
                  } else if (depsAnalysis.directUp.has(node.id)) {
                    fill = '#1A1E26';
                    stroke = 'rgba(224,142,43,0.72)';
                    strokeWidth = 1.4;
                    opacity = 1;
                  } else if (depsAnalysis.directDown.has(node.id)) {
                    fill = '#181D24';
                    stroke = 'rgba(52,179,126,0.72)';
                    strokeWidth = 1.4;
                    opacity = 1;
                  } else if (isUp || isDown) {
                    fill = '#171B22';
                    stroke = 'rgba(255,255,255,0.22)';
                    opacity = isInContour ? 0.9 : 0.45;
                  } else {
                    opacity = isInContour ? 0.28 : 0.14;
                  }
                } else {
                  const impact = blastAnalysis.impactMap.get(node.id) ?? 'ok';
                  if (impact === 'failed') {
                    fill = '#251719';
                    stroke = '#E05A5A';
                    strokeWidth = 2;
                    dotColor = '#E05A5A';
                    opacity = 1;
                  } else if (impact === 'outage') {
                    fill = '#211618';
                    stroke = 'rgba(224,90,90,0.75)';
                    strokeWidth = 1.5;
                    dotColor = '#E05A5A';
                    opacity = 1;
                  } else if (impact === 'degraded') {
                    fill = '#221C14';
                    stroke = 'rgba(217,155,38,0.75)';
                    strokeWidth = 1.5;
                    dotColor = '#D99B26';
                    opacity = 1;
                  } else {
                    fill = '#141B19';
                    stroke = 'rgba(52,179,126,0.45)';
                    dotColor = '#34B37E';
                    opacity = isInContour ? 0.9 : 0.35;
                  }
                }

                return (
                  <g
                    key={node.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`${node.label} — ${node.sublabel}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(node.id)}
                    onKeyDown={(e) => handleNodeKeyDown(e, node.id)}
                    style={{
                      opacity,
                      cursor: 'pointer',
                      transition: 'opacity 180ms cubic-bezier(0.22,1,0.36,1)',
                    }}
                  >
                    <rect
                      x={x}
                      y={y}
                      width={NODE_W}
                      height={NODE_H}
                      rx={8}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                    />
                    <circle cx={x + 14} cy={y + 22} r={3.5} fill={dotColor} />
                    <text
                      x={x + 24}
                      y={y + 26}
                      fill="#ECEFF4"
                      fontSize="11.5"
                      fontWeight="500"
                      fontFamily="Golos Text, sans-serif"
                    >
                      {node.label}
                    </text>
                    <text
                      x={x + 12}
                      y={y + 47}
                      fill="#A6B0C2"
                      fontSize="9.2"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      {node.sublabel}
                    </text>
                    {node.failClosed && (
                      <rect
                        x={x + NODE_W - 14}
                        y={y + 8}
                        width={6}
                        height={6}
                        rx={1}
                        fill="#E08E2B"
                      />
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Node Highlight Legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border-hairline pt-3 text-xs text-muted">
          {mode === 'deps' ? (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] border border-accent bg-accent-soft" aria-hidden="true" />
                От кого зависит (Upstream)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] border border-status-ok bg-status-ok/15" aria-hidden="true" />
                Кто зависит от узла (Downstream)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[1px] bg-accent" aria-hidden="true" />
                Точка Fail-Closed
              </span>
            </>
          ) : (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] border border-status-danger bg-status-danger/15" aria-hidden="true" />
                Отказ / Fail-Closed (остановка)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] border border-status-warn bg-status-warn/15" aria-hidden="true" />
                Деградация (Fallback активен)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[3px] border border-status-ok bg-status-ok/15" aria-hidden="true" />
                Штатная работа
              </span>
            </>
          )}
        </div>
      </Panel>

      {/* Node Inspector */}
      <Panel padding="lg" className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-medium text-primary">{selectedNode.label}</h2>
              <Tag variant="neutral">{selectedNode.layerName}</Tag>
              <Tag variant={CRITICALITY_META[selectedNode.criticality].variant} dot>
                {CRITICALITY_META[selectedNode.criticality].label}
              </Tag>
              {selectedNode.failClosed && <Tag variant="accent">Fail-Closed</Tag>}
            </div>
            <p className="max-w-3xl text-sm leading-relaxed text-secondary">
              {selectedNode.description}
            </p>
          </div>
          <div className="space-y-1 text-left sm:text-right">
            <div className="font-mono text-xs text-primary">{selectedNode.protocol}</div>
            <div className="font-mono text-[11px] text-muted tabular-nums">
              {selectedNode.slaNote}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* Upstream */}
          <div className="rounded-control border border-border-hairline bg-canvas p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-medium text-secondary">
              <ArrowUpRight size={16} strokeWidth={1.5} className="text-accent" />
              <span>Зависит от (прямые Upstream)</span>
              <span className="ml-auto font-mono text-[11px] text-muted tabular-nums">
                {directUpNodes.length}
              </span>
            </div>
            {directUpNodes.length === 0 ? (
              <p className="text-xs text-muted">
                Листовой узел инфраструктуры: внешних синхронных зависимостей в схеме нет.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {directUpNodes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedId(n.id)}
                    className="rounded-control border border-border-hairline bg-elevated px-2.5 py-1.5 font-mono text-xs text-primary transition-colors duration-[120ms] hover:border-accent/60 hover:text-accent"
                  >
                    {n.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Downstream */}
          <div className="rounded-control border border-border-hairline bg-canvas p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-medium text-secondary">
              <ArrowDownLeft size={16} strokeWidth={1.5} className="text-status-ok" />
              <span>От него зависят (прямые Downstream)</span>
              <span className="ml-auto font-mono text-[11px] text-muted tabular-nums">
                {directDownNodes.length}
              </span>
            </div>
            {directDownNodes.length === 0 ? (
              <p className="text-xs text-muted">
                Терминальный клиентский или аудиторский узел: от него никто не зависит напрямую.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {directDownNodes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => setSelectedId(n.id)}
                    className="rounded-control border border-border-hairline bg-elevated px-2.5 py-1.5 font-mono text-xs text-primary transition-colors duration-[120ms] hover:border-status-ok/60 hover:text-status-ok"
                  >
                    {n.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Callout title="Поведение при отказе узла" tone={selectedNode.failClosed ? 'danger' : 'warn'}>
            {selectedNode.failureMode}
          </Callout>
          <Callout title="Механизм восстановления и fallback" tone="ok">
            {selectedNode.fallbackAction}
          </Callout>
        </div>
      </Panel>

      {/* Critical Failure Scenarios Matrix */}
      <Panel padding="md" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-3">
          <div>
            <h2 className="text-base font-medium text-primary">
              Матрица критических сценариев отказа
            </h2>
            <p className="mt-0.5 text-xs text-secondary">
              Нажмите на строку сценария, чтобы включить режим имитации отказа для этого узла на графе выше.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border-hairline text-muted">
                <th className="py-2.5 pr-4 font-medium">Отказавший узел</th>
                <th className="py-2.5 pr-4 font-medium">Режим реакции</th>
                <th className="py-2.5 pr-4 font-medium">Что продолжает работать</th>
                <th className="py-2.5 pr-4 font-medium">Что останавливается / деградирует</th>
                <th className="py-2.5 font-medium">Автоматическое действие</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {FAILURE_MATRIX.map((row) => {
                const isActive = mode === 'blast' && selectedNode.id === row.nodeId;
                return (
                  <tr
                    key={row.nodeId}
                    onClick={() => {
                      setMode('blast');
                      setSelectedId(row.nodeId);
                    }}
                    className={`cursor-pointer transition-colors duration-[120ms] ${
                      isActive ? 'bg-elevated' : 'hover:bg-elevated/50'
                    }`}
                  >
                    <td className="py-3 pr-4 font-mono text-primary">{row.title}</td>
                    <td className="py-3 pr-4">
                      <Tag variant={row.reactionVariant} dot>
                        {row.reaction}
                      </Tag>
                    </td>
                    <td className="py-3 pr-4 text-secondary">{row.keepsWorking}</td>
                    <td className="py-3 pr-4 text-secondary">{row.stopsOrDegrades}</td>
                    <td className="py-3 text-secondary">{row.autoAction}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </section>
  );
};
