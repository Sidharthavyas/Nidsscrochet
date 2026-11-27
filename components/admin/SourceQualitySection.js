// components/admin/SourceQualitySection.js
// "Visit quality by source" panel on the admin Overview. Data comes from
// lib/analyticsSourceQuality.js via /api/analytics/summary (data.sourceQuality).

import { Bot, Info } from 'lucide-react';
import adminStyles from '../../styles/Admin.module.css';
import styles from '../../styles/AdminAnalytics.module.css';

const formatSeconds = (seconds) => {
  if (!seconds) return '0s';
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
};

const METHOD_LABELS = {
  consented: 'Accepted analytics',
  earlier: 'Earlier method (before 14 Nov, may be overstated)',
};

export default function SourceQualitySection({ quality }) {
  if (!quality) return null;
  const { rows = [], chatgpt, rule } = quality;

  return (
    <section className={styles.panel} style={{ marginBottom: 18 }}>
      <div className={styles.panelTop}>
        <div>
          <span className={adminStyles.sectionEyebrow}>Traffic quality</span>
          <h2>Visit quality by source</h2>
          <p>
            How sessions from each source behave. &ldquo;Agent-like&rdquo; means {rule?.agentMinPages}+ pages at under{' '}
            {rule?.agentMaxSecondsPerPage}s each, faster than a person reads, which is typical of AI assistants browsing
            for a user. It is a timing estimate, not proof.
          </p>
        </div>
        <span className={styles.panelIcon}><Bot size={18} /></span>
      </div>

      {rows.length === 0 ? (
        <div className={styles.emptyBlock}><Info size={18} /> No sessions recorded in this range.</div>
      ) : (
        <div className={styles.qualityTableWrap}>
          <table className={styles.qualityTable}>
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Sessions</th>
                <th scope="col">Pages / visit</th>
                <th scope="col">Avg time</th>
                <th scope="col">Engaged</th>
                <th scope="col">One page, no action</th>
                <th scope="col">Agent-like</th>
                <th scope="col">WhatsApp</th>
                <th scope="col">Add to cart</th>
                <th scope="col">Desktop</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.source} data-highlight={row.source === 'ChatGPT' || undefined}>
                  <th scope="row">{row.source}</th>
                  <td>{row.sessions}</td>
                  <td>{row.pagesPerSession}</td>
                  <td>{formatSeconds(row.avgSeconds)}</td>
                  <td>{row.engagedPct}%</td>
                  <td>{row.singlePagePct}%</td>
                  <td>{row.agentLikePct}%</td>
                  <td>{row.whatsappSessions}</td>
                  <td>{row.cartSessions}</td>
                  <td>{row.desktopPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {chatgpt && (
        <div className={styles.qualityDetail}>
          <h3>ChatGPT up close</h3>
          <p>
            Split by how the visit was measured. Sessions from the earlier method (25 Oct to 13 Nov) counted some
            single events as separate sessions, so judge ChatGPT by the &ldquo;Accepted analytics&rdquo; row.
          </p>
          <div className={styles.qualityTableWrap}>
            <table className={styles.qualityTable}>
              <thead>
                <tr>
                  <th scope="col">Measured by</th>
                  <th scope="col">Sessions</th>
                  <th scope="col">Pages / visit</th>
                  <th scope="col">Avg time</th>
                  <th scope="col">Engaged</th>
                  <th scope="col">Agent-like</th>
                  <th scope="col">WhatsApp</th>
                  <th scope="col">From a ChatGPT link (utm)</th>
                </tr>
              </thead>
              <tbody>
                {chatgpt.byMethod.map((row) => (
                  <tr key={row.method}>
                    <th scope="row">{METHOD_LABELS[row.method] || row.method}</th>
                    <td>{row.sessions}</td>
                    <td>{row.pagesPerSession}</td>
                    <td>{formatSeconds(row.avgSeconds)}</td>
                    <td>{row.engagedPct}%</td>
                    <td>{row.agentLikePct}%</td>
                    <td>{row.whatsappSessions}</td>
                    <td>{row.taggedPct}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className={styles.qualityLists}>
            <div>
              <h4>Landing pages</h4>
              <ol>
                {chatgpt.landingPages.map((item) => (
                  <li key={item.name}><span>{item.name}</span><strong>{item.sessions}</strong></li>
                ))}
              </ol>
            </div>
            <div>
              <h4>Countries</h4>
              <ol>
                {chatgpt.countries.map((item) => (
                  <li key={item.name}><span>{item.name}</span><strong>{item.sessions}</strong></li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
