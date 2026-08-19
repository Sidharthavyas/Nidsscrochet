import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { ShieldCheck } from 'lucide-react';
import styles from '../styles/Admin.module.css';

export default function ProtectedRoute({ children }) {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const checkAuth = async () => {
      try {
        const response = await fetch('/api/auth', { method: 'GET', cache: 'no-store' });
        const data = await response.json();
        if (!mounted) return;
        if (response.ok && data.success) {
          setIsAuthenticated(true);
        } else {
          router.replace('/admin');
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        if (mounted) router.replace('/admin');
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    checkAuth();
    return () => { mounted = false; };
  }, [router]);

  if (isLoading) {
    return (
      <main className={styles.authGate} aria-live="polite" aria-busy="true">
        <div className={styles.authGateGlow} aria-hidden="true" />
        <section className={styles.authGateCard}>
          <div className={styles.authGateMark} aria-hidden="true">
            <ShieldCheck size={25} strokeWidth={1.7} />
          </div>
          <span className={styles.sectionEyebrow}>Secure workspace</span>
          <h1>Opening your studio dashboard.</h1>
          <p>Verifying the admin session before loading store operations.</p>
          <div className={styles.authGateProgress} aria-hidden="true"><span /></div>
        </section>
      </main>
    );
  }

  if (!isAuthenticated) return null;
  return <>{children}</>;
}
