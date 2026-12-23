import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ExternalLink,
  FileText,
  Lock,
  RotateCcw,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import {
  Callout,
  Panel,
  SectionHeader,
  SimpleTabs,
  StatCard,
  Tag,
  type SimpleTabItem,
  type TagVariant,
} from '../components/ui';

type LegalCategory = 'all' | 'pdn' | 'secret' | 'kii' | 'ip_labor';
type OwnerRole = 'all' | 'DPO / Юристы' | 'ИБ / CISO' | 'AI Lead' | 'HR';

interface LegalLink {
  label: string;
  href: string;
}

interface LegalEntry {
  id: string;
  category: Exclude<LegalCategory, 'all'>;
  categoryLabel: string;
  code: string;
  title: string;
  status: string;
  statusVariant: TagVariant;
  articles: string[];
  summary: string;
  clusterMapping: string;
  links: LegalLink[];
}

interface LnaItem {
  id: string;
  group: 'Управление и ввод' | 'ПДн, тайна и DLP' | 'Аудит, кадры и приёмка';
  title: string;
  owner: Exclude<OwnerRole, 'all'>;
  basis: string;
  deliverable: string;
}

interface RetentionRow {
  category: string;
  storage: string;
  retention: string;
  rtbf: string;
  rtbfVariant: TagVariant;
  crossBorder: string;
  crossBorderVariant: TagVariant;
  controls: string;
}

const STORAGE_KEY = 'enterprise-ai-cluster-lna-checklist-v1';

