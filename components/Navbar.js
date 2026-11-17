import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Search, UserRound, X } from 'lucide-react';
import { SignedIn, SignedOut, SignInButton, SignUpButton, UserButton } from '@clerk/nextjs';
import CartButton from '@/components/CartButton';
import styles from '../styles/Navbar.module.css';
import { searchProducts } from '../lib/search';
import { loadSearchIndex } from '../lib/searchClient';

const formatPrice = (value) => `₹${(Number(value) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

// Search covers the whole catalogue on every page: the index (lib/search.js)
// is downloaded once, the first time search is opened or hovered, and every
// keystroke after that is an in-memory lookup.
export default function Navbar() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchIndex, setSearchIndex] = useState(null);
  const [indexStatus, setIndexStatus] = useState('idle'); // idle | loading | ready | error
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchRef = useRef(null);
  const inputRef = useRef(null);

  const prepareSearch = () => {
    if (searchIndex || indexStatus === 'loading') return;
    setIndexStatus('loading');
    loadSearchIndex()
      .then((index) => { setSearchIndex(index); setIndexStatus('ready'); })
      .catch(() => setIndexStatus('error'));
  };

  const matches = useMemo(
    () => searchProducts(searchIndex, searchQuery, 6),
    [searchIndex, searchQuery]
  );

  useEffect(() => { setActiveIndex(-1); }, [searchQuery]);

  useEffect(() => {
    const closeOnOutside = (event) => {
      if (searchRef.current && !searchRef.current.contains(event.target)) {
        setSearchOpen(false);
      }
    };
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setSearchOpen(false);
        setMobileMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', closeOnOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  useEffect(() => {
    const closeOnRoute = () => {
      setMobileMenuOpen(false);
      setSearchOpen(false);
      setSearchQuery('');
    };
    router.events.on('routeChangeStart', closeOnRoute);
    return () => router.events.off('routeChangeStart', closeOnRoute);
  }, [router.events]);

  const closeMobileMenu = () => {
    setMobileMenuOpen(false);
    setSearchQuery('');
  };

  const toggleSearch = () => {
    prepareSearch();
    setSearchOpen((open) => {
      const next = !open;
      if (next) window.setTimeout(() => inputRef.current?.focus(), 50);
      return next;
    });
  };

  const goToResults = () => {
    const query = searchQuery.trim();
    if (!query) return;
    router.push(`/search?q=${encodeURIComponent(query)}`);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === 'ArrowDown' && matches.length > 0) {
      event.preventDefault();
      setActiveIndex((i) => (i + 1) % matches.length);
    } else if (event.key === 'ArrowUp' && matches.length > 0) {
      event.preventDefault();
      setActiveIndex((i) => (i <= 0 ? matches.length - 1 : i - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (activeIndex >= 0 && matches[activeIndex]) router.push(matches[activeIndex].href);
      else goToResults();
    }
  };

  return (
    <>
      <div className={styles.announcement} aria-label="Store highlights">
        <span className={styles.announcementItem}>HANDMADE IN MUMBAI</span>
        <span className={styles.announcementDivider} aria-hidden="true">•</span>
        <span className={styles.announcementItem}>PAN-INDIA DELIVERY</span>
        <span className={`${styles.announcementDivider} ${styles.announcementOptionalDivider}`} aria-hidden="true">•</span>
        <span className={`${styles.announcementItem} ${styles.announcementOptional}`}>CUSTOM ORDERS OPEN</span>
      </div>
      <header className={styles.header}>
        <nav className={styles.nav} aria-label="Main navigation">
          <div className={styles.desktopLinks}>
            <a href={router.pathname === '/' ? '#shop' : '/#shop'}>Shop</a>
            <a href={router.pathname === '/' ? '#custom' : '/#custom'}>Custom orders</a>
            <a href={router.pathname === '/' ? '#story' : '/#story'}>Our story</a>
          </div>

          <Link href="/" className={styles.wordmark} aria-label="Nidsscrochet home">
            {/* Brand mark: the crochet heart and rose (full logo set in /public/brand) */}
            <img src="/brand/nidsscrochet-heart-mark.svg" alt="" width="30" height="28" className={styles.wordmarkMark} />
            Nidsscrochet<span>·</span>
          </Link>

          <div className={styles.actions}>
            <div className={styles.searchWrap} ref={searchRef} onMouseEnter={prepareSearch}>
              <button type="button" className={styles.iconButton} onClick={toggleSearch} aria-label="Search products" aria-expanded={searchOpen}>
                {searchOpen ? <X size={18} /> : <Search size={18} />}
              </button>
              <AnimatePresence>
                {searchOpen && (
                  <motion.div
                    className={styles.searchPanel}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.16 }}
                  >
                    <div className={styles.searchField} role="search">
                      <Search size={17} />
                      <input
                        ref={inputRef}
                        type="search"
                        value={searchQuery}
                        onChange={(event) => setSearchQuery(event.target.value)}
                        onKeyDown={handleSearchKeyDown}
                        placeholder="Search bouquets, plushies, keychains…"
                        aria-label="Search products"
                        aria-controls="search-results"
                        aria-activedescendant={activeIndex >= 0 ? `search-result-${activeIndex}` : undefined}
                        autoComplete="off"
                        enterKeyHint="search"
                      />
                    </div>
                    {searchQuery.trim() && (
                      <div className={styles.results} id="search-results" role="listbox">
                        {indexStatus === 'loading' && !searchIndex ? (
                          <div className={styles.noResults}>Loading pieces…</div>
                        ) : indexStatus === 'error' && !searchIndex ? (
                          <div className={styles.noResults}>Search is unavailable right now. Please try again.</div>
                        ) : matches.length > 0 ? (
                          <>
                            {matches.map((item, index) => (
                              <Link
                                key={item.id}
                                id={`search-result-${index}`}
                                href={item.href}
                                role="option"
                                aria-selected={index === activeIndex}
                                className={`${styles.resultItem} ${index === activeIndex ? styles.resultActive : ''}`}
                              >
                                <span className={styles.resultImage}>
                                  {item.image ? <img src={item.image} alt="" loading="lazy" width="46" height="46" /> : null}
                                </span>
                                <span className={styles.resultCopy}>
                                  <strong>{item.name}</strong>
                                  <small>{item.category}{item.inStock ? '' : ' · Made to order'}</small>
                                </span>
                                <span className={styles.resultPrice}>{formatPrice(item.price)}</span>
                              </Link>
                            ))}
                            <button type="button" className={styles.seeAll} onClick={goToResults}>
                              See all results for &ldquo;{searchQuery.trim()}&rdquo;
                            </button>
                          </>
                        ) : (
                          <div className={styles.noResults}>No matching pieces yet. Try &ldquo;bouquet&rdquo;, &ldquo;plushie&rdquo; or &ldquo;keychain&rdquo;.</div>
                        )}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <SignedOut>
              <SignInButton mode="modal">
                <button type="button" className={`${styles.iconButton} ${styles.accountButton}`} aria-label="Sign in">
                  <UserRound size={18} />
                </button>
              </SignInButton>
            </SignedOut>
            <SignedIn>
              <div className={styles.userButton}><UserButton afterSignOutUrl="/" /></div>
            </SignedIn>

            <div className={styles.desktopCart}><CartButton /></div>

            <button
              type="button"
              className={styles.menuButton}
              onClick={() => setMobileMenuOpen((open) => !open)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
          </div>
        </nav>

        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              id="mobile-navigation"
              className={styles.mobileMenu}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
            >
              <a href={router.pathname === '/' ? '#shop' : '/#shop'} onClick={closeMobileMenu}>Shop</a>
              <a href={router.pathname === '/' ? '#custom' : '/#custom'} onClick={closeMobileMenu}>Custom orders</a>
              <a href={router.pathname === '/' ? '#story' : '/#story'} onClick={closeMobileMenu}>Our story</a>
              <Link href="/reviews" onClick={closeMobileMenu}>Customer love</Link>
              <SignedIn><Link href="/orders">My orders</Link></SignedIn>
              <div className={styles.mobileCartRow}><CartButton variant="menu" /></div>
              <SignedOut>
                <div className={styles.mobileAuth}>
                  <SignInButton mode="modal"><button type="button">Sign in</button></SignInButton>
                  <SignUpButton mode="modal"><button type="button">Create account</button></SignUpButton>
                </div>
              </SignedOut>
            </motion.div>
          )}
        </AnimatePresence>
      </header>
    </>
  );
}
