import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Church } from 'lucide-react';
import { auth } from './firebase';
import MemberLookup from './components/MemberLookup';
import AdminLogin from './components/AdminLogin';
import AdminDashboard from './components/AdminDashboard';

function getInitialView() {
  return typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
    ? 'admin'
    : 'member';
}

export default function App() {
  const [view, setView] = useState(getInitialView);
  const [user, setUser] = useState(undefined); // undefined = still checking

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => setUser(u));
    return unsubscribe;
  }, []);

  function goTo(nextView) {
    setView(nextView);
    const path = nextView === 'admin' ? '/admin' : '/';
    window.history.pushState({}, '', path);
  }

  return (
    <div className="min-h-screen bg-ledger flex flex-col">
      <header className="border-b border-navy/10">
        <div className="max-w-6xl mx-auto px-5 py-5 flex items-center justify-between">
          <button
            onClick={() => goTo('member')}
            className="flex items-center gap-2.5 font-display font-semibold text-lg text-navy"
          >
            <Church size={19} strokeWidth={1.75} />
            EAR &middot; Baptism Records
          </button>
          {view === 'member' ? (
            <button
              onClick={() => goTo('admin')}
              className="font-sans text-xs tracking-wide uppercase text-navy/50 hover:text-navy transition-colors"
            >
              Admin
            </button>
          ) : (
            <button
              onClick={() => goTo('member')}
              className="font-sans text-xs tracking-wide uppercase text-navy/50 hover:text-navy transition-colors"
            >
              Member lookup
            </button>
          )}
        </div>
      </header>

      <main className="flex-1 px-5 py-14 sm:py-20">
        {view === 'member' && <MemberLookup />}
        {view === 'admin' && (user ? <AdminDashboard /> : <AdminLogin />)}
      </main>

      <footer className="border-t border-navy/10 py-6">
        <p className="font-sans text-xs text-center text-ink/40">
          Every record is issued a permanent, unique code &mdash; keep yours safe.
        </p>
      </footer>
    </div>
  );
}