const LEGAL_ENTRIES: LegalEntry[] = [
  {
    id: 'fz-152',
    category: 'pdn',
    categoryLabel: 'ПДн и ИСПДн',
    code: '152-ФЗ',
    title: 'Федеральный закон «О персональных данных»',
    status: 'Обязательно',
    statusVariant: 'danger',
    articles: [
      'ст. 6 — правовые основания обработки',
      'ст. 9 — согласие субъекта ПДн',
      'ст. 12 — трансграничная передача (критично для Web Search)',
      'ст. 18 ч. 5 — локализация БД граждан РФ',
      'ст. 18.1, ст. 22 — оргмеры и уведомление РКН',
      'ст. 19 — технические меры защиты',
    ],
    summary:
      'Базовый закон для обработки персональных данных сотрудников, клиентов и контрагентов в чате, RAG-индексах, логах и внешних поисковых запросах.',
    clusterMapping:
      'On-prem размещение GPU и БД закрывает локализацию (ст. 18 ч. 5). Для исключения несанкционированной трансграничной передачи (ст. 12) любой вызов Web Search проходит 5-слойный Fail-Closed DLP с блокировкой ПДн до выхода в DMZ.',
    links: [
      {
        label: 'КонсультантПлюс',
        href: 'https://www.consultant.ru/document/cons_doc_LAW_61801/',
      },
      {
        label: 'pravo.gov.ru',
        href: 'http://pravo.gov.ru/proxy/ips/?docbody=&nd=102108261',
      },
    ],
  },
  {
    id: 'pp-1119',
    category: 'pdn',
    categoryLabel: 'ПДн и ИСПДн',
    code: 'ПП РФ № 1119',
    title: 'Постановление Правительства РФ № 1119 о защите ПДн при обработке в ИСПДн',
    status: 'Обязательно',
    statusVariant: 'danger',
    articles: [
      'УЗ-1..УЗ-4 — уровни защищённости ИСПДн',
      'Типы угроз 1, 2 и 3 (актуальные угрозы)',
      'Категории и объём обрабатываемых ПДн',
    ],
    summary:
      'Определяет порядок классификации AI-контура как ИСПДн и фиксирует минимальный уровень защищённости, от которого зависят требования к средствам защиты информации.',
    clusterMapping:
      'Кластер и база RAG выделяются в отдельный контур классификации (обычно УЗ-2 или УЗ-3 в зависимости от состава корпоративных документов). Решение закрепляется актом классификации и моделью угроз.',
    links: [
      {
        label: 'КонсультантПлюс',
        href: 'https://www.consultant.ru/document/cons_doc_LAW_137356/',
      },
    ],
  },
  {
    id: 'fstec-21',
    category: 'pdn',
    categoryLabel: 'ПДн и ИСПДн',
    code: 'ФСТЭК № 21',
    title: 'Приказ ФСТЭК России № 21 от 18.02.2013',
    status: 'Обязательно',
    statusVariant: 'warn',
    articles: [
      'ИАФ — идентификация и аутентификация',
      'УПД — управление доступом субъектов',
      'РСБ — регистрация событий безопасности',
      'ЗИС — защита информационной системы',
      'АУД — контроль и аудит защищённости',
    ],
    summary:
      'Устанавливает состав и содержание организационных и технических мер по обеспечению безопасности ПДн при их обработке в ИСПДн.',
    clusterMapping:
      'ИАФ и УПД реализованы через Keycloak (AD/LDAPS + OIDC) и Envoy + OPA ABAC с пробросом OBO JWT. РСБ закрывается неизменяемым WORM-аудитом с экспортом в SIEM, ЗИС — Cilium mTLS и песочницами Kata/Firecracker, АУД — регулярным Red-Teaming.',
    links: [
      {
        label: 'fstec.ru',
        href: 'https://fstec.ru/normotvorcheskaya/akty/53-prikazy/702-prikaz-fstek-rossii-ot-18-fevralya-2013-g-n-21',
      },
    ],
  },
  {
    id: 'fz-98',
    category: 'secret',
    categoryLabel: 'Тайна и инфобез',
    code: '98-ФЗ',
    title: 'Федеральный закон «О коммерческой тайне»',
    status: 'Обязательно',
    statusVariant: 'danger',
    articles: [
      'ст. 10 — 5 обязательных мер охраны режима КТ',
      'перечень сведений, ограничение доступа и учёт лиц',
      'договоры с работниками и гриф «Коммерческая тайна»',
    ],
    summary:
      'Без формально установленного и технически поддерживаемого режима КТ компания теряет правовую защиту ноу-хау, финпоказателей, исходного кода и проектной документации при утечке.',
    clusterMapping:
      'Техническое ограничение доступа обеспечивается ACL pre-filter в Qdrant/OpenSearch (по AD SID) и классификацией чанков (clearance_level). При попадании документа с грифом КТ в контекст активируется Session Taint Tracking и жёстко отключается Web Search.',
    links: [
      {
        label: 'КонсультантПлюс',
        href: 'https://www.consultant.ru/document/cons_doc_LAW_48699/',
      },
    ],
  },
  {
    id: 'fz-149',
    category: 'secret',
    categoryLabel: 'Тайна и инфобез',
    code: '149-ФЗ',
    title: 'Федеральный закон «Об информации, ИТ и о защите информации»',
    status: 'Обязательно',
    statusVariant: 'warn',
    articles: [
      'ст. 16 — обязанности обладателя информации и оператора ИС',
      'предотвращение НСД и неправомерной передачи',
      'обеспечение целостности и доступности данных',
    ],
    summary:
      'Закрепляет общие обязанности оператора корпоративной информационной системы по защите информации, постоянному контролю защищённости и восстановлению после сбоев.',
    clusterMapping:
      'Покрывается 6-сегментной Zero-Trust сетью (VLAN + NetworkPolicy), сканированием supply chain (Safetensors-only, ModelScan, Trivy), резервным копированием с проверкой RPO/RTO и непрерывным мониторингом DCGM/Prometheus.',
    links: [
      {
        label: 'КонсультантПлюс',
        href: 'https://www.consultant.ru/document/cons_doc_LAW_61798/',
      },
    ],
  },
  {
    id: 'fz-187',
    category: 'kii',
    categoryLabel: 'КИИ',
    code: '187-ФЗ',
    title: 'Федеральный закон «О безопасности критической информационной инфраструктуры РФ»',
    status: 'По применимости',
    statusVariant: 'warn',
    articles: [
      'категорирование значимых объектов КИИ (I–III категория)',
      'взаимодействие с ГосСОПКА и НКЦКИ',
      'ограничения на подключение к открытому интернету',
    ],
    summary:
      'Применяется к организациям из банковской сферы, энергетики, транспорта, связи, здравоохранения и промышленности при включении AI-кластера или связанных с ним систем в контур КИИ.',
    clusterMapping:
      'Для значимых объектов КИИ Web Search должен быть полностью выключен или изолирован в отдельном air-gap/DMZ сегменте без доступа к внутренним БД. Инциденты ИБ из SIEM интегрируются с процедурой уведомления ГосСОПКА.',
    links: [
      {
        label: 'КонсультантПлюс',
        href: 'https://www.consultant.ru/document/cons_doc_LAW_220885/',
      },
    ],
  },
  {
    id: 'fstec-239',
    category: 'kii',
    categoryLabel: 'КИИ',
    code: 'ФСТЭК № 239',
    title: 'Приказ ФСТЭК России № 239 от 25.12.2017',
    status: 'По применимости',
    statusVariant: 'neutral',
    articles: [
      'меры безопасности для значимых объектов КИИ',
      'сегментация, контроль обновлений и доверенная загрузка',
      'недопустимость неконтролируемого удалённого доступа',
    ],
    summary:
      'Конкретизирует технические и организационные требования к защите значимых объектов КИИ, включая управление конфигурациями, обновлениями и периметром.',
    clusterMapping:
      'Поддерживается через приватное air-gap зеркало Harbor + MinIO, контроль контрольных сумм моделей и контейнеров, GitOps (ArgoCD) и отсутствие прямого доступа пользователей к GPU-нодам в обход AI Gateway.',
    links: [
      {
        label: 'fstec.ru',
        href: 'https://fstec.ru/normotvorcheskaya/akty/53-prikazy/1592-prikaz-fstek-rossii-ot-25-dekabrya-2017-g-n-239',
      },
    ],
  },
  {
    id: 'gk-4',
    category: 'ip_labor',
    categoryLabel: 'Права и труд',
    code: 'ГК РФ ч. 4',
    title: 'Гражданский кодекс РФ, часть четвёртая (интеллектуальная собственность)',
    status: 'Обязательно',
    statusVariant: 'warn',
    articles: [
      'ст. 1229 — исключительное право и условия использования',
      'ст. 1261 — правовая охрана программ для ЭВМ',
      'ст. 1295 — служебные произведения работников',
    ],
    summary:
      'Регулирует права на сгенерированный код и документы, риски неправомерного заимствования чужих открытых репозиториев (копилефт-лицензии GPL/AGPL) и чистоту лицензий используемого ПО и весов моделей.',
    clusterMapping:
      'В реестре supply chain фиксируются коммерчески допустимые лицензии: Apache-2.0 у Qwen4-35B-A3B, семейства Qwen3.5 и Muse-Glimmer-1.5-30B, MIT у LibreChat. Для Muse-Glimmer-1.5-30B дополнительно требуется согласование ИБ и юристов ввиду происхождения модели (Meta); drop-in резерв на GPU4 — Qwen3.5-27B Dense. В IDE-процессе закрепляется обязательное code review сгенерированного кода до merge.',
    links: [
      {
        label: 'КонсультантПлюс',
        href: 'https://www.consultant.ru/document/cons_doc_LAW_64629/',
      },
    ],
  },
  {
    id: 'tk-14',
    category: 'ip_labor',
    categoryLabel: 'Права и труд',
    code: 'ТК РФ гл. 14',
    title: 'Трудовой кодекс РФ, глава 14 (защита персональных данных работника)',
    status: 'Обязательно',
    statusVariant: 'warn',
    articles: [
      'ст. 85–88 — обработка и передача ПДн работника',
      'ст. 89 — права работников на доступ к данным',
      'ст. 90 — ответственность за нарушение порядка',
    ],
    summary:
      'Определяет правомерность журналирования, DLP-проверки и выборочного аудита корпоративных промптов, IDE-запросов и ответов ассистента на служебном оборудовании.',
    clusterMapping:
      'Сотрудники знакомятся под подпись с правилами работы в ИИ-контуре и фактом технического логирования. Инженеры эксплуатации видят обезличенные метрики Langfuse и ID документов, но не содержимое чатов HR, юристов и руководства.',
    links: [
      {
        label: 'КонсультантПлюс',
        href: 'https://www.consultant.ru/document/cons_doc_LAW_34683/',
      },
    ],
  },
  {
    id: 'koap-uk',
    category: 'secret',
    categoryLabel: 'Тайна и инфобез',
    code: 'КоАП 13.11 / УК 272.1',
    title: 'Ответственность за утечки и незаконный оборот персональных данных',
    status: 'Риск / санкции',
    statusVariant: 'danger',
    articles: [
      'КоАП РФ ст. 13.11 — штрафы, включая оборотные санкции за повторные утечки',
      'УК РФ ст. 272.1 — незаконные использование, передача и хранение компьютерной информации с ПДн',
    ],
    summary:
      'Финансовые и уголовные последствия компрометации клиентских или кадровых баз через промпты, неограниченные субагенты или внешние поисковые запросы.',
    clusterMapping:
      'Прямое бизнес-обоснование инвестиций в 5-уровневый Web DLP (Presidio + RU/корпоративный NER + SLM-классификатор + egress proxy), Session Taint Tracking и неизменяемый WORM-журнал для расследований.',
    links: [
      {
        label: 'КоАП РФ (КонсультантПлюс)',
        href: 'https://www.consultant.ru/document/cons_doc_LAW_34661/',
      },
    ],
  },
];

const LNA_ITEMS: LnaItem[] = [
  {
    id: 'ЛНА-01',
    group: 'Управление и ввод',
    title: 'Политика использования корпоративного ИИ и допустимых сценариев',
    owner: 'DPO / Юристы',
    basis: '152-ФЗ, 98-ФЗ, ТК РФ',
    deliverable: 'Утверждённая политика, перечень запрещённых данных и сценариев',
  },
  {
    id: 'ЛНА-02',
    group: 'Управление и ввод',
    title: 'Приказ о вводе AI-кластера в эксплуатацию и назначении ответственных',
    owner: 'AI Lead',
    basis: '152-ФЗ ст. 18.1, ПП № 1119',
    deliverable: 'Приказ ГД, матрица ролей (администратор ИС, ИБ, DPO)',
  },
  {
    id: 'ЛНА-03',
    group: 'Управление и ввод',
    title: 'Акт классификации ИСПДн по ПП РФ № 1119 и Модель угроз (ФСТЭК)',
    owner: 'ИБ / CISO',
    basis: 'ПП № 1119, ФСТЭК № 21',
    deliverable: 'Акт УЗ-1..УЗ-4, перечень актуальных угроз (вкл. Prompt Injection)',
  },
  {
    id: 'ЛНА-11',
    group: 'Управление и ввод',
    title: 'Реестр Open-Source лицензий и Supply-Chain моделей',
    owner: 'AI Lead',
    basis: 'ГК РФ ч. 4, ст. 1229, 1261',
    deliverable: 'Таблица версий, SHA-256, Safetensors-only, лицензии Apache-2.0 / MIT',
  },
  {
    id: 'ЛНА-04',
    group: 'ПДн, тайна и DLP',
    title: 'Положение о коммерческой тайне (обновление перечня КТ с учётом ИИ и промптов)',
    owner: 'DPO / Юристы',
    basis: '98-ФЗ ст. 10',
    deliverable: 'Новая редакция перечня КТ, правила маркировки чанков RAG',
  },
  {
    id: 'ЛНА-05',
    group: 'ПДн, тайна и DLP',
    title: 'Регламент взаимодействия с Web Search и исключений DLP (процедура HITL)',
    owner: 'ИБ / CISO',
    basis: '152-ФЗ ст. 12, 98-ФЗ',
    deliverable: 'Allowlist доменов, SLA ручного согласования, регламент блокировок',
  },
  {
    id: 'ЛНА-06',
    group: 'ПДн, тайна и DLP',
    title: 'Регламент реагирования на инциденты ИБ (SIEM, утечки, Prompt Injection)',
    owner: 'ИБ / CISO',
    basis: '149-ФЗ ст. 16, 187-ФЗ',
    deliverable: 'Playbooks, эскалация в ИБ/РКН/ГосСОПКА (при применимости)',
  },
  {
    id: 'ЛНА-09',
    group: 'ПДн, тайна и DLP',
    title: 'Актуализация уведомления в Роскомнадзор об обработке ПДн',
    owner: 'DPO / Юристы',
    basis: '152-ФЗ ст. 22',
    deliverable: 'Поданное уведомление с уточнением целей ИИ-обработки и ЦОД РФ',
  },
  {
    id: 'ЛНА-10',
    group: 'ПДн, тайна и DLP',
    title: 'Лист согласования DPIA (оценка воздействия на защиту ПДн)',
    owner: 'DPO / Юристы',
    basis: '152-ФЗ ст. 18.1',
    deliverable: 'Карта рисков потоков данных, остаточные риски и компенсирующие меры',
  },
  {
    id: 'ЛНА-07',
    group: 'Аудит, кадры и приёмка',
    title: 'Положение об аудите, логировании и сроках хранения (Retention и удаление)',
    owner: 'DPO / Юристы',
    basis: '152-ФЗ ст. 18.1, ст. 21',
    deliverable: 'Сроки хранения по классам данных, процедура Right-to-be-Forgotten',
  },
  {
    id: 'ЛНА-08',
    group: 'Аудит, кадры и приёмка',
    title: 'Приказ и уведомление сотрудников под подпись + обучение правилам работы с ИИ',
    owner: 'HR',
    basis: 'ТК РФ гл. 14, ст. 85–90',
    deliverable: 'Листы ознакомления, программа инструктажа по ПДн/КТ и галлюцинациям',
  },
  {
    id: 'ЛНА-12',
    group: 'Аудит, кадры и приёмка',
    title: 'Программа и методика приёмочных испытаний (ПМИ), Red-Teaming и DR-учения',
    owner: 'ИБ / CISO',
    basis: 'ФСТЭК № 21 / № 239',
    deliverable: 'Протокол испытаний, отчёт Promptfoo/Garak/PyRIT, акт DR (RPO/RTO)',
  },
];

const RETENTION_ROWS: RetentionRow[] = [
  {
    category: 'История корпоративных чатов',
    storage: 'LibreChat / PostgreSQL (РФ)',
    retention: '90 дней (до 1 года по решению юристов)',
    rtbf: 'Да, удаление по заявке',
    rtbfVariant: 'ok',
    crossBorder: 'Запрещена',
    crossBorderVariant: 'danger',
    controls: 'Шифрование дисков, RBAC по владельцу диалога, автоочистка истекших сессий.',
  },
  {
    category: 'WORM-журналы безопасности',
    storage: 'MinIO Object Lock → SIEM',
    retention: '365 дней минимум (для КТ — до 3 лет)',
    rtbf: 'Нет (режим WORM)',
    rtbfVariant: 'warn',
    crossBorder: 'Запрещена',
    crossBorderVariant: 'danger',
    controls: 'Неизменяемые бакеты, хеш-цепочка, хранятся ID документов, вердикты DLP и факты вызовов.',
  },
  {
    category: 'Сырые тексты и индексы RAG',
    storage: 'Qdrant / OpenSearch (NVMe)',
    retention: 'По жизненному циклу источника',
    rtbf: 'Да, tombstone + re-index',
    rtbfVariant: 'ok',
    crossBorder: 'Запрещена',
    crossBorderVariant: 'danger',
    controls: 'Инкрементальная синхронизация удалений из AD/SharePoint/Confluence, ACL pre-filter по SID.',
  },
  {
    category: 'Обезличенные трейсы Langfuse',
    storage: 'ClickHouse (on-prem)',
    retention: '30–90 дней (агрегаты 12 мес.)',
    rtbf: 'Маскирование до записи',
    rtbfVariant: 'ok',
    crossBorder: 'Запрещена',
    crossBorderVariant: 'danger',
    controls: 'OTel Redaction + Presidio-фильтр ПДн на входе; для эксплуатации доступны тайминги, токены и doc_ids.',
  },
  {
    category: 'Журналы запросов Web Search',
    storage: 'SearXNG DMZ / Egress Proxy',
    retention: '180 дней (аудит DLP)',
    rtbf: 'Только через регламент ИБ',
    rtbfVariant: 'warn',
    crossBorder: 'Только санитизированный запрос',
    crossBorderVariant: 'warn',
    controls: '5-слойный Fail-Closed DLP, allowlist доменов, Session Taint Tracking блокирует выход КТ/ПДн.',
  },
  {
    category: 'Временные песочницы субагентов',
    storage: 'Kata / Firecracker (ephemeral)',
    retention: '0 ч (уничтожение после задачи)',
    rtbf: 'Автоудаление сразу',
    rtbfVariant: 'ok',
    crossBorder: 'Запрещена (egress deny)',
    crossBorderVariant: 'danger',
    controls: 'Без доступа к хосту и корпоративным секретам, лимиты CPU/RAM/wall-clock timeout.',
  },
];

