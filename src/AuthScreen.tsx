import { useState } from 'react'
import type { CSSProperties, FormEvent } from 'react'
import { supabase } from './lib/supabase'

export default function AuthScreen() {
  const [mode, setMode] = useState<'login' | 'signup'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true); setError(''); setMessage('')
    try {
      if (mode === 'signup') {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(), password,
          options: { data: { full_name: fullName.trim(), phone: phone.trim() } },
        })
        if (authError) throw authError
        if (!data.session) setMessage('حساب ساخته شد. ایمیل خود را برای تأیید بررسی کنید، سپس وارد شوید.')
        else setMessage('حساب شما ساخته شد.')
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (authError) throw authError
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'ورود انجام نشد. دوباره تلاش کنید.')
    } finally { setBusy(false) }
  }

  const field: CSSProperties = { width: '100%', padding: '13px 14px', border: '1px solid #e8e1d9', borderRadius: 9, background: '#fff', fontSize: 14, boxSizing: 'border-box' }
  return <main dir="rtl" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 20, background: '#f6f3ef', fontFamily: 'inherit' }}>
    <section style={{ width: 'min(100%, 410px)', padding: 28, borderRadius: 18, background: '#fff', boxShadow: '0 12px 40px #4a352015' }}>
      <div style={{ textAlign: 'center', marginBottom: 25 }}>
        <div style={{ margin: '0 auto 12px', width: 52, height: 52, display: 'grid', placeItems: 'center', borderRadius: 15, background: '#8e6748', color: '#fff', fontSize: 25 }}>☕</div>
        <h1 style={{ margin: 0, color: '#49392c', fontSize: 23 }}>کافه روی‌داد</h1>
        <p style={{ color: '#93877b', fontSize: 13 }}>سامانه مدیریت و سفارش کافه</p>
      </div>
      <h2 style={{ fontSize: 18, marginBottom: 18 }}>{mode === 'login' ? 'ورود به حساب کاربری' : 'ساخت حساب کاربری'}</h2>
      <form onSubmit={submit} style={{ display: 'grid', gap: 12 }}>
        {mode === 'signup' && <>
          <input required value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="نام و نام خانوادگی" style={field} />
          <input value={phone} onChange={e=>setPhone(e.target.value)} placeholder="شماره تماس (اختیاری)" style={field} />
        </>}
        <input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="ایمیل" style={field} />
        <input required minLength={6} type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e=>setPassword(e.target.value)} placeholder="رمز عبور (حداقل ۶ نویسه)" style={field} />
        {error && <p role="alert" style={{ color: '#b33b32', fontSize: 12, margin: 0 }}>{error}</p>}
        {message && <p role="status" style={{ color: '#34734a', fontSize: 12, margin: 0 }}>{message}</p>}
        <button disabled={busy} type="submit" style={{ border: 0, borderRadius: 9, padding: 14, color: '#fff', background: '#8e6748', fontWeight: 700, fontSize: 14 }}>{busy ? 'لطفاً صبر کنید…' : mode === 'login' ? 'ورود' : 'ایجاد حساب'}</button>
      </form>
      <button onClick={()=>{setMode(mode === 'login' ? 'signup' : 'login');setError('');setMessage('')}} style={{ width: '100%', border: 0, background: 'transparent', padding: 15, color: '#806044', fontSize: 13 }}>
        {mode === 'login' ? 'حساب ندارید؟ ثبت‌نام کنید' : 'قبلاً حساب ساخته‌اید؟ وارد شوید'}
      </button>
      <p style={{ color: '#a39a91', fontSize: 11, lineHeight: 1.9, textAlign: 'center' }}>نقش و سطح دسترسی پس از تأیید حساب توسط مدیر کافه تعیین می‌شود.</p>
    </section>
  </main>
}
