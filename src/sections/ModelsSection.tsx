import React, { useMemo, useState } from 'react';
import {
  Cpu,
  Gauge,
  Layers,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Zap,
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

type GpuSlotId = 'gpu01' | 'gpu2' | 'gpu3' | 'gpu4' | 'gpu5';
type MigSliceId = '3g' | '2g' | '1g_rag' | '1g_guard';
type UserTier = 25 | 100 | 250 | 500;
type WorkloadProfileId = 'chat_rag' | 'ide' | 'orchestrator' | 'mixed_peak';
type ModelFocusId = 'all' | 'orchestrator' | 'chat_rag' | 'code_dense' | 'edge_mig';
type SlaStatus = 'ok' | 'warn' | 'danger';

interface MigSliceSpec {
  id: MigSliceId;
  profile: string;
  placement: string;
  vramGb: number;
  models: string[];
  license: string;
  quantization: string;
  weightsGb: number;
  bufferLabel: string;
  bufferGb: number;
  runtimeGb: number;
  engine: string;
  role: string;
  latencyTarget: string;
  notes: string;
}

interface GpuSlotSpec {
  id: GpuSlotId;
  label: string;
  shortTitle: string;
  capacityGb: number;
  topology: string;
  modelId: string;
  architecture: string;
  license: string;
  quantization: string;
  parallelism: string;
  engine: string;
  weightsGb: number;
  kvCacheGb: number;
  runtimeGb: number;
  maxContext: string;
  role: string;
  highlights: string[];
  upgradeNote?: string;
}

interface WorkloadModelSpec {
  id: string;
  name: string;
  placement: string;
  engine: string;
  focus: Exclude<ModelFocusId, 'all'>;
  kind: 'llm' | 'encoder';
  replicas: number;
  baseUserShare: Record<WorkloadProfileId, number>;
  /** Single-user peak decode tok/s at minimal batch (LLM only). */
  peakTokPerUser: number;
  /** Effective max cluster decode tok/s across replicas before heavy saturation. */
  maxClusterTokPerSec: number;
  /** Base TTFT in ms at low load (with ~45-65% RadixAttention prefix cache hit). */
  baseTtftMs: number;
  /** Active concurrent requests before TTFT climbs noticeably. */
  ttftKneeUsers: number;
  /** KV/buffer utilization slope coefficient. */
  kvUsersLimit: number;
  /** Peak throughput in req/s for non-decode encoders/classifiers. */
  maxReqPerSec?: number;
  /** Max allowed TTFT / latency for SLA green. */
  slaOkMs: number;
  /** Latency above which workload enters queue / red SLA. */
  slaWarnMs: number;
  /** Short technical annotation rendered below model title. */
  note: string;
}

interface SimulatedRow {
  spec: WorkloadModelSpec;
  activeUsers: number;
  ttftMs: number;
  tokPerUser: number | null;
  clusterThroughput: number;
  throughputUnit: 'tok/s' | 'req/s';
  kvPercent: number;
  sla: SlaStatus;
}

interface EngineRow {
  name: string;
  role: string;
  cacheArch: string;
  structuredOut: string;
  quantization: string;
  multiLora: string;
  pros: string;
  tradeoffs: string;
  isPrimary?: boolean;
}

interface SpecializationRow {
  task: string;
  choice: 'native' | 'dedicated' | 'etl';
  choiceLabel: string;
  model: string;
  gpuPlacement: string;
  rationale: string;
}

const MIG_SLICES: MigSliceSpec[] = [
  {
    id: '3g',
    profile: '3g.47gb',
    placement: '{4,5,6,7}',
    vramGb: 46.5,
    models: ['Qwen/Qwen3-VL-Embedding-8B', 'Qwen/Qwen3-VL-Reranker-8B'],
    license: 'Apache 2.0',
    quantization: 'FP16 (BF16 совместимо)',
    weightsGb: 32.0,
    bufferLabel: 'Batch и vision buffer',
    bufferGb: 10.5,
    runtimeGb: 4.0,
    engine: 'vLLM v1 (Pooling / Score API)',
    role: 'Визуальный RAG-поиск по сканам PDF, чертежам, таблицам и графикам',
    latencyTarget: '140–260 мс (top-20 rerank)',
    notes:
      'Multi-container Pod: ~16 ГБ веса на энкодер и ~16 ГБ на реранкер. Выделенный слайс необходим для массовой индексации изображений без вытеснения KV-кэша чат-моделей.',
  },
  {
    id: '2g',
    profile: '2g.24gb',
    placement: '{0,1}',
    vramGb: 23.25,
    models: ['Qwen/Qwen3.5-9B'],
    license: 'Apache 2.0',
    quantization: 'FP8',
    weightsGb: 10.0,
    bufferLabel: 'KV-cache (FIM prefix)',
    bufferGb: 11.0,
    runtimeGb: 2.25,
    engine: 'SGLang (low-latency FIM)',
    role: 'IDE FIM автодополнение кода (<250 мс) и DLP Query Anonymizer',
    latencyTarget: '110–220 мс (TTFT)',
    notes:
      'Короткие окна Fill-in-the-Middle и пре-анонимизация запросов к веб-поиску делят общий слайс с жёстким приоритетом очередей для IDE-подсказок.',
  },
  {
    id: '1g_rag',
    profile: '1g.12gb',
    placement: '{2}',
    vramGb: 11.6,
    models: ['BAAI/bge-m3', 'BAAI/bge-reranker-v2-m3'],
    license: 'MIT / Apache 2.0',
    quantization: 'FP16',
    weightsGb: 3.4,
    bufferLabel: 'Batch buffer (dense+sparse)',
    bufferGb: 6.5,
    runtimeGb: 1.7,
    engine: 'HF TEI',
    role: 'Сверхбыстрый русскоязычный гибридный поиск (dense + sparse) и rerank',
    latencyTarget: '25–65 мс на батч',
    notes:
      'Multi-container Pod на Rust-движке HF TEI. Обеспечивает высокую пропускную способность для текстового контура Qdrant + OpenSearch с минимальным следом VRAM.',
  },
  {
    id: '1g_guard',
    profile: '1g.12gb',
    placement: '{3}',
    vramGb: 11.6,
    models: ['Qwen/Qwen3Guard-4B'],
    license: 'Apache 2.0',
    quantization: 'FP8',
    weightsGb: 4.3,
    bufferLabel: 'KV-cache и batch',
    bufferGb: 5.6,
    runtimeGb: 1.7,
    engine: 'vLLM v1',
    role: 'Синхронная проверка Input/Output Safety, prompt injection и jailbreak',
    latencyTarget: '45–95 мс на проверку',
    notes:
      'Вызывается синхронно в шлюзе до и после LLM. Изолированный MIG-слайс исключает влияние пиков генерации чата на время срабатывания политик безопасности.',
  },
];

const GPU_SLOTS: GpuSlotSpec[] = [
  {
    id: 'gpu01',
    label: 'GPU0–1',
    shortTitle: 'Qwen3.5-122B-A10B',
    capacityGb: 188,
    topology: 'NVLink 600 ГБ/с · 2× 7g.94gb',
    modelId: 'Qwen/Qwen3.5-122B-A10B',
    architecture: 'MoE (122B total / ~10B active)',
    license: 'Apache 2.0',
    quantization: 'FP8',
    parallelism: 'TP=2 (NVLink)',
    engine: 'SGLang',
    weightsGb: 124.0,
    kvCacheGb: 48.0,
    runtimeGb: 16.0,
    maxContext: '262K (расширяемо через HiCache)',
    role: 'Флагманский оркестратор, сложное рассуждение, планирование субагентов, архитектурное ревью',
    highlights: [
      'Две карты H100 NVL связаны мостом NVLink для низкой задержки all-reduce при TP=2.',
      'Сброс «тёплого» KV-кэша в Tier-1 RAM HiCache (112 ГБ) и Tier-2 NVMe (2 ТБ).',
      'Обработка только сложных веток: типовой чат уходит на реплики Qwen4-35B-A3B.',
    ],
    upgradeNote:
      'Слот 188 ГБ NVLink сохранён upgrade-ready под будущие open-weight чекпоинты Qwen4-100B+ без изменения топологии сети и охлаждения.',
  },
  {
    id: 'gpu2',
    label: 'GPU2',
    shortTitle: 'Qwen4-35B-A3B #1',
    capacityGb: 94,
    topology: 'PCIe Gen5 · 7g.94gb (Replica #1)',
    modelId: 'Qwen/Qwen4-35B-A3B',
    architecture: 'Gated DeltaNet + QSA + MoE (256 exp.) + PLE (~3.8B active)',
    license: 'Apache 2.0',
    quantization: 'FP8',
    parallelism: 'TP=1 (независимая реплика)',
    engine: 'SGLang',
    weightsGb: 60.2,
    kvCacheGb: 25.8,
    runtimeGb: 8.0,
    maxContext: '1M (нативный)',
    role: 'Корпоративный чат, RAG-ответы, быстрые субагенты, нативное зрение (фото/графики/видео)',
    highlights: [
      '~35B backbone + ~20,5B PLE ≈ 56B общий след параметров (~60,2 ГБ в FP8 против ~114 ГБ в BF16).',
      'Гибридный Gated DeltaNet радикально уменьшает объём KV-кэша на длинном контексте.',
      'Не требует отдельной VLM-модели для описания скриншотов и схем в чате.',
    ],
  },
  {
    id: 'gpu3',
    label: 'GPU3',
    shortTitle: 'Qwen4-35B-A3B #2',
    capacityGb: 94,
    topology: 'PCIe Gen5 · 7g.94gb (Replica #2)',
    modelId: 'Qwen/Qwen4-35B-A3B',
    architecture: 'Gated DeltaNet + QSA + MoE (256 exp.) + PLE (~3.8B active)',
    license: 'Apache 2.0',
    quantization: 'FP8',
    parallelism: 'TP=1 (актив-актив с GPU2)',
    engine: 'SGLang',
    weightsGb: 60.2,
    kvCacheGb: 25.8,
    runtimeGb: 8.0,
    maxContext: '1M (нативный)',
    role: 'Балансировка корпоративного чата и RAG, пул параллельных субагентов и tool-calling',
    highlights: [
      'KV-cache aware роутинг распределяет сессии с общими префиксами нормативки между GPU2 и GPU3.',
      'Сохраняет работу массового чата на 50% ёмкости при обслуживании или сбое одной карты.',
      'Суммарно пара GPU2–3 обеспечивает ~51,6 ГБ HBM3 под активный KV-кэш DeltaNet/QSA.',
    ],
  },
  {
    id: 'gpu4',
    label: 'GPU4',
    shortTitle: 'Muse-Glimmer-1.5-30B',
    capacityGb: 94,
    topology: 'PCIe Gen5 · 7g.94gb',
    modelId: 'meta-models/Muse-Glimmer-1.5-30B',
    architecture: 'Dense 29.6B (52 слоя, local-global 2048, GQA 32Q/2KV) + ViT-G/14',
    license: 'Apache 2.0 (Meta*)',
    quantization: 'FP8 + DFlash-2',
    parallelism: 'TP=1 + speculative drafter',
    engine: 'vLLM v1 + DFlash-2',
    weightsGb: 35.0,
    kvCacheGb: 49.0,
    runtimeGb: 10.0,
    maxContext: '1M+ (1 048 576)',
    role: 'Автономные IDE/CLI кодинг-агенты, рефакторинг, терминал и автоматизация (DeepSWE 74,1%)',
    highlights: [
      'Веса 31,0 ГБ FP8 + 4,0 ГБ DFlash-2 drafter; GQA 32Q/2KV и локально-глобальное внимание экономят KV-кэш на длинном контексте.',
      'Лидер до 40B по агентам: DeepSWE v1.1 ~74,1%, Terminal-Bench 4.1 ~34,9%, AutomationBench ~65,0%; чаще отказывается, чем галлюцинирует.',
      'Комплаенс РФ/КИИ: Apache-2.0, но требуется согласование ИБ/юристов из-за происхождения (Meta); drop-in fallback — Qwen3.5-27B Dense.',
    ],
  },
  {
    id: 'gpu5',
    label: 'GPU5 MIG',
    shortTitle: '4 изолированных слайса',
    capacityGb: 94,
    topology: 'MIG 7/7 SMs · 8/8 mem slices (92,95 ГБ usable + 1,05 ГБ резерв)',
    modelId: 'Мультимодельный контур (4 MIG-слайса)',
    architecture: 'Аппаратное разделение SM и каналов памяти Hopper',
    license: 'Apache 2.0 / MIT',
    quantization: 'FP8 / FP16 по задаче',
    parallelism: '0% oversubscription (изоляция L2/DRAM)',
    engine: 'vLLM v1 / SGLang / HF TEI',
    weightsGb: 49.7,
    kvCacheGb: 33.6,
    runtimeGb: 10.7,
    maxContext: 'По профилю слайса',
    role: 'Визуальный RAG, IDE FIM, русскоязычные эмбеддинги/rerank и синхронный Safety Guard',
    highlights: [
      'Геометрия размещения фиксирована: 2g {0,1}, 1g {2}, 1g {3}, 3g {4..7} через MIG Manager.',
      'Полная аппаратная изоляция задержек: скачок трафика RAG не замедляет Guard и FIM.',
      'Суммарно 49,7 ГБ весов и 33,6 ГБ под KV/батч-буферы без конкуренции за кэш.',
    ],
  },
];

const USER_TIERS: UserTier[] = [25, 100, 250, 500];

const WORKLOAD_TABS: SimpleTabItem[] = [
  { id: 'chat_rag', label: 'Корп. чат + RAG' },
  { id: 'ide', label: 'IDE-разработка' },
  { id: 'orchestrator', label: 'Оркестратор + субагенты' },
  { id: 'mixed_peak', label: 'Смешанный пик' },
];

const FOCUS_OPTIONS: Array<{ id: ModelFocusId; label: string }> = [
  { id: 'all', label: 'Все модели' },
  { id: 'orchestrator', label: 'Оркестратор (122B)' },
  { id: 'chat_rag', label: 'Чат и RAG (Qwen4 35B)' },
  { id: 'code_dense', label: 'Код-агенты (Glimmer 30B)' },
  { id: 'edge_mig', label: 'MIG (FIM / Поиск / Guard)' },
];

const WORKLOAD_MODELS: WorkloadModelSpec[] = [
  {
    id: 'qwen4-35b',
    name: 'Qwen4-35B-A3B (2× реплики)',
    placement: 'GPU2, GPU3 · FP8 · TP=1 ×2',
    engine: 'SGLang',
    focus: 'chat_rag',
    kind: 'llm',
    replicas: 2,
    baseUserShare: {
      chat_rag: 0.62,
      ide: 0.24,
      orchestrator: 0.42,
      mixed_peak: 0.46,
    },
    peakTokPerUser: 94,
    maxClusterTokPerSec: 6900,
    baseTtftMs: 145,
    ttftKneeUsers: 65,
    kvUsersLimit: 260,
    slaOkMs: 650,
    slaWarnMs: 1400,
    note: 'Gated DeltaNet + ~3.8B active',
  },
  {
    id: 'qwen35-122b',
    name: 'Qwen3.5-122B-A10B',
    placement: 'GPU0–1 · FP8 · TP=2 NVLink',
    engine: 'SGLang',
    focus: 'orchestrator',
    kind: 'llm',
    replicas: 1,
    baseUserShare: {
      chat_rag: 0.14,
      ide: 0.12,
      orchestrator: 0.34,
      mixed_peak: 0.22,
    },
    peakTokPerUser: 59,
    maxClusterTokPerSec: 1750,
    baseTtftMs: 265,
    ttftKneeUsers: 22,
    kvUsersLimit: 118,
    slaOkMs: 900,
    slaWarnMs: 2100,
    note: 'MoE ~10B active, планирование',
  },
  {
    id: 'glimmer-15-30b',
    name: 'Muse-Glimmer-1.5-30B',
    placement: 'GPU4 · FP8 + DFlash-2 · TP=1',
    engine: 'vLLM v1',
    focus: 'code_dense',
    kind: 'llm',
    replicas: 1,
    baseUserShare: {
      chat_rag: 0.08,
      ide: 0.32,
      orchestrator: 0.16,
      mixed_peak: 0.17,
    },
    peakTokPerUser: 76,
    maxClusterTokPerSec: 1580,
    baseTtftMs: 210,
    ttftKneeUsers: 22,
    kvUsersLimit: 130,
    slaOkMs: 800,
    slaWarnMs: 1850,
    note: 'Dense 29.6B + DFlash-2 (DeepSWE 74,1%)',
  },
  {
    id: 'qwen35-9b-fim',
    name: 'Qwen3.5-9B (FIM + DLP)',
    placement: 'GPU5 MIG 2g.24gb · FP8',
    engine: 'SGLang',
    focus: 'edge_mig',
    kind: 'llm',
    replicas: 1,
    baseUserShare: {
      chat_rag: 0.16,
      ide: 0.32,
      orchestrator: 0.08,
      mixed_peak: 0.15,
    },
    peakTokPerUser: 82,
    maxClusterTokPerSec: 2150,
    baseTtftMs: 92,
    ttftKneeUsers: 40,
    kvUsersLimit: 135,
    slaOkMs: 280,
    slaWarnMs: 480,
    note: 'Короткие FIM-дополнения',
  },
  {
    id: 'bge-hybrid',
    name: 'BGE-M3 + Reranker-v2-M3',
    placement: 'GPU5 MIG 1g.12gb {2} · FP16',
    engine: 'HF TEI',
    focus: 'edge_mig',
    kind: 'encoder',
    replicas: 1,
    baseUserShare: {
      chat_rag: 0.55,
      ide: 0.12,
      orchestrator: 0.32,
      mixed_peak: 0.38,
    },
    peakTokPerUser: 0,
    maxClusterTokPerSec: 0,
    maxReqPerSec: 290,
    baseTtftMs: 32,
    ttftKneeUsers: 90,
    kvUsersLimit: 320,
    slaOkMs: 95,
    slaWarnMs: 180,
    note: 'Dense + sparse (текст РФ)',
  },
  {
    id: 'vl-rag',
    name: 'Qwen3-VL-Emb/Rerank-8B',
    placement: 'GPU5 MIG 3g.47gb {4..7} · FP16',
    engine: 'vLLM v1',
    focus: 'edge_mig',
    kind: 'encoder',
    replicas: 1,
    baseUserShare: {
      chat_rag: 0.16,
      ide: 0.03,
      orchestrator: 0.12,
      mixed_peak: 0.12,
    },
    peakTokPerUser: 0,
    maxClusterTokPerSec: 0,
    maxReqPerSec: 46,
    baseTtftMs: 145,
    ttftKneeUsers: 20,
    kvUsersLimit: 88,
    slaOkMs: 320,
    slaWarnMs: 650,
    note: 'Поиск по сканам и графикам',
  },
  {
    id: 'qwen3guard',
    name: 'Qwen3Guard-4B',
    placement: 'GPU5 MIG 1g.12gb {3} · FP8',
    engine: 'vLLM v1',
    focus: 'edge_mig',
    kind: 'encoder',
    replicas: 1,
    baseUserShare: {
      chat_rag: 0.45,
      ide: 0.25,
      orchestrator: 0.4,
      mixed_peak: 0.42,
    },
    peakTokPerUser: 0,
    maxClusterTokPerSec: 0,
    maxReqPerSec: 175,
    baseTtftMs: 48,
    ttftKneeUsers: 75,
    kvUsersLimit: 290,
    slaOkMs: 120,
    slaWarnMs: 220,
    note: 'Input/Output Safety шлюз',
  },
];

const ENGINE_MATRIX: EngineRow[] = [
  {
    name: 'SGLang',
    role: 'Основной движок Qwen (GPU0–3 + MIG 2g)',
    cacheArch: 'RadixAttention (дерево KV-блоков) + HiCache (RAM/NVMe)',
    structuredOut: 'XGrammar (нулевой оверхед на маски)',
    quantization: 'FP8 (W8A8), BF16, AWQ, GPTQ',
    multiLora: 'Базовая (ограничения с Radix-кэшем)',
    pros: 'Максимальный prefix-cache hit на повторяющихся RAG-префиксах и системных промптах, быстрый Qwen4 DeltaNet.',
    tradeoffs: 'Сложнее кастомные пайплайны под классификаторы; строгие требования к версиям FlashInfer/CUDA.',
    isPrimary: true,
  },
  {
    name: 'vLLM v1',
    role: 'Glimmer 1.5 (GPU4, DFlash-2), VL RAG (MIG 3g), Guard (MIG 1g)',
    cacheArch: 'PagedAttention + Automatic Prefix Caching (APC) + DFlash-2',
    structuredOut: 'XGrammar / Outlines / Guidance',
    quantization: 'FP8, BF16, INT4/AWQ, Marlin',
    multiLora: 'Зрелая (hot-swap десятков адаптеров)',
    pros: 'Нативная поддержка DFlash-2 speculative decoding для Glimmer 1.5, Pooling/Score API для Qwen3-VL и Day-0 релизы.',
    tradeoffs: 'Чуть выше накладные расходы CPU-планировщика на длинных общих префиксах; эффект DFlash-2 падает на большом batch.',
    isPrimary: true,
  },
  {
    name: 'TensorRT-LLM',
    role: 'Опциональный бенчмарк / резерв',
    cacheArch: 'Paged KV + C++ executor (inflight batching)',
    structuredOut: 'Ограничено (внешняя интеграция)',
    quantization: 'FP8, INT4-AWQ, FP4 (Blackwell)',
    multiLora: 'Поддерживается на уровне движка',
    pros: 'Абсолютный минимум задержки на фиксированной длине контекста для жёсткого real-time SLA.',
    tradeoffs: 'Долгая пересборка engine-планов под каждый профиль и модель; проигрывает в гибкости для частых апгрейдов Qwen 4.',
  },
  {
    name: 'HF TEI',
    role: 'Текстовый поиск (MIG 1g {2})',
    cacheArch: 'Динамический батчинг токенов без KV-кэша',
    structuredOut: 'Не применимо (вектор / score)',
    quantization: 'FP16, BF16, ONNX/Candle оптимизации',
    multiLora: 'Нет (одна модель на контейнер)',
    pros: 'Минимальный footprint RAM/VRAM на Rust, нативный dense+sparse для BGE-M3 и кросс-энкодера.',
    tradeoffs: 'Предназначен только для энкодеров и реранкеров, не поддерживает авторегрессивную генерацию.',
    isPrimary: true,
  },
];

const SPECIALIZATION_ROWS: SpecializationRow[] = [
  {
    task: 'Описание фото, скриншотов и графиков в чате',
    choice: 'native',
    choiceLabel: 'Нативно Qwen 4',
    model: 'Qwen4-35B-A3B',
    gpuPlacement: 'GPU2, GPU3',
    rationale:
      'Встроенная мультимодальность (text/image/video) устраняет необходимость в отдельной VLM на ~20 ГБ VRAM и убирает лишний хоп передачи изображений.',
  },
  {
    task: 'Поиск по сканам, графикам и чертежам (Visual RAG)',
    choice: 'dedicated',
    choiceLabel: 'Спецмодель',
    model: 'Qwen3-VL-Embedding-8B + Reranker-8B',
    gpuPlacement: 'GPU5 MIG 3g.47gb',
    rationale:
      'Генеративная LLM не строит плотные визуальные эмбеддинги для векторного индекса Qdrant. Спецпайплайн индексирует страницы как визуальные документы.',
  },
  {
    task: 'Поиск по тексту русскоязычной нормативки',
    choice: 'dedicated',
    choiceLabel: 'Спецмодель',
    model: 'BAAI/bge-m3 + bge-reranker-v2-m3',
    gpuPlacement: 'GPU5 MIG 1g.12gb {2}',
    rationale:
      'В десятки раз быстрее и дешевле 35B MoE: одновременный dense + sparse индекс даёт p95 <750 мс по 10+ ТБ корпуса на минимальном слайсе.',
  },
  {
    task: 'Массовый OCR архивов (2,4 ТБ сканов и PDF)',
    choice: 'etl',
    choiceLabel: 'Пакетный ETL',
    model: 'PaddleOCR-VL / Docling',
    gpuPlacement: 'Офлайн-окно / CPU+GPU ETL',
    rationale:
      'Регулярный прогон миллионов страниц через чат-модель блокирует интерактивный SLA. Пакетные парсеры извлекают макет, таблицы и координаты текста вне пика.',
  },
  {
    task: 'FIM автодополнение кода (<250 мс)',
    choice: 'dedicated',
    choiceLabel: 'Спецмодель',
    model: 'Qwen3.5-9B FP8',
    gpuPlacement: 'GPU5 MIG 2g.24gb {0,1}',
    rationale:
      'Изолированный малый FP8-сервис гарантирует стабильный отклик на каждом нажатии клавиши и параллельно анонимизирует запросы к веб-поиску.',
  },
  {
    task: 'Guardrails, защита от инъекций и Safety',
    choice: 'dedicated',
    choiceLabel: 'Спецмодель',
    model: 'Qwen3Guard-4B FP8',
    gpuPlacement: 'GPU5 MIG 1g.12gb {3}',
    rationale:
      'Самопроверка той же генеративной моделью уязвима к обходу и удваивает задержку ответа. Выделенный компактный классификатор работает синхронно в шлюзе.',
  },
];

function formatNumber(n: number): string {
  return Math.round(n).toLocaleString('ru-RU');
}

function formatGb(n: number): string {
  return n.toLocaleString('ru-RU', { minimumFractionDigits: n % 1 === 0 ? 0 : 1, maximumFractionDigits: 2 });
}

function simulateRow(
  spec: WorkloadModelSpec,
  totalUsers: UserTier,
  profile: WorkloadProfileId
): SimulatedRow {
  const activeUsers = Math.max(1, Math.round(totalUsers * spec.baseUserShare[profile]));

  if (spec.kind === 'encoder') {
    const loadRatio = activeUsers / spec.kvUsersLimit;
    const reqPerUserPerSec = profile === 'ide' ? 0.35 : 0.48;
    const rawRps = activeUsers * reqPerUserPerSec;
    const maxRps = spec.maxReqPerSec ?? 100;
    const clusterThroughput = Math.min(maxRps, rawRps * (1 + 0.08 * Math.min(loadRatio, 1)));
    const queueFactor = Math.max(0, activeUsers / spec.ttftKneeUsers - 0.8);
    const ttftMs = spec.baseTtftMs * (1 + 0.42 * Math.pow(queueFactor, 1.35));
    const kvPercent = Math.min(97, Math.round(14 + Math.pow(loadRatio, 0.92) * 76));

    let sla: SlaStatus = 'ok';
    if (ttftMs > spec.slaWarnMs || kvPercent > 92) {
      sla = 'danger';
    } else if (ttftMs > spec.slaOkMs || kvPercent > 80) {
      sla = 'warn';
    }

    return {
      spec,
      activeUsers,
      ttftMs: Math.round(ttftMs),
      tokPerUser: null,
      clusterThroughput: Math.round(clusterThroughput),
      throughputUnit: 'req/s',
      kvPercent,
      sla,
    };
  }

  // LLM decode & KV simulation tuned for H100 NVL FP8 + RadixAttention (~45-65% hit rate).
  const perReplicaUsers = activeUsers / spec.replicas;
  const kneePerReplica = spec.ttftKneeUsers / spec.replicas;
  const effLoad = activeUsers / spec.kvUsersLimit;

  // Smooth bandwidth-to-compute saturation curve for continuous batching.
  const batchDecay = 1 / (1 + Math.pow(perReplicaUsers / (kneePerReplica * 0.62), 0.82) * 0.56);
  const rawTokPerUser = spec.peakTokPerUser * batchDecay;
  const rawCluster = rawTokPerUser * activeUsers;
  const clusterThroughput = Math.min(spec.maxClusterTokPerSec, rawCluster);
  const tokPerUser = Math.max(3, clusterThroughput / activeUsers);

  const queueExcess = Math.max(0, perReplicaUsers / kneePerReplica - 0.72);
  const ttftMs =
    spec.baseTtftMs *
    (1 + 0.28 * Math.min(perReplicaUsers / kneePerReplica, 1.2) + 0.95 * Math.pow(queueExcess, 1.42));

  const kvPercent = Math.min(98, Math.round(16 + Math.pow(effLoad, 0.86) * 79));

  let sla: SlaStatus = 'ok';
  if (ttftMs > spec.slaWarnMs || kvPercent > 92 || tokPerUser < 11) {
    sla = 'danger';
  } else if (ttftMs > spec.slaOkMs || kvPercent > 81 || tokPerUser < 22) {
    sla = 'warn';
  }

  return {
    spec,
    activeUsers,
    ttftMs: Math.round(ttftMs),
    tokPerUser: Math.round(tokPerUser),
    clusterThroughput: Math.round(clusterThroughput),
    throughputUnit: 'tok/s',
    kvPercent,
    sla,
  };
}

const SLA_META: Record<SlaStatus, { label: string; variant: TagVariant; barClass: string }> = {
  ok: { label: 'В SLA', variant: 'ok', barClass: 'bg-accent' },
  warn: { label: 'На грани', variant: 'warn', barClass: 'bg-status-warn' },
  danger: { label: 'Очередь', variant: 'danger', barClass: 'bg-status-danger' },
};

export const ModelsSection: React.FC = () => {
  const [selectedGpuId, setSelectedGpuId] = useState<GpuSlotId>('gpu2');
  const [selectedMigId, setSelectedMigId] = useState<MigSliceId>('3g');
  const [userTier, setUserTier] = useState<UserTier>(100);
  const [workloadProfile, setWorkloadProfile] = useState<WorkloadProfileId>('mixed_peak');
  const [focusFilter, setFocusFilter] = useState<ModelFocusId>('all');

  const activeGpu = useMemo(
    () => GPU_SLOTS.find((g) => g.id === selectedGpuId) ?? GPU_SLOTS[0],
    [selectedGpuId]
  );

  const activeMig = useMemo(
    () => MIG_SLICES.find((s) => s.id === selectedMigId) ?? MIG_SLICES[0],
    [selectedMigId]
  );

  const allSimulatedRows = useMemo(
    () => WORKLOAD_MODELS.map((spec) => simulateRow(spec, userTier, workloadProfile)),
    [userTier, workloadProfile]
  );

  const visibleRows = useMemo(
    () =>
      focusFilter === 'all'
        ? allSimulatedRows
        : allSimulatedRows.filter((row) => row.spec.focus === focusFilter),
    [allSimulatedRows, focusFilter]
  );

  const summary = useMemo(() => {
    const llmRows = visibleRows.filter((r) => r.spec.kind === 'llm');
    const sourceRows = llmRows.length > 0 ? llmRows : visibleRows;
    const totalTokPerSec = llmRows.reduce((acc, r) => acc + r.clusterThroughput, 0);
    const totalReqPerSec = visibleRows
      .filter((r) => r.spec.kind === 'encoder')
      .reduce((acc, r) => acc + r.clusterThroughput, 0);

    const weightedUsers = sourceRows.reduce((acc, r) => acc + r.activeUsers, 0) || 1;
    const avgTtft =
      sourceRows.reduce((acc, r) => acc + r.ttftMs * r.activeUsers, 0) / weightedUsers;

    const llmUsers = llmRows.reduce((acc, r) => acc + r.activeUsers, 0) || 1;
    const avgTokPerUser =
      llmRows.length > 0
        ? llmRows.reduce((acc, r) => acc + (r.tokPerUser ?? 0) * r.activeUsers, 0) / llmUsers
        : null;

    const maxKv = visibleRows.reduce((acc, r) => Math.max(acc, r.kvPercent), 0);
    const hasDanger = visibleRows.some((r) => r.sla === 'danger');
    const hasWarn = visibleRows.some((r) => r.sla === 'warn');

    return {
      totalTokPerSec,
      totalReqPerSec,
      avgTtft: Math.round(avgTtft),
      avgTokPerUser: avgTokPerUser !== null ? Math.round(avgTokPerUser) : null,
      maxKv,
      maxKvTone: hasDanger ? 'danger' : hasWarn ? 'warn' : 'ok',
      ttftTone: avgTtft > 1200 ? 'danger' : avgTtft > 600 ? 'warn' : 'ok',
    } as const;
  }, [visibleRows]);

  const maxThroughputInView = useMemo(() => {
    const llmMax = Math.max(
      1,
      ...visibleRows
        .filter((r) => r.throughputUnit === 'tok/s')
        .map((r) => r.spec.maxClusterTokPerSec)
    );
    return llmMax;
  }, [visibleRows]);

  const weightsPct = Math.round((activeGpu.weightsGb / activeGpu.capacityGb) * 1000) / 10;
  const kvPct = Math.round((activeGpu.kvCacheGb / activeGpu.capacityGb) * 1000) / 10;
  const runtimePct = Math.max(0, Math.round((100 - weightsPct - kvPct) * 10) / 10);

  return (
    <section aria-label="Стек Qwen 4, спецмодели и бенчмарки" className="space-y-10">
      <SectionHeader
        code="02 / Модели и движки"
        title="Стек Qwen 4, спецмодели и бенчмарки"
        subtitle="Актуальный расклад open-weights моделей конца 2026 года на топологии 6× H100 NVL (564 ГБ VRAM) с интерактивной картой памяти, геометрией MIG и симулятором нагрузки."
      />

      {/* Qwen 4 Landscape Callout */}
      <Callout tone="accent" title="Ландшафт Qwen 4 (декабрь 2026): что реально доступно для on-prem">
        <div className="space-y-2.5 text-sm leading-relaxed text-secondary">
          <p>
            Флагман <span className="font-mono text-primary">Qwen4-Max</span> (2,4T total / ~71B
            active) на декабрь 2026 года распространяется только по{' '}
            <span className="text-primary font-medium">API без открытых весов</span>, поэтому в
            закрытый контур не попадает. Первым официальным open-weight релизом линейки стал{' '}
            <span className="font-mono text-primary">Qwen4-35B-A3B</span> (Apache 2.0, Hugging
            Face): гибрид Gated DeltaNet + QSA + MoE (256 экспертов) + PLE (~35B backbone, ~3,8B
            active, ~20,5B PLE ≈ 56B общий след,{' '}
            <span className="font-mono text-primary tabular-nums">~60,2 ГБ FP8</span> / ~114 ГБ
            BF16), нативный контекст <span className="font-mono text-primary">1M</span> токенов и
            встроенная мультимодальность (текст, изображения, видео).
          </p>
          <p>
            Для описания фото, скриншотов и графиков в чате отдельная VLM{' '}
            <span className="text-primary font-medium">не нужна</span> — это экономит около 20 ГБ
            VRAM. Выделенные <span className="font-mono text-primary">Qwen3-VL-Embedding-8B</span>{' '}
            и <span className="font-mono text-primary">Qwen3-VL-Reranker-8B</span> оправданы только
            для визуального RAG-поиска по PDF, сканам и чертежам, а{' '}
            <span className="font-mono text-primary">PaddleOCR-VL</span> /{' '}
            <span className="font-mono text-primary">Docling</span> — строго для пакетного ETL
            архивов на 2,4 ТБ. Пара NVLink <span className="font-mono text-primary">GPU0–1</span>{' '}
            (188 ГБ) сегодня обслуживает{' '}
            <span className="font-mono text-primary">Qwen3.5-122B-A10B FP8</span> и остаётся
            готовой к апгрейду на будущие open-weight чекпоинты Qwen4-100B+.
          </p>
          <p>
            На <span className="font-mono text-primary">GPU4</span> (94 ГБ) под автономных IDE/CLI
            кодинг-агентов и автоматизацию развёрнута{' '}
            <span className="font-mono text-primary">Muse-Glimmer-1.5-30B</span> (Meta, 18 дек.
            2026, Apache 2.0, 29,6B dense + <span className="font-mono text-primary">DFlash-2</span>
            , контекст 1M+, GQA 32Q/2KV, DeepSWE v1.1{' '}
            <span className="font-mono text-primary tabular-nums">74,1%</span>, Terminal-Bench{' '}
            <span className="font-mono text-primary tabular-nums">34,9%</span>, AutomationBench{' '}
            <span className="font-mono text-primary tabular-nums">65,0%</span>). Оговорка для
            РФ/КИИ: из-за происхождения (Meta) требуется согласование с ИБ и юристами; drop-in
            резерв на тот же слот — <span className="font-mono text-primary">Qwen3.5-27B Dense</span>.
          </p>
        </div>
      </Callout>

      {/* Interactive 6x H100 NVL GPU & MIG Map */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-base font-medium text-primary">
              <Cpu size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
              <span>Интерактивная карта VRAM 6× H100 NVL</span>
            </div>
            <p className="mt-1 text-xs text-secondary">
              Выберите узел кластера, чтобы увидеть квантизацию, бюджет KV-кэша, параллелизм и
              геометрию MIG-слайсов.
            </p>
          </div>
          <Tag variant="neutral">
            <span className="tabular-nums">564 ГБ usable · 3× NVLink пары</span>
          </Tag>
        </div>

        {/* GPU Slot Selector */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5" role="tablist">
          {GPU_SLOTS.map((slot) => {
            const isSelected = slot.id === selectedGpuId;
            const wShare = (slot.weightsGb / slot.capacityGb) * 100;
            const kShare = (slot.kvCacheGb / slot.capacityGb) * 100;
            return (
              <button
                key={slot.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedGpuId(slot.id)}
                className={`rounded-panel border p-3.5 text-left transition-colors duration-[120ms] ${
                  isSelected
                    ? 'border-accent bg-elevated'
                    : 'border-border-hairline bg-surface hover:border-border-strong hover:bg-elevated/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-mono text-xs font-medium ${
                      isSelected ? 'text-accent' : 'text-secondary'
                    }`}
                  >
                    {slot.label}
                  </span>
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    {slot.capacityGb} ГБ
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-medium text-primary truncate">
                  {slot.shortTitle}
                </div>
                <div className="mt-3 flex h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                  <div
                    className="h-full bg-accent/85"
                    style={{ width: `${wShare}%` }}
                    aria-hidden="true"
                  />
                  <div
                    className="h-full bg-border-strong"
                    style={{ width: `${kShare}%` }}
                    aria-hidden="true"
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-muted tabular-nums">
                  <span>Веса {formatGb(slot.weightsGb)}</span>
                  <span>KV {formatGb(slot.kvCacheGb)}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected GPU Detail Panel */}
        <Panel padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border-hairline pb-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Tag variant="accent">{activeGpu.label}</Tag>
                <span className="font-mono text-xs text-muted">{activeGpu.topology}</span>
              </div>
              <h2 className="font-mono text-lg font-medium text-primary">{activeGpu.modelId}</h2>
              <p className="text-sm text-secondary">{activeGpu.role}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Tag variant="neutral">{activeGpu.license}</Tag>
              <Tag variant="neutral">{activeGpu.quantization}</Tag>
              <Tag variant="ok">{activeGpu.engine}</Tag>
            </div>
          </div>

          {/* Stacked Memory Bar */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-secondary">
                Распределение видеопамяти ({activeGpu.capacityGb} ГБ usable)
              </span>
              <span className="font-mono text-muted tabular-nums">
                Веса {formatGb(activeGpu.weightsGb)} ГБ · KV/буфер {formatGb(activeGpu.kvCacheGb)}{' '}
                ГБ · Резерв {formatGb(activeGpu.runtimeGb)} ГБ
              </span>
            </div>
            <div className="flex h-3 w-full overflow-hidden rounded-control border border-border-hairline bg-canvas">
              <div
                className="h-full bg-accent"
                style={{ width: `${weightsPct}%` }}
                title={`Веса модели: ${weightsPct}%`}
              />
              <div
                className="h-full bg-secondary/45"
                style={{ width: `${kvPct}%` }}
                title={`KV-cache / batch: ${kvPct}%`}
              />
              <div
                className="h-full bg-elevated"
                style={{ width: `${runtimePct}%` }}
                title={`Runtime reserve: ${runtimePct}%`}
              />
            </div>
            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[2px] bg-accent" aria-hidden="true" />
                Веса ({weightsPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[2px] bg-secondary/45" aria-hidden="true" />
                KV-cache / batch ({kvPct}%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-[2px] border border-border-strong bg-elevated" aria-hidden="true" />
                CUDA Graphs и резерв ({runtimePct}%)
              </span>
            </div>
          </div>

          {/* Spec Grid */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-control border border-border-hairline bg-canvas p-3">
              <div className="text-[11px] text-muted">Архитектура</div>
              <div className="mt-1 text-xs font-medium text-primary">{activeGpu.architecture}</div>
            </div>
            <div className="rounded-control border border-border-hairline bg-canvas p-3">
              <div className="text-[11px] text-muted">Параллелизм</div>
              <div className="mt-1 font-mono text-xs text-primary">{activeGpu.parallelism}</div>
            </div>
            <div className="rounded-control border border-border-hairline bg-canvas p-3">
              <div className="text-[11px] text-muted">Окно контекста</div>
              <div className="mt-1 font-mono text-xs text-primary tabular-nums">
                {activeGpu.maxContext}
              </div>
            </div>
            <div className="rounded-control border border-border-hairline bg-canvas p-3">
              <div className="text-[11px] text-muted">Движок инференса</div>
              <div className="mt-1 font-mono text-xs text-primary">{activeGpu.engine}</div>
            </div>
          </div>

          {/* GPU5 MIG Geometry Sub-panel */}
          {activeGpu.id === 'gpu5' ? (
            <div className="space-y-4 rounded-control border border-border-hairline bg-canvas p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-primary">
                  <Layers size={16} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
                  <span>Физическая геометрия 8/8 memory slices на GPU5 (H100 NVL)</span>
                </div>
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  nvidia-smi mig -cgi 3g.47gb,2g.24gb,1g.12gb,1g.12gb
                </span>
              </div>

              {/* 8 Memory Slices Visual Strip */}
              <div className="grid grid-cols-8 gap-1.5" role="group" aria-label="Слайсы памяти GPU5">
                <button
                  type="button"
                  onClick={() => setSelectedMigId('2g')}
                  aria-pressed={selectedMigId === '2g'}
                  className={`col-span-2 rounded-control border px-2 py-2.5 text-left transition-colors duration-[120ms] ${
                    selectedMigId === '2g'
                      ? 'border-accent bg-accent-soft text-primary'
                      : 'border-border-hairline bg-surface text-secondary hover:border-border-strong'
                  }`}
                >
                  <div className="font-mono text-[11px] font-medium">2g.24gb</div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted tabular-nums">
                    {'{0,1}'} · 23,25 ГБ
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMigId('1g_rag')}
                  aria-pressed={selectedMigId === '1g_rag'}
                  className={`col-span-1 rounded-control border px-1.5 py-2.5 text-left transition-colors duration-[120ms] ${
                    selectedMigId === '1g_rag'
                      ? 'border-accent bg-accent-soft text-primary'
                      : 'border-border-hairline bg-surface text-secondary hover:border-border-strong'
                  }`}
                >
                  <div className="font-mono text-[11px] font-medium">1g</div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted tabular-nums">{'{2}'}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMigId('1g_guard')}
                  aria-pressed={selectedMigId === '1g_guard'}
                  className={`col-span-1 rounded-control border px-1.5 py-2.5 text-left transition-colors duration-[120ms] ${
                    selectedMigId === '1g_guard'
                      ? 'border-accent bg-accent-soft text-primary'
                      : 'border-border-hairline bg-surface text-secondary hover:border-border-strong'
                  }`}
                >
                  <div className="font-mono text-[11px] font-medium">1g</div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted tabular-nums">{'{3}'}</div>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedMigId('3g')}
                  aria-pressed={selectedMigId === '3g'}
                  className={`col-span-4 rounded-control border px-2.5 py-2.5 text-left transition-colors duration-[120ms] ${
                    selectedMigId === '3g'
                      ? 'border-accent bg-accent-soft text-primary'
                      : 'border-border-hairline bg-surface text-secondary hover:border-border-strong'
                  }`}
                >
                  <div className="font-mono text-[11px] font-medium">3g.47gb (Visual RAG)</div>
                  <div className="mt-0.5 font-mono text-[10px] text-muted tabular-nums">
                    {'{4,5,6,7}'} · 46,5 ГБ
                  </div>
                </button>
              </div>

              {/* Active MIG Slice Details */}
              <div className="rounded-control border border-border-hairline bg-surface p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag variant="accent">
                      {activeMig.profile} {activeMig.placement}
                    </Tag>
                    <span className="font-mono text-xs text-primary">
                      {activeMig.models.join(' + ')}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {formatGb(activeMig.vramGb)} ГБ · {activeMig.quantization}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-secondary">{activeMig.role}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{activeMig.notes}</p>
                <div className="mt-3 grid grid-cols-2 gap-2.5 border-t border-border-hairline pt-3 sm:grid-cols-4">
                  <div>
                    <div className="text-[11px] text-muted">Веса</div>
                    <div className="font-mono text-xs text-primary tabular-nums">
                      {formatGb(activeMig.weightsGb)} ГБ
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted">{activeMig.bufferLabel}</div>
                    <div className="font-mono text-xs text-primary tabular-nums">
                      {formatGb(activeMig.bufferGb)} ГБ
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted">Runtime резерв</div>
                    <div className="font-mono text-xs text-primary tabular-nums">
                      {formatGb(activeMig.runtimeGb)} ГБ
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-muted">Целевая задержка</div>
                    <div className="font-mono text-xs text-status-ok tabular-nums">
                      {activeMig.latencyTarget}
                    </div>
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-muted">
                Сумма слайсов: 46,5 + 23,25 + 11,6 + 11,6 = 92,95 ГБ полезной VRAM (+1,05 ГБ
                аппаратное выравнивание/ECC). Размещение 3g.47gb строго в {'{4..7}'} предотвращает
                фрагментацию второго 1g.12gb слайса.
              </div>
            </div>
          ) : (
            <ul className="space-y-1.5 border-t border-border-hairline pt-4 text-xs leading-relaxed text-secondary">
              {activeGpu.highlights.map((item) => (
                <li key={item} className="flex items-start gap-2">
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                    aria-hidden="true"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          )}

          {activeGpu.upgradeNote && (
            <div className="rounded-control border border-accent/25 bg-accent-soft/50 px-3.5 py-2.5 text-xs text-secondary">
              <span className="font-medium text-accent">Запас под апгрейд: </span>
              {activeGpu.upgradeNote}
            </div>
          )}
        </Panel>
      </div>

      {/* Interactive Load & Benchmark Simulator */}
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-base font-medium text-primary">
              <Gauge size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
              <span>Интерактивный симулятор нагрузки и бенчмарков</span>
            </div>
            <p className="mt-1 text-xs text-secondary">
              Оценка пропускной способности, TTFT и утилизации KV-cache при росте одновременных
              пользователей и смене профиля работы.
            </p>
          </div>
          <Tag variant="neutral">
            <SlidersHorizontal size={16} strokeWidth={1.5} className="text-muted" aria-hidden="true" />
            <span>FP8 + RadixAttention</span>
          </Tag>
        </div>

        {/* Simulator Controls */}
        <Panel padding="md" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Concurrent Users */}
            <div className="space-y-2 lg:col-span-4">
              <div className="text-xs text-secondary">Одновременных пользователей</div>
              <div
                role="group"
                aria-label="Количество одновременных пользователей"
                className="inline-flex w-full rounded-control border border-border-hairline bg-canvas p-1"
              >
                {USER_TIERS.map((tier) => {
                  const active = tier === userTier;
                  return (
                    <button
                      key={tier}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setUserTier(tier)}
                      className={`flex-1 rounded-[6px] px-2.5 py-1.5 font-mono text-xs font-medium tabular-nums transition-colors duration-[120ms] ${
                        active
                          ? 'border border-border-strong bg-elevated text-primary'
                          : 'border border-transparent text-secondary hover:bg-surface hover:text-primary'
                      }`}
                    >
                      {tier}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Workload Profile */}
            <div className="space-y-2 lg:col-span-8">
              <div className="text-xs text-secondary">Профиль нагрузки</div>
              <SimpleTabs
                tabs={WORKLOAD_TABS}
                activeId={workloadProfile}
                onChange={(id) => setWorkloadProfile(id as WorkloadProfileId)}
                className="w-full"
              />
            </div>
          </div>

          {/* Model Focus Filter */}
          <div className="flex flex-wrap items-center gap-2 border-t border-border-hairline pt-3.5">
            <span className="mr-1 text-xs text-muted">Фокус:</span>
            {FOCUS_OPTIONS.map((opt) => {
              const active = opt.id === focusFilter;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFocusFilter(opt.id)}
                  className={`rounded-control border px-2.5 py-1 text-xs transition-colors duration-[120ms] ${
                    active
                      ? 'border-accent/50 bg-accent-soft text-accent'
                      : 'border-border-hairline bg-canvas text-secondary hover:border-border-strong hover:text-primary'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </Panel>

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Суммарная пропускная способность"
            value={
              summary.totalTokPerSec > 0
                ? `${formatNumber(summary.totalTokPerSec)} tok/s`
                : `${formatNumber(summary.totalReqPerSec)} req/s`
            }
            delta={
              summary.totalTokPerSec > 0 && summary.totalReqPerSec > 0
                ? `+ ${formatNumber(summary.totalReqPerSec)} req/s (поиск и guard)`
                : 'Оценка при текущем батче'
            }
            deltaTone="neutral"
          />
          <StatCard
            label="Средний TTFT"
            value={`${formatNumber(summary.avgTtft)} мс`}
            delta={
              summary.ttftTone === 'ok'
                ? 'В пределах комфортного SLA'
                : summary.ttftTone === 'warn'
                ? 'Повышенное ожидание первого токена'
                : 'Накопление очереди на входе'
            }
            deltaTone={summary.ttftTone}
          />
          <StatCard
            label="Скорость на пользователя"
            value={
              summary.avgTokPerUser !== null ? `${summary.avgTokPerUser} tok/s` : 'Классификаторы'
            }
            delta={
              summary.avgTokPerUser !== null
                ? 'Взвешенно по активным LLM-сессиям'
                : 'Метрика decode не применима'
            }
            deltaTone={
              summary.avgTokPerUser === null
                ? 'neutral'
                : summary.avgTokPerUser >= 25
                ? 'ok'
                : summary.avgTokPerUser >= 14
                ? 'warn'
                : 'danger'
            }
          />
          <StatCard
            label="Макс. загрузка KV-cache"
            value={`${summary.maxKv}%`}
            delta={
              summary.maxKvTone === 'ok'
                ? 'Стабильный запас HBM3'
                : summary.maxKvTone === 'warn'
                ? 'Включается сброс в RAM HiCache'
                : 'Риск вытеснения / prefill-очереди'
            }
            deltaTone={summary.maxKvTone}
          />
        </div>

        {/* Comparison Table */}
        <Panel padding="sm" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline text-muted">
                  <th className="px-3 py-2.5 font-medium">Модель и размещение</th>
                  <th className="px-3 py-2.5 font-medium">Движок</th>
                  <th className="px-3 py-2.5 text-right font-medium">Активных пользователей</th>
                  <th className="px-3 py-2.5 text-right font-medium">TTFT (мс)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Скорость (tok/s на юзера)</th>
                  <th className="px-3 py-2.5 font-medium">Кластерный throughput</th>
                  <th className="px-3 py-2.5 text-right font-medium">KV-cache (%)</th>
                  <th className="px-3 py-2.5 text-right font-medium">Статус SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {visibleRows.map((row) => {
                  const meta = SLA_META[row.sla];
                  const barScale =
                    row.throughputUnit === 'tok/s'
                      ? Math.min(1, row.clusterThroughput / maxThroughputInView)
                      : Math.min(1, row.clusterThroughput / (row.spec.maxReqPerSec ?? 100));
                  return (
                    <tr
                      key={row.spec.id}
                      className="transition-colors duration-[120ms] hover:bg-elevated/40"
                    >
                      <td className="px-3 py-3">
                        <div className="font-medium text-primary">{row.spec.name}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-muted">
                          {row.spec.placement} · {row.spec.note}
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-secondary">{row.spec.engine}</td>
                      <td className="px-3 py-3 text-right font-mono text-primary tabular-nums">
                        {row.activeUsers}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-primary tabular-nums">
                        {formatNumber(row.ttftMs)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-primary tabular-nums">
                        {row.tokPerUser !== null ? row.tokPerUser : '—'}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex w-40 flex-col gap-1.5">
                          <div className="flex items-center justify-between font-mono text-[11px] tabular-nums">
                            <span className="text-primary">
                              {formatNumber(row.clusterThroughput)} {row.throughputUnit}
                            </span>
                            {row.throughputUnit === 'tok/s' && (
                              <span className="text-muted">
                                {Math.round(
                                  (row.clusterThroughput / row.spec.maxClusterTokPerSec) * 100
                                )}
                                %
                              </span>
                            )}
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                            <div
                              className={`h-full origin-left transition-transform duration-[220ms] ease-out ${
                                row.sla === 'ok'
                                  ? row.throughputUnit === 'tok/s'
                                    ? 'bg-accent'
                                    : 'bg-secondary/70'
                                  : meta.barClass
                              }`}
                              style={{ transform: `scaleX(${Math.max(0.03, barScale)})` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span
                          className={`font-mono tabular-nums ${
                            row.kvPercent > 92
                              ? 'text-status-danger'
                              : row.kvPercent > 81
                              ? 'text-status-warn'
                              : 'text-primary'
                          }`}
                        >
                          {row.kvPercent}%
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Tag variant={meta.variant} dot>
                          {meta.label}
                        </Tag>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-2 border-t border-border-hairline px-3 pt-2.5 text-[11px] leading-relaxed text-muted">
            Инженерные оценки для H100 NVL (FP8, RadixAttention prefix caching при hit rate
            ~45–65%, Tier-1 RAM HiCache 112 ГБ). Для энкодеров и классификаторов (BGE-M3,
            Qwen3-VL-Emb/Rerank, Qwen3Guard-4B) указан поток запросов (req/s) параллельно с LLM;
            фактические замеры фиксируются на нагрузочных стендах перед вводом в эксплуатацию.
          </div>
        </Panel>
      </div>

      {/* Inference Engines Comparison Matrix */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 text-base font-medium text-primary">
          <Zap size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
          <span>Матрица выбора движков инференса</span>
        </div>
        <Panel padding="sm" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline text-muted">
                  <th className="px-3 py-2.5 font-medium">Движок</th>
                  <th className="px-3 py-2.5 font-medium">Роль в кластере</th>
                  <th className="px-3 py-2.5 font-medium">Кэш и attention</th>
                  <th className="px-3 py-2.5 font-medium">Structured output</th>
                  <th className="px-3 py-2.5 font-medium">Квантизация</th>
                  <th className="px-3 py-2.5 font-medium">Multi-LoRA</th>
                  <th className="px-3 py-2.5 font-medium">Преимущества</th>
                  <th className="px-3 py-2.5 font-medium">Компромиссы</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {ENGINE_MATRIX.map((row) => (
                  <tr
                    key={row.name}
                    className="transition-colors duration-[120ms] hover:bg-elevated/40"
                  >
                    <td className="px-3 py-3 align-top">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium text-primary">{row.name}</span>
                        {row.isPrimary && <Tag variant="accent">В стеке</Tag>}
                      </div>
                    </td>
                    <td className="px-3 py-3 align-top text-secondary">{row.role}</td>
                    <td className="px-3 py-3 align-top text-secondary">{row.cacheArch}</td>
                    <td className="px-3 py-3 align-top text-secondary">{row.structuredOut}</td>
                    <td className="px-3 py-3 align-top font-mono text-[11px] text-primary">
                      {row.quantization}
                    </td>
                    <td className="px-3 py-3 align-top text-secondary">{row.multiLora}</td>
                    <td className="px-3 py-3 align-top leading-relaxed text-secondary">
                      {row.pros}
                    </td>
                    <td className="px-3 py-3 align-top leading-relaxed text-muted">
                      {row.tradeoffs}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      {/* Model Specialization Decision Table */}
      <div className="space-y-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-base font-medium text-primary">
            <Sparkles size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
            <span>
              Когда нужна отдельная спецмодель, а когда хватает нативной мультимодальности Qwen 4
            </span>
          </div>
          <p className="text-xs text-secondary">
            Чёткая граница позволяет не тратить дефицитную VRAM на дублирующие VLM-серверы и
            сохранять низкую задержку поиска и безопасности.
          </p>
        </div>

        <Panel padding="sm" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline text-muted">
                  <th className="px-3 py-2.5 font-medium">Сценарий</th>
                  <th className="px-3 py-2.5 font-medium">Решение</th>
                  <th className="px-3 py-2.5 font-medium">Модель</th>
                  <th className="px-3 py-2.5 font-medium">Размещение</th>
                  <th className="px-3 py-2.5 font-medium">Обоснование</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {SPECIALIZATION_ROWS.map((row) => {
                  const tagVariant: TagVariant =
                    row.choice === 'native'
                      ? 'ok'
                      : row.choice === 'etl'
                      ? 'warn'
                      : 'neutral';
                  return (
                    <tr
                      key={row.task}
                      className="transition-colors duration-[120ms] hover:bg-elevated/40"
                    >
                      <td className="px-3 py-3 align-top font-medium text-primary">{row.task}</td>
                      <td className="px-3 py-3 align-top">
                        <Tag variant={tagVariant}>{row.choiceLabel}</Tag>
                      </td>
                      <td className="px-3 py-3 align-top font-mono text-[11px] text-primary">
                        {row.model}
                      </td>
                      <td className="px-3 py-3 align-top font-mono text-[11px] text-secondary">
                        {row.gpuPlacement}
                      </td>
                      <td className="px-3 py-3 align-top leading-relaxed text-secondary">
                        {row.rationale}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex items-center gap-2 border-t border-border-hairline px-3 pt-2.5 text-[11px] text-muted">
            <ShieldCheck size={16} strokeWidth={1.5} className="shrink-0 text-accent" aria-hidden="true" />
            <span>
              Все выбранные open-weights модели (Qwen4-35B-A3B, Qwen3.5, Qwen3-VL-Emb/Rerank,
              Qwen3Guard-4B, BGE-M3) имеют лицензии Apache 2.0 / MIT и допускают локальное
              использование в коммерческом закрытом контуре.
            </span>
          </div>
        </Panel>
      </div>
    </section>
  );
};
