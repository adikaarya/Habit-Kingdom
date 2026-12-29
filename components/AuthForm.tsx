'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Loader2, Mail, Play } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';

export default function AuthForm({ initialError }: { initialError?: string }) {
  const router = useRouter();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    initialError === 'auth_failed'
      ? 'Gagal masuk akun. Silakan coba lagi.'
      : null
  );

  const handleGoogle = async () => {
    setError(null);
    setGoogleLoading(true);
    try {
      const supabase = createClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setGoogleLoading(false);
      }
    } catch {
      setError('Gagal membuka autentikasi Google.');
      setGoogleLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const supabase = createClient();
      if (isSignUp) {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback`,
          },
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        setMessage(
          'Akun berhasil didaftarkan! Silakan periksa kotak masuk email untuk konfirmasi.'
        );
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        router.push('/');
        router.refresh();
      }
    } catch {
      setError('Terjadi kesalahan saat menghubungi layanan autentikasi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-3.5">
      {error && (
        <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
          {message}
        </div>
      )}

      <button
        type="button"
        id="login-google-btn"
        onClick={handleGoogle}
        disabled={googleLoading}
        className="wood-button flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#d4bc98] bg-white px-4 py-2.5 text-sm font-bold text-[#332318] hover:bg-[#faf4e8] disabled:opacity-60"
      >
        {googleLoading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.2-1.4 3.5-5.5 3.5-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 2.9 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.7H12z"
            />
          </svg>
        )}
        Masuk dengan Google
      </button>

      <div className="flex items-center gap-2 text-[11px] text-[#8a6c4e]">
        <span className="h-px flex-1 bg-[#e2d2b8]" />
        <span>atau dengan email</span>
        <span className="h-px flex-1 bg-[#e2d2b8]" />
      </div>

      <form onSubmit={handleEmailAuth} className="space-y-2.5">
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email Baginda"
          className="w-full rounded-xl border-2 border-[#d4bc98] bg-[#fffdf8] px-3.5 py-2 text-sm text-[#332318] outline-none placeholder:text-[#a28a6c] focus:border-amber-600"
        />
        <input
          type="password"
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Kata sandi (minimal 6 karakter)"
          className="w-full rounded-xl border-2 border-[#d4bc98] bg-[#fffdf8] px-3.5 py-2 text-sm text-[#332318] outline-none placeholder:text-[#a28a6c] focus:border-amber-600"
        />
        <button
          type="submit"
          disabled={loading}
          className="wood-button flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-800 bg-[#2d6a4f] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#23543e] disabled:opacity-60"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Mail className="h-4 w-4" />
          )}
          {isSignUp ? 'Daftar Akun Kerajaan' : 'Masuk dengan Email'}
        </button>
      </form>

      <div className="flex items-center justify-between pt-1 text-xs">
        <button
          type="button"
          onClick={() => {
            setIsSignUp(!isSignUp);
            setError(null);
            setMessage(null);
          }}
          className="font-semibold text-[#704e32] underline hover:text-[#332318]"
        >
          {isSignUp ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}
        </button>

        <Link
          href="/demo"
          className="inline-flex items-center gap-1 font-bold text-amber-800 hover:text-amber-950"
        >
          <Play className="h-3.5 w-3.5" />
          Coba Demo
        </Link>
      </div>
    </div>
  );
}
