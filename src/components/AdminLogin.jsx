import { useState } from 'react';
import { Lock, AlertCircle, Loader2 } from 'lucide-react';
import { auth, signInWithEmailAndPassword } from '../firebase';

export default function AdminLogin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      setError('Please enter your parish email and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      setError('Incorrect email or password.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-sm mx-auto">
      <div className="w-12 h-12 rounded-full bg-navy flex items-center justify-center mx-auto text-parchment-50">
        <Lock size={18} strokeWidth={2} />
      </div>
      <h1 className="font-display font-semibold text-2xl text-navy text-center mt-4">Admin Sign In</h1>
      <p className="font-body text-ink/60 text-center text-sm mt-1">Parish baptism records administration</p>

      <form onSubmit={handleSubmit} className="mt-7 space-y-4">
        <div>
          <label htmlFor="email" className="font-sans text-xs tracking-[0.1em] uppercase text-navy/60">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            placeholder="registrar@parish.org"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full font-body bg-parchment-50 border border-navy/20 focus:border-gold px-3.5 py-2.5 mt-1 outline-none transition-colors placeholder:text-ink/30"
          />
        </div>
        <div>
          <label htmlFor="password" className="font-sans text-xs tracking-[0.1em] uppercase text-navy/60">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full font-body bg-parchment-50 border border-navy/20 focus:border-gold px-3.5 py-2.5 mt-1 outline-none transition-colors placeholder:text-ink/30"
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 text-wine font-sans text-sm">
            <AlertCircle size={15} strokeWidth={2} />
            <span>{error}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full font-sans font-medium text-sm bg-navy text-parchment-50 px-6 py-3 flex items-center justify-center gap-2 hover:bg-navy-dark disabled:opacity-50 transition-colors cursor-pointer"
        >
          {loading ? <Loader2 size={16} strokeWidth={2} className="animate-spin" /> : 'Sign in'}
        </button>
      </form>
    </div>
  );
}
