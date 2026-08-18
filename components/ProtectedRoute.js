import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { ShieldCheck } from 'lucide-react';
import styles from '../styles/Admin.module.css';

export default function ProtectedRoute({ children }) {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('adminToken');

      if (!token) {
        setIsLoading(false);
        router.replace('/admin');
        return;
      }

      try {
        const response = await fetch('/api/auth', {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (response.ok && data.success) {
          setIsAuthenticated(true);
        } else {
          localStorage.removeItem('adminToken');
          router.replace('/admin');
        }
      } catch (error) {
        console.error('Auth check failed:', error);
        localStorage.removeItem('adminToken');
        router.replace('/admin');
      } finally {
        setIsLoading(false);
      }
    };

    checkAuth();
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
