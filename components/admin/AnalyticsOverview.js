// components/admin/AnalyticsOverview.js
// ---------------------------------------------------------------------------
// First-party business analytics for the admin Overview tab.
//
// Reuses the existing Admin.module.css shell (statCard / statIcon / statLabel /
// filterButton / secondaryAction) and adds only the new pieces in
// AdminAnalytics.module.css. Charts are hand-rolled SVG — no chart library.
// ---------------------------------------------------------------------------

import { forwardRef, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CircleDollarSign,
  Clock,
  Download,
  Eye,
  FileText,
  Globe,
  Info,
  Layers,
  MapPin,
  MessageCircle,
  Monitor,
  MousePointerClick,
  PackageCheck,
  Phone,
  RefreshCw,
  Search,
  Share2,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Tablet,
  Target,
  TrendingUp,
  Truck,
  UsersRound,
} from 'lucide-react';
import adminStyles from '../../styles/Admin.module.css';
import styles from '../../styles/AdminAnalytics.module.css';
import {
  bucketLabel,
  bucketTick,
  countryFlag,
  countryName,
  downloadCsv,
  openPdfReport,
  rangeLabel,
  regionName,
} from './analyticsHelpers';
import WhatsAppTapsSection, { MeasurementNotice } from './WhatsAppTapsSection';
import SourceQualitySection from './SourceQualitySection';
import waStyles from '../../styles/AdminWhatsApp.module.css';

const RANGES = [
  { key: '1', label: '24H' },
  { key: '7', label: '7D' },
  { key: '30', label: '30D' },
  { key: '90', label: '90D' },
];

const GROUP_META = {
  ai: { label: 'AI assistants', icon: Bot, accent: 'ai' },
  search: { label: 'Search', icon: Search, accent: 'search' },
  social: { label: 'Social', icon: Share2, accent: 'social' },
  direct: { label: 'Direct', icon: Globe, accent: 'direct' },
  other: { label: 'Other', icon: Layers, accent: 'other' },
};

const DEVICE_META = {
  mobile: { label: 'Mobile', icon: Smartphone },
  desktop: { label: 'Desktop', icon: Monitor },
  tablet: { label: 'Tablet', icon: Tablet },
};

const EASE = [0.22, 1, 0.36, 1];

// ---------------------------------------------------------------------------
// Formatting
// ---------------------------------------------------------------------------

const nf = new Intl.NumberFormat('en-IN');

const formatNumber = (value) => nf.format(Math.round(value || 0));
const formatCurrency = (value) => `₹${nf.format(Math.round(value || 0))}`;
const formatPercent = (value) => `${(Math.round((value || 0) * 100) / 100).toFixed(2)}%`;

const shortDate = (iso) => {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

const longDate = (iso) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

// ---------------------------------------------------------------------------
// Animated number
// ---------------------------------------------------------------------------

function CountUp({ value, format = formatNumber, duration = 700, instant = false }) {
  const [display, setDisplay] = useState(instant ? value : 0);
  const frameRef = useRef(null);

  useEffect(() => {
    if (instant) {
      setDisplay(value);
      return undefined;
    }

    const target = Number(value) || 0;
    const started = typeof performance !== 'undefined' ? performance.now() : Date.now();

    const tick = (now) => {
      const elapsed = now - started;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(target * eased);
      if (progress < 1) frameRef.current = requestAnimationFrame(tick);
    };

    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [value, duration, instant]);

  return <>{format(display)}</>;
}

// ---------------------------------------------------------------------------
// SVG line chart: visitors, page views and WhatsApp taps over time
// ---------------------------------------------------------------------------
// Readable on purpose: a labelled y-axis with round numbers, dated x-axis
// ticks, straight segments with a dot per day/hour (no smoothing, so a peak is
// where it looks), series you can switch off, and a totals strip underneath.

const CHART_W = 760; // starting width; replaced by the box's real width once measured
const CHART_H = 270;
const PAD = { top: 16, right: 18, bottom: 40, left: 48 };

const SERIES = [
  { key: 'visitors', label: 'Browsers measured', colour: 'var(--rose)', area: true },
  { key: 'views', label: 'Page views', colour: 'var(--butter)', dash: '6 4' },
  { key: 'whatsapp', label: 'Measured browsers tapping WhatsApp', colour: '#3f8f5a' },
];

/** Round axis steps (1, 2, 5 × 10ⁿ) so the y-axis reads 0, 20, 40… not 0, 17, 34… */
function niceTicks(max, target = 5) {
  if (max <= 0) return [0, 1];
  const rough = max / target;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) || magnitude * 10;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 1000) / 1000);
  return ticks;
}

function linePath(points) {
  return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
}

const TrafficChart = forwardRef(function TrafficChart({ daily, granularity = 'day', reduceMotion }, svgRef) {
  const [hoverIndex, setHoverIndex] = useState(null);
  const [hidden, setHidden] = useState(() => new Set());
  // Draw at the container's real pixel width so axis text stays ~11px on a
  // phone instead of being scaled down with the whole drawing.
  const frameRef = useRef(null);
  const [chartW, setChartW] = useState(CHART_W);
  useEffect(() => {
    const el = frameRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.round(entry.contentRect.width);
      if (width > 0) setChartW(Math.max(300, width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const unit = granularity === 'hour' ? 'hour' : 'day';

  const toggle = (key) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else if (SERIES.length - next.size > 1) next.add(key); // keep at least one line
      return next;
    });
  };

  const geometry = useMemo(() => {
    const innerW = chartW - PAD.left - PAD.right;
    const innerH = CHART_H - PAD.top - PAD.bottom;
    const count = daily.length;
    const shown = SERIES.filter((s) => !hidden.has(s.key));
    const rawMax = Math.max(0, ...daily.flatMap((d) => shown.map((s) => d[s.key] || 0)));
    const ticks = niceTicks(rawMax);
    const top = ticks[ticks.length - 1] || 1;
    const step = count > 1 ? innerW / (count - 1) : 0;
    const xAt = (i) => PAD.left + (count > 1 ? i * step : innerW / 2);
    const yAt = (v) => PAD.top + innerH - (v / top) * innerH;
    const baseline = PAD.top + innerH;

    const lines = shown.map((series) => {
      const points = daily.map((d, i) => ({ x: xAt(i), y: yAt(d[series.key] || 0) }));
      return {
        ...series,
        points,
        path: linePath(points),
        area: series.area && points.length
          ? `${linePath(points)} L ${points[points.length - 1].x} ${baseline} L ${points[0].x} ${baseline} Z`
          : '',
      };
    });

    // About six x labels on desktop, four on a phone (every hour would collide).
    const labelSlots = chartW < 520 ? 4 : 6;
    const every = count <= labelSlots + 2 ? 1 : Math.ceil(count / labelSlots);
    const xTicks = daily
      .map((d, i) => ({ i, key: d.date }))
      .filter(({ i }) => i % every === 0 || i === count - 1)
      .filter(({ i }, idx, arr) => !(i === count - 1 && idx > 0 && i - arr[idx - 1].i < every / 2));

    return { innerW, innerH, ticks, top, step, xAt, yAt, baseline, lines, xTicks };
  }, [daily, hidden, chartW]);

  const totals = useMemo(() => SERIES.map((series) => {
    const values = daily.map((d) => d[series.key] || 0);
    const total = values.reduce((sum, v) => sum + v, 0);
    const peak = Math.max(0, ...values);
    const peakIndex = values.indexOf(peak);
    return {
      ...series,
      total,
      average: daily.length ? total / daily.length : 0,
      peak,
      peakAt: peak > 0 && peakIndex >= 0 ? daily[peakIndex].date : null,
    };
  }), [daily]);

  const hovered = hoverIndex !== null ? daily[hoverIndex] : null;
  const hoverX = hoverIndex !== null ? geometry.xAt(hoverIndex) : null;
  const showDots = daily.length <= 31;
  const hitWidth = Math.max(geometry.step, 8);

  return (
    <div className={styles.chartFrame} ref={frameRef}>
      <div className={styles.chartLegend} role="group" aria-label="Lines shown on the chart">
        {SERIES.map((series) => (
          <button
            key={series.key}
            type="button"
            className={styles.legendToggle}
            data-off={hidden.has(series.key)}
            aria-pressed={!hidden.has(series.key)}
            onClick={() => toggle(series.key)}
          >
            <i className={styles.legendLine} style={{ background: series.colour }} data-dashed={Boolean(series.dash)} />
            {series.label}
          </button>
        ))}
      </div>

      <svg
        ref={svgRef}
        className={styles.chartSvg}
        viewBox={`0 0 ${chartW} ${CHART_H}`}
        role="img"
        aria-label={`${unit === 'hour' ? 'Hourly' : 'Daily'} unique visitors, page views and WhatsApp taps`}
        onMouseLeave={() => setHoverIndex(null)}
      >
        <defs>
          <linearGradient id="nidssVisitorFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--rose)" stopOpacity="0.18" />
            <stop offset="100%" stopColor="var(--rose)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Y axis: gridlines + round-number labels */}
        {geometry.ticks.map((value) => {
          const y = geometry.yAt(value);
          return (
            <g key={value}>
              <line x1={PAD.left} x2={chartW - PAD.right} y1={y} y2={y} stroke="var(--soft-line)" strokeWidth="1" />
              <text x={PAD.left - 8} y={y + 3.5} textAnchor="end" fontSize="11" fill="var(--muted)">
                {formatNumber(value)}
              </text>
            </g>
          );
        })}
        <text
          x={12}
          y={PAD.top + geometry.innerH / 2}
          fontSize="10.5"
          fill="var(--muted)"
          textAnchor="middle"
          transform={`rotate(-90 12 ${PAD.top + geometry.innerH / 2})`}
        >
          {`per ${unit}`}
        </text>

        {/* X axis: baseline + date/hour labels */}
        <line x1={PAD.left} x2={chartW - PAD.right} y1={geometry.baseline} y2={geometry.baseline} stroke="var(--line-strong)" strokeWidth="1" />
        {geometry.xTicks.map(({ i, key }) => {
          const x = geometry.xAt(i);
          return (
            <g key={key}>
              <line x1={x} x2={x} y1={geometry.baseline} y2={geometry.baseline + 4} stroke="var(--line-strong)" strokeWidth="1" />
              <text x={x} y={geometry.baseline + 17} textAnchor="middle" fontSize="11" fill="var(--muted)">
                {bucketTick(key, granularity)}
              </text>
            </g>
          );
        })}

        {geometry.lines.map((line) => (
          <g key={line.key}>
            {line.area && (
              <motion.path
                d={line.area}
                fill="url(#nidssVisitorFill)"
                initial={reduceMotion ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.5, ease: EASE }}
              />
            )}
            <motion.path
              d={line.path}
              fill="none"
              stroke={line.colour}
              strokeWidth={line.key === 'visitors' ? 2.4 : 2}
              strokeDasharray={line.dash}
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={reduceMotion ? false : { pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.8, ease: EASE }}
            />
            {showDots && line.points.map((p, i) => (
              <circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={i === hoverIndex ? 4.5 : 2.4}
                fill={i === hoverIndex ? line.colour : '#fff'}
                stroke={line.colour}
                strokeWidth="1.6"
              />
            ))}
          </g>
        ))}

        {hoverX !== null && (
          <line x1={hoverX} x2={hoverX} y1={PAD.top} y2={geometry.baseline} stroke="var(--line-strong)" strokeWidth="1" strokeDasharray="3 3" />
        )}

        {/* Invisible hover/tap targets, one per day/hour */}
        {daily.map((d, i) => (
          <rect
            key={d.date}
            x={geometry.xAt(i) - hitWidth / 2}
            y={PAD.top}
            width={hitWidth}
            height={geometry.innerH}
            fill="transparent"
            onMouseEnter={() => setHoverIndex(i)}
            onClick={() => setHoverIndex(i)}
          />
        ))}
      </svg>

      {hovered && hoverX !== null && (
        <div
          className={styles.chartTooltip}
          style={{
            left: `${Math.min(88, Math.max(12, (hoverX / chartW) * 100))}%`,
            top: '8%',
          }}
        >
          <strong>{bucketLabel(hovered.date, granularity)}</strong>
          {SERIES.map((series) => (
            <span key={series.key}>
              <i className={styles.tooltipDot} style={{ background: series.colour }} />
              {series.label} <b>{formatNumber(hovered[series.key] || 0)}</b>
            </span>
          ))}
        </div>
      )}

      <div className={styles.chartTotals}>
        {totals.map((series) => (
          <div key={series.key} className={styles.chartTotal} data-off={hidden.has(series.key)}>
            <span><i className={styles.tooltipDot} style={{ background: series.colour }} />{series.label}</span>
            <strong>{formatNumber(series.total)}</strong>
            <small>
              avg {series.average >= 10 ? formatNumber(series.average) : series.average.toFixed(1)} per {unit}
              {series.peakAt ? ` · busiest ${bucketTick(series.peakAt, granularity)} (${formatNumber(series.peak)})` : ''}
            </small>
          </div>
        ))}
      </div>
    </div>
  );
});

