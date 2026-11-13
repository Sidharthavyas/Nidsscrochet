// pages/search.js
// Full results for a search (Enter in the navbar search, or /search?q=...).
// Uses the same index and ranking as the instant navbar search (lib/search.js)
// on the server, so both always agree. Kept out of Google's index: search
// result pages are thin, near-duplicate pages; the collection and product pages
// are what should rank.

import Head from 'next/head';
import Link from 'next/link';
import { MessageCircle } from 'lucide-react';
import Navbar from '@/components/Navbar';
import SiteFooter from '@/components/SiteFooter';
import styles from '../styles/Collection.module.css';
import connectDB from '../lib/mongodb';
import { loadSearchRecords } from '../lib/searchRecords';
import { buildSearchIndex, searchProducts } from '../lib/search';
import { WHATSAPP_CUSTOM_ORDER_MESSAGE, whatsappUrl } from '../lib/contact';

const formatPrice = (value) => `₹${(Number(value) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function SearchPage({ query, results }) {
  const title = query ? `Search results for “${query}” | Nidsscrochet` : 'Search | Nidsscrochet';

  return (
    <>
      <Head>
        <title>{title}</title>
        <meta name="robots" content="noindex, follow" />
      </Head>

      <Navbar />

      <main className={styles.page}>
        <header className={styles.header}>
          <p className={styles.kicker}>Search</p>
          <h1>{query ? <>Results for &ldquo;{query}&rdquo;</> : 'Search the shop'}</h1>
          <p className={styles.intro}>
            {query
              ? `${results.length} ${results.length === 1 ? 'piece' : 'pieces'} found.`
              : 'Use the search icon at the top to find bouquets, plushies, keychains and more.'}
          </p>
        </header>

        {results.length > 0 ? (
          <div className={styles.grid}>
            {results.map((item) => (
              <Link key={item.id} href={item.href} className={styles.card}>
                <div className={styles.imageFrame}>
                  {item.image && <img src={item.image.replace('w_120,h_120', 'w_600,h_600')} alt={item.name} loading="lazy" />}
                  {!item.inStock && <span className={styles.soldBadge}>Made to order</span>}
                </div>
                <h2 className={styles.cardName}>{item.name}</h2>
                <p className={styles.cardPrice}>{formatPrice(item.price)}</p>
              </Link>
            ))}
          </div>
        ) : query ? (
          <section className={styles.copySection}>
            <p>
              Nothing matches &ldquo;{query}&rdquo; yet. Try a simpler word like &ldquo;bouquet&rdquo;,
              &ldquo;plushie&rdquo; or &ldquo;keychain&rdquo;, browse <Link href="/collections">all collections</Link>,
              or ask Nidhi to make it for you.
            </p>
            <div className={styles.ctaRow}>
              <a href={whatsappUrl(WHATSAPP_CUSTOM_ORDER_MESSAGE)} data-cta="search_custom_order_button" target="_blank" rel="noopener noreferrer" className={styles.primaryButton}>
                Ask for a custom piece <MessageCircle size={16} />
              </a>
            </div>
          </section>
        ) : null}
      </main>

      <SiteFooter />
    </>
  );
}

export async function getServerSideProps({ query: params, res }) {
  const query = String(params.q || '').trim().slice(0, 100);
  if (!query) return { props: { query: '', results: [] } };

  try {
    await connectDB();
    const index = buildSearchIndex(await loadSearchRecords());
    const results = searchProducts(index, query, 60);
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=600');
    return { props: { query, results } };
  } catch (error) {
    console.error('[search page]', error?.message || error);
    return { props: { query, results: [] } };
  }
}
