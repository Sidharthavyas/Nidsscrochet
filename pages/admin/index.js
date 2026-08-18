import { useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react';
import styles from '../../styles/Admin.module.css';

export default function AdminLogin() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (event) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const data = await response.json();

      if (data.success) {
        localStorage.setItem('adminToken', data.token);
        window.location.href = '/admin/dashboard';
      } else {
        setError(data.message || 'Login failed');
      }
    } catch (loginError) {
      setError('Connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Head>
        <title>Admin workspace · Nidsscrochet</title>
        <meta name="description" content="Secure Nidsscrochet store administration." />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>

      <div className={styles.loginContainer}>
        <motion.main
          className={styles.loginShell}
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        >
          <aside className={styles.loginStory}>
            <Link href="/" className={styles.loginWordmark}>Nidsscrochet<span>.</span></Link>
            <div className={styles.loginStoryCopy}>
              <span className={styles.loginEyebrow}><ShieldCheck size={14} /> Store operations</span>
              <h1>Everything behind each handmade order.</h1>
              <p>Manage the catalogue, stock, orders, customers, promotions and storefront announcements from one focused workspace.</p>
            </div>
            <div className={styles.loginChecks}>
              <span><Check size={14} /> Secure admin session</span>
              <span><Check size={14} /> Live commerce controls</span>
              <span><Check size={14} /> Mobile-ready dashboard</span>
            </div>
          </aside>

          <section className={styles.loginCard}>
            <div className={styles.loginHeader}>
              <span className={styles.sectionEyebrow}>Admin access</span>
              <h2>Welcome back.</h2>
              <p>Sign in with the private store credentials.</p>
            </div>

            <form onSubmit={handleLogin} className={styles.loginForm}>
              {error && (
                <motion.div
                  className={styles.errorMessage}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  role="alert"
                >
                  {error}
                </motion.div>
              )}

              <div className={styles.formGroup}>
                <label htmlFor="username">Username</label>
                <div className={styles.loginInputWrap}>
                  <UserRound size={17} />
                  <input
                    type="text"
                    id="username"
                    value={username}
                    onChange={(event) => setUsername(event.target.value)}
                    placeholder="Admin username"
                    required
                    autoComplete="username"
                    autoFocus
                  />
                </div>
              </div>

              <div className={styles.formGroup}>
                <label htmlFor="password">Password</label>
                <div className={styles.loginInputWrap}>
                  <LockKeyhole size={17} />
                  <input
                    type="password"
                    id="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="Admin password"
                    required
                    autoComplete="current-password"
                  />
                </div>
              </div>

              <button type="submit" className={styles.loginButton} disabled={loading}>
                {loading ? <><span className={styles.buttonSpinner} /> Signing in…</> : <><ShieldCheck size={16} /> Enter workspace</>}
              </button>

              <Link href="/" className={styles.backLink}>
                <ArrowLeft size={14} /> Return to storefront
              </Link>
            </form>
          </section>
        </motion.main>
      </div>
    </>
  );
}