const LNA_GROUPS: Array<LnaItem['group']> = [
  'Управление и ввод',
  'ПДн, тайна и DLP',
  'Аудит, кадры и приёмка',
];

const OWNER_OPTIONS: OwnerRole[] = ['all', 'DPO / Юристы', 'ИБ / CISO', 'AI Lead', 'HR'];

function readInitialChecked(): Record<string, boolean> {
  if (typeof window === 'undefined') {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {};
    }
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      const result: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'boolean') {
          result[k] = v;
        }
      }
      return result;
    }
  } catch {
    return {};
  }
  return {};
}

export const LegalComplianceSection: React.FC = () => {
  const [legalFilter, setLegalFilter] = useState<LegalCategory>('all');
  const [expandedLegalId, setExpandedLegalId] = useState<string | null>('fz-152');
  const [ownerFilter, setOwnerFilter] = useState<OwnerRole>('all');
  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => readInitialChecked());

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(checkedMap));
    } catch {
      // Ignore storage quota or private mode failures safely.
    }
  }, [checkedMap]);

  const legalTabs: SimpleTabItem[] = useMemo(
    () => [
      { id: 'all', label: 'Все', count: LEGAL_ENTRIES.length },
      {
        id: 'pdn',
        label: 'ПДн и ИСПДн',
        count: LEGAL_ENTRIES.filter((item) => item.category === 'pdn').length,
      },
      {
        id: 'secret',
        label: 'Тайна и инфобез',
        count: LEGAL_ENTRIES.filter((item) => item.category === 'secret').length,
      },
      {
        id: 'kii',
        label: 'КИИ',
        count: LEGAL_ENTRIES.filter((item) => item.category === 'kii').length,
      },
      {
        id: 'ip_labor',
        label: 'Права и труд',
        count: LEGAL_ENTRIES.filter((item) => item.category === 'ip_labor').length,
      },
    ],
    []
  );

  const visibleLegal = useMemo(
    () =>
      legalFilter === 'all'
        ? LEGAL_ENTRIES
        : LEGAL_ENTRIES.filter((entry) => entry.category === legalFilter),
    [legalFilter]
  );

  const totalLna = LNA_ITEMS.length;
  const doneLna = useMemo(
    () => LNA_ITEMS.reduce((acc, item) => acc + (checkedMap[item.id] ? 1 : 0), 0),
    [checkedMap]
  );
  const progressPct = Math.round((doneLna / totalLna) * 100);

  const ownerTabs: SimpleTabItem[] = useMemo(
    () =>
      OWNER_OPTIONS.map((role) => ({
        id: role,
        label: role === 'all' ? 'Все роли' : role,
        count:
          role === 'all'
            ? LNA_ITEMS.length
            : LNA_ITEMS.filter((item) => item.owner === role).length,
      })),
    []
  );

  const toggleLna = (id: string) => {
    setCheckedMap((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const markAllLna = () => {
    const next: Record<string, boolean> = {};
    for (const item of LNA_ITEMS) {
      next[item.id] = true;
    }
    setCheckedMap(next);
  };

  const resetLna = () => {
    setCheckedMap({});
  };

  const toggleExpandLegal = (id: string) => {
    setExpandedLegalId((prev) => (prev === id ? null : id));
  };

  return (
    <section aria-label="Законодательство РФ, требования ИБ и пакет ЛНА" className="space-y-8">
      <SectionHeader
        code="06 / Право и комплаенс РФ"
        title="Законодательство РФ, требования ИБ и пакет ЛНА"
        subtitle="Практическая карта соответствия on-prem AI-кластера (6× H100 NVL, RAG 10+ ТБ, изолированный Web Search) федеральным законам РФ, приказам ФСТЭК и комплекту обязательных внутренних нормативных актов."
      />

      <Callout title="Правовая оговорка" tone="warn">
        Матрица ниже служит архитектурным ориентиром для проектирования контуров защиты и
        подготовки к проверкам, но не заменяет официальное юридическое заключение. Финальную
        классификацию ИСПДн/КИИ, формулировки согласий и комплект ЛНА необходимо согласовать с
        юридической службой, DPO и подразделением информационной безопасности с учётом актуальной
        редакции НПА.
      </Callout>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Нормативная база"
          value={`${LEGAL_ENTRIES.length} НПА`}
          delta="ФЗ, ПП РФ, ФСТЭК, КоАП/УК"
          deltaTone="neutral"
        />
        <StatCard
          label="Готовность пакета ЛНА"
          value={`${doneLna} / ${totalLna}`}
          delta={`${progressPct}% согласовано`}
          deltaTone={doneLna === totalLna ? 'ok' : doneLna > 0 ? 'warn' : 'neutral'}
        />
        <StatCard
          label="Трансграничный контур"
          value="Fail-Closed"
          delta="Web Search за 5-слойным DLP"
          deltaTone="ok"
        />
        <StatCard
          label="Хранение WORM-аудита"
          value="365 дн."
          delta="4,0 ТБ выделено · выгрузка в SIEM"
          deltaTone="neutral"
        />
      </div>

      {/* Block 1: Legal & Regulatory Matrix */}
      <div className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-medium text-primary">
              <Scale size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
              <span>Нормативно-правовая матрица РФ</span>
            </h2>
            <p className="mt-1 text-sm text-secondary">
              Фильтрация по контурам регулирования с прямыми ссылками на официальные публикации и
              привязкой к техническим механизмам кластера.
            </p>
          </div>
          <SimpleTabs
            tabs={legalTabs}
            activeId={legalFilter}
            onChange={(id) => setLegalFilter(id as LegalCategory)}
          />
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {visibleLegal.map((entry) => {
            const isExpanded = expandedLegalId === entry.id;
            return (
              <Panel key={entry.id} padding="md" className="flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-medium text-accent">
                        {entry.code}
                      </span>
                      <Tag variant="neutral">{entry.categoryLabel}</Tag>
                    </div>
                    <Tag variant={entry.statusVariant} dot>
                      {entry.status}
                    </Tag>
                  </div>

                  <h3 className="mt-3 text-base font-medium leading-snug text-primary">
                    {entry.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-secondary">{entry.summary}</p>

                  <ul className="mt-3 space-y-1.5 border-t border-border-hairline pt-3">
                    {entry.articles.map((article) => (
                      <li
                        key={article}
                        className="flex items-start gap-2 font-mono text-xs leading-relaxed text-secondary"
                      >
                        <span
                          className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-accent"
                          aria-hidden="true"
                        />
                        <span>{article}</span>
                      </li>
                    ))}
                  </ul>

                  {isExpanded && (
                    <div className="mt-3 rounded-control border border-border-hairline bg-canvas p-3">
                      <div className="text-xs font-medium text-primary">
                        Покрытие в архитектуре кластера
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-secondary">
                        {entry.clusterMapping}
                      </p>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-3">
                  <button
                    type="button"
                    onClick={() => toggleExpandLegal(entry.id)}
                    aria-expanded={isExpanded}
                    className="inline-flex items-center gap-1.5 rounded-control border border-border-hairline bg-elevated px-2.5 py-1 text-xs font-medium text-secondary transition-colors duration-[120ms] hover:border-border-strong hover:text-primary"
                  >
                    <ChevronDown
                      size={16}
                      strokeWidth={1.5}
                      className={`transition-transform duration-[180ms] ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                    <span>{isExpanded ? 'Скрыть маппинг' : 'Как закрыто в кластере'}</span>
                  </button>

                  <div className="flex flex-wrap items-center gap-2">
                    {entry.links.map((link) => (
                      <a
                        key={link.href}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-xs text-accent transition-colors duration-[120ms] hover:bg-accent-soft hover:text-primary"
                      >
                        <span>{link.label}</span>
                        <ExternalLink size={16} strokeWidth={1.5} aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>

        <Panel padding="sm" className="bg-canvas">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <ShieldCheck
                size={18}
                strokeWidth={1.5}
                className="mt-0.5 shrink-0 text-muted"
                aria-hidden="true"
              />
              <div className="text-xs leading-relaxed text-secondary">
                <span className="font-medium text-primary">Добровольные ориентиры AI Governance:</span>{' '}
                стандарты <span className="font-mono text-primary">ГОСТ Р 59277</span> (системы
                искусственного интеллекта и классификация),{' '}
                <span className="font-mono text-primary">ISO/IEC 42001</span> (система менеджмента
                ИИ) и <span className="font-mono text-primary">ISO/IEC 27001</span> (СМИБ)
                рекомендуются как зрелая методологическая рамка для политики качества, управления
                рисками моделей и внутреннего аудита.
              </div>
            </div>
            <Tag variant="neutral" className="shrink-0">
              Добровольный ориентир
            </Tag>
          </div>
        </Panel>
      </div>

      {/* Block 2: Interactive Paperwork & Internal Regulations Checklist */}
      <Panel padding="lg" className="space-y-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-medium text-primary">
              <FileText size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
              <span>Пакет ЛНА и организационной документации</span>
            </h2>
            <p className="mt-1 text-sm text-secondary">
              Интерактивный чек-лист для запуска в промышленную эксплуатацию. Статусы сохраняются
              локально в браузере.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={markAllLna}
              className="inline-flex items-center gap-1.5 rounded-control border border-border-hairline bg-elevated px-3 py-1.5 text-xs font-medium text-secondary transition-colors duration-[120ms] hover:border-border-strong hover:text-primary"
            >
              <Check size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Отметить все</span>
            </button>
            <button
              type="button"
              onClick={resetLna}
              className="inline-flex items-center gap-1.5 rounded-control border border-border-hairline bg-canvas px-3 py-1.5 text-xs font-medium text-secondary transition-colors duration-[120ms] hover:border-border-strong hover:text-primary"
            >
              <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
              <span>Сбросить</span>
            </button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2 rounded-control border border-border-hairline bg-canvas p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-primary">Готовность пакета документов</span>
            <span className="font-mono text-secondary tabular-nums">
              {doneLna} / {totalLna} ({progressPct}%)
            </span>
          </div>
          <div
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Прогресс готовности пакета ЛНА"
            className="h-2 w-full overflow-hidden rounded-full bg-elevated"
          >
            <div
              className={`h-full w-full origin-left rounded-full transition-transform duration-[220ms] ease-out ${
                doneLna === totalLna ? 'bg-status-ok' : 'bg-accent'
              }`}
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>
        </div>

        <SimpleTabs
          tabs={ownerTabs}
          activeId={ownerFilter}
          onChange={(id) => setOwnerFilter(id as OwnerRole)}
        />

        <div className="space-y-6">
          {LNA_GROUPS.map((groupName) => {
            const items = LNA_ITEMS.filter(
              (item) =>
                item.group === groupName && (ownerFilter === 'all' || item.owner === ownerFilter)
            );
            if (items.length === 0) {
              return null;
            }
            const groupDone = items.filter((item) => checkedMap[item.id]).length;
            return (
              <div key={groupName} className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-border-hairline pb-2">
                  <h3 className="text-sm font-medium text-primary">{groupName}</h3>
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {groupDone} / {items.length}
                  </span>
                </div>

                <div className="space-y-2">
                  {items.map((item) => {
                    const isDone = Boolean(checkedMap[item.id]);
                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col gap-3 rounded-control border p-3.5 transition-colors duration-[120ms] sm:flex-row sm:items-start sm:justify-between ${
                          isDone
                            ? 'border-status-ok/30 bg-status-ok/5'
                            : 'border-border-hairline bg-canvas hover:border-border-strong'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isDone}
                            aria-label={`${item.id} ${item.title}`}
                            onClick={() => toggleLna(item.id)}
                            className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-[5px] border transition-colors duration-[120ms] ${
                              isDone
                                ? 'border-status-ok bg-status-ok text-canvas'
                                : 'border-border-strong bg-elevated text-transparent hover:border-accent'
                            }`}
                          >
                            <Check size={16} strokeWidth={1.5} aria-hidden="true" />
                          </button>

                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-medium text-accent">
                                {item.id}
                              </span>
                              <span
                                className={`text-sm font-medium ${
                                  isDone ? 'text-secondary line-through' : 'text-primary'
                                }`}
                              >
                                {item.title}
                              </span>
                            </div>
                            <p className="mt-1 text-xs leading-relaxed text-muted">
                              {item.deliverable}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-2 pl-8 sm:justify-end sm:pl-0">
                          <Tag variant="neutral">{item.owner}</Tag>
                          <Tag variant="accent">{item.basis}</Tag>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Panel>

      {/* Block 3: Data Retention & Cross-Border Rules Quick Table */}
      <div className="space-y-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-medium text-primary">
            <Lock size={18} strokeWidth={1.5} className="text-accent" aria-hidden="true" />
            <span>Правила хранения и трансграничной передачи данных</span>
          </h2>
          <p className="mt-1 text-sm text-secondary">
            Сводная таблица сроков хранения, права на удаление (Right-to-be-Forgotten) и допустимости
            выхода данных за пределы периметра РФ.
          </p>
        </div>

        <Panel padding="sm" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-border-hairline text-xs font-medium text-muted">
                  <th className="px-3 py-3">Категория данных</th>
                  <th className="px-3 py-3">Срок хранения</th>
                  <th className="px-3 py-3">Удаление (RTBF)</th>
                  <th className="px-3 py-3">Трансграничная передача</th>
                  <th className="px-3 py-3">Хранилище и мера защиты</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {RETENTION_ROWS.map((row) => (
                  <tr
                    key={row.category}
                    className="align-top transition-colors duration-[120ms] hover:bg-elevated/50"
                  >
                    <td className="px-3 py-3">
                      <div className="font-medium text-primary">{row.category}</div>
                      <div className="mt-0.5 font-mono text-xs text-muted">{row.storage}</div>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-secondary tabular-nums">
                      {row.retention}
                    </td>
                    <td className="px-3 py-3">
                      <Tag variant={row.rtbfVariant}>{row.rtbf}</Tag>
                    </td>
                    <td className="px-3 py-3">
                      <Tag variant={row.crossBorderVariant}>{row.crossBorder}</Tag>
                    </td>
                    <td className="px-3 py-3 text-xs leading-relaxed text-secondary">
                      {row.controls}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>
    </section>
  );
};
