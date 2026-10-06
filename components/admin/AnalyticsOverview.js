// components/admin/AnalyticsOverview.js
// ---------------------------------------------------------------------------
// First-party business analytics for the admin Overview tab.
//
// Reuses the existing Admin.module.css shell (statCard / statIcon / statLabel /
// filterButton / secondaryAction) and adds only the new pieces in
// AdminAnalytics.module.css. Charts are hand-rolled SVG — no chart library.
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CircleDollarSign,
  Clock,
  Eye,
  Globe,
  Info,
  Layers,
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

const RANGES = [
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
// SVG line/area chart (visitors + page views)
// ---------------------------------------------------------------------------

const CHART_W = 760;
const CHART_H = 210;
const PAD = { top: 14, right: 10, bottom: 22, left: 10 };

function buildPath(points, smooth = true) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  if (!smooth) {
    return points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
  }

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[i - 1] || points[i];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    path += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return path;
}

function TrafficChart({ daily, reduceMotion }) {
  const [hoverIndex, setHoverIndex] = useState(null);

  const geometry = useMemo(() => {
    const innerW = CHART_W - PAD.left - PAD.right;
    const innerH = CHART_H - PAD.top - PAD.bottom;
    const count = daily.length;
    const max = Math.max(1, ...daily.map((d) => Math.max(d.views, d.visitors)));
    const step = count > 1 ? innerW / (count - 1) : 0;

    const toPoints = (key) =>
      daily.map((d, i) => ({
        x: PAD.left + i * step,
        y: PAD.top + innerH - (d[key] / max) * innerH,
      }));

    const visitors = toPoints('visitors');
    const views = toPoints('views');
    const baseline = PAD.top + innerH;

    const areaFor = (points) =>
      points.length
        ? `${buildPath(points)} L ${points[points.length - 1].x} ${baseline} L ${points[0].x} ${baseline} Z`
        : '';

    return {
      innerW,
      innerH,
      max,
      step,
      baseline,
      visitors,
      views,
      visitorsPath: buildPath(visitors),
      viewsPath: buildPath(views),
      visitorsArea: areaFor(visitors),
      gridLines: [0, 0.25, 0.5, 0.75, 1].map((r) => PAD.top + innerH * r),
    };
  }, [daily]);

  const hovered = hoverIndex !== null ? daily[hoverIndex] : null;
  const hoveredPoint = hoverIndex !== null ? geometry.visitors[hoverIndex] : null;

  return (
    <div className={styles.chartFrame}>
      <div className={styles.chartLegend}>
        <span className={styles.legendItem}>
          <i className={styles.legendSwatch} /> Unique visitors
        </span>
        <span className={styles.legendItem}>
          <i className={styles.legendSwatch} data-series="views" /> Page views
        </span>
        <span className={styles.legendItem}>Peak {formatNumber(geometry.max)}/day</span>
      </div>

      <svg
        className={styles.chartSvg}
        viewBox={`0 0 ${CHART_W} ${CHART_H}`}
        role="img"
        aria-label="Daily unique visitors and page views"
      >
        <defs>
          <linearGradient id="nidssVisitorFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--rose)" stopOpacity="0.24" />
            <stop offset="100%" stopColor="var(--rose)" stopOpacity="0" />
          </linearGradient>
        </defs>

        {geometry.gridLines.map((y, i) => (
          <line
            key={i}
            x1={PAD.left}
            x2={CHART_W - PAD.right}
            y1={y}
            y2={y}
            stroke="var(--soft-line)"
            strokeWidth="1"
          />
        ))}

        <motion.path
          d={geometry.visitorsArea}
          fill="url(#nidssVisitorFill)"
          initial={reduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.55, delay: 0.15, ease: EASE }}
        />

        <motion.path
          d={geometry.viewsPath}
          fill="none"
          stroke="var(--butter)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeDasharray="5 5"
          initial={reduceMotion ? false : { pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={{ duration: 0.85, ease: EASE }}
        />

        <motion.path
          d={geometry.visitorsPath}
          fill="none"
          stroke="var(--rose)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={reduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.9, ease: EASE }}
        />

        {hoveredPoint && (
          <g>
            <line
              x1={hoveredPoint.x}
              x2={hoveredPoint.x}
              y1={PAD.top}
              y2={geometry.baseline}
              stroke="var(--line-strong)"
              strokeWidth="1"
            />
            <circle cx={hoveredPoint.x} cy={hoveredPoint.y} r="4.5" fill="var(--rose)" stroke="#fff" strokeWidth="2" />
          </g>
        )}

        {daily.map((day, i) => (
          <rect
            key={day.date}
            x={PAD.left + i * geometry.step - geometry.step / 2}
            y={0}
            width={Math.max(geometry.step, 6)}
            height={CHART_H}
            fill="transparent"
            onMouseEnter={() => setHoverIndex(i)}
            onFocus={() => setHoverIndex(i)}
            onMouseLeave={() => setHoverIndex(null)}
            onBlur={() => setHoverIndex(null)}
          />
        ))}
      </svg>

      {hovered && hoveredPoint && (
        <div
          className={styles.chartTooltip}
          style={{
            left: `${Math.min(93, Math.max(7, (hoveredPoint.x / CHART_W) * 100))}%`,
            top: `${(hoveredPoint.y / CHART_H) * 100}%`,
          }}
        >
          <strong>{shortDate(hovered.date)}</strong>
          <span>Visitors <b>{formatNumber(hovered.visitors)}</b></span>
          <span>Page views <b>{formatNumber(hovered.views)}</b></span>
        </div>
      )}

      <div className={styles.axisLabels}>
        <span>{daily.length ? shortDate(daily[0].date) : ''}</span>
        {daily.length > 2 && <span>{shortDate(daily[Math.floor(daily.length / 2)].date)}</span>}
        <span>{daily.length ? shortDate(daily[daily.length - 1].date) : ''}</span>
      </div>
    </div>
  );
}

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
// Main component
// ---------------------------------------------------------------------------

export default function AnalyticsOverview() {
  const prefersReducedMotion = useReducedMotion();
  const reduceMotion = Boolean(prefersReducedMotion);

  const [range, setRange] = useState('30');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (selected) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/analytics/summary?range=${selected}`);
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
  }, []);

  useEffect(() => {
    load(range);
  }, [load, range]);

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
      </div>

      {error && (
        <div className={styles.errorBlock}>
          <AlertTriangle size={16} /> {error}
        </div>
      )}

      {!kpis ? null : (
        <>
          {/* ---------- KPI cards ---------- */}
          <div className={styles.kpiGrid}>
            <motion.article className={adminStyles.statCard} data-accent="rose" {...cardEntrance(0)}>
              <div className={adminStyles.statIcon}><UsersRound size={20} /></div>
              <span className={adminStyles.statLabel}>Unique visitors</span>
              <strong><CountUp value={kpis.visitors} instant={reduceMotion} /></strong>
              <p className={styles.kpiCaption}>{formatNumber(kpis.sessions)} sessions in this period</p>
            </motion.article>

            <motion.article className={adminStyles.statCard} data-accent="butter" {...cardEntrance(1)}>
              <div className={adminStyles.statIcon}><Eye size={20} /></div>
              <span className={adminStyles.statLabel}>Page views</span>
              <strong><CountUp value={kpis.pageViews} instant={reduceMotion} /></strong>
              <p className={styles.kpiCaption}>
                {kpis.visitors > 0 ? `${(kpis.pageViews / kpis.visitors).toFixed(1)} pages per visitor` : 'No visitors yet'}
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
              <span className={adminStyles.statLabel}>Conversion rate</span>
              <strong>
                <CountUp value={kpis.conversionRate} format={formatPercent} instant={reduceMotion} />
              </strong>
              <p className={styles.kpiCaption}>Confirmed orders per unique visitor</p>
            </motion.article>

            {enquiries && (
              <>
                <motion.article className={adminStyles.statCard} data-accent="sage" {...cardEntrance(6)}>
                  <div className={adminStyles.statIcon}><MessageCircle size={20} /></div>
                  <span className={adminStyles.statLabel}>WhatsApp enquiries</span>
                  <strong><CountUp value={enquiries.whatsapp.people} instant={reduceMotion} /></strong>
                  <p className={styles.kpiCaption}>
                    People who tapped WhatsApp · {formatPercent(enquiries.whatsappRate)} of visitors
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
                  <span className={adminStyles.sectionEyebrow}>Daily traffic</span>
                  <h2>Visitors &amp; page views</h2>
                  <p>A unique visitor is one browser (anonymous 180-day cookie). Bots, /admin and logged-in admin browsing are excluded.</p>
                </div>
                <span className={styles.panelBadge}><TrendingUp size={12} /> {range}D</span>
              </div>

              {hasTraffic ? (
                <TrafficChart daily={data.daily} reduceMotion={reduceMotion} />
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