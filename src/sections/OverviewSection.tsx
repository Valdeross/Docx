import React, { useState } from 'react';
import {
  Activity,
  ArrowRight,
  Cpu,
  HardDrive,
  Layers,
  MemoryStick,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { Callout, Panel, SectionHeader, SimpleTabs, StatCard, Tag } from '../components/ui';

type BudgetTab = 'vram' | 'ram' | 'nvme';

interface BudgetRow {
  id: string;
  label: string;
  detail: string;
  value: number;
  unit: string;
  share: string;
  color: string;
  kind: 'compute' | 'system' | 'reserve';
}

interface BudgetConfig {
  id: BudgetTab;
  tabLabel: string;
  title: string;
  total: number;
  unit: string;
  allocatedLabel: string;
  headroomLabel: string;
  note: string;
  rows: BudgetRow[];
}

const BUDGET_DATA: Record<BudgetTab, BudgetConfig> = {
  vram: {
    id: 'vram',
    tabLabel: 'VRAM',
    title: 'Распределение 564 ГБ полезной VRAM (6× H100 NVL · 3 пары NVLink)',
    total: 564,
    unit: 'ГБ',
    allocatedLabel: '564,0 ГБ выделено · 0% oversubscription',
    headroomLabel: 'KV-кэш включён внутрь каждого GPU-пула',
    note: 'H100 NVL предоставляет ~94 ГБ полезной HBM3e на карту (564 ГБ суммарно вместо маркетинговых 576 ГБ). Все модели размещаются со статическим запасом под KV-кэш и CUDA-графы.',
    rows: [
      {
        id: 'gpu01',
        label: 'GPU0–1 · NVLink Pair',
        detail: 'Qwen3.5-122B-A10B FP8 (TP=2) · оркестратор и сложный reasoning',
        value: 188,
        unit: 'ГБ',
        share: '33,3%',
        color: '#E08E2B',
        kind: 'compute',
      },
      {
        id: 'gpu2',
        label: 'GPU2 · 7g.94gb',
        detail: 'Qwen4-35B-A3B FP8 · Replica #1 · быстрый чат, RAG и субагенты',
        value: 94,
        unit: 'ГБ',
        share: '16,7%',
        color: '#A8712D',
        kind: 'compute',
      },
      {
        id: 'gpu3',
        label: 'GPU3 · 7g.94gb',
        detail: 'Qwen4-35B-A3B FP8 · Replica #2 · балансировка пиков и failover',
        value: 94,
        unit: 'ГБ',
        share: '16,7%',
        color: '#6C7A91',
        kind: 'compute',
      },
      {
        id: 'gpu4',
        label: 'GPU4 · 7g.94gb',
        detail: 'Muse-Glimmer-1.5-30B FP8 + DFlash-2 · кодинг-агенты, 1M+ ctx, рефакторинг',
        value: 94,
        unit: 'ГБ',
        share: '16,7%',
        color: '#4F5A6E',
        kind: 'compute',
      },
      {
        id: 'gpu5',
        label: 'GPU5 · MIG 3g+2g+1g+1g',
        detail: 'VL Search (3g) + FIM (2g) + BGE-M3/Reranker (1g) + Qwen3Guard-4B (1g)',
        value: 94,
        unit: 'ГБ',
        share: '16,7%',
        color: '#34B37E',
        kind: 'system',
      },
    ],
  },
  ram: {
    id: 'ram',
    tabLabel: 'RAM',
    title: 'Распределение 1 024 ГБ DDR5 ECC (704 выделено · 320 запас)',
    total: 1024,
    unit: 'ГБ',
    allocatedLabel: '704 ГБ выделено (68,8%)',
    headroomLabel: '320 ГБ запас / Linux Page Cache (31,2%)',
    note: 'Запас 31,2% выше порога 20% и критичен для memmap-сегментов Qdrant, дискового кэша OpenSearch и защиты от OOM-killer при всплесках ETL.',
    rows: [
      {
        id: 'ram-os',
        label: 'OS, Kubernetes, Cilium',
        detail: 'Ubuntu 24.04, kubelet, GPU Operator, сетевой стек и eBPF',
        value: 48,
        unit: 'ГБ',
        share: '4,7%',
        color: '#303847',
        kind: 'system',
      },
      {
        id: 'ram-hosts',
        label: 'LLM Hosts и Tokenizers',
        detail: 'Процессы SGLang/vLLM, CUDA context и токенизаторы на 6 GPU',
        value: 128,
        unit: 'ГБ',
        share: '12,5%',
        color: '#A8712D',
        kind: 'compute',
      },
      {
        id: 'ram-hicache',
        label: 'Tier-1 HiCache (RAM KV)',
        detail: 'Выгрузка холодного KV-кэша длинных сессий и общих системных префиксов',
        value: 112,
        unit: 'ГБ',
        share: '10,9%',
        color: '#E08E2B',
        kind: 'compute',
      },
      {
        id: 'ram-rag',
        label: 'RAG и Search',
        detail: 'Qdrant (96 ГБ), OpenSearch BM25 (80 ГБ), ETL/Docling/NATS/Temporal (44 ГБ)',
        value: 220,
        unit: 'ГБ',
        share: '21,5%',
        color: '#6C7A91',
        kind: 'system',
      },
      {
        id: 'ram-db',
        label: 'Shared DBs и Core Apps',
        detail: 'PostgreSQL (32 ГБ), Redis (16 ГБ), LiteLLM, LibreChat, LangGraph, Keycloak (20 ГБ)',
        value: 68,
        unit: 'ГБ',
        share: '6,6%',
        color: '#525E73',
        kind: 'system',
      },
      {
        id: 'ram-sec',
        label: 'Security, DLP и Sandboxes',
        detail: 'Envoy/OPA, Presidio/Natasha/PromptGuard, SearXNG, 12× Kata/Firecracker',
        value: 64,
        unit: 'ГБ',
        share: '6,3%',
        color: '#434E61',
        kind: 'system',
      },
      {
        id: 'ram-ops',
        label: 'LLMOps и Supply Chain',
        detail: 'ClickHouse/Langfuse (32 ГБ), VictoriaMetrics/Loki/Grafana (16 ГБ), Harbor/OpenBao (16 ГБ)',
        value: 64,
        unit: 'ГБ',
        share: '6,3%',
        color: '#394252',
        kind: 'system',
      },
      {
        id: 'ram-headroom',
        label: 'Headroom / Page Cache',
        detail: 'Оперативный резерв под memmap, фоновую индексацию и пиковые слияния сегментов',
        value: 320,
        unit: 'ГБ',
        share: '31,2%',
        color: '#34B37E',
        kind: 'reserve',
      },
    ],
  },
  nvme: {
    id: 'nvme',
    tabLabel: 'NVMe',
    title: 'Распределение 30,0 ТБ полезного NVMe (19,5 выделено · 10,5 запас)',
    total: 30.0,
    unit: 'ТБ',
    allocatedLabel: '19,5 ТБ выделено (65,0%)',
    headroomLabel: '10,5 ТБ запас / Blue-Green Reindex (35,0%)',
    note: 'Сырые 10+ ТБ корпоративных документов остаются в источниках или на внешнем NAS/S3. На локальном NVMe хранятся только индексы, ETL-буфер, веса моделей, БД и аудит.',
    rows: [
      {
        id: 'nvme-os',
        label: 'OS, etcd, образы',
        detail: 'Системный раздел, etcd Kubernetes и кэш containerd',
        value: 1.0,
        unit: 'ТБ',
        share: '3,3%',
        color: '#303847',
        kind: 'system',
      },
      {
        id: 'nvme-weights',
        label: 'Model Weights / Harbor / MinIO',
        detail: 'Safetensors-веса, air-gap зеркало Hugging Face и OCI-артефакты',
        value: 4.0,
        unit: 'ТБ',
        share: '13,3%',
        color: '#E08E2B',
        kind: 'compute',
      },
      {
        id: 'nvme-hicache',
        label: 'Tier-2 HiCache NVMe',
        detail: 'Локальный NVMe scratch для второго уровня выгрузки KV-кэша',
        value: 2.0,
        unit: 'ТБ',
        share: '6,7%',
        color: '#A8712D',
        kind: 'compute',
      },
      {
        id: 'nvme-rag',
        label: 'RAG Indices и ETL Staging',
        detail: 'Qdrant BQ+FP16 (1,6 ТБ), OpenSearch BM25 (0,9 ТБ), ETL staging (1,5 ТБ)',
        value: 4.0,
        unit: 'ТБ',
        share: '13,3%',
        color: '#6C7A91',
        kind: 'system',
      },
      {
        id: 'nvme-db',
        label: 'Shared DBs',
        detail: 'PostgreSQL HA (диалоги, LangGraph state, LiteLLM), Redis и OpenBao',
        value: 2.0,
        unit: 'ТБ',
        share: '6,7%',
        color: '#525E73',
        kind: 'system',
      },
      {
        id: 'nvme-obs',
        label: 'Observability и WORM Audit',
        detail: 'Трассы Langfuse/ClickHouse, метрики VictoriaMetrics, Loki и буфер WORM MinIO',
        value: 4.0,
        unit: 'ТБ',
        share: '13,3%',
        color: '#434E61',
        kind: 'system',
      },
      {
        id: 'nvme-snap',
        label: 'Local Snapshots (7 дней)',
        detail: 'Инкрементальные снимки перед выгрузкой на внешний NAS/S3',
        value: 2.5,
        unit: 'ТБ',
        share: '8,3%',
        color: '#394252',
        kind: 'system',
      },
      {
        id: 'nvme-headroom',
        label: 'Headroom / Blue-Green',
        detail: 'Резерв over-provisioning SSD и двойной буфер для пересборки индексов без простоя',
        value: 10.5,
        unit: 'ТБ',
        share: '35,0%',
        color: '#34B37E',
        kind: 'reserve',
      },
    ],
  },
};

function formatNumber(value: number, tab: BudgetTab): string {
  if (tab === 'nvme') {
    return value.toFixed(1).replace('.', ',');
  }
  return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

interface TopologyRow {
  criterion: string;
  singleNode: string;
  multiNode: string;
  note?: 'recommended' | 'ha';
}

const TOPOLOGY_ROWS: TopologyRow[] = [
  {
    criterion: 'Физическая компоновка',
    singleNode: '1 сервер × 6× H100 NVL (3 пары NVLink)',
    multiNode: '3 сервера × 2× H100 NVL (по 1 паре NVLink)',
  },
  {
    criterion: 'Отказоустойчивость (node)',
    singleNode: 'SPOF на уровне хоста (БП, CPU, матплата)',
    multiNode: 'Переживает отказ 1 узла (остаётся 4× H100)',
  },
  {
    criterion: 'Межсерверная сеть',
    singleNode: 'Не требуется (всё внутри 1 шасси)',
    multiNode: '200–400GbE RoCEv2 / InfiniBand для KV и трафика',
  },
  {
    criterion: 'Флагманский оркестратор',
    singleNode: 'Qwen3.5-122B-A10B FP8 (TP=2 на GPU0–1)',
    multiNode: 'Тот же TP=2 на узле #1, без межсерверного TP',
  },
  {
    criterion: 'Целевой SLA / доступность',
    singleNode: '99,0–99,5% (оптимальный старт и CapEx)',
    multiNode: '99,9% (необходимость для mission-critical 24/7)',
  },
  {
    criterion: 'Стоимость ввода и поддержки',
    singleNode: 'Минимальная; 1 ОС, 1 PCIe-домен, 30 ТБ локально',
    multiNode: 'Выше в 1,5–2 раза; распределённое хранилище и HA-сеть',
  },
];

interface FailoverRule {
  id: string;
  event: string;
  impact: string;
  action: string;
  severity: 'warn' | 'danger' | 'neutral';
}

const FAILOVER_RULES: FailoverRule[] = [
  {
    id: 'f-gpu01',
    event: 'Отказ GPU0 или GPU1',
    impact: 'Выпадает NVLink-пара TP=2 с Qwen3.5-122B-A10B',
    action: 'LiteLLM переключает corp-orchestrator на Qwen4-35B-A3B (GPU2–3) с понижением max concurrency; уцелевшая карта пары временно не участвует в TP=2.',
    severity: 'danger',
  },
  {
    id: 'f-gpu23',
    event: 'Отказ GPU2 или GPU3',
    impact: 'Теряется 1 из 2 реплик Qwen4-35B-A3B',
    action: 'Вторая реплика продолжает обслуживать чат и субагентов на 50% пиковой пропускной способности; WFQ-очередь автоматически урезает batch/CI-CD.',
    severity: 'warn',
  },
  {
    id: 'f-gpu4',
    event: 'Отказ GPU4',
    impact: 'Недоступна Muse-Glimmer-1.5-30B (+ DFlash-2)',
    action: 'Автономные IDE/CLI-агенты перемаршрутизируются на Qwen4-35B-A3B (GPU2–3) или Qwen3.5-122B-A10B (GPU0–1) с пониженной скоростью.',
    severity: 'warn',
  },
  {
    id: 'f-gpu5',
    event: 'Отказ GPU5 (MIG)',
    impact: 'Падают BGE-M3/Reranker, VL Search, FIM и Qwen3Guard-4B',
    action: 'Чат и web_search останавливаются в fail-closed без Guardrails; поиск временно деградирует до BM25 (OpenSearch CPU), FIM отключается с уведомлением в IDE.',
    severity: 'danger',
  },
];

const ArchitectureDiagram: React.FC = () => (
  <div className="overflow-x-auto rounded-panel border border-border-hairline bg-canvas p-3">
    <svg
      viewBox="0 0 960 440"
      className="block h-auto w-full min-w-[760px]"
      role="img"
      aria-label="Схема архитектуры Enterprise AI-кластера на 6× H100 NVL"
    >
      <defs>
        <marker
          id="arr-muted"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 7 4 L 0 7 z" fill="#6E7787" />
        </marker>
        <marker
          id="arr-accent"
          viewBox="0 0 8 8"
          refX="7"
          refY="4"
          markerWidth="5"
          markerHeight="5"
          orient="auto-start-reverse"
        >
          <path d="M 0 1 L 7 4 L 0 7 z" fill="#E08E2B" />
        </marker>
      </defs>

      {/* Outer subtle layer bands */}
      {[
        { y: 12, h: 52, label: 'Пользователи', sub: 'и среды' },
        { y: 82, h: 54, label: 'Контур доступа', sub: 'и FinOps' },
        { y: 154, h: 56, label: 'Оркестрация', sub: 'и защита' },
        { y: 228, h: 58, label: 'Знания и DMZ', sub: 'Web Search' },
        { y: 304, h: 62, label: '6× H100 NVL', sub: '564 ГБ VRAM' },
        { y: 384, h: 46, label: 'LLMOps', sub: 'и аудит' },
      ].map((band) => (
        <g key={band.label}>
          <rect
            x="10"
            y={band.y}
            width="940"
            height={band.h}
            rx="8"
            fill="#15181F"
            stroke="rgba(255,255,255,0.08)"
            strokeWidth="1"
          />
          <text
            x="24"
            y={band.y + band.h / 2 - 4}
            fill="#ECEFF4"
            fontSize="11"
            fontWeight="500"
            fontFamily="Golos Text, system-ui, sans-serif"
          >
            {band.label}
          </text>
          <text
            x="24"
            y={band.y + band.h / 2 + 10}
            fill="#6E7787"
            fontSize="10"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {band.sub}
          </text>
        </g>
      ))}

      {/* Vertical connectors between layers */}
      {[288, 554, 819].map((x) => (
        <line
          key={`c1-${x}`}
          x1={x}
          y1="64"
          x2={x}
          y2="80"
          stroke={x === 554 ? '#E08E2B' : '#6E7787'}
          strokeWidth="1.2"
          markerEnd={x === 554 ? 'url(#arr-accent)' : 'url(#arr-muted)'}
        />
      ))}
      <line
        x1="554"
        y1="136"
        x2="554"
        y2="152"
        stroke="#E08E2B"
        strokeWidth="1.3"
        markerEnd="url(#arr-accent)"
      />
      <line
        x1="288"
        y1="136"
        x2="288"
        y2="152"
        stroke="#6E7787"
        strokeWidth="1.1"
        strokeDasharray="3 3"
        markerEnd="url(#arr-muted)"
      />
      <line
        x1="819"
        y1="136"
        x2="819"
        y2="152"
        stroke="#6E7787"
        strokeWidth="1.1"
        markerEnd="url(#arr-muted)"
      />

      {/* Row 3 -> Row 4 */}
      <line
        x1="288"
        y1="210"
        x2="288"
        y2="226"
        stroke="#6E7787"
        strokeWidth="1.1"
        markerEnd="url(#arr-muted)"
      />
      <line
        x1="554"
        y1="210"
        x2="554"
        y2="226"
        stroke="#E08E2B"
        strokeWidth="1.3"
        markerEnd="url(#arr-accent)"
      />
      <line
        x1="819"
        y1="210"
        x2="819"
        y2="226"
        stroke="#6E7787"
        strokeWidth="1.1"
        strokeDasharray="3 3"
        markerEnd="url(#arr-muted)"
      />

      {/* Row 4 -> Row 5 (VRAM pools) */}
      {[256, 454, 653, 852].map((x, idx) => (
        <line
          key={`c4-${x}`}
          x1={x}
          y1="286"
          x2={x}
          y2="302"
          stroke={idx === 0 ? '#E08E2B' : '#6E7787'}
          strokeWidth={idx === 0 ? '1.3' : '1.1'}
          markerEnd={idx === 0 ? 'url(#arr-accent)' : 'url(#arr-muted)'}
        />
      ))}

      {/* Row 5 -> Row 6 (Observability dashed lines) */}
      {[256, 454, 653, 852].map((x) => (
        <line
          key={`c5-${x}`}
          x1={x}
          y1="366"
          x2={x}
          y2="383"
          stroke="#4F5A6E"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
      ))}

      {/* ROW 1: Users & environments */}
      {[
        { x: 162, w: 253, title: 'LibreChat (MIT)', sub: 'Корпоративный чат · SSO · цитаты' },
        { x: 427, w: 254, title: 'Continue / Roo Code / CLI', sub: 'IDE API · FIM · агенты' },
        { x: 693, w: 253, title: 'CI/CD и сервисы', sub: 'mTLS · Client Credentials · batch' },
      ].map((b) => (
        <g key={b.title}>
          <rect
            x={b.x}
            y="20"
            width={b.w}
            height="36"
            rx="6"
            fill="#1C2029"
            stroke="rgba(255,255,255,0.12)"
            strokeWidth="1"
          />
          <text
            x={b.x + 12}
            y="35"
            fill="#ECEFF4"
            fontSize="11.5"
            fontWeight="500"
            fontFamily="Golos Text, system-ui, sans-serif"
          >
            {b.title}
          </text>
          <text
            x={b.x + 12}
            y="49"
            fill="#A6B0C2"
            fontSize="9.5"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {b.sub}
          </text>
        </g>
      ))}

      {/* ROW 2: Access & FinOps */}
      {[
        { x: 162, w: 253, title: 'Keycloak + AD (LDAPS)', sub: 'OIDC · SAML2 · 5 мин sync', accent: false },
        { x: 427, w: 254, title: 'Envoy + OPA (ABAC)', sub: 'TLS/mTLS · JWT · ext_authz', accent: true },
        { x: 693, w: 253, title: 'LiteLLM Proxy (HA)', sub: 'Virtual Keys · WFQ · квоты', accent: true },
      ].map((b) => (
        <g key={b.title}>
          <rect
            x={b.x}
            y="90"
            width={b.w}
            height="38"
            rx="6"
            fill={b.accent ? 'rgba(224,142,43,0.08)' : '#1C2029'}
            stroke={b.accent ? 'rgba(224,142,43,0.45)' : 'rgba(255,255,255,0.12)'}
            strokeWidth="1"
          />
          <text
            x={b.x + 12}
            y="106"
            fill="#ECEFF4"
            fontSize="11.5"
            fontWeight="500"
            fontFamily="Golos Text, system-ui, sans-serif"
          >
            {b.title}
          </text>
          <text
            x={b.x + 12}
            y="120"
            fill={b.accent ? '#E08E2B' : '#A6B0C2'}
            fontSize="9.5"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {b.sub}
          </text>
        </g>
      ))}
      <line x1="415" y1="109" x2="425" y2="109" stroke="#6E7787" strokeWidth="1.2" markerEnd="url(#arr-muted)" />
      <line x1="681" y1="109" x2="691" y2="109" stroke="#E08E2B" strokeWidth="1.2" markerEnd="url(#arr-accent)" />

      {/* ROW 3: Orchestration & protection */}
      {[
        { x: 162, w: 253, title: 'Qwen3Guard-4B', sub: 'Safety · jailbreak · MIG D', accent: false },
        { x: 427, w: 254, title: 'LangGraph + MCP', sub: 'OBO JWT · HITL · max 10 шагов', accent: true },
        { x: 693, w: 253, title: 'Kata / Firecracker', sub: 'microVM · egress FW · ephemeral FS', accent: false },
      ].map((b) => (
        <g key={b.title}>
          <rect
            x={b.x}
            y="162"
            width={b.w}
            height="40"
            rx="6"
            fill={b.accent ? 'rgba(224,142,43,0.08)' : '#1C2029'}
            stroke={b.accent ? 'rgba(224,142,43,0.45)' : 'rgba(255,255,255,0.12)'}
            strokeWidth="1"
          />
          <text
            x={b.x + 12}
            y="179"
            fill="#ECEFF4"
            fontSize="11.5"
            fontWeight="500"
            fontFamily="Golos Text, system-ui, sans-serif"
          >
            {b.title}
          </text>
          <text
            x={b.x + 12}
            y="194"
            fill={b.accent ? '#E08E2B' : '#A6B0C2'}
            fontSize="9.5"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {b.sub}
          </text>
        </g>
      ))}
      <line x1="415" y1="182" x2="425" y2="182" stroke="#6E7787" strokeWidth="1.2" markerEnd="url(#arr-muted)" />
      <line x1="681" y1="182" x2="691" y2="182" stroke="#E08E2B" strokeWidth="1.2" markerEnd="url(#arr-accent)" />

      {/* ROW 4: Knowledge & DMZ Web Search */}
      {[
        { x: 162, w: 253, title: 'ACL Hybrid RAG', sub: 'Qdrant BQ + OpenSearch BM25', accent: false },
        { x: 427, w: 254, title: '5-Layer Fail-Closed DLP', sub: 'Presidio · Natasha · Taint', accent: true },
        { x: 693, w: 253, title: 'SearXNG DMZ', sub: 'Allowlist · SSRF · sanitize', accent: false },
      ].map((b) => (
        <g key={b.title}>
          <rect
            x={b.x}
            y="236"
            width={b.w}
            height="42"
            rx="6"
            fill={b.accent ? 'rgba(224,142,43,0.08)' : '#1C2029'}
            stroke={b.accent ? 'rgba(224,142,43,0.45)' : 'rgba(255,255,255,0.12)'}
            strokeWidth="1"
          />
          <text
            x={b.x + 12}
            y="254"
            fill="#ECEFF4"
            fontSize="11.5"
            fontWeight="500"
            fontFamily="Golos Text, system-ui, sans-serif"
          >
            {b.title}
          </text>
          <text
            x={b.x + 12}
            y="269"
            fill={b.accent ? '#E08E2B' : '#A6B0C2'}
            fontSize="9.5"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {b.sub}
          </text>
        </g>
      ))}
      <line x1="415" y1="257" x2="425" y2="257" stroke="#6E7787" strokeWidth="1.2" markerEnd="url(#arr-muted)" />
      <line x1="681" y1="257" x2="691" y2="257" stroke="#E08E2B" strokeWidth="1.2" markerEnd="url(#arr-accent)" />

      {/* ROW 5: GPU pools (564 GB usable) */}
      {[
        {
          x: 162,
          w: 188,
          title: 'GPU0–1 · NVLink Pair',
          model: 'Qwen3.5-122B-A10B FP8',
          meta: 'TP=2 · 188 ГБ · 33,3%',
          accent: true,
        },
        {
          x: 360,
          w: 189,
          title: 'GPU2–3 · 2 реплики',
          model: 'Qwen4-35B-A3B FP8 ×2',
          meta: 'Fast/Agents · 188 ГБ',
          accent: false,
        },
        {
          x: 559,
          w: 189,
          title: 'GPU4 · Glimmer 1.5',
          model: 'Glimmer-1.5-30B FP8',
          meta: 'Code Agents · DFlash-2',
          accent: false,
        },
        {
          x: 758,
          w: 188,
          title: 'GPU5 · MIG 3g+2g+1g+1g',
          model: 'VL · FIM · BGE-M3 · Guard',
          meta: '7/7 SM · 94 ГБ',
          ok: true,
        },
      ].map((g) => (
        <g key={g.title}>
          <rect
            x={g.x}
            y="312"
            width={g.w}
            height="46"
            rx="6"
            fill={
              g.accent
                ? 'rgba(224,142,43,0.10)'
                : g.ok
                  ? 'rgba(52,179,126,0.08)'
                  : '#1C2029'
            }
            stroke={
              g.accent
                ? 'rgba(224,142,43,0.5)'
                : g.ok
                  ? 'rgba(52,179,126,0.4)'
                  : 'rgba(255,255,255,0.12)'
            }
            strokeWidth="1"
          />
          <text
            x={g.x + 10}
            y="327"
            fill={g.accent ? '#E08E2B' : g.ok ? '#34B37E' : '#A6B0C2'}
            fontSize="9.5"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {g.title}
          </text>
          <text
            x={g.x + 10}
            y="341"
            fill="#ECEFF4"
            fontSize="10.5"
            fontWeight="500"
            fontFamily="Golos Text, system-ui, sans-serif"
          >
            {g.model}
          </text>
          <text
            x={g.x + 10}
            y="353"
            fill="#6E7787"
            fontSize="9"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {g.meta}
          </text>
        </g>
      ))}

      {/* ROW 6: LLMOps & Audit */}
      {[
        { x: 162, w: 188, title: 'Langfuse v3', sub: 'Трассы · RAGAS · feedback' },
        { x: 360, w: 189, title: 'DCGM + VictoriaMetrics', sub: 'ECC · KV-кэш · Loki' },
        { x: 559, w: 189, title: 'WORM MinIO → SIEM', sub: 'Неизменяемый аудит' },
        { x: 758, w: 188, title: 'Harbor Air-Gap', sub: 'Safetensors · Trivy · GitOps' },
      ].map((b) => (
        <g key={b.title}>
          <rect
            x={b.x}
            y="391"
            width={b.w}
            height="32"
            rx="5"
            fill="#1C2029"
            stroke="rgba(255,255,255,0.09)"
            strokeWidth="1"
          />
          <text
            x={b.x + 10}
            y="405"
            fill="#ECEFF4"
            fontSize="10.5"
            fontWeight="500"
            fontFamily="Golos Text, system-ui, sans-serif"
          >
            {b.title}
          </text>
          <text
            x={b.x + 10}
            y="417"
            fill="#6E7787"
            fontSize="8.8"
            fontFamily="IBM Plex Mono, ui-monospace, monospace"
          >
            {b.sub}
          </text>
        </g>
      ))}
    </svg>
  </div>
);

export const OverviewSection: React.FC = () => {
  const [activeTab, setActiveTab] = useState<BudgetTab>('vram');
  const [hoveredRow, setHoveredRow] = useState<string | null>(null);

  const budget = BUDGET_DATA[activeTab];

  const handleTabChange = (id: string) => {
    setActiveTab(id as BudgetTab);
    setHoveredRow(null);
  };

  return (
    <section className="space-y-8">
      <SectionHeader
        code="01 / Обзор и архитектура"
        title="Enterprise AI-кластер на 6× H100 NVL"
        subtitle="Единый on-prem контур для корпоративного Q&A по нормативной базе, гибридного RAG на 10+ ТБ, IDE/CLI-ассистентов, оркестратора с субагентами и контролируемого веб-поиска в режиме fail-closed."
      />

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Полезная VRAM"
          value="564 ГБ"
          delta="6× 94 ГБ H100 NVL · 3 пары NVLink"
          deltaTone="neutral"
        />
        <StatCard
          label="Оперативная память"
          value="1 024 ГБ"
          delta="704 выделено · 31,2% запас"
          deltaTone="ok"
        />
        <StatCard
          label="Хранилище NVMe"
          value="30 ТБ"
          delta="19,5 выделено · 35,0% запас"
          deltaTone="ok"
        />
        <StatCard
          label="Поиск по 10+ ТБ"
          value="< 750 мс"
          delta="p95 hybrid RAG + ACL pre-filter"
          deltaTone="ok"
        />
      </div>

      {/* Interactive Resource Budget Switcher */}
      <Panel padding="lg" className="space-y-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-primary">
              {activeTab === 'vram' && <Cpu size={16} strokeWidth={1.5} className="text-accent" />}
              {activeTab === 'ram' && (
                <MemoryStick size={16} strokeWidth={1.5} className="text-accent" />
              )}
              {activeTab === 'nvme' && (
                <HardDrive size={16} strokeWidth={1.5} className="text-accent" />
              )}
              <span>Сведённый бюджет ресурсов</span>
            </div>
            <p className="mt-1 text-xs text-secondary">{budget.title}</p>
          </div>
          <SimpleTabs
            tabs={[
              { id: 'vram', label: 'VRAM', count: '564 ГБ' },
              { id: 'ram', label: 'RAM', count: '1 024 ГБ' },
              { id: 'nvme', label: 'NVMe', count: '30 ТБ' },
            ]}
            activeId={activeTab}
            onChange={handleTabChange}
          />
        </div>

        {/* Stacked Allocation Bar */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-muted tabular-nums">
            <span>{budget.allocatedLabel}</span>
            <span className="text-status-ok">{budget.headroomLabel}</span>
          </div>
          <div
            className="flex h-7 w-full overflow-hidden rounded-control border border-border-hairline bg-canvas p-0.5"
            role="list"
            aria-label={`Распределение ${budget.tabLabel}`}
          >
            {budget.rows.map((row) => {
              const pct = (row.value / budget.total) * 100;
              const isDimmed = hoveredRow !== null && hoveredRow !== row.id;
              return (
                <div
                  key={row.id}
                  role="listitem"
                  title={`${row.label}: ${formatNumber(row.value, activeTab)} ${row.unit} (${row.share})`}
                  onMouseEnter={() => setHoveredRow(row.id)}
                  onMouseLeave={() => setHoveredRow(null)}
                  style={{
                    width: `${pct}%`,
                    backgroundColor: row.color,
                    opacity: isDimmed ? 0.28 : 0.92,
                  }}
                  className="h-full border-r border-canvas/90 first:rounded-l-[6px] last:rounded-r-[6px] last:border-r-0 transition-opacity duration-150"
                />
              );
            })}
          </div>
          <p className="text-xs leading-relaxed text-muted">{budget.note}</p>
        </div>

        {/* Breakdown Table */}
        <div className="overflow-x-auto rounded-control border border-border-hairline">
          <table className="w-full min-w-[600px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-border-hairline bg-elevated/60 text-secondary">
                <th className="px-4 py-2.5 font-medium">Контур / пул</th>
                <th className="px-4 py-2.5 font-medium">Состав и назначение</th>
                <th className="px-4 py-2.5 text-right font-medium">Объём</th>
                <th className="px-4 py-2.5 text-right font-medium">Доля</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {budget.rows.map((row) => {
                const isActive = hoveredRow === row.id;
                return (
                  <tr
                    key={row.id}
                    onMouseEnter={() => setHoveredRow(row.id)}
                    onMouseLeave={() => setHoveredRow(null)}
                    className={`transition-colors duration-[120ms] ${
                      isActive ? 'bg-elevated' : 'hover:bg-elevated/50'
                    }`}
                  >
                    <td className="whitespace-nowrap px-4 py-2.5 font-medium text-primary">
                      <span className="inline-flex items-center gap-2.5">
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-[3px]"
                          style={{ backgroundColor: row.color }}
                          aria-hidden="true"
                        />
                        <span>{row.label}</span>
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-secondary">{row.detail}</td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-primary tabular-nums">
                      {formatNumber(row.value, activeTab)} {row.unit}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono text-muted tabular-nums">
                      {row.share}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <Callout tone="warn" title="Проверка RAID-ёмкости: 30 ТБ сырых vs 30 ТБ полезных">
          Указанные 30 ТБ должны быть <strong>полезной (usable)</strong> ёмкостью после RAID. Если
          поставщик указывает 30 ТБ «сырыми» (raw), то при RAID-10 останется около 15 ТБ usable — в
          этом случае потребуется сократить Tier-2 HiCache NVMe (до 1 ТБ), зеркало весов (до 2,5 ТБ),
          буфер Observability (до 2 ТБ) и локальные снапшоты (до 1 ТБ), либо вынести часть архивов
          на внешний S3/NAS.
        </Callout>
      </Panel>

      {/* Architecture Diagram */}
      <Panel padding="lg" className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-primary">
              <Layers size={16} strokeWidth={1.5} className="text-accent" />
              <span>Схема сквозного контура</span>
            </div>
            <p className="mt-1 text-xs text-secondary">
              Ни один клиент или агент не обращается к vLLM/SGLang напрямую: трафик проходит через
              Keycloak, Envoy/OPA, LiteLLM, Guardrails и 5-слойный DLP.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Tag variant="accent" dot>
              Критический путь
            </Tag>
            <Tag variant="ok" dot>
              MIG 7/7 SM
            </Tag>
          </div>
        </div>
        <ArchitectureDiagram />
      </Panel>

      {/* Topology Comparison & Degraded Mode */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <Panel padding="lg" className="space-y-4 xl:col-span-7">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-primary">
              <Activity size={16} strokeWidth={1.5} className="text-accent" />
              <span>Сравнение топологий</span>
            </div>
            <Tag variant="accent">База: 1×6 Single-Node</Tag>
          </div>
          <div className="overflow-x-auto rounded-control border border-border-hairline">
            <table className="w-full min-w-[500px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline bg-elevated/60 text-secondary">
                  <th className="px-3.5 py-2.5 font-medium">Параметр</th>
                  <th className="px-3.5 py-2.5 font-medium text-primary">1×6 Single-Node</th>
                  <th className="px-3.5 py-2.5 font-medium">3×2 Multi-Node HA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {TOPOLOGY_ROWS.map((row) => (
                  <tr key={row.criterion} className="hover:bg-elevated/40 transition-colors duration-[120ms]">
                    <td className="whitespace-nowrap px-3.5 py-2.5 font-medium text-secondary">
                      {row.criterion}
                    </td>
                    <td className="px-3.5 py-2.5 text-primary">{row.singleNode}</td>
                    <td className="px-3.5 py-2.5 text-secondary">{row.multiNode}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs leading-relaxed text-muted">
            При росте требований к отказоустойчивости выше 99,5% переход на 3×2 сохраняет по одной
            NVLink-паре на узел и позволяет вынести TP=2 оркестратора без межсерверного тензорного
            параллелизма.
          </p>
        </Panel>

        <Panel padding="lg" className="space-y-4 xl:col-span-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-sm font-medium text-primary">
              <RefreshCw size={16} strokeWidth={1.5} className="text-accent" />
              <span>Degraded Mode (отказ 1 GPU на 1×6)</span>
            </div>
            <Tag variant="ok">Fail-closed</Tag>
          </div>
          <div className="space-y-2.5">
            {FAILOVER_RULES.map((rule) => (
              <div
                key={rule.id}
                className="rounded-control border border-border-hairline bg-canvas p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-medium text-primary">
                    {rule.severity === 'danger' ? (
                      <ShieldAlert size={15} strokeWidth={1.5} className="text-status-danger" />
                    ) : (
                      <ShieldCheck size={15} strokeWidth={1.5} className="text-status-warn" />
                    )}
                    {rule.event}
                  </span>
                  <Tag variant={rule.severity === 'danger' ? 'danger' : 'warn'}>
                    {rule.severity === 'danger' ? 'Критично' : 'Снижение'}
                  </Tag>
                </div>
                <div className="mt-1.5 flex items-start gap-1.5 text-xs text-muted">
                  <ArrowRight size={14} strokeWidth={1.5} className="mt-0.5 shrink-0 text-muted" />
                  <span>{rule.impact}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-secondary">{rule.action}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </section>
  );
};
