import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { AnimatePresence, motion } from 'framer-motion';
import { Menu, Search, UserRound, X } from 'lucide-react';
import { SignedIn, SignedOut, SignInButton, SignUpButton, UserButton } from '@clerk/nextjs';
import CartButton from '@/components/CartButton';
import styles from '../styles/Navbar.module.css';

const numericPrice = (value) => Number.parseFloat(String(value ?? '').replace(/[^\d.]/g, '')) || 0;
const effectivePrice = (product) => {
  const regular = numericPrice(product?.price);
  const sale = numericPrice(product?.salePrice);
  return sale > 0 && regular > 0 && sale < regular ? sale : regular;
};
const formatPrice = (value) => `₹${numericPrice(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;

export default function Navbar({ showSearch = false, products = [] }) {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchRef = useRef(null);
  const inputRef = useRef(null);

  const searchIndex = useMemo(() => products.map((product) => ({
    id: product._id,
    name: product.name,
    category: product.category,
    image: product.images?.[0] || product.image,
    price: effectivePrice(product),
    searchText: `${product.name || ''} ${product.category || ''} ${product.description || ''}`.toLowerCase(),
  })), [products]);

  const matches = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return [];
    return searchIndex.filter((item) => item.searchText.includes(query)).slice(0, 6);
  }, [searchIndex, searchQuery]);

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
    setSearchOpen((open) => {
      const next = !open;
      if (next) window.setTimeout(() => inputRef.current?.focus(), 50);
      return next;
    });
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
            Nidsscrochet<span>·</span>
          </Link>

          <div className={styles.actions}>
            {showSearch && (
              <div className={styles.searchWrap} ref={searchRef}>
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
                      <div className={styles.searchField}>
                        <Search size={17} />
                        <input
                          ref={inputRef}
                          value={searchQuery}
                          onChange={(event) => setSearchQuery(event.target.value)}
                          placeholder="Search flowers, plushies…"
                          aria-label="Search products"
                        />
                      </div>
                      {searchQuery.trim() && (
                        <div className={styles.results}>
                          {matches.length > 0 ? matches.map((item) => (
                            <Link key={item.id} href={`/product/${item.slug || item.id}`} className={styles.resultItem}>
                              <span className={styles.resultImage}>
                                {item.image ? <img src={item.image} alt="" /> : null}
                              </span>
                              <span className={styles.resultCopy}>
                                <strong>{item.name}</strong>
                                <small>{item.category}</small>
                              </span>
                              <span className={styles.resultPrice}>{formatPrice(item.price)}</span>
                            </Link>
                          )) : <div className={styles.noResults}>No matching pieces yet.</div>}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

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
              {showSearch && (
                <div className={styles.mobileSearch}>
                  <Search size={17} />
                  <input
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder="Search products"
                    aria-label="Search products"
                  />
                </div>
              )}
              {showSearch && searchQuery.trim() && matches.length > 0 && (
                <div className={styles.mobileResults}>
                  {matches.slice(0, 4).map((item) => (
                    <Link key={item.id} href={`/product/${item.slug || item.id}`} onClick={closeMobileMenu}>
                      <span className={styles.mobileResultName}>{item.name}</span>
                      <span>{formatPrice(item.price)}</span>
                    </Link>
                  ))}
                </div>
              )}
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
