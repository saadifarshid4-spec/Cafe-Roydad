import { useEffect, useState } from 'react'
import type { ReactNode, FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import AuthScreen from './AuthScreen'
import Icon from './Icon'
import {
  formatMoney,
  navigation,
  pageTitles,
  roleLabels,
} from './data'
import type { PageId, Role } from './types'

type ModalKind = 'product' | 'category' | 'order' | 'expense' | 'employee' | null

const roleAvatars: Record<Role, string> = {
  admin: 'م‌ک',
  waiter: 'پ‌ن',
  kitchen: 'آ‌ک',
  customer: 'س‌م',
}

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const quote = (value: unknown) => '"' + String(value ?? '').replace(/"/g, '""') + '"'
  const csv = '\uFEFF' + [headers, ...rows].map(row => row.map(quote).join(',')).join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
function App() {
  const [role, setRole] = useState<Role>('customer')
  const [session, setSession] = useState<Session | null>(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [profileName, setProfileName] = useState('')
  const [page, setPage] = useState<PageId>('dashboard')
  const [menuOpen, setMenuOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [modal, setModal] = useState<ModalKind>(null)
  const [toast, setToast] = useState('')
  const [selectedPeriod, setSelectedPeriod] = useState('امروز')
  const [dbData, setDbData] = useState({ products: [] as any[], categories: [] as any[], tables: [] as any[], orders: [] as any[], expenses: [] as any[], inventory: [] as any[], employees: [] as any[], attendance: [] as any[], payroll: [] as any[], profiles: [] as any[] })
  const [dataLoading, setDataLoading] = useState(false)

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => { if (active) setSession(data.session) })
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession))
    return () => { active = false; subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    let active = true
    if (!session) { setRole('customer'); setProfileName(''); setAuthLoading(false); return }
    setAuthLoading(true)
    supabase.from('profiles').select('role, full_name').eq('id', session.user.id).maybeSingle().then(({ data, error }) => {
      if (!active) return
      if (error) notifyError('دریافت پروفایل ناموفق بود: ' + error.message)
      if (data) {
        const allowed: Role[] = ['admin', 'waiter', 'kitchen', 'customer']
        setRole(allowed.includes(data.role as Role) ? data.role as Role : 'customer')
        setProfileName(data.full_name || session.user.email || '')
      } else { setRole('customer'); setProfileName(session.user.email || '') }
      setAuthLoading(false)
    })
    return () => { active = false }
  }, [session])

  function notifyError(message: string) { setToast(message); window.setTimeout(() => setToast(''), 4500) }
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(''), 2800) }

  const refreshData = async () => {
    if (!session) return
    setDataLoading(true)
    const tablesToLoad = [
      ['products', supabase.from('products').select('*, categories(name)').order('created_at', { ascending: false })],
      ['categories', supabase.from('categories').select('*').order('sort_order')],
      ['tables', role === 'customer' ? Promise.resolve({ data: [], error: null }) : supabase.from('cafe_tables').select('*').order('table_number')],
      ['orders', supabase.from('orders').select('*, order_items(*), payments(*)').order('created_at', { ascending: false }).limit(100)],
      ['expenses', role === 'admin' ? supabase.from('expenses').select('*').order('expense_date', { ascending: false }) : Promise.resolve({ data: [], error: null })],
      ['inventory', role === 'customer' ? Promise.resolve({ data: [], error: null }) : supabase.from('inventory_items').select('*').order('name')],
      ['employees', role === 'admin' ? supabase.from('employees').select('*').order('full_name') : Promise.resolve({ data: [], error: null })],
      ['attendance', role === 'admin' ? supabase.from('attendance').select('*, employees(full_name, job_title)').order('work_date', { ascending: false }).limit(100) : Promise.resolve({ data: [], error: null })],
      ['payroll', role === 'admin' ? supabase.from('payroll').select('*, employees(full_name)').order('pay_period', { ascending: false }) : Promise.resolve({ data: [], error: null })],
      ['profiles', role === 'admin' ? supabase.from('profiles').select('*').order('created_at', { ascending: false }) : Promise.resolve({ data: [], error: null })],
    ] as const
    const loadErrors: string[] = []
    const values = await Promise.all(tablesToLoad.map(async ([key, request]) => {
      const result = await request
      if (result.error) { console.error('Load ' + key, result.error); loadErrors.push(key + ': ' + result.error.message); return [key, []] as const }
      return [key, result.data ?? []] as const
    }))
    setDbData(Object.fromEntries(values) as typeof dbData)
    setDataLoading(false)
    if (loadErrors.length) notifyError('بارگیری بعضی اطلاعات ناموفق بود: ' + loadErrors.join(' | '))
  }

  useEffect(() => { if (session && !authLoading) void refreshData() }, [session, role, authLoading])

  const openCreate = () => {
    if (page === 'products' || page === 'menu') setModal('product')
    else if (page === 'categories') setModal('category')
    else if (page === 'expenses') setModal('expense')
    else if (page === 'employees') setModal('employee')
    else setModal('order')
  }

  const handleCreate = async (values: Record<string, string>) => {
    if (!session) return
    let error: { message: string } | null = null
    if (modal === 'product') {
      ({ error } = await supabase.from('products').insert({ name: values.name, price: Number(values.price), category_id: values.category_id || null, description: values.description || null, is_available: true }))
    } else if (modal === 'category') {
      ({ error } = await supabase.from('categories').insert({ name: values.name, description: values.description || null }))
    } else if (modal === 'expense') {
      ({ error } = await supabase.from('expenses').insert({ title: values.name, category: values.category || 'سایر', amount: Number(values.amount), note: values.note || null, created_by: session.user.id }))
    } else if (modal === 'employee') {
      ({ error } = await supabase.from('employees').insert({ full_name: values.name, job_title: values.job_title || 'همکار', phone: values.phone || null, salary: Number(values.salary || 0), is_active: true }))
    } else if (modal === 'order') {
      ({ error } = await supabase.rpc('create_staff_order', { p_product_id: values.product_id, p_quantity: Number(values.quantity || 1), p_table_id: values.table_id || undefined }))
    }
    if (error) { notifyError('ثبت اطلاعات انجام نشد: ' + error.message); return }
    setModal(null)
    notify('اطلاعات با موفقیت در پایگاه داده ذخیره شد.')
    await refreshData()
  }

  const title = pageTitles[page] ?? 'نمای کلی'
  if (authLoading) return <div dir="rtl" style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', background: '#f6f3ef', color: '#806044' }}>در حال بررسی حساب کاربری…</div>
  if (!session) return <AuthScreen />

  return (
    <div className="app-shell" dir="rtl">
      {menuOpen && <button className="mobile-backdrop" aria-label="بستن منو" onClick={() => setMenuOpen(false)} />}
      <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
        <div className="brand"><div className="brand-mark"><Icon name="coffee" size={23} /></div><div><strong>روی‌داد</strong><span>کافه و نان تازه</span></div><button className="icon-button mobile-close" aria-label="بستن منو" onClick={() => setMenuOpen(false)}><Icon name="close" /></button></div>
        <div className="role-select-wrap"><span className="avatar avatar-small">{roleAvatars[role]}</span><span style={{ fontSize: 12, fontWeight: 700 }}>{roleLabels[role]}</span></div>
        <div className="nav-caption">منوی اصلی</div>
        <nav className="side-nav" aria-label="منوی اصلی">{navigation[role].map((item) => <button key={item.id} className={`nav-item ${page === item.id ? 'nav-item-active' : ''}`} onClick={() => { setPage(item.id); setQuery(''); setMenuOpen(false) }}><Icon name={item.icon} size={19} /><span>{item.label}</span>{item.id === 'orders' && <span className="nav-count">{dbData.orders.length}</span>}</button>)}</nav>
        <div className="sidebar-bottom"><div className="sidebar-help"><div className="help-icon"><Icon name="coffee" size={18} /></div><strong>یک فنجان آرامش</strong><p>روزت را با یک قهوه خوب شروع کن.</p><button onClick={() => notify('به‌زودی در دسترس شماست')}>درباره روی‌داد <span>←</span></button></div><div className="sidebar-user"><span className="avatar">{roleAvatars[role]}</span><span className="user-copy"><strong>{profileName || session.user.email || 'کاربر'}</strong><small>{roleLabels[role]}</small></span><button className="icon-button" aria-label="خروج از حساب" onClick={() => { void supabase.auth.signOut() }}><Icon name="log-out" /></button></div></div>
      </aside>
      <main className="main-area">
        <header className="topbar"><div className="topbar-heading"><button className="icon-button menu-toggle" aria-label="باز کردن منو" onClick={() => setMenuOpen(true)}><Icon name="grid" /></button><div className="breadcrumbs"><span>روی‌داد</span><b>/</b><strong>{title}</strong></div></div><div className="topbar-actions"><label className="search-box"><Icon name="search" size={18} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجو در پنل..." aria-label="جستجو" /><kbd>⌘ K</kbd></label><button className="icon-button notification-button" aria-label="اعلان‌ها" onClick={() => notify('اعلان جدیدی ندارید')}><Icon name="bell" size={20} /><i /></button><span className="topbar-date">{new Date().toLocaleDateString('fa-IR')}</span></div></header>
        <div className="page-content">
          {dataLoading && <div style={{ color: '#8e6748', fontSize: 12, marginBottom: 12 }}>در حال دریافت اطلاعات ذخیره‌شده…</div>}
          {page === 'dashboard' && <Dashboard role={role} setPage={setPage} period={selectedPeriod} setPeriod={setSelectedPeriod} notify={notify} data={dbData} onRefresh={refreshData} />}
          {page === 'products' && <Products query={query} onCreate={openCreate} notify={notify} rows={dbData.products} categories={dbData.categories} onRefresh={refreshData} customerMode={false} />}
          {page === 'categories' && <Categories onCreate={openCreate} notify={notify} rows={dbData.categories} products={dbData.products} onRefresh={refreshData} />}
          {page === 'tables' && <Tables notify={notify} rows={dbData.tables} onRefresh={refreshData} />}
          {page === 'orders' && <Orders query={query} setQuery={setQuery} onCreate={openCreate} notify={notify} rows={dbData.orders} onRefresh={refreshData} />}
          {page === 'invoices' && <Invoices query={query} setQuery={setQuery} notify={notify} rows={dbData.orders} onRefresh={refreshData} />}
          {page === 'inventory' && <Inventory notify={notify} rows={dbData.inventory} onRefresh={refreshData} />}
          {page === 'expenses' && <Expenses onCreate={openCreate} rows={dbData.expenses} />}
          {page === 'reports' && <Reports period={selectedPeriod} setPeriod={setSelectedPeriod} data={dbData} />}
          {page === 'employees' && <Employees onCreate={openCreate} rows={dbData.employees} notify={notify} onRefresh={refreshData} />}
          {page === 'users' && <Users rows={dbData.profiles} currentUserId={session.user.id} notify={notify} onRefresh={refreshData} />}
          {page === 'attendance' && <Attendance notify={notify} rows={dbData.attendance} onRefresh={refreshData} />}
          {page === 'payroll' && <Payroll rows={dbData.payroll} employees={dbData.employees} notify={notify} onRefresh={refreshData} />}
          {page === 'settings' && <Settings notify={notify} />}
          {page === 'menu' && <Products query={query} onCreate={openCreate} notify={notify} rows={dbData.products} categories={dbData.categories} onRefresh={refreshData} customerMode={role==='customer'} staffMode={role==='waiter'} />}
          {page === 'my-orders' && <CustomerOrders rows={dbData.orders} />}
        </div>
        <footer className="page-footer"><span>روی‌داد، حال خوب هر روز</span><span>نسخه آنلاین</span></footer>
      </main>
      {modal && <CreateModal kind={modal} close={() => setModal(null)} submit={handleCreate} products={dbData.products} categories={dbData.categories} tables={dbData.tables} />}
      {toast && <div className="toast"><span className="toast-check">✓</span>{toast}</div>}
    </div>
  )
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow?: string; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="page-heading">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action && <div className="heading-action">{action}</div>}
    </div>
  )
}

function Button({ children, variant = 'primary', onClick, icon, type = 'button' }: { children: ReactNode; variant?: 'primary' | 'secondary' | 'text'; onClick?: () => void; icon?: string; type?: 'button' | 'submit' }) {
  return <button type={type} className={`button button-${variant}`} onClick={onClick}>{icon && <Icon name={icon} size={17} />}{children}</button>
}

function MetricCard({ label, value, change, icon, tone = 'brown', data }: { label: string; value: string; change: string; icon: string; tone?: string; data: string }) {
  return (
    <article className="metric-card">
      <div className={`metric-icon metric-${tone}`}><Icon name={icon} size={20} /></div>
      <span className="metric-label">{label}</span>
      <strong className="metric-value">{value}</strong>
      <div className="metric-bottom"><span className="metric-change">↗ {change}</span><span className="metric-period">نسبت به هفته قبل</span></div>
      <svg className="metric-spark" viewBox="0 0 90 36" preserveAspectRatio="none" aria-hidden="true"><path d={data} /></svg>
    </article>
  )
}

function Dashboard({role,setPage,period,setPeriod,notify,data,onRefresh}:{role:Role;setPage:(p:PageId)=>void;period:string;setPeriod:(p:string)=>void;notify:(m:string)=>void;data:{products:any[];categories:any[];orders:any[];inventory:any[]};onRefresh:()=>Promise<void>}) {
 const now=new Date();const periodStart=new Date(now);if(period==='این هفته')periodStart.setDate(now.getDate()-6);else periodStart.setHours(0,0,0,0);
 const ordersToday=data.orders.filter(o=>o.status!=='cancelled'&&new Date(o.created_at)>=periodStart);
 const sales=ordersToday.reduce((s,o)=>s+Number(o.total||0),0);
 const customers=new Set(ordersToday.map(o=>o.customer_id).filter(Boolean)).size;
 const items=ordersToday.flatMap(o=>o.order_items||[]);
 const topNames=Object.entries(items.reduce((acc:any,item:any)=>{acc[item.product_name]=(acc[item.product_name]||0)+Number(item.quantity);return acc},{})).sort((a:any,b:any)=>b[1]-a[1]).slice(0,4);
 const low=data.inventory.filter(i=>Number(i.quantity)<=Number(i.min_quantity));
 const labels:Record<string,string>={pending:'ثبت شده',preparing:'در حال آماده‌سازی',ready:'آماده تحویل',completed:'تکمیل شده',cancelled:'لغو شده'};
 const greeting=role==='kitchen'?'صف آماده‌سازی آشپزخانه':role==='waiter'?'میز کار میزبان':'داشبورد مدیریت کافه';
 if(role==='customer')return <Products query="" onCreate={()=>notify('از منوی کافه انتخاب کنید.')} notify={notify} customerMode rows={data.products} categories={data.categories} onRefresh={onRefresh}/>;
 if(role==='kitchen')return <><PageHeading eyebrow="عملیات زنده" title={greeting} description="سفارش‌های منتظر آماده‌سازی."/><div className="kitchen-stats"><MetricCard label="در صف" value={String(data.orders.filter(o=>o.status==='pending'||o.status==='preparing').length)} change="سفارش باز" icon="receipt" data="M0 29 C15 24 18 27 31 16 S53 18 65 9 78 12 90 4"/><MetricCard label="آماده تحویل" value={String(data.orders.filter(o=>o.status==='ready').length)} change="منتظر میزبان" icon="coffee" tone="green" data="M0 24 C12 26 21 9 34 15 S52 27 62 12 78 11 90 4"/></div><section className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>شماره</th><th>اقلام</th><th>وضعیت</th><th>زمان</th></tr></thead><tbody>{data.orders.filter(o=>['pending','preparing','ready'].includes(o.status)).map(o=><tr key={o.id}><td>#{o.order_number}</td><td>{(o.order_items||[]).map((i:any)=>i.product_name+' × '+i.quantity).join('، ')}</td><td><Status state={labels[o.status]||o.status}/></td><td>{new Date(o.created_at).toLocaleTimeString('fa-IR',{hour:'2-digit',minute:'2-digit'})}</td></tr>)}</tbody></table></div></section></>;
 return <>
  <PageHeading eyebrow={new Date().toLocaleDateString('fa-IR')} title={greeting} description="آمار بر اساس سفارش‌ها و موجودی واقعی ثبت‌شده." action={<div className="period-picker"><button className="period-current" onClick={()=>setPeriod(period==='امروز'?'این هفته':'امروز')}>{period}<span>⌄</span></button></div>}/>
  <div className="metrics-grid"><MetricCard label={period==='امروز'?"فروش امروز":"فروش این هفته"} value={formatMoney(sales)} change={period} icon="wallet" data="M0 29 C14 24 20 27 32 18 S48 23 58 13 73 14 90 3"/><MetricCard label={period==='امروز'?"سفارش‌های امروز":"سفارش‌های هفته"} value={String(ordersToday.length)} change={period} icon="receipt" tone="orange" data="M0 25 C12 28 21 14 33 18 S51 9 62 14 78 9 90 4"/><MetricCard label="میانگین فاکتور" value={formatMoney(ordersToday.length?sales/ordersToday.length:0)} change="امروز" icon="chart" tone="green" data="M0 28 C12 18 19 25 32 14 S52 20 62 8 77 13 90 3"/><MetricCard label="مشتری‌های یکتا" value={String(customers)} change={period} icon="users" tone="blue" data="M0 28 C13 26 20 18 33 22 S50 8 63 13 77 8 90 4"/></div>
  <div className="dashboard-main-grid"><section className="panel sales-panel"><div className="panel-heading"><div><h2>سفارش‌های اخیر</h2><p>آخرین سفارش‌های ذخیره‌شده</p></div><Button variant="secondary" onClick={()=>setPage('orders')}>همه سفارش‌ها</Button></div><div className="table-scroll"><table><thead><tr><th>شماره</th><th>اقلام</th><th>مبلغ</th><th>وضعیت</th></tr></thead><tbody>{data.orders.slice(0,6).map(o=><tr key={o.id}><td>#{o.order_number}</td><td>{(o.order_items||[]).map((i:any)=>i.product_name+' × '+i.quantity).join('، ')}</td><td>{formatMoney(Number(o.total))}</td><td><Status state={labels[o.status]||o.status}/></td></tr>)}</tbody></table></div>{!data.orders.length&&<p style={{padding:18}}>هنوز سفارشی ثبت نشده است.</p>}</section><section className="panel popular-panel"><div className="panel-heading"><div><h2>پرفروش‌ترین‌ها</h2><p>بر اساس سفارش‌های امروز</p></div></div><div className="popular-list">{topNames.map(([name,count]:any,i)=><div className="popular-item" key={name}><span className="product-emoji">{['☕','🥐','🍰','🧊'][i]}</span><span className="popular-copy"><strong>{name}</strong><small>فروش امروز</small></span><b>{count} عدد</b></div>)}</div>{!topNames.length&&<p style={{padding:18}}>با ثبت سفارش، آمار فروش نمایش داده می‌شود.</p>}</section></div>
  <section className="panel low-stock-card"><div className="panel-heading"><div><h2>موجودی نیازمند توجه</h2><p>اقلام در حداقل موجودی یا کمتر</p></div><Button variant="secondary" onClick={()=>setPage('inventory')}>مدیریت انبار</Button></div>{low.length?low.slice(0,5).map(i=><div className="alert-line" key={i.id}><span className="alert-icon">!</span><div><strong>{i.name}</strong><small>موجودی: {i.quantity} {i.unit} · حداقل: {i.min_quantity}</small></div></div>):<p style={{padding:16}}>در حال حاضر مورد کمبود موجودی ثبت نشده است.</p>}</section>
 </>
}
function SearchToolbar({ placeholder = 'جستجو...', count, query, setQuery, notify }: { placeholder?: string; count?: string; query: string; setQuery: (value: string) => void; notify: (message: string) => void }) {
  return <div className="toolbar"><div className="table-search"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} /><kbd>⌕</kbd></div><button className="filter-button" onClick={() => notify('فیلترهای نمایشی در نسخه بعدی اضافه می‌شوند.')}><Icon name="layers" size={16} />فیلترها</button>{count && <span className="toolbar-count">{count}</span>}</div>
}

function Products({query,onCreate,notify,customerMode=false,staffMode=false,rows,categories,onRefresh}:{query:string;onCreate:()=>void;notify:(m:string)=>void;customerMode?:boolean;staffMode?:boolean;rows:any[];categories:any[];onRefresh:()=>Promise<void>}) {
 const [category,setCategory]=useState('همه'),[busy,setBusy]=useState('');
 const filtered=rows.filter(p=>(category==='همه'||p.categories?.name===category)&&p.name.toLowerCase().includes(query.toLowerCase()));
 const order=async(p:any)=>{setBusy(p.id);const {error}=staffMode?await supabase.rpc('create_staff_order',{p_product_id:p.id,p_quantity:1}):await supabase.rpc('create_customer_order',{p_product_id:p.id,p_quantity:1});setBusy('');if(error)notify('ثبت سفارش ناموفق: '+error.message);else{notify('سفارش ثبت شد.');await onRefresh()}};
 const toggle=async(p:any)=>{const {error}=await supabase.from('products').update({is_available:!p.is_available}).eq('id',p.id);if(error)notify(error.message);else await onRefresh()};
 return <><PageHeading eyebrow={customerMode?'با عشق آماده شده':'مدیریت منو'} title={customerMode?'یه چیزی خوشمزه انتخاب کن':'محصولات کافه'} description="اطلاعات از پایگاه داده خوانده می‌شود." action={!customerMode&&!staffMode?<Button icon="plus" onClick={onCreate}>افزودن محصول</Button>:undefined}/><div className="catalog-tools"><div className="category-pills">{['همه',...categories.map(x=>x.name)].map(n=><button key={n} className={category===n?'pill-active':''} onClick={()=>setCategory(n)}>{n}</button>)}</div><span>{filtered.length} محصول</span></div>{!filtered.length?<div className="panel" style={{padding:24}}>محصولی ثبت نشده است.</div>:<div className={`product-grid ${customerMode?'customer-product-grid':''}`}>{filtered.map((p,i)=><article className="product-card" key={p.id}><div className={`product-art product-art-${i%6}`}><span className="product-large-emoji">{['☕','🧊','☕','🍰','🍵','🥐'][i%6]}</span>{!p.is_available&&<span className="product-tag tag-warning">ناموجود</span>}{!customerMode&&!staffMode&&<button className="product-more" onClick={()=>void toggle(p)}><Icon name="dots" size={17}/></button>}</div><div className="product-info"><span className="product-category">{p.categories?.name||'بدون دسته'}</span><h3>{p.name}</h3><div className="product-card-bottom"><strong>{formatMoney(Number(p.price))}</strong>{customerMode||staffMode?<button className="add-cart" disabled={!p.is_available||busy===p.id} onClick={()=>void order(p)}><Icon name="plus" size={17}/></button>:<small>{p.is_available?'فعال':'غیرفعال'}</small>}</div></div></article>)}</div>}</>
}
function Categories({onCreate,notify,rows,products:productRows,onRefresh}:{onCreate:()=>void;notify:(m:string)=>void;rows:any[];products:any[];onRefresh:()=>Promise<void>}) {
 const toggle=async(r:any)=>{const {error}=await supabase.from('categories').update({is_active:!r.is_active}).eq('id',r.id);if(error)notify(error.message);else await onRefresh()};
 return <><PageHeading eyebrow="مدیریت منو" title="دسته‌بندی‌ها" description="دسته‌بندی محصولات کافه." action={<Button icon="plus" onClick={onCreate}>دسته‌بندی جدید</Button>}/>{!rows.length?<div className="panel" style={{padding:24}}>دسته‌بندی ثبت نشده است.</div>:<div className="category-grid">{rows.map((r,i)=><article className="category-card" key={r.id}><div className={`category-art category-${['coffee','ice','cake','breakfast','tea'][i%5]}`}><span>{['☕','🧊','🍰','🥐','🍵'][i%5]}</span><button className="product-more" onClick={()=>void toggle(r)}><Icon name="dots"/></button></div><div className="category-details"><div><h3>{r.name}</h3><span>{productRows.filter(p=>p.category_id===r.id).length} محصول · {r.is_active?'فعال':'غیرفعال'}</span></div><button className="icon-button" onClick={()=>void toggle(r)}>✓</button></div></article>)}</div>}</>
}
function Tables({notify,rows,onRefresh}:{notify:(m:string)=>void;rows:any[];onRefresh:()=>Promise<void>}) {
 const [adding,setAdding]=useState(false),[number,setNumber]=useState(''),[capacity,setCapacity]=useState('2');
 const add=async(e:FormEvent)=>{e.preventDefault();const {error}=await supabase.from('cafe_tables').insert({table_number:number,capacity:Number(capacity),status:'available'});if(error)notify(error.message);else{setAdding(false);setNumber('');notify('میز جدید ثبت شد.');await onRefresh()}};
 const cycle=async(r:any)=>{const status=r.status==='available'?'occupied':r.status==='occupied'?'reserved':'available';const {error}=await supabase.from('cafe_tables').update({status}).eq('id',r.id);if(error)notify(error.message);else{notify('وضعیت میز ذخیره شد.');await onRefresh()}};
 const labels:Record<string,string>={available:'آزاد',occupied:'مشغول',reserved:'رزرو'};
 return <><PageHeading eyebrow="فضای کافه" title="مدیریت میزها" description="وضعیت میزهای سالن را مدیریت کن." action={<Button icon="plus" onClick={()=>setAdding(!adding)}>افزودن میز</Button>}/>{adding&&<form className="panel" style={{padding:16,display:'flex',gap:10,flexWrap:'wrap'}} onSubmit={add}><input required value={number} onChange={e=>setNumber(e.target.value)} placeholder="شماره یا نام میز"/><input type="number" min="1" max="30" value={capacity} onChange={e=>setCapacity(e.target.value)} placeholder="ظرفیت"/><Button type="submit">ذخیره میز</Button></form>}<div className="table-summary"><div>آزاد <strong>{rows.filter(x=>x.status==='available').length}</strong></div><div>مشغول <strong>{rows.filter(x=>x.status==='occupied').length}</strong></div><div>رزرو <strong>{rows.filter(x=>x.status==='reserved').length}</strong></div></div>{!rows.length?<div className="panel" style={{padding:24}}>میزی ثبت نشده است.</div>:<div className="tables-grid">{rows.map(r=><button key={r.id} className={`table-card table-${r.status==='available'?'free':r.status==='occupied'?'busy':'reserved'}`} onClick={()=>void cycle(r)}><div className="table-card-top"><span className="table-status-dot"/><span>میز {r.table_number}</span><Icon name="dots"/></div><span className="table-illustration"><Icon name="table" size={30}/></span><div className="table-card-bottom"><strong>{labels[r.status]||r.status}</strong><small>{r.capacity} نفره</small></div></button>)}</div>}</>
}
function Orders({query,setQuery,onCreate,notify,rows,onRefresh}:{query:string;setQuery:(v:string)=>void;onCreate:()=>void;notify:(m:string)=>void;rows:any[];onRefresh:()=>Promise<void>}) {
 const [filter,setFilter]=useState('all');const labels:Record<string,string>={pending:'ثبت شده',preparing:'در حال آماده‌سازی',ready:'آماده تحویل',completed:'تکمیل شده',cancelled:'لغو شده'};
 const next:Record<string,string>={pending:'preparing',preparing:'ready',ready:'completed'};
 const filtered=rows.filter(o=>String(o.order_number).includes(query)).filter(o=>filter==='all'||o.status===filter);
 const update=async(o:any)=>{const {error}=await supabase.from('orders').update({status:next[o.status]}).eq('id',o.id);if(error)notify(error.message);else{notify('وضعیت سفارش ذخیره شد.');await onRefresh()}};
 return <><PageHeading eyebrow="عملیات کافه" title="سفارش‌ها" description="سفارش‌های واقعی ثبت‌شده." action={<Button icon="plus" onClick={onCreate}>سفارش جدید</Button>}/><div className="filter-tabs"><button className={filter==='all'?'tab-active':''} onClick={()=>setFilter('all')}>همه ({rows.length})</button>{Object.keys(next).map(s=><button key={s} className={filter===s?'tab-active':''} onClick={()=>setFilter(s)}>{labels[s]}</button>)}</div><section className="panel table-panel"><SearchToolbar placeholder="جستجوی شماره سفارش..." count={`${filtered.length} سفارش`} query={query} setQuery={setQuery} notify={notify}/><div className="table-scroll"><table><thead><tr><th>شماره</th><th>نوع</th><th>اقلام</th><th>مبلغ</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>{filtered.map(o=><tr key={o.id}><td>#{o.order_number}</td><td>{o.order_type==='takeaway'?'بیرون‌بر':'داخل کافه'}</td><td>{(o.order_items||[]).map((i:any)=>i.product_name+' × '+i.quantity).join('، ')||'—'}</td><td>{formatMoney(Number(o.total))}</td><td><Status state={labels[o.status]||o.status}/></td><td><button className="row-action" disabled={!next[o.status]} onClick={()=>void update(o)}>تغییر وضعیت</button></td></tr>)}</tbody></table></div></section></>
}
function Status({ state }: { state: string }) {
  const tone = state === 'تکمیل شده' || state === 'حاضر' || state === 'پرداخت شده' ? 'success' : state === 'آماده تحویل' ? 'info' : state === 'در حال آماده‌سازی' || state === 'در انتظار' ? 'warning' : 'neutral'
  return <span className={`status status-${tone}`}><i />{state}</span>
}

function Invoices({query,setQuery,notify,rows,onRefresh}:{query:string;setQuery:(v:string)=>void;notify:(m:string)=>void;rows:any[];onRefresh:()=>Promise<void>}) {
 const list=rows.filter(o=>String(o.order_number).includes(query));const sum=(a:any[])=>a.reduce((s,o)=>s+Number(o.total||0),0);
 const pay=async(o:any)=>{const {error}=await supabase.from('payments').insert({order_id:o.id,amount:Number(o.total),method:'cash',status:'paid',paid_at:new Date().toISOString()});if(error)notify('ثبت پرداخت ناموفق: '+error.message);else{notify('پرداخت فاکتور ثبت شد.');await onRefresh()}};
 return <><PageHeading eyebrow="امور مالی" title="فاکتورها" description="مبالغ سفارش‌ها و پرداخت‌های ثبت‌شده." action={<Button variant="secondary" icon="download" onClick={()=>downloadCsv('rooydad-invoices.csv',['شماره فاکتور','تاریخ','مبلغ','وضعیت پرداخت'],rows.map(o=>['INV-'+o.order_number,new Date(o.created_at).toLocaleDateString('fa-IR'),Number(o.total||0),(o.payments||[]).some((p:any)=>p.status==='paid')?'پرداخت شده':'در انتظار']))}>خروجی CSV</Button>}/><div className="invoice-summary"><MetricCard label="مجموع سفارش‌ها" value={formatMoney(sum(rows))} change={`${rows.length} سفارش`} icon="wallet" data="M0 27 C15 20 22 22 35 15 S55 20 66 10 77 11 90 3"/><MetricCard label="پرداخت‌شده" value={formatMoney(sum(rows.filter(o=>(o.payments||[]).some((p:any)=>p.status==='paid'))))} change="ثبت پرداخت" icon="money" tone="green" data="M0 28 C12 23 20 24 32 14 S50 19 61 10 76 9 90 4"/><MetricCard label="در انتظار" value={formatMoney(sum(rows.filter(o=>!(o.payments||[]).some((p:any)=>p.status==='paid'))))} change="باز" icon="clock" tone="orange" data="M0 8 C12 12 19 23 32 18 S51 11 63 20 77 15 90 9"/></div><section className="panel table-panel"><SearchToolbar placeholder="جستجوی فاکتور..." count={`${list.length} فاکتور`} query={query} setQuery={setQuery} notify={notify}/><div className="table-scroll"><table><thead><tr><th>فاکتور</th><th>تاریخ</th><th>مبلغ</th><th>پرداخت</th><th>عملیات</th></tr></thead><tbody>{list.map(o=>{const paid=(o.payments||[]).some((p:any)=>p.status==='paid');return <tr key={o.id}><td>INV-{o.order_number}</td><td>{new Date(o.created_at).toLocaleDateString('fa-IR')}</td><td>{formatMoney(Number(o.total))}</td><td><Status state={paid?'پرداخت شده':'در انتظار'}/></td><td>{paid?'—':<button className="row-action" onClick={()=>void pay(o)}>ثبت پرداخت نقدی</button>}</td></tr>})}</tbody></table></div></section></>
}
function Inventory({notify,rows,onRefresh}:{notify:(m:string)=>void;rows:any[];onRefresh:()=>Promise<void>}) {
 const [adding,setAdding]=useState(false),[name,setName]=useState(''),[quantity,setQuantity]=useState(''),[unit,setUnit]=useState('عدد'),[minimum,setMinimum]=useState('0'),[cost,setCost]=useState('0');
 const add=async(e:FormEvent)=>{e.preventDefault();const {error}=await supabase.from('inventory_items').insert({name,quantity:Number(quantity),unit,min_quantity:Number(minimum),unit_cost:Number(cost)});if(error){notify(error.message);return}setAdding(false);setName('');setQuantity('');notify('کالا ذخیره شد.');await onRefresh()};
 const adjust=async(r:any,d:number)=>{const q=Number(r.quantity)+d;if(q<0)return;const {error}=await supabase.from('inventory_items').update({quantity:q}).eq('id',r.id);if(error)notify(error.message);else{await supabase.from('inventory_movements').insert({item_id:r.id,movement_type:d>0?'in':'out',quantity:Math.abs(d),note:'اصلاح موجودی'});await onRefresh()}};
 return <><PageHeading eyebrow="مدیریت کافه" title="انبار و موجودی" description="مواد اولیه و مقدار موجودی را ثبت کن." action={<Button icon="plus" onClick={()=>setAdding(!adding)}>ثبت کالای جدید</Button>}/>{adding&&<form className="panel" style={{padding:16,display:'grid',gap:9}} onSubmit={add}><input required value={name} onChange={e=>setName(e.target.value)} placeholder="نام کالا"/><input required type="number" min="0" step="0.01" value={quantity} onChange={e=>setQuantity(e.target.value)} placeholder="موجودی"/><input value={unit} onChange={e=>setUnit(e.target.value)} placeholder="واحد"/><input type="number" min="0" value={minimum} onChange={e=>setMinimum(e.target.value)} placeholder="حداقل موجودی"/><input type="number" min="0" value={cost} onChange={e=>setCost(e.target.value)} placeholder="قیمت واحد"/><Button type="submit">ذخیره کالا</Button></form>}<div className="inventory-summary"><MetricCard label="اقلام انبار" value={`${rows.length} قلم`} change="ثبت‌شده" icon="box" data="M0 29 C13 17 20 23 31 16 S52 19 64 10 78 12 90 4"/><MetricCard label="موجودی کم" value={`${rows.filter(x=>Number(x.quantity)<=Number(x.min_quantity)).length} قلم`} change="نیاز به خرید" icon="clock" tone="orange" data="M0 23 C13 27 18 12 32 18 S52 8 65 13 80 8 90 5"/><MetricCard label="ارزش موجودی" value={formatMoney(rows.reduce((s,x)=>s+Number(x.quantity)*Number(x.unit_cost),0))} change="تخمینی" icon="wallet" tone="green" data="M0 29 C12 20 21 26 34 15 S52 19 63 12 77 14 90 4"/></div><section className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>کالا</th><th>موجودی</th><th>حداقل</th><th>ارزش واحد</th><th>وضعیت</th><th>تغییر</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.name}</td><td>{r.quantity} {r.unit}</td><td>{r.min_quantity}</td><td>{formatMoney(Number(r.unit_cost))}</td><td><Status state={Number(r.quantity)<=Number(r.min_quantity)?'رو به اتمام':'مناسب'}/></td><td><button className="row-action" onClick={()=>void adjust(r,1)}>+</button><button className="row-action" onClick={()=>void adjust(r,-1)}>−</button></td></tr>)}</tbody></table></div></section></>
}
function Expenses({onCreate,rows}:{onCreate:()=>void;rows:any[]}) {
 return <><PageHeading eyebrow="امور مالی" title="هزینه‌ها" description="هزینه‌های واقعی کافه." action={<Button icon="plus" onClick={onCreate}>ثبت هزینه</Button>}/><div className="expense-total panel"><span className="metric-icon metric-orange"><Icon name="wallet"/></span><div><small>مجموع هزینه‌ها</small><strong>{formatMoney(rows.reduce((s,x)=>s+Number(x.amount),0))}</strong></div></div><section className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>عنوان</th><th>دسته‌بندی</th><th>تاریخ</th><th>مبلغ</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.title}</td><td>{r.category||'—'}</td><td>{new Date(r.expense_date).toLocaleDateString('fa-IR')}</td><td>{formatMoney(Number(r.amount))}</td></tr>)}</tbody></table></div></section></>
}
function Reports({period,setPeriod,data}:{period:string;setPeriod:(p:string)=>void;data:{orders:any[];products:any[];categories:any[]}}) {
 const now=new Date();const start=new Date(now);if(period==='این هفته')start.setDate(now.getDate()-6);else if(period==='این ماه')start.setDate(1);else start.setHours(0,0,0,0);
 const rows=data.orders.filter(o=>o.status!=='cancelled'&&new Date(o.created_at)>=start);const sales=rows.reduce((s,o)=>s+Number(o.total||0),0);const average=rows.length?sales/rows.length:0;const customerCount=new Set(rows.map(o=>o.customer_id).filter(Boolean)).size;
 const popular=rows.flatMap(o=>o.order_items||[]).reduce((acc:any,item:any)=>{acc[item.product_name]=(acc[item.product_name]||0)+Number(item.quantity);return acc},{});
 const top=Object.entries(popular).sort((a:any,b:any)=>b[1]-a[1]).slice(0,6);
 const labels:Record<string,string>={pending:'ثبت شده',preparing:'در حال آماده‌سازی',ready:'آماده تحویل',completed:'تکمیل شده',cancelled:'لغو شده'};
 return <><PageHeading eyebrow="بینش کافه" title="گزارش‌ها" description="گزارش‌ها از سفارش‌های واقعی پایگاه داده محاسبه می‌شوند." action={<div className="period-picker"><button className="period-current" onClick={()=>setPeriod(period==='امروز'?'این هفته':period==='این هفته'?'این ماه':'امروز')}>{period}<span>⌄</span></button><Button variant="secondary" icon="download" onClick={()=>downloadCsv('rooydad-report.csv',['شماره سفارش','تاریخ','مبلغ','وضعیت'],rows.map(o=>[o.order_number,new Date(o.created_at).toLocaleDateString('fa-IR'),Number(o.total||0),labels[o.status]||o.status]))}>خروجی گزارش</Button></div>}/>
 <div className="metrics-grid"><MetricCard label="فروش بازه" value={formatMoney(sales)} change={period} icon="wallet" data="M0 29 C15 21 21 24 33 14 S53 20 63 9 77 12 90 3"/><MetricCard label="تعداد سفارش" value={String(rows.length)} change={period} icon="receipt" tone="orange" data="M0 26 C12 23 22 12 34 16 S52 20 62 11 78 13 90 4"/><MetricCard label="میانگین فاکتور" value={formatMoney(average)} change="برای هر سفارش" icon="chart" tone="green" data="M0 27 C13 19 21 22 33 16 S50 21 62 11 78 12 90 3"/><MetricCard label="مشتری‌های یکتا" value={String(customerCount)} change={period} icon="users" tone="blue" data="M0 27 C13 25 22 13 33 18 S52 18 64 9 78 12 90 3"/></div>
 <div className="report-grid"><section className="panel sales-panel"><div className="panel-heading"><div><h2>سفارش‌های بازه</h2><p>{rows.length} سفارش ثبت‌شده</p></div></div><div className="table-scroll"><table><thead><tr><th>شماره</th><th>تاریخ</th><th>مبلغ</th><th>وضعیت</th></tr></thead><tbody>{rows.slice(0,10).map(o=><tr key={o.id}><td>#{o.order_number}</td><td>{new Date(o.created_at).toLocaleDateString('fa-IR')}</td><td>{formatMoney(Number(o.total))}</td><td><Status state={labels[o.status]||o.status}/></td></tr>)}</tbody></table></div>{!rows.length&&<p style={{padding:18}}>در این بازه سفارشی ثبت نشده است.</p>}</section><section className="panel popular-panel"><div className="panel-heading"><div><h2>محصولات پرفروش</h2><p>تعداد اقلام فروخته‌شده در این بازه</p></div></div><div className="popular-list">{top.map(([name,count]:any,i)=><div className="popular-item" key={name}><span className="product-emoji">{['☕','🥐','🍰','🧊','🍵','🥯'][i]}</span><span className="popular-copy"><strong>{name}</strong><small>فروش در بازه</small></span><b>{count} عدد</b></div>)}</div>{!top.length&&<p style={{padding:18}}>پس از ثبت سفارش، محصولات پرفروش نمایش داده می‌شوند.</p>}</section></div></>
}
function Employees({onCreate,rows,notify,onRefresh}:{onCreate:()=>void;rows:any[];notify:(m:string)=>void;onRefresh:()=>Promise<void>}) {
 const toggle=async(r:any)=>{const {error}=await supabase.from('employees').update({is_active:!r.is_active}).eq('id',r.id);if(error)notify(error.message);else{notify('وضعیت همکار ذخیره شد.');await onRefresh()}};
 return <><PageHeading eyebrow="تیم روی‌داد" title="کارکنان" description="اطلاعات ثبت‌شده همکاران." action={<Button icon="plus" onClick={onCreate}>افزودن همکار</Button>}/><div className="employee-summary"><MetricCard label="اعضای تیم" value={`${rows.length} نفر`} change="ثبت‌شده" icon="users" data="M0 28 C12 22 19 24 32 14 S51 19 64 11 76 13 90 4"/><MetricCard label="فعال" value={`${rows.filter(x=>x.is_active).length} نفر`} change="همکار فعال" icon="clock" tone="green" data="M0 26 C13 22 22 12 34 18 S53 10 64 12 78 6 90 3"/><MetricCard label="غیرفعال" value={`${rows.filter(x=>!x.is_active).length} نفر`} change="غیرفعال" icon="file" tone="orange" data="M0 8 C12 14 22 23 33 17 S52 14 62 20 77 15 90 9"/></div><section className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>نام</th><th>سمت</th><th>تلفن</th><th>حقوق</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.full_name}</td><td>{r.job_title||'—'}</td><td>{r.phone||'—'}</td><td>{formatMoney(Number(r.salary))}</td><td><Status state={r.is_active?'فعال':'غیرفعال'}/></td><td><button className="row-action" onClick={()=>void toggle(r)}>{r.is_active?'غیرفعال‌کردن':'فعال‌کردن'}</button></td></tr>)}</tbody></table></div></section></>
}
function Attendance({notify,rows,onRefresh}:{notify:(m:string)=>void;rows:any[];onRefresh:()=>Promise<void>}) {
 const [employeeId,setEmployeeId]=useState(''),[staff,setStaff]=useState<any[]>([]);
 useEffect(()=>{supabase.from('employees').select('id,full_name').eq('is_active',true).order('full_name').then(({data})=>setStaff(data||[]))},[]);
 const checkIn=async()=>{if(!employeeId){notify('همکار را انتخاب کنید.');return}const {error}=await supabase.from('attendance').insert({employee_id:employeeId,check_in:new Date().toISOString()});if(error)notify(error.message);else{notify('ورود ثبت شد.');await onRefresh()}};
 const checkOut=async(row:any)=>{const {error}=await supabase.from('attendance').update({check_out:new Date().toISOString()}).eq('id',row.id);if(error)notify(error.message);else{notify('خروج ثبت شد.');await onRefresh()}};
 return <><PageHeading eyebrow="تیم روی‌داد" title="حضور و غیاب" description="ثبت ورود و خروج و مشاهده سوابق."/><div className="attendance-banner"><span className="attendance-date">{new Date().toLocaleDateString('fa-IR')}</span><select value={employeeId} onChange={e=>setEmployeeId(e.target.value)}><option value="">انتخاب همکار</option>{staff.map(s=><option key={s.id} value={s.id}>{s.full_name}</option>)}</select><Button onClick={()=>void checkIn()}>ثبت ورود</Button></div><section className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>همکار</th><th>تاریخ</th><th>ورود</th><th>خروج</th><th>عملیات</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.employees?.full_name||'—'}</td><td>{new Date(r.work_date).toLocaleDateString('fa-IR')}</td><td>{r.check_in?new Date(r.check_in).toLocaleTimeString('fa-IR'):'—'}</td><td>{r.check_out?new Date(r.check_out).toLocaleTimeString('fa-IR'):'—'}</td><td>{r.check_in&&!r.check_out?<button className="row-action" onClick={()=>void checkOut(r)}>ثبت خروج</button>:'—'}</td></tr>)}</tbody></table></div></section></>
}
function Payroll({rows,employees,notify,onRefresh}:{rows:any[];employees:any[];notify:(m:string)=>void;onRefresh:()=>Promise<void>}) {
 const [employeeId,setEmployeeId]=useState(''),[base,setBase]=useState(''),[period,setPeriod]=useState(new Date().toISOString().slice(0,10));
 const total=rows.reduce((s,r)=>s+Number(r.base_amount)+Number(r.bonus)-Number(r.deductions),0);
 const add=async(e:FormEvent)=>{e.preventDefault();const {error}=await supabase.from('payroll').insert({employee_id:employeeId,pay_period:period,base_amount:Number(base),bonus:0,deductions:0,paid_amount:0});if(error)notify('ثبت حقوق ناموفق: '+error.message);else{notify('حقوق ثبت شد.');setBase('');await onRefresh()}};
 const pay=async(r:any)=>{const amount=Number(r.base_amount)+Number(r.bonus)-Number(r.deductions);const {error}=await supabase.from('payroll').update({paid_amount:amount,paid_at:new Date().toISOString()}).eq('id',r.id);if(error)notify(error.message);else{notify('پرداخت حقوق ثبت شد.');await onRefresh()}};
 return <><PageHeading eyebrow="امور مالی" title="حقوق و دستمزد" description="حقوق کارکنان را ثبت و پرداخت‌ها را پیگیری کن."/><form className="panel" style={{padding:16,display:'flex',gap:10,flexWrap:'wrap'}} onSubmit={add}><select required value={employeeId} onChange={e=>setEmployeeId(e.target.value)}><option value="">انتخاب همکار</option>{employees.map(p=><option key={p.id} value={p.id}>{p.full_name}</option>)}</select><input required type="date" value={period} onChange={e=>setPeriod(e.target.value)}/><input required type="number" min="0" value={base} onChange={e=>setBase(e.target.value)} placeholder="حقوق پایه به تومان"/><Button type="submit">ثبت حقوق</Button></form><div className="payroll-hero panel"><span className="payroll-icon"><Icon name="money"/></span><div><small>مجموع حقوق ثبت‌شده</small><strong>{formatMoney(total)}</strong></div></div><section className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>همکار</th><th>دوره</th><th>حقوق پایه</th><th>پاداش</th><th>کسورات</th><th>پرداختی</th><th>وضعیت</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><td>{r.employees?.full_name||'—'}</td><td>{new Date(r.pay_period).toLocaleDateString('fa-IR')}</td><td>{formatMoney(Number(r.base_amount))}</td><td>{formatMoney(Number(r.bonus))}</td><td>{formatMoney(Number(r.deductions))}</td><td>{formatMoney(Number(r.paid_amount))}</td><td>{Number(r.paid_amount)>0?'پرداخت شده':<button className="row-action" onClick={()=>void pay(r)}>ثبت پرداخت</button>}</td></tr>)}</tbody></table></div></section></>
}
function Users({rows,currentUserId,notify,onRefresh}:{rows:any[];currentUserId:string;notify:(m:string)=>void;onRefresh:()=>Promise<void>}) {
 const labels:Record<string,string>={admin:'مدیر کافه',waiter:'میزبان',kitchen:'آشپزخانه',customer:'مشتری'};
 const change=async(user:any,role:string)=>{if(user.id===currentUserId){notify('برای جلوگیری از قفل‌شدن حساب، نقش مدیر فعلی را تغییر نمی‌دهیم.');return}const {error}=await supabase.from('profiles').update({role}).eq('id',user.id);if(error)notify('تغییر نقش ناموفق: '+error.message);else{notify('نقش کاربر ذخیره شد.');await onRefresh()}};
 return <><PageHeading eyebrow="امنیت سامانه" title="کاربران و دسترسی" description="نقش حساب‌های ثبت‌نام‌شده را مدیریت کن."/><section className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>نام</th><th>تلفن</th><th>نقش فعلی</th><th>تغییر نقش</th></tr></thead><tbody>{rows.map(u=><tr key={u.id}><td>{u.full_name||'—'}</td><td>{u.phone||'—'}</td><td>{labels[u.role]||u.role}</td><td><select disabled={u.id===currentUserId} value={u.role} onChange={e=>void change(u,e.target.value)}>{Object.entries(labels).map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></td></tr>)}</tbody></table></div>{!rows.length&&<p style={{padding:18}}>هنوز حسابی ثبت‌نام نکرده است.</p>}</section></>
}
function Settings({notify}:{notify:(m:string)=>void}) {
 const [form,setForm]=useState({cafe_name:'کافه روی‌داد',phone:'',address:'',opening_hours:''}),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false);
 useEffect(()=>{supabase.from('cafe_settings').select('*').eq('id',1).maybeSingle().then(({data,error})=>{if(data)setForm({cafe_name:data.cafe_name||'',phone:data.phone||'',address:data.address||'',opening_hours:data.opening_hours||''});if(error)notify('دریافت تنظیمات: '+error.message);setLoading(false)})},[]);
 const save=async(e:FormEvent)=>{e.preventDefault();setSaving(true);const {error}=await supabase.from('cafe_settings').upsert({id:1,...form,updated_at:new Date().toISOString()});setSaving(false);notify(error?'ذخیره ناموفق: '+error.message:'تنظیمات کافه ذخیره شد.')};
 const change=(key:keyof typeof form,value:string)=>setForm(v=>({...v,[key]:value}));
 return <><PageHeading eyebrow="مدیریت کافه" title="تنظیمات" description="اطلاعات پایه کافه را ذخیره کن."/><section className="panel settings-panel"><form onSubmit={save}><div className="settings-title"><h2>اطلاعات کافه</h2><p>این اطلاعات در سامانه نگهداری می‌شوند.</p></div><div className="settings-form"><label>نام کافه<input required value={form.cafe_name} onChange={e=>change('cafe_name',e.target.value)}/></label><label>شماره تماس<input value={form.phone} onChange={e=>change('phone',e.target.value)}/></label><label>نشانی<textarea value={form.address} onChange={e=>change('address',e.target.value)}/></label><label>ساعت کاری<input value={form.opening_hours} onChange={e=>change('opening_hours',e.target.value)}/></label></div><div className="settings-footer"><small>{loading?'در حال دریافت…':'اطلاعات در پایگاه داده ذخیره می‌شود.'}</small><Button type="submit">{saving?'در حال ذخیره…':'ذخیره تغییرات'}</Button></div></form></section></>
}
function CustomerOrders({rows}:{rows:any[]}) {
 const mine=rows;
 const labels:Record<string,string>={pending:'ثبت شده',preparing:'در حال آماده‌سازی',ready:'آماده تحویل',completed:'تکمیل شده',cancelled:'لغو شده'};
 return <><PageHeading eyebrow="روی‌داد برای شما" title="سفارش‌های من" description="وضعیت سفارش‌های ثبت‌شده."/><section className="panel table-panel"><div className="table-scroll"><table><thead><tr><th>شماره</th><th>اقلام</th><th>مبلغ</th><th>وضعیت</th><th>تاریخ</th></tr></thead><tbody>{mine.map(o=><tr key={o.id}><td>#{o.order_number}</td><td>{(o.order_items||[]).map((i:any)=>i.product_name+' × '+i.quantity).join('، ')}</td><td>{formatMoney(Number(o.total))}</td><td><Status state={labels[o.status]||o.status}/></td><td>{new Date(o.created_at).toLocaleDateString('fa-IR')}</td></tr>)}</tbody></table></div>{!mine.length&&<p style={{padding:20}}>هنوز سفارشی ثبت نکرده‌اید. از منوی کافه انتخاب کنید.</p>}</section></>
}
function CreateModal({kind,close,submit,products,categories,tables}:{kind:Exclude<ModalKind,null>;close:()=>void;submit:(values:Record<string,string>)=>void;products:any[];categories:any[];tables:any[]}) {
 const configs:Record<Exclude<ModalKind,null>,{title:string;fields:{name:string;label:string;type?:string;optional?:boolean}[]}> = {
  product:{title:'افزودن محصول',fields:[{name:'name',label:'نام محصول'},{name:'price',label:'قیمت به تومان',type:'number'},{name:'description',label:'توضیحات',optional:true}]},
  category:{title:'افزودن دسته‌بندی',fields:[{name:'name',label:'نام دسته‌بندی'},{name:'description',label:'توضیحات',optional:true}]},
  order:{title:'ثبت سفارش جدید',fields:[{name:'quantity',label:'تعداد',type:'number'}]},
  expense:{title:'ثبت هزینه',fields:[{name:'name',label:'عنوان هزینه'},{name:'amount',label:'مبلغ به تومان',type:'number'},{name:'category',label:'دسته‌بندی',optional:true},{name:'note',label:'توضیحات',optional:true}]},
  employee:{title:'افزودن همکار',fields:[{name:'name',label:'نام و نام خانوادگی'},{name:'job_title',label:'سمت'},{name:'phone',label:'شماره تماس',optional:true},{name:'salary',label:'حقوق پایه',type:'number',optional:true}]}
 };
 const config=configs[kind],[values,setValues]=useState<Record<string,string>>({quantity:'1'});
 const selectField=(name:string,label:string,options:{id:string;name:string}[],optional=false)=><label key={name}>{label}<select required={!optional} value={values[name]||''} onChange={e=>setValues(v=>({...v,[name]:e.target.value}))}><option value="">انتخاب کنید</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
 return <div className="modal-backdrop" role="presentation" onClick={close}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={e=>e.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">روی‌داد</span><h2 id="modal-title">{config.title}</h2></div><button className="icon-button" aria-label="بستن" onClick={close}><Icon name="close"/></button></div><form onSubmit={e=>{e.preventDefault();submit(values)}}>
 {kind==='order'&&<>{selectField('product_id','محصول',products.filter(p=>p.is_available).map(p=>({id:p.id,name:p.name+' · '+formatMoney(Number(p.price))})))}{selectField('table_id','میز (اختیاری)',tables.filter(t=>t.status==='available').map(t=>({id:t.id,name:'میز '+t.table_number})),true)}</>}
 {kind==='product'&&selectField('category_id','دسته‌بندی (اختیاری)',categories.filter(x=>x.is_active).map(x=>({id:x.id,name:x.name})),true)}
 {config.fields.map((f,i)=><label key={f.name}>{f.label}<input autoFocus={i===0&&kind!=='order'} required={!f.optional} type={f.type||'text'} min={f.type==='number'?'0':undefined} value={values[f.name]||''} onChange={e=>setValues(v=>({...v,[f.name]:e.target.value}))} placeholder={f.label}/></label>)}
 <div className="modal-actions"><Button variant="secondary" onClick={close}>انصراف</Button><Button type="submit">ذخیره اطلاعات</Button></div></form></section></div>
}
export default App