// ---------------------------------------------------------------------------
// Reusable animated bar list
// ---------------------------------------------------------------------------

function BarList({ rows, accent, reduceMotion, emptyLabel, icon: RowIcon }) {
  const max = Math.max(1, ...rows.map((r) => r.value));

  if (rows.length === 0) {
    return (
      <div className={styles.emptyBlock}>
        <Info size={18} />
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className={styles.barList}>
      {rows.map((row, index) => (
        <div className={styles.barRow} key={row.name}>
          <div className={styles.barHead}>
            <span className={styles.barName}>
              {RowIcon ? <RowIcon size={13} /> : null}
              {row.name}
            </span>
            <span className={styles.barValue}>
              <b>{formatNumber(row.value)}</b> {row.suffix || 'visits'}
            </span>
          </div>
          <div className={styles.barTrack}>
            <motion.div
              className={styles.barFill}
              data-accent={row.accent || accent}
              initial={reduceMotion ? false : { width: 0 }}
              animate={{ width: `${Math.max(2, (row.value / max) * 100)}%` }}
              transition={{ duration: 0.7, delay: reduceMotion ? 0 : 0.06 * index, ease: EASE }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Funnel list (shared by the website-checkout and WhatsApp paths)
// ---------------------------------------------------------------------------

function FunnelList({ steps, reduceMotion }) {
  const top = steps[0]?.value || 0;
  return (
    <div className={styles.funnelList}>
      {steps.map((step, index) => {
        const previous = index === 0 ? null : steps[index - 1].value;
        const width = top > 0 ? Math.max(2, (step.value / top) * 100) : 2;
        const stepRate =
          previous && previous > 0 ? `${((step.value / previous) * 100).toFixed(1)}% of previous` : null;

        return (
          <div className={styles.funnelStep} key={step.key}>
            <div className={styles.funnelHead}>
              <span>{step.label}</span>
              <small>
                {stepRate ? `${stepRate} · ` : ''}
                <strong>{formatNumber(step.value)}</strong>
              </small>
            </div>
            <div className={styles.funnelTrack}>
              <motion.div
                className={styles.funnelFill}
                initial={reduceMotion ? false : { width: 0 }}
                animate={{ width: `${width}%` }}
                transition={{ duration: 0.75, delay: reduceMotion ? 0 : 0.08 * index, ease: EASE }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

const PLACEMENT_LABELS = {
  'product page': 'Product page button',
  'collection page': 'Collection page',
  homepage: 'Homepage',
  footer: 'Footer link',
  navbar: 'Navigation bar',
};

// ---------------------------------------------------------------------------
// Where visitors are: countries / states / cities
// ---------------------------------------------------------------------------

const LOCATION_TABS = [
  { key: 'countries', label: 'Countries' },
  { key: 'regions', label: 'States / regions' },
  { key: 'cities', label: 'Cities' },
];

function LocationPanel({ locations, reduceMotion }) {
  const [tab, setTab] = useState('countries');
  const data = useMemo(() => locations || {}, [locations]);

  const rows = useMemo(() => {
    if (tab === 'countries') {
      return (data.countries || []).map((r) => ({
        name: `${countryFlag(r.country)}  ${countryName(r.country)}`,
        value: r.visitors,
        suffix: r.visitors === 1 ? 'visitor' : 'visitors',
      }));
    }
    if (tab === 'regions') {
      return (data.regions || []).map((r) => ({
        name: `${countryFlag(r.country)}  ${regionName(r.country, r.region)}`,
        value: r.visitors,
        suffix: r.visitors === 1 ? 'visitor' : 'visitors',
      }));
    }
    return (data.cities || []).map((r) => ({
      name: `${countryFlag(r.country)}  ${r.city}${r.country === 'IN' && r.region ? `, ${regionName('IN', r.region)}` : r.country ? `, ${countryName(r.country)}` : ''}`,
      value: r.visitors,
      suffix: r.visitors === 1 ? 'visitor' : 'visitors',
    }));
  }, [tab, data]);

  return (
    <>
      <div className={styles.rangeGroup} role="tablist" aria-label="Location detail" style={{ marginBottom: 14 }}>
        {LOCATION_TABS.map((option) => (
          <button
            key={option.key}
            type="button"
            role="tab"
            aria-selected={tab === option.key}
            className={styles.rangeButton}
            data-active={tab === option.key}
            onClick={() => setTab(option.key)}
          >
            {option.label}
          </button>
        ))}
      </div>
      <BarList
        rows={rows.slice(0, 12)}
        accent="direct"
        reduceMotion={reduceMotion}
        emptyLabel={tab === 'countries'
          ? 'No location data in this period yet.'
          : 'State and city are recorded for visits from 30 Oct 2026 onwards.'}
      />
      {data.unknownVisitors > 0 && (
        <div className={styles.fulfilmentFoot}>
          {formatNumber(data.unknownVisitors)} visitors had no detectable location.
        </div>
      )}
    </>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export default function AnalyticsOverview() {
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = Boolean(prefersReducedMotion);

  const [range, setRange] = useState('30');
  // Optional filters (source applies to consented visits only; see the notice).
  const [filters, setFilters] = useState({ source: '', country: '', product: '' });
  const [internal, setInternal] = useState(null);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const chartRef = useRef(null);
  const [exportNote, setExportNote] = useState('');

  const load = useCallback(async (selected) => {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ range: selected });
      Object.entries(filters).forEach(([key, value]) => { if (value) params.set(key, value); });
      const res = await fetch(`/api/analytics/summary?${params}`);
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || 'Unable to load analytics');
      }
      setData(json.data);
    } catch (err) {
      setError(err.message || 'Unable to load analytics');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    load(range);
  }, [load, range]);

  // "Exclude this browser" — a first-party cookie for this browser only.
  useEffect(() => {
    fetch('/api/admin/internal-traffic', { cache: 'no-store' })
      .then((res) => res.json())
      .then((json) => setInternal(json.success ? json.excluded : null))
      .catch(() => setInternal(null));
  }, []);

  const toggleInternal = async () => {
    const next = !internal;
    const message = next
      ? 'Stop counting visits from THIS browser (and stop Google Analytics here)? Other phones and computers are not affected.'
      : 'Start counting visits from this browser again?';
    if (!window.confirm(message)) return;
    try {
      const res = await fetch('/api/admin/internal-traffic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exclude: next }),
      });
      const json = await res.json();
      if (json.success) setInternal(json.excluded);
    } catch {
      // keep the previous state
    }
  };

  const cardEntrance = (index) => ({
    initial: reduceMotion ? false : { opacity: 0, y: 14 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.4, delay: reduceMotion ? 0 : 0.05 * index, ease: EASE },
  });

  const kpis = data?.kpis;

  const sourceRows = useMemo(() => {
    if (!data) return [];
    const rows = [];
    for (const [group, items] of Object.entries(data.sources.byGroup || {})) {
      for (const item of items) {
        rows.push({ name: item.name, value: item.sessions, accent: group, group });
      }
    }
    return rows.sort((a, b) => b.value - a.value).slice(0, 8);
  }, [data]);

  const totalSessions = useMemo(() => {
    if (!data) return 0;
    return Object.values(data.sources.totals || {}).reduce((sum, n) => sum + n, 0);
  }, [data]);

  const deviceTotal = useMemo(() => {
    if (!data) return 0;
    return Object.values(data.devices || {}).reduce((sum, n) => sum + n, 0);
  }, [data]);

  const hasTraffic = Boolean(data?.hasTrafficData);
  const enquiries = data?.enquiries;
  const otherContactPeople = (enquiries?.instagram?.people || 0) + (enquiries?.calls?.people || 0);

  // ---- Loading skeleton -------------------------------------------------
  if (loading && !data) {
    return (
      <div>
        <div className={styles.skeletonGrid}>
          {[0, 1, 2, 3].map((i) => (
            <div className={styles.skeleton} key={i} />
          ))}
        </div>
        <div className={`${styles.skeleton} ${styles.skeletonTall}`} />
      </div>
    );
  }

  return (
    <div>
      {/* ---------- Toolbar: range filter + refresh ---------- */}
      <div className={styles.analyticsToolbar}>
        <div className={styles.rangeGroup} role="group" aria-label="Date range">
          {RANGES.map((option) => (
            <button
              key={option.key}
              type="button"
              className={styles.rangeButton}
              data-active={range === option.key}
              onClick={() => setRange(option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>

        <div className={styles.filterGroup} role="group" aria-label="Filters">
          <select
            className={styles.filterSelect}
            value={filters.source}
            onChange={(event) => setFilters((prev) => ({ ...prev, source: event.target.value }))}
            aria-label="Filter by source"
          >
            <option value="">All sources</option>
            {Object.entries(GROUP_META).map(([key, meta]) => <option key={key} value={key}>{meta.label}</option>)}
          </select>
          <select
            className={styles.filterSelect}
            value={filters.country}
            onChange={(event) => setFilters((prev) => ({ ...prev, country: event.target.value }))}
            aria-label="Filter by country"
          >
            <option value="">All countries</option>
            {(data?.locations?.countries || []).map((row) => (
              <option key={row.country} value={row.country}>{countryName(row.country)}</option>
            ))}
            {filters.country && !(data?.locations?.countries || []).some((row) => row.country === filters.country) && (
              <option value={filters.country}>{countryName(filters.country)}</option>
            )}
          </select>
          <select
            className={styles.filterSelect}
            value={filters.product}
            onChange={(event) => setFilters((prev) => ({ ...prev, product: event.target.value }))}
            aria-label="Filter by product"
          >
            <option value="">All products</option>
            {(data?.topProducts || []).map((row) => <option key={row.slug} value={row.slug}>{row.name}</option>)}
            {filters.product && !(data?.topProducts || []).some((row) => row.slug === filters.product) && (
              <option value={filters.product}>{filters.product}</option>
            )}
          </select>
        </div>

        <span className={styles.collectionNote}>
          <Info size={14} />
          {data?.collectingSince
            ? `Collecting since ${longDate(data.collectingSince)}`
            : 'Tracking is live — data appears as visitors arrive'}
        </span>

        <motion.button
          type="button"
          className={adminStyles.secondaryAction}
          onClick={() => load(range)}
          whileTap={reduceMotion ? undefined : { scale: 0.98 }}
        >
          {loading ? <span className={adminStyles.buttonSpinner} /> : <RefreshCw size={15} />}
          Refresh analytics
        </motion.button>

        {internal !== null && (
          <button
            type="button"
            className={`${adminStyles.secondaryAction} ${waStyles.internalToggle}`}
            data-on={internal}
            onClick={toggleInternal}
            title="Applies to this browser only. Uses a cookie, not your IP address."
          >
            {internal ? 'This browser is excluded' : 'Exclude this browser'}
          </button>
        )}

        <div className={styles.exportGroup}>
          <button
            type="button"
            className={adminStyles.secondaryAction}
            disabled={!data}
            onClick={() => data && downloadCsv(data, range)}
            title={`Download ${rangeLabel(range).toLowerCase()} as a spreadsheet`}
          >
            <Download size={15} /> CSV
          </button>
          <button
            type="button"
            className={adminStyles.secondaryAction}
            disabled={!data}
            onClick={() => {
              if (!data) return;
              const opened = openPdfReport(data, range, chartRef.current);
              setExportNote(opened ? '' : 'Allow pop-ups for this site to export a PDF.');
            }}
            title="Open a printable report — choose “Save as PDF” in the print dialog"
          >
            <FileText size={15} /> PDF
          </button>
        </div>
      </div>
      {exportNote && (
        <div className={styles.errorBlock}>
          <AlertTriangle size={16} /> {exportNote}
        </div>
      )}

      {error && (
        <div className={styles.errorBlock}>
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      <MeasurementNotice measurement={data?.measurement} />

      {!kpis ? null : (
        <>
          {/* ---------- KPI cards ---------- */}
          <div className={styles.kpiGrid}>
            <motion.article className={adminStyles.statCard} data-accent="rose" {...cardEntrance(0)}>
              <div className={adminStyles.statIcon}><UsersRound size={20} /></div>
              <span className={adminStyles.statLabel}>Browsers measured</span>
              <strong><CountUp value={kpis.visitors} instant={reduceMotion} /></strong>
              <p className={styles.kpiCaption}>
                {formatNumber(kpis.consentedBrowsers)} consented browsers · {formatNumber(kpis.consentedSessions)} sessions
                {kpis.oldMethodVisitors > 0 ? ` · ${formatNumber(kpis.oldMethodVisitors)} old-method (may be overstated)` : ''}.
                Visitors who declined analytics are not counted as people.
              </p>
            </motion.article>

            <motion.article className={adminStyles.statCard} data-accent="butter" {...cardEntrance(1)}>
              <div className={adminStyles.statIcon}><Eye size={20} /></div>
              <span className={adminStyles.statLabel}>Page views</span>
              <strong><CountUp value={kpis.pageViews} instant={reduceMotion} /></strong>
              <p className={styles.kpiCaption}>
                {formatNumber(kpis.anonymousPageViews)} from visitors who declined analytics (anonymous count)
              </p>
            </motion.article>

            <motion.article className={adminStyles.statCard} data-accent="blush" {...cardEntrance(2)}>
              <div className={adminStyles.statIcon}><ShoppingBag size={20} /></div>
              <span className={adminStyles.statLabel}>Product views</span>
              <strong><CountUp value={kpis.productViews} instant={reduceMotion} /></strong>
              <p className={styles.kpiCaption}>{formatNumber(kpis.collectionViews)} collection views</p>
            </motion.article>

            <motion.article className={adminStyles.statCard} data-accent="sage" {...cardEntrance(3)}>
              <div className={adminStyles.statIcon}><PackageCheck size={20} /></div>
              <span className={adminStyles.statLabel}>Orders</span>
              <strong><CountUp value={kpis.orders} instant={reduceMotion} /></strong>
              <p className={styles.kpiCaption}>{formatNumber(kpis.onlineOrders)} online · {formatNumber(kpis.codOrders)} COD</p>
            </motion.article>

            <motion.article className={adminStyles.statCard} data-accent="rose" {...cardEntrance(4)}>
              <div className={adminStyles.statIcon}><CircleDollarSign size={20} /></div>
              <span className={adminStyles.statLabel}>Revenue</span>
              <strong><CountUp value={kpis.revenue} format={formatCurrency} instant={reduceMotion} /></strong>
              <p className={styles.kpiCaption}>{formatCurrency(kpis.averageOrderValue)} average order value</p>
            </motion.article>

            <motion.article className={adminStyles.statCard} data-accent="butter" {...cardEntrance(5)}>
              <div className={adminStyles.statIcon}><Target size={20} /></div>
              <span className={adminStyles.statLabel}>Website conversion rate</span>
              <strong>{kpis.conversionRate === null ? 'Not measured' : <CountUp value={kpis.conversionRate} format={formatPercent} instant={reduceMotion} />}</strong>
              <p className={styles.kpiCaption}>{kpis.conversionRateNote || 'Confirmed orders per unique visitor'}</p>
            </motion.article>

            {enquiries && (
              <>
                <motion.article className={adminStyles.statCard} data-accent="sage" {...cardEntrance(6)}>
                  <div className={adminStyles.statIcon}><MessageCircle size={20} /></div>
                  <span className={adminStyles.statLabel}>WhatsApp taps</span>
                  <strong><CountUp value={data.whatsapp?.taps ?? enquiries.whatsapp.taps} instant={reduceMotion} /></strong>
                  <p className={styles.kpiCaption}>
                    {formatNumber(data.whatsapp?.uniqueConsentedClickers ?? 0)} consented browsers tapped. A tap is not a message.
                  </p>
                </motion.article>

                <motion.article className={adminStyles.statCard} data-accent="blush" {...cardEntrance(7)}>
                  <div className={adminStyles.statIcon}><Phone size={20} /></div>
                  <span className={adminStyles.statLabel}>Instagram &amp; calls</span>
                  <strong><CountUp value={otherContactPeople} instant={reduceMotion} /></strong>
                  <p className={styles.kpiCaption}>
                    {formatNumber(enquiries.instagram.people)} Instagram · {formatNumber(enquiries.calls.people)} call taps
                  </p>
                </motion.article>

                <motion.article className={adminStyles.statCard} data-accent="rose" {...cardEntrance(8)}>
                  <div className={adminStyles.statIcon}><Sparkles size={20} /></div>
                  <span className={adminStyles.statLabel}>Buying intent</span>
                  <strong>
                    <CountUp value={enquiries.intentRate} format={formatPercent} instant={reduceMotion} />
                  </strong>
                  <p className={styles.kpiCaption}>
                    {formatNumber(enquiries.intentVisitors)} visitors added to cart or reached out
                  </p>
                </motion.article>
              </>
            )}
          </div>

          {/* ---------- Chart + funnel-side stats ---------- */}
          <div className={styles.chartRow}>
            <motion.section className={styles.panel} {...cardEntrance(9)}>
              <div className={styles.panelTop}>
                <div>
                  <span className={adminStyles.sectionEyebrow}>{range === '1' ? 'Hourly traffic' : 'Daily traffic'}</span>
                  <h2>Visitors, page views &amp; WhatsApp</h2>
                  <p>
                    Hover or tap a point for exact numbers; click a legend item to hide a line. Browsers are
                    visitors who accepted analytics (plus old-method rows — see the note above). Page views
                    include anonymous counts from visitors who declined. Bots, admin and excluded browsers are left out.
                  </p>
                </div>
                <span className={styles.panelBadge}><TrendingUp size={12} /> {rangeLabel(range)}</span>
              </div>

              {hasTraffic ? (
                <TrafficChart
                  ref={chartRef}
                  daily={data.daily}
                  granularity={data.range?.granularity}
                  reduceMotion={reduceMotion}
                />
              ) : (
                <div className={styles.emptyBlock}>
                  <Info size={20} />
                  No traffic recorded yet
                  <small>Numbers will start filling in as soon as visitors browse the storefront.</small>
                </div>
              )}
            </motion.section>

            <motion.aside className={styles.panel} {...cardEntrance(7)}>
              <div className={styles.panelTop}>
                <div>
                  <span className={adminStyles.sectionEyebrow}>Shopping intent</span>
                  <h2>Engagement</h2>
                </div>
                <span className={styles.panelIcon} data-accent="blush"><MousePointerClick size={18} /></span>
              </div>

              <div className={styles.deviceList}>
                <div className={styles.deviceRow}>
                  <ShoppingBag size={16} />
                  <span>Add to cart</span>
                  <strong>{formatNumber(kpis.addToCarts)}</strong>
                </div>
                <div className={styles.deviceRow}>
                  <MousePointerClick size={16} />
                  <span>Checkouts started</span>
                  <strong>{formatNumber(kpis.checkoutsStarted)}</strong>
                </div>
                <div className={styles.deviceRow}>
                  <PackageCheck size={16} />
                  <span>Orders completed</span>
                  <strong>{formatNumber(kpis.orders)}</strong>
                </div>
                {enquiries && (
                  <div className={styles.deviceRow}>
                    <MessageCircle size={16} />
                    <span>WhatsApp taps</span>
                    <strong>{formatNumber(enquiries.whatsapp.taps)}</strong>
                  </div>
                )}
                <div className={styles.deviceRow}>
                  <Eye size={16} />
                  <span>Collection views</span>
                  <strong>{formatNumber(kpis.collectionViews)}</strong>
                </div>
              </div>

              <div className={styles.fulfilmentFoot}>
                Orders and revenue are read from the order ledger, so they always match the Orders tab.
              </div>
            </motion.aside>
          </div>

          {/* ---------- Traffic sources ---------- */}
          <motion.section className={styles.panel} {...cardEntrance(8)} style={{ marginBottom: 18 }}>
            <div className={styles.panelTop}>
              <div>
                <span className={adminStyles.sectionEyebrow}>Acquisition</span>
                <h2>Traffic sources</h2>
                <p>First touch per session. Recognisable referrers are normalised; unknown referrers stay as “Other”.</p>
              </div>
              <span className={styles.panelBadge}><Globe size={12} /> {formatNumber(totalSessions)} sessions</span>
            </div>

            <div className={styles.groupChips}>
              {Object.entries(GROUP_META).map(([key, meta]) => {
                const value = data.sources.totals?.[key] || 0;
                const share = totalSessions > 0 ? (value / totalSessions) * 100 : 0;
                const Icon = meta.icon;
                return (
                  <div className={styles.groupChip} data-accent={meta.accent} key={key}>
                    <span><Icon size={12} /> {meta.label}</span>
                    <strong><CountUp value={value} instant={reduceMotion} /></strong>
                    <small>{share.toFixed(1)}% of sessions</small>
                  </div>
                );
              })}
            </div>

            <BarList
              rows={sourceRows}
              accent="other"
              reduceMotion={reduceMotion}
              emptyLabel="No referrer data recorded yet."
            />
          </motion.section>

          {/* ---------- Visit quality by source ---------- */}
          <SourceQualitySection quality={data.sourceQuality} />

          {/* ---------- Where visitors are ---------- */}
          <motion.section className={styles.panel} {...cardEntrance(8)} style={{ marginBottom: 18 }}>
            <div className={styles.panelTop}>
              <div>
                <span className={adminStyles.sectionEyebrow}>Audience</span>
                <h2>Where visitors are</h2>
                <p>Unique visitors by country, state and city, from Vercel&apos;s network location. No IP address is stored.</p>
              </div>
              <span className={styles.panelIcon} data-accent="sage"><MapPin size={18} /></span>
            </div>
            <LocationPanel locations={data.locations} reduceMotion={reduceMotion} />
          </motion.section>

          {/* ---------- AI + Search traffic ---------- */}
          <div className={styles.splitRow}>
            <motion.section className={styles.panel} {...cardEntrance(9)}>
              <div className={styles.panelTop}>
                <div>
                  <span className={adminStyles.sectionEyebrow}>Answer engines</span>
                  <h2>AI traffic</h2>
                  <p>Visits arriving from AI assistants and answer engines.</p>
                </div>
                <span className={styles.panelIcon}><Sparkles size={18} /></span>
              </div>

              <BarList
                rows={(data.sources.byGroup?.ai || []).map((row) => ({
                  name: row.name,
                  value: row.sessions,
                  accent: 'ai',
                }))}
                accent="ai"
                reduceMotion={reduceMotion}
                emptyLabel="No AI assistant referrals yet."
                icon={Bot}
              />
            </motion.section>

            <motion.section className={styles.panel} {...cardEntrance(10)}>
              <div className={styles.panelTop}>
                <div>
                  <span className={adminStyles.sectionEyebrow}>Organic</span>
                  <h2>Search traffic</h2>
                  <p>Google, Bing, Yahoo and other search engines.</p>
                </div>
                <span className={styles.panelIcon} data-accent="butter"><Search size={18} /></span>
              </div>

              <BarList
                rows={(data.sources.byGroup?.search || []).map((row) => ({
                  name: row.name,
                  value: row.sessions,
                  accent: 'search',
                }))}
                accent="search"
                reduceMotion={reduceMotion}
                emptyLabel="No search engine referrals yet."
                icon={Search}
              />
            </motion.section>
          </div>

          {/* ---------- Social + Device ---------- */}
          <div className={styles.splitRow}>
            <motion.section className={styles.panel} {...cardEntrance(11)}>
              <div className={styles.panelTop}>
                <div>
                  <span className={adminStyles.sectionEyebrow}>Community</span>
                  <h2>Social traffic</h2>
                  <p>Instagram, Facebook, Pinterest and other platforms.</p>
                </div>
                <span className={styles.panelIcon} data-accent="blush"><Share2 size={18} /></span>
              </div>

              <BarList
                rows={(data.sources.byGroup?.social || []).map((row) => ({
                  name: row.name,
                  value: row.sessions,
                  accent: 'social',
                }))}
                accent="social"
                reduceMotion={reduceMotion}
                emptyLabel="No social referrals yet."
                icon={Share2}
              />
            </motion.section>

            <motion.section className={styles.panel} {...cardEntrance(12)}>
              <div className={styles.panelTop}>
                <div>
                  <span className={adminStyles.sectionEyebrow}>Audience</span>
                  <h2>Devices</h2>
                  <p>Share of sessions by device type.</p>
                </div>
                <span className={styles.panelIcon} data-accent="sage"><Smartphone size={18} /></span>
              </div>

              {deviceTotal === 0 ? (
                <div className={styles.emptyBlock}>
                  <Info size={18} />
                  No device data yet.
                </div>
              ) : (
                <>
                  <div className={styles.deviceSplit}>
                    {['mobile', 'desktop', 'tablet'].map((device) => {
                      const value = data.devices?.[device] || 0;
                      if (value === 0) return null;
                      return (
                        <motion.div
                          key={device}
                          className={styles.deviceSegment}
                          data-device={device}
                          initial={reduceMotion ? false : { width: 0 }}
                          animate={{ width: `${(value / deviceTotal) * 100}%` }}
                          transition={{ duration: 0.7, ease: EASE }}
                        />
                      );
                    })}
                  </div>

                  <div className={styles.deviceList}>
                    {['mobile', 'desktop', 'tablet'].map((device) => {
                      const meta = DEVICE_META[device];
                      const Icon = meta.icon;
                      const value = data.devices?.[device] || 0;
                      return (
                        <div className={styles.deviceRow} key={device}>
                          <Icon size={16} />
                          <span>{meta.label}</span>
                          <strong>{formatNumber(value)}</strong>
                          <small>{deviceTotal > 0 ? `${Math.round((value / deviceTotal) * 100)}%` : '0%'}</small>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </motion.section>
          </div>

          {/* ---------- Top products ---------- */}
          <motion.section className={styles.panel} {...cardEntrance(13)} style={{ marginBottom: 18 }}>
            <div className={styles.panelTop}>
              <div>
                <span className={adminStyles.sectionEyebrow}>Demand</span>
                <h2>Top products</h2>
                <p>Views come from analytics; orders come from the order ledger.</p>
              </div>
              <span className={styles.panelIcon} data-accent="butter"><ShoppingBag size={18} /></span>
            </div>

            {data.topProducts.length === 0 ? (
              <div className={styles.emptyBlock}>
                <Info size={20} />
                No product views recorded yet
                <small>Product views are captured on every /product page visit.</small>
              </div>
            ) : (
              <div className={styles.productTable}>
                <div className={styles.productHeadRow}>
                  <span />
                  <span>Product</span>
                  <span>Views</span>
                  <span>To cart</span>
                  <span>Orders</span>
                </div>

                {data.topProducts.map((product, index) => (
                  <motion.div
                    className={styles.productRow}
                    key={product.slug}
                    initial={reduceMotion ? false : { opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, delay: reduceMotion ? 0 : 0.04 * index, ease: EASE }}
                  >
                    <span className={styles.productThumb}>
                      {product.image ? (
                        <Image src={product.image} alt="" fill sizes="48px" style={{ objectFit: 'cover' }} unoptimized />
                      ) : null}
                    </span>
                    <span className={styles.productMeta}>
                      <strong>{product.name}</strong>
                      <small>
                        {product.missing
                          ? 'Product no longer available'
                          : `${product.category || 'Uncategorised'} · ${formatNumber(product.visitors)} unique viewers`}
                      </small>
                    </span>
                    <span className={styles.metricCell}>{formatNumber(product.views)}</span>
                    <span className={styles.metricCell} data-muted={product.addToCart === 0}>
                      {formatNumber(product.addToCart)}
                    </span>
                    <span className={styles.metricCell} data-optional="true" data-muted={product.orders === 0}>
                      {formatNumber(product.orders)}
                    </span>
                  </motion.div>
                ))}
              </div>
            )}
          </motion.section>

          {/* ---------- Funnel + Top collections ---------- */}
          <div className={styles.funnelRow}>
            <motion.section className={styles.panel} {...cardEntrance(14)}>
              <div className={styles.panelTop}>
                <div>
                  <span className={adminStyles.sectionEyebrow}>Journey</span>
                  <h2>Conversion funnel</h2>
                  <p>Each step counts unique visitors who reached it. Orders come from confirmed orders.</p>
                </div>
                <span className={styles.panelIcon}><Target size={18} /></span>
              </div>

              <FunnelList steps={data.funnel} reduceMotion={reduceMotion} />
            </motion.section>

            <motion.aside className={styles.panel} {...cardEntrance(15)}>
              <div className={styles.panelTop}>
                <div>
                  <span className={adminStyles.sectionEyebrow}>Browsing</span>
                  <h2>Top collections</h2>
                </div>
                <span className={styles.panelIcon} data-accent="sage"><Layers size={18} /></span>
              </div>

              {data.topCollections.length === 0 ? (
                <div className={styles.emptyBlock}>
                  <Info size={18} />
                  No collection views yet.
                </div>
              ) : (
                <div className={styles.collectionGrid}>
                  {data.topCollections.slice(0, 6).map((collection, index) => (
                    <motion.div
                      className={styles.collectionCard}
                      key={collection.slug}
                      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.35, delay: reduceMotion ? 0 : 0.05 * index, ease: EASE }}
                    >
                      <span>{collection.icon ? `${collection.icon} ` : ''}{collection.name}</span>
                      <strong><CountUp value={collection.views} instant={reduceMotion} /></strong>
                      <small>{formatNumber(collection.visitors)} unique viewers</small>
                    </motion.div>
                  ))}
                </div>
              )}
            </motion.aside>
          </div>

          <WhatsAppTapsSection data={data} range={range} />

          {/* ---------- WhatsApp path ---------- */}
          {enquiries && (
            <div className={styles.funnelRow}>
              <motion.section className={styles.panel} {...cardEntrance(16)}>
                <div className={styles.panelTop}>
                  <div>
                    <span className={adminStyles.sectionEyebrow}>Journey · WhatsApp</span>
                    <h2>Enquiry funnel</h2>
                    <p>
                      Most custom orders are agreed and paid on WhatsApp. This counts people who tapped a link to
                      your WhatsApp — not chats received, since some tap and never hit send. Compare it with
                      chats that start with the website&apos;s prefilled message.
                    </p>
                  </div>
                  <span className={styles.panelIcon} data-accent="sage"><MessageCircle size={18} /></span>
                </div>

                <FunnelList steps={data.enquiryFunnel || []} reduceMotion={reduceMotion} />

                <div className={styles.fulfilmentFoot}>
                  Shareable &ldquo;send this product to a friend&rdquo; links are not counted — only links that reach you.
                </div>
              </motion.section>

              <motion.aside className={styles.panel} {...cardEntrance(17)}>
                <div className={styles.panelTop}>
                  <div>
                    <span className={adminStyles.sectionEyebrow}>Where they tapped</span>
                    <h2>WhatsApp by page</h2>
                  </div>
                  <span className={styles.panelIcon} data-accent="butter"><MousePointerClick size={18} /></span>
                </div>

                <BarList
                  rows={(enquiries.byPlacement || []).map((row) => ({
                    name: PLACEMENT_LABELS[row.name] || row.name,
                    value: row.people,
                    accent: 'direct',
                    suffix: row.people === 1 ? 'person' : 'people',
                  }))}
                  accent="direct"
                  reduceMotion={reduceMotion}
                  emptyLabel="No WhatsApp taps recorded yet."
                />
              </motion.aside>
            </div>
          )}

          {enquiries && (
            <div className={styles.splitRow}>
              <motion.section className={styles.panel} {...cardEntrance(18)}>
                <div className={styles.panelTop}>
                  <div>
                    <span className={adminStyles.sectionEyebrow}>Lead sources</span>
                    <h2>WhatsApp enquiries by traffic source</h2>
                    <p>Where the people who messaged you first came from.</p>
                  </div>
                  <span className={styles.panelIcon}><Globe size={18} /></span>
                </div>

                <BarList
                  rows={(enquiries.bySource || []).map((row) => ({
                    name: `${row.name} · ${GROUP_META[row.group]?.label || 'Other'}`,
                    value: row.people,
                    accent: row.group,
                    suffix: row.people === 1 ? 'person' : 'people',
                  }))}
                  accent="other"
                  reduceMotion={reduceMotion}
                  emptyLabel="No WhatsApp taps recorded yet."
                />
              </motion.section>

              <motion.section className={styles.panel} {...cardEntrance(19)}>
                <div className={styles.panelTop}>
                  <div>
                    <span className={adminStyles.sectionEyebrow}>Demand</span>
                    <h2>Products people asked about</h2>
                    <p>WhatsApp taps from a product page, by product.</p>
                  </div>
                  <span className={styles.panelIcon} data-accent="blush"><ShoppingBag size={18} /></span>
                </div>

                <BarList
                  rows={(enquiries.byProduct || []).map((row) => ({
                    name: row.name,
                    value: row.people,
                    accent: 'social',
                    suffix: row.people === 1 ? 'person' : 'people',
                  }))}
                  accent="social"
                  reduceMotion={reduceMotion}
                  emptyLabel="No product-page WhatsApp taps yet."
                />
              </motion.section>
            </div>
          )}

          {/* ---------- Fulfilment aggregate (read-only) ---------- */}
          <motion.section className={styles.panel} {...cardEntrance(20)} style={{ marginBottom: 18 }}>
            <div className={styles.panelTop}>
              <div>
                <span className={adminStyles.sectionEyebrow}>Fulfilment</span>
                <h2>Order pipeline</h2>
                <p>Aggregate view only. Per-order courier tracking stays in the Orders tab.</p>
              </div>
              <span className={styles.panelIcon} data-accent="sage"><Truck size={18} /></span>
            </div>

            <div className={styles.fulfilmentGrid}>
              <div className={styles.fulfilmentCell} data-accent="rose">
                <span>Being handmade</span>
                <strong>{formatNumber(data.fulfilment.handmade)}</strong>
              </div>
              <div className={styles.fulfilmentCell}>
                <span>Ready to ship</span>
                <strong>{formatNumber(data.fulfilment.readyToShip)}</strong>
              </div>
              <div className={styles.fulfilmentCell}>
                <span>In transit</span>
                <strong>{formatNumber(data.fulfilment.inTransit)}</strong>
              </div>
              <div className={styles.fulfilmentCell} data-accent="sage">
                <span>Delivered</span>
                <strong>{formatNumber(data.fulfilment.delivered)}</strong>
              </div>
              <div className={styles.fulfilmentCell}>
                <span>Awaiting payment</span>
                <strong>{formatNumber(data.fulfilment.pending)}</strong>
              </div>
              <div className={styles.fulfilmentCell}>
                <span>Cancelled</span>
                <strong>{formatNumber(data.fulfilment.cancelled)}</strong>
              </div>
            </div>

            <div className={styles.fulfilmentFoot}>
              <Clock size={13} style={{ verticalAlign: '-2px', marginRight: 6 }} />
              {data.fulfilment.avgDeliveryDays !== null
                ? `Average ${data.fulfilment.avgDeliveryDays} days from payment to delivered, across ${formatNumber(data.fulfilment.deliverySample)} delivered order${data.fulfilment.deliverySample === 1 ? '' : 's'}.`
                : 'Average delivery time appears once orders have been marked delivered.'}
            </div>
          </motion.section>

          {/* ---------- Revenue by source ---------- */}
          {Object.keys(data.revenueBySource || {}).length > 0 && (
            <motion.section className={styles.panel} {...cardEntrance(21)} style={{ marginBottom: 18 }}>
              <div className={styles.panelTop}>
                <div>
                  <span className={adminStyles.sectionEyebrow}>Attribution</span>
                  <h2>Revenue by source</h2>
                  <p>Orders matched to the first-touch source of the session that placed them.</p>
                </div>
                <span className={styles.panelIcon}><ArrowRight size={18} /></span>
              </div>

              <BarList
                rows={Object.entries(data.revenueBySource).map(([group, stats]) => ({
                  name: `${GROUP_META[group]?.label || 'Other'} · ${formatCurrency(stats.revenue)}`,
                  value: stats.orders,
                  accent: group,
                  suffix: stats.orders === 1 ? 'order' : 'orders',
                }))}
                accent="other"
                reduceMotion={reduceMotion}
                emptyLabel="No attributed orders yet."
              />
            </motion.section>
          )}
        </>
      )}
    </div>
  );
}