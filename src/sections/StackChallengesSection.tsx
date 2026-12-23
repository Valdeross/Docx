import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Layers,
  ShieldAlert,
  Wrench,
  AlertCircle,
  CheckCircle2,
  ChevronsUpDown,
} from 'lucide-react';
import {
  SectionHeader,
  Panel,
  StatCard,
  Tag,
  Callout,
  SimpleTabs,
  type SimpleTabItem,
  type TagVariant,
} from '../components/ui';

type StackFilter =
  | 'all'
  | 'infra'
  | 'serving'
  | 'agents_ui'
  | 'rag'
  | 'security'
  | 'llmops';

interface StackRow {
  id: string;
  filterGroup: Exclude<StackFilter, 'all'>;
  layer: string;
  component: string;
  license: string;
  purpose: string;
  alternative: string;
  note?: string;
}

type RiskSeverity = 'all' | 'critical' | 'high' | 'medium';

interface RiskItem {
  id: string;
  title: string;
  severity: Exclude<RiskSeverity, 'all'>;
  category: string;
  symptom: string;
  rootCause: string;
  mitigation: string;
  controlMetric: string;
}

const STACK_ROWS: StackRow[] = [
  {
    id: 'os-cuda',
    filterGroup: 'infra',
    layer: 'ОС и GPU',
    component: 'Ubuntu 24.04 LTS + R570+ Open Kernel + CUDA 12.8+',
    license: 'GPL / NVIDIA EULA',
    purpose:
      'Поддержка драйверов Hopper (H100 NVL), открытые модули ядра для стабильной работы с MIG, FP8 и новыми версиями PyTorch/SGLang.',
    alternative: 'RHEL 9 / Rocky Linux 9',
  },
  {
    id: 'k8s-gpu',
    filterGroup: 'infra',
    layer: 'Оркестрация',
    component: 'Kubernetes 1.31/1.32 + NVIDIA GPU Operator + Cilium mTLS + Kueue',
    license: 'Apache 2.0',
    purpose:
      'Декларативное управление MIG-профилями, eBPF-сетевая изоляция и mTLS между подами, приоритетные очереди и справедливое квотирование GPU (WFQ / backfill).',
    alternative: 'HashiCorp Nomad / Docker Swarm',
  },
  {
    id: 'serving',
    filterGroup: 'serving',
    layer: 'Сервинг',
    component: 'SGLang (RadixAttention / HiCache / XGrammar) + vLLM v1 + HF TEI',
    license: 'Apache 2.0',
    purpose:
      'SGLang обеспечивает переиспользование KV-префиксов (до 65% hit rate), выгрузку KV в RAM/NVMe и строгий JSON/grammar-вывод; vLLM v1 служит резервным движком, HF TEI обслуживает эмбеддинги и reranker.',
    alternative: 'TensorRT-LLM / Triton Inference Server',
  },
  {
    id: 'agents',
    filterGroup: 'agents_ui',
    layer: 'Агенты и UI',
    component: 'LangGraph + MCP (Model Context Protocol)',
    license: 'MIT / Apache 2.0',
    purpose:
      'Графовая оркестрация состояний с чекпоинтами для HITL-подтверждений и лимитами шагов; MCP стандартизирует подключение инструментов с OBO-контекстом пользователя.',
    alternative: 'ADK / AutoGen / CrewAI',
  },
  {
    id: 'web-ui',
    filterGroup: 'agents_ui',
    layer: 'Агенты и UI',
    component: 'LibreChat',
    license: 'MIT',
    purpose:
      'Корпоративный веб-чат с SSO (OIDC через Keycloak), выбором моделей, цитированием RAG-источников и нативной поддержкой MCP без коммерческих ограничений по числу пользователей.',
    alternative: 'Open WebUI / собственный UI',
    note: 'Open WebUI требует сохранения брендинга или коммерческой лицензии при аудитории свыше 50 пользователей; для enterprise выбран LibreChat (MIT), а SCIM/offboarding закрывается через Keycloak и 5-минутную синхронизацию LDAPS.',
  },
  {
    id: 'ide-cli',
    filterGroup: 'agents_ui',
    layer: 'Агенты и UI',
    component: 'Continue.dev + Roo Code / Cline + OpenCode / Aider',
    license: 'Apache 2.0 / MIT',
    purpose:
      'IDE-плагины для FIM-автодополнения (<250 мс) и агентного рефакторинга плюс CLI-агенты для терминальных сценариев, работающие через единый OpenAI-совместимый LiteLLM endpoint.',
    alternative: 'Tabby / Cursor BYOK',
  },
  {
    id: 'qdrant',
    filterGroup: 'rag',
    layer: 'RAG и ETL',
    component: 'Qdrant (BQ 1-bit + FP16 memmap)',
    license: 'Apache 2.0',
    purpose:
      'Плотный векторный поиск и ранжирование ~200 млн чанков с memmap-выгрузкой на NVMe, жёсткой pre-фильтрацией по AD SID и recall@10 >95% при oversampling 3–4x (~25,6 ГБ RAM вместо ~1 ТБ для FP32 HNSW).',
    alternative: 'Milvus / Vespa / pgvector',
  },
  {
    id: 'opensearch',
    filterGroup: 'rag',
    layer: 'RAG и ETL',
    component: 'OpenSearch (только BM25 для RAG, без логов)',
    license: 'Apache 2.0',
    purpose:
      'Точный лексический поиск с русской морфологией по артикулам, приказам, ГОСТ и коду. Выделен строго под RAG-корпус, чтобы инфраструктурные логи не разрушали SLA p95 <750 мс.',
    alternative: 'Elasticsearch / Meilisearch / Vespa',
  },
  {
    id: 'etl-ocr',
    filterGroup: 'rag',
    layer: 'RAG и ETL',
    component: 'Docling + PaddleOCR-VL',
    license: 'MIT / Apache 2.0',
    purpose:
      'Извлечение структуры сложных таблиц, PDF и Office-документов (Docling) и пакетное распознавание 2,4 ТБ сканированных архивов в ночное окно 22:00–07:00 (PaddleOCR-VL через Kueue).',
    alternative: 'Unstructured / Marker',
  },
  {
    id: 'web-search',
    filterGroup: 'rag',
    layer: 'RAG и ETL',
    component: 'SearXNG + Trafilatura',
    license: 'AGPL-3.0 / Apache 2.0',
    purpose:
      'Self-hosted метапоиск в изолированной DMZ (только JSON API) за egress-прокси с allowlist/denylist, защитой от SSRF и безопасным извлечением чистого текста из HTML без JS-исполнения.',
    alternative: 'Внутренняя обёртка над Brave / Bing API',
  },
  {
    id: 'iam-gateway',
    filterGroup: 'security',
    layer: 'ИБ и DLP',
    component: 'Keycloak + Envoy / OPA + LiteLLM Proxy',
    license: 'Apache 2.0 / MIT',
    purpose:
      'Единая аутентификация (AD/LDAPS, OIDC, OBO RFC 8693), ABAC-политики доступа к моделям и инструментам, виртуальные ключи, fallback-маршрутизация, RPM/TPM-лимиты и учёт токенов.',
    alternative: 'Kong AI Gateway / Bifrost',
  },
  {
    id: 'dlp-guard',
    filterGroup: 'security',
    layer: 'ИБ и DLP',
    component: 'Presidio / Natasha / ruBERT-NER + Qwen3Guard-4B',
    license: 'MIT / Apache 2.0',
    purpose:
      'Многослойная проверка исходящих веб-запросов на ИНН/СНИЛС/ОГРН/паспорта/секреты (fail-closed) и синхронная фильтрация промптов и ответов на инъекции и токсичность на MIG-слайсе.',
    alternative: 'NeMo Guardrails / Llama Guard 3',
  },
  {
    id: 'sandbox',
    filterGroup: 'security',
    layer: 'ИБ и DLP',
    component: 'Kata Containers / Firecracker microVMs',
    license: 'Apache 2.0',
    purpose:
      'Аппаратная KVM-изоляция для запуска кода и анализа файлов субагентами: read-only rootfs, отсутствие сети (--network=none), эфемерный том 1–2 ГБ и строгий таймаут 30–60 с.',
    alternative: 'gVisor / Sysbox',
  },
  {
    id: 'langfuse',
    filterGroup: 'llmops',
    layer: 'Наблюдаемость',
    component: 'Langfuse v3 (ClickHouse) + OpenTelemetry / OpenLLMetry',
    license: 'MIT / Apache 2.0',
    purpose:
      'Сквозная трассировка цепочек оркестратора, стоимость вызовов, латентность и оценка качества. Редакция ПДн выполняется на OTel Collector до записи в ClickHouse.',
    alternative: 'Arize Phoenix / MLflow Tracing',
  },
  {
    id: 'metrics-logs',
    filterGroup: 'llmops',
    layer: 'Наблюдаемость',
    component: 'NVIDIA DCGM Exporter + VictoriaMetrics + Grafana + Loki',
    license: 'Apache 2.0 / AGPL-3.0',
    purpose:
      'Телеметрия H100 (HBM3, NVLink, ECC, t°), долгосрочные метрики KV-cache/TTFT/TPOT в VictoriaMetrics и централизованный сбор логов в Loki отдельно от RAG-кластера.',
    alternative: 'Prometheus / Thanos / Vector',
  },
  {
    id: 'supply-chain',
    filterGroup: 'llmops',
    layer: 'Supply Chain и Evals',
    component: 'Harbor + MinIO (Object Lock WORM) + OpenBao / Vault + ModelScan / Trivy + ArgoCD',
    license: 'Apache 2.0 / MPL-2.0',
    purpose:
      'Air-gap реестр образов и весов, неизменяемый WORM-буфер аудита перед SIEM, управление секретами без привязки к BSL-лицензии, проверка чекпоинтов на pickle RCE и GitOps-доставка.',
    alternative: 'JFrog Artifactory / HashiCorp Vault (BSL)',
  },
  {
    id: 'evals',
    filterGroup: 'llmops',
    layer: 'Supply Chain и Evals',
    component: 'RAGAS / DeepEval + Promptfoo / Garak / PyRIT',
    license: 'Apache 2.0 / MIT',
    purpose:
      'Регрессионные прогоны RAG по Golden Dataset (faithfulness, recall, tool-calling JSON) и автоматизированный red-teaming на джейлбрейки, утечки и непрямые инъекции перед релизом.',
    alternative: 'TruLens / inspect_ai',
  },
];

const RISK_ITEMS: RiskItem[] = [
  {
    id: 'R-01',
    title: 'NVLink-топология H100 NVL и NUMA',
    severity: 'high',
    category: 'Инфраструктура',
    symptom:
      'Просадка пропускной способности и рост TTFT при TP=2 в 2–3 раза относительно расчётного FP8-профиля, загрузка шины UPI между сокетами Xeon.',
    rootCause:
      'H100 NVL объединяются мостами NVLink строго попарно (2-way NVLink 600 ГБ/с). При случайном планировании подов пара разносится между разными NUMA-узлами и NVLink-доменами, а включённый ACS ломает PCIe P2P.',
    mitigation:
      'Закрепить жёсткую привязку GPU0–GPU1 через Topology Manager (single-numa-node), отключить ACS в BIOS при поддержке платформы и проверять матрицу nvidia-smi topo -m (NV2) перед вводом в эксплуатацию.',
    controlMetric: 'Проверка: nvidia-smi topo -m · NV2 внутри пары TP=2',
  },
  {
    id: 'R-02',
    title: 'MIG Multi-Container Pod в Kubernetes',
    severity: 'medium',
    category: 'Kubernetes и GPU',
    symptom:
      'Второй под с эмбеддингами или reranker зависает в состоянии Pending с ошибкой нехватки ресурса nvidia.com/mig-1g.12gb, хотя VRAM занята менее чем на 30%.',
    rootCause:
      'Один аппаратный MIG-слайс невозможно примонтировать одновременно в два отдельных Pod без включения Time-Slicing; при ручном создании 3g.47gb в слотах 0–3 второй 1g.12gb также не помещается по геометрии Hopper.',
    mitigation:
      'Упаковывать пары лёгких моделей в единый Multi-Container Pod с общим MIG-слайсом (3g.47gb и 1g.12gb) и задавать профиль GPU5 атомарно через MIG Manager: 2g.24gb {0,1}, 1g.12gb {2}, 1g.12gb {3}, 3g.47gb {4..7}.',
    controlMetric: 'Проверка: nvidia-smi mig -lgi · 7/7 SMs, 8/8 mem slices',
  },
  {
    id: 'R-03',
    title: '30 ТБ SSD: сырая vs полезная (usable) ёмкость',
    severity: 'critical',
    category: 'Хранилище',
    symptom:
      'Через несколько недель после старта индексы Qdrant, буфер ClickHouse/WORM и локальные снапшоты упираются в 95% заполнения, блокируя blue/green-переиндексацию и обновления весов.',
    rootCause:
      'Спецификация «30 ТБ SSD» часто означает сырой (raw) объём. При RAID-10 полезная ёмкость падает вдвое — до ~15 ТБ, чего недостаточно для 19,5 ТБ проектного бюджета с запасом 35%.',
    mitigation:
      'Зафиксировать в договоре поставки 30 ТБ полезной (usable) ёмкости после RAID и оставлять 10+ ТБ исходников на внешнем NAS/S3. Если доступны только 15 ТБ usable, сократить NVMe HiCache (до 1 ТБ), веса (до 2,5 ТБ), observability (до 2 ТБ) и снапшоты (до 1 ТБ).',
    controlMetric: 'Порог: headroom NVMe не менее 20% (6 ТБ при 30 ТБ usable)',
  },
  {
    id: 'R-04',
    title: '«Зомби-документы» в нормативной базе',
    severity: 'medium',
    category: 'RAG и данные',
    symptom:
      'Чат отвечает уверенно со ссылкой на реальный PDF вроде Регламент_v2_финал_2021.pdf, но цитирует утративший силу лимит или устаревшую процедуру.',
    rootCause:
      'Отсутствие обязательных полей жизненного цикла (status, effective_date, doc_version) при импорте файлов из SMB/SharePoint и несинхронная обработка удалений и архивирования источников.',
    mitigation:
      'Ввести строгую схему метаданных (status: active / obsolete / draft, effective_date, doc_version, superseded_by), применять pre-filter status=active по умолчанию и настроить регулярную propagation-синхронизацию удалений.',
    controlMetric: 'SLA ETL: удаление/архив отражается в индексе за ≤ 15 мин',
  },
  {
    id: 'R-05',
    title: 'Разделение OpenSearch (RAG) и Loki (логи)',
    severity: 'high',
    category: 'Наблюдаемость и RAG',
    symptom:
      'Во время пика ошибок или переиндексации микросервисов задержка поиска по нормативной базе вырастает с 250 мс до 3–5 секунд, а ответы чата падают по таймауту.',
    rootCause:
      'Совместное размещение инфраструктурных логов и BM25-индексов RAG в одном кластере OpenSearch вызывает конкуренцию по IOPS, вымывание Page Cache и длительные паузы JVM GC.',
    mitigation:
      'Строго разделить контуры: OpenSearch хранит только BM25-индексы корпоративной базы знаний; все прикладные и системные логи направляются в Loki с отдельными лимитами RAM/диска и политикой retention.',
    controlMetric: 'SLA поиска: p95 hybrid RAG < 750 мс независимо от лог-нагрузки',
  },
  {
    id: 'R-06',
    title: 'Context Explosion и зацикливание агентов',
    severity: 'high',
    category: 'Агенты и сервинг',
    symptom:
      'Одиночный агентный запрос выполняет 15 шагов по 30K токенов, растягивая время ответа до ~120 с и вытесняя KV-кэш остальных пользователей кластера.',
    rootCause:
      'Бесконтрольное накопление полных выводов MCP-инструментов и веб-страниц в контексте оркестратора без лимитов глубины графа и обрезки/суммаризации промежуточных результатов.',
    mitigation:
      'Включить Circuit Breaker на уровне LangGraph и LiteLLM (максимум 10 шагов, 50K выходных токенов, 180 с таймаут), сжимать длинные выходы инструментов изолированным суммаризатором и использовать RadixAttention + Semantic Cache.',
    controlMetric: 'Лимит: ≤ 10 шагов · ≤ 50K output tok · ≤ 180 с на запуск',
  },
  {
    id: 'R-07',
    title: 'Утечка ПДн через трейсы Langfuse и логи',
    severity: 'critical',
    category: 'Безопасность и ИБ',
    symptom:
      'Оператор поддержки или аналитик LLMOps видит ФИО, ИНН, выдержки из договоров и исходный код в интерфейсе трассировки и логах контейнеров.',
    rootCause:
      'Платформа наблюдаемости превращается в теневую копию конфиденциальных данных, если сырые промпты и ответы записываются в ClickHouse/Loki в обход DLP-редактирования и ролевой модели.',
    mitigation:
      'Ставить процессор редактирования ПДн и секретов на OpenTelemetry Collector до экспорта в Langfuse v3, включить RBAC-маскирование payload, запретить запись сырых промптов в Loki и хранить в WORM-аудите только метаданные и хэши.',
    controlMetric: 'Контроль: 0 необработанных ПДн в выборках ClickHouse и Loki',
  },
  {
    id: 'R-08',
    title: 'Регрессии при обновлении весов моделей',
    severity: 'high',
    category: 'LLMOps и качество',
    symptom:
      'После планового обновления чекпоинта ломается JSON-схема tool-calling, падает точность ответов на русском языке или усиливаются ложные отказы guardrails.',
    rootCause:
      'Прямая замена весов за продакшен-алиасом без автоматической регрессионной проверки и поэтапного распределения трафика.',
    mitigation:
      'Прогонять каждый новый артефакт через staging-конвейер (Golden Dataset в RAGAS/DeepEval + Promptfoo/Garak), затем выполнять канареечную выкладку 5% → 25% → 100% через веса LiteLLM с мгновенным откатом алиаса.',
    controlMetric: 'Гейт релиза: JSON validity ≥ 99% · regression ≤ 1% от baseline',
  },
  {
    id: 'R-09',
    title: 'Supply Chain моделей (pickle RCE)',
    severity: 'critical',
    category: 'Supply Chain ИБ',
    symptom:
      'Загрузка стороннего или скомпрометированного чекпоинта приводит к выполнению произвольного кода на GPU-хосте при десериализации весов.',
    rootCause:
      'Классические форматы PyTorch (.bin, .pt) основаны на Python pickle, который допускает выполнение кода во время чтения файла; прямой доступ кластера к публичному Hugging Face расширяет поверхность атаки.',
    mitigation:
      'Полный air-gap через внутреннее зеркало Harbor + MinIO, жёсткая политика safetensors-only, обязательное сканирование ModelScan и Trivy в CI, проверка контрольных сумм SHA-256 и подпись артефактов до промоушена в прод.',
    controlMetric: 'Политика: 0 файлов .bin/.pt в prod-реестре · SHA-256 verified',
  },
  {
    id: 'R-10',
    title: 'Отказ 1 GPU в конфигурации 1×6',
    severity: 'critical',
    category: 'Отказоустойчивость',
    symptom:
      'Сбой одной карты H100 NVL (Xid / ECC uncorrectable) останавливает флагманский оркестратор на паре GPU0–1 или выводит из строя все сервисы MIG на GPU5.',
    rootCause:
      'Единый узел 1×6 является точкой единого отказа (SPOF) на уровне сервера, питания и NVLink-пар при отсутствии горячего резервного узла.',
    mitigation:
      'Настроить автоматический Degraded Mode в LiteLLM: при падении GPU0–1 алиас corp-orchestrator переключается на Muse-Glimmer-1.5-30B (GPU4) или Qwen4-35B-A3B на выживших картах; зафиксировать ЗИП/NBD SLA. Для SLA 99,9% предусмотреть переход на 3×2 multi-node HA.',
    controlMetric: 'Failover: автопереключение алиаса < 30 с · NBD/ЗИП на площадке',
  },
];

const STACK_FILTER_META: { id: StackFilter; label: string }[] = [
  { id: 'all', label: 'Все' },
  { id: 'infra', label: 'Инфра' },
  { id: 'serving', label: 'Сервинг' },
  { id: 'agents_ui', label: 'Агенты и UI' },
  { id: 'rag', label: 'RAG и поиск' },
  { id: 'security', label: 'Безопасность' },
  { id: 'llmops', label: 'LLMOps' },
];

const SEVERITY_META: Record<
  Exclude<RiskSeverity, 'all'>,
  { label: string; tagVariant: TagVariant }
> = {
  critical: { label: 'Критический', tagVariant: 'danger' },
  high: { label: 'Высокий', tagVariant: 'warn' },
  medium: { label: 'Средний', tagVariant: 'neutral' },
};

export const StackChallengesSection: React.FC = () => {
  const [stackFilter, setStackFilter] = useState<StackFilter>('all');
  const [severityFilter, setSeverityFilter] = useState<RiskSeverity>('all');
  const [expandedIds, setExpandedIds] = useState<string[]>(['R-01', 'R-03']);

  const stackTabs: SimpleTabItem[] = useMemo(
    () =>
      STACK_FILTER_META.map((item) => ({
        id: item.id,
        label: item.label,
        count:
          item.id === 'all'
            ? STACK_ROWS.length
            : STACK_ROWS.filter((r) => r.filterGroup === item.id).length,
      })),
    [],
  );

  const visibleStackRows = useMemo(
    () =>
      stackFilter === 'all'
        ? STACK_ROWS
        : STACK_ROWS.filter((r) => r.filterGroup === stackFilter),
    [stackFilter],
  );

  const riskCounts = useMemo(
    () => ({
      all: RISK_ITEMS.length,
      critical: RISK_ITEMS.filter((r) => r.severity === 'critical').length,
      high: RISK_ITEMS.filter((r) => r.severity === 'high').length,
      medium: RISK_ITEMS.filter((r) => r.severity === 'medium').length,
    }),
    [],
  );

  const severityTabs: SimpleTabItem[] = useMemo(
    () => [
      { id: 'all', label: 'Все', count: riskCounts.all },
      { id: 'critical', label: 'Критический', count: riskCounts.critical },
      { id: 'high', label: 'Высокий', count: riskCounts.high },
      { id: 'medium', label: 'Средний', count: riskCounts.medium },
    ],
    [riskCounts],
  );

  const visibleRisks = useMemo(
    () =>
      severityFilter === 'all'
        ? RISK_ITEMS
        : RISK_ITEMS.filter((r) => r.severity === severityFilter),
    [severityFilter],
  );

  const uniqueLayerCount = useMemo(
    () => new Set(STACK_ROWS.map((r) => r.layer)).size,
    [],
  );

  const allVisibleExpanded =
    visibleRisks.length > 0 && visibleRisks.every((r) => expandedIds.includes(r.id));

  const toggleRisk = (id: string) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleAllVisible = () => {
    if (allVisibleExpanded) {
      const visibleSet = new Set(visibleRisks.map((r) => r.id));
      setExpandedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    } else {
      setExpandedIds((prev) => Array.from(new Set([...prev, ...visibleRisks.map((r) => r.id)])));
    }
  };

  return (
    <section aria-label="Стек и сложности внедрения" className="space-y-8">
      <SectionHeader
        code="05 / Стек и сложности"
        title="Полный технический стек и реестр рисков"
        subtitle="Проверенные open-source компоненты по 8 архитектурным слоям без лицензионных ловушек, а также 10 практических проблем внедрения enterprise AI-кластера с конкретными инженерными мерами снижения риска."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Архитектурных слоёв"
          value={String(uniqueLayerCount)}
          delta="от ОС и драйверов до evals"
          deltaTone="neutral"
        />
        <StatCard
          label="Базовых позиций стека"
          value={String(STACK_ROWS.length)}
          delta="100% self-hosted / air-gap"
          deltaTone="ok"
        />
        <StatCard
          label="Реестр ловушек внедрения"
          value={String(riskCounts.all)}
          delta={`${riskCounts.high} высоких · ${riskCounts.medium} средних`}
          deltaTone="warn"
        />
        <StatCard
          label="Критических рисков"
          value={String(riskCounts.critical)}
          delta="закрыты контролями и SLA"
          deltaTone="danger"
        />
      </div>

      {/* Block 1: Filterable Technical Stack Matrix */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-primary">
              <Layers size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
              <h2 className="text-lg font-medium tracking-tight">Матрица технического стека</h2>
            </div>
            <p className="mt-1 text-sm text-secondary">
              Совместимые по лицензиям и интерфейсам компоненты для эксплуатации в закрытом контуре.
            </p>
          </div>
          <SimpleTabs
            tabs={stackTabs}
            activeId={stackFilter}
            onChange={(id) => setStackFilter(id as StackFilter)}
          />
        </div>

        <Panel padding="sm" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-hairline text-xs text-muted">
                  <th scope="col" className="px-4 py-3 font-medium">
                    Слой
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Компонент
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Лицензия
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Назначение и обоснование
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Альтернатива
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {visibleStackRows.map((row) => (
                  <tr
                    key={row.id}
                    className="align-top transition-colors duration-[120ms] hover:bg-elevated/60"
                  >
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <Tag variant="neutral">{row.layer}</Tag>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-primary">
                      <div>{row.component}</div>
                      {row.note && (
                        <div className="mt-1.5 flex items-start gap-1.5 text-xs font-normal leading-relaxed text-status-warn">
                          <AlertCircle
                            size={16}
                            strokeWidth={1.5}
                            className="mt-0.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>{row.note}</span>
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <span className="font-mono text-xs text-secondary">{row.license}</span>
                    </td>
                    <td className="max-w-md px-4 py-3.5 leading-relaxed text-secondary">
                      {row.purpose}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-xs text-muted">{row.alternative}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Callout title="Лицензионная оговорка: LibreChat (MIT) вместо Open WebUI" tone="warn">
            Open WebUI содержит дополнительное условие по сохранению брендинга для инсталляций
            свыше 50 пользователей. Выбор LibreChat (MIT) снимает юридический риск на масштабе всей
            компании; нативная поддержка MCP и SSO через Keycloak покрывает пользовательские
            сценарии без сторонних лицензионных платежей.
          </Callout>
          <Callout title="Разделение хранилищ и секретов" tone="accent">
            OpenSearch выделен исключительно под BM25-поиск по базе знаний, а логи собираются в
            Loki. Для секретов зафиксирован OpenBao (MPL-2.0) как открытая замена HashiCorp Vault
            (BSL), а аудит хранится в MinIO с режимом Object Lock (WORM) перед отправкой в SIEM.
          </Callout>
        </div>
      </div>

      {/* Block 2: Registry of 10 Critical Deployment Challenges */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-primary">
              <ShieldAlert size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
              <h2 className="text-lg font-medium tracking-tight">
                Реестр 10 критических сложностей и скрытых ловушек
              </h2>
            </div>
            <p className="mt-1 text-sm text-secondary">
              Типичные отказы на стыке железа, Kubernetes, RAG и безопасности с готовыми мерами
              профилактики.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <SimpleTabs
              tabs={severityTabs}
              activeId={severityFilter}
              onChange={(id) => setSeverityFilter(id as RiskSeverity)}
            />
            <button
              type="button"
              onClick={toggleAllVisible}
              className="inline-flex items-center gap-1.5 rounded-control border border-border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-secondary transition-colors duration-[120ms] hover:border-border-strong hover:text-primary"
            >
              <ChevronsUpDown size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>{allVisibleExpanded ? 'Свернуть все' : 'Раскрыть все'}</span>
            </button>
          </div>
        </div>

        <div className="space-y-2.5">
          {visibleRisks.map((risk) => {
            const isOpen = expandedIds.includes(risk.id);
            const meta = SEVERITY_META[risk.severity];
            const panelId = `risk-panel-${risk.id}`;
            const buttonId = `risk-button-${risk.id}`;

            return (
              <div
                key={risk.id}
                className={`rounded-panel border bg-surface transition-colors duration-[120ms] ${
                  isOpen ? 'border-border-strong' : 'border-border-hairline hover:border-border-strong'
                }`}
              >
                <h3>
                  <button
                    id={buttonId}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => toggleRisk(risk.id)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                  >
                    <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:flex-nowrap">
                      <span className="shrink-0 font-mono text-xs text-muted tabular-nums">
                        {risk.id}
                      </span>
                      <span className="text-sm font-medium text-primary sm:text-[15px]">
                        {risk.title}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden text-xs text-muted md:inline">{risk.category}</span>
                      <Tag variant={meta.tagVariant} dot>
                        {meta.label}
                      </Tag>
                      <ChevronDown
                        size={16}
                        strokeWidth={1.5}
                        className={`text-muted transition-transform duration-[220ms] ease-out ${
                          isOpen ? 'rotate-180 text-primary' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                </h3>

                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  className={`grid transition-[grid-template-rows,opacity] duration-[220ms] ease-out ${
                    isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="border-t border-border-hairline px-5 py-4">
                      <div className="mb-3 flex items-center justify-between gap-2 md:hidden">
                        <span className="text-xs text-muted">Категория: {risk.category}</span>
                      </div>

                      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                        <div className="rounded-control border border-border-hairline bg-canvas/60 p-3.5">
                          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-status-danger">
                            <AlertCircle size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span>Симптом / проблема</span>
                          </div>
                          <p className="text-sm leading-relaxed text-secondary">{risk.symptom}</p>
                        </div>

                        <div className="rounded-control border border-border-hairline bg-canvas/60 p-3.5">
                          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-status-warn">
                            <Wrench size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span>Первопричина</span>
                          </div>
                          <p className="text-sm leading-relaxed text-secondary">{risk.rootCause}</p>
                        </div>

                        <div className="rounded-control border border-border-hairline bg-canvas/60 p-3.5">
                          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-status-ok">
                            <CheckCircle2 size={16} strokeWidth={1.5} aria-hidden="true" />
                            <span>Инженерное решение</span>
                          </div>
                          <p className="text-sm leading-relaxed text-secondary">
                            {risk.mitigation}
                          </p>
                        </div>
                      </div>

                      <div className="mt-3 flex items-center gap-2 font-mono text-xs text-muted">
                        <span
                          className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                          aria-hidden="true"
                        />
                        <span>{risk.controlMetric}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
