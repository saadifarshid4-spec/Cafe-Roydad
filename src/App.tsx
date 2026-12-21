import { useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import AuthScreen from './AuthScreen'
import Icon from './Icon'
import {
  employees,
  expenses,
  formatMoney,
  inventory,
  navigation,
  orders,
  pageTitles,
  products,
  roleLabels,
  tables,
} from './data'
import type { PageId, Role } from './types'

type ModalKind = 'product' | 'category' | 'order' | 'expense' | 'employee' | null

const roleAvatars: Record<Role, string> = {
  admin: 'م‌ک',
  waiter: 'پ‌ن',
  kitchen: 'آ‌ک',
  customer: 'س‌م',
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
  const [dbData, setDbData] = useState({ products: [] as any[], categories: [] as any[], tables: [] as any[], orders: [] as any[], expenses: [] as any[], inventory: [] as any[], employees: [] as any[], attendance: [] as any[], payroll: [] as any[] })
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
      ['orders', supabase.from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(100)],
      ['expenses', role === 'admin' ? supabase.from('expenses').select('*').order('expense_date', { ascending: false }) : Promise.resolve({ data: [], error: null })],
      ['inventory', role === 'customer' ? Promise.resolve({ data: [], error: null }) : supabase.from('inventory_items').select('*').order('name')],
      ['employees', role === 'admin' ? supabase.from('employees').select('*').order('full_name') : Promise.resolve({ data: [], error: null })],
      ['attendance', role === 'admin' ? supabase.from('attendance').select('*, employees(full_name, job_title)').order('work_date', { ascending: false }).limit(100) : Promise.resolve({ data: [], error: null })],
      ['payroll', role === 'admin' ? supabase.from('payroll').select('*, employees(full_name)').order('pay_period', { ascending: false }) : Promise.resolve({ data: [], error: null })],
    ] as const
    const values = await Promise.all(tablesToLoad.map(async ([key, request]) => {
      const result = await request
      if (result.error) { console.error('Load ' + key, result.error); return [key, []] as const }
      return [key, result.data ?? []] as const
    }))
    setDbData(Object.fromEntries(values) as typeof dbData)
    setDataLoading(false)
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
    let result: { error: { message: string } | null }
    if (modal === 'product') {
      result = await supabase.from('products').insert({ name: values.name, price: Number(values.price), description: values.description || null, is_available: true })
    } else if (modal === 'category') {
      result = await supabase.from('categories').insert({ name: values.name, description: values.description || null })
    } else if (modal === 'expense') {
      result = await supabase.from('expenses').insert({ title: values.name, category: values.category || 'سایر', amount: Number(values.amount), note: values.note || null, created_by: session.user.id })
    } else if (modal === 'employee') {
      result = await supabase.from('employees').insert({ full_name: values.name, job_title: values.job_title || 'همکار', phone: values.phone || null, salary: Number(values.salary || 0), is_active: true })
    } else {
      notify('برای ثبت سفارش، ابتدا محصول را از منو انتخاب کنید.')
      setModal(null)
      return
    }
    if (result.error) { notifyError('ثبت اطلاعات انجام نشد: ' + result.error.message); return }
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
          {page === 'dashboard' && <Dashboard role={role} setPage={setPage} period={selectedPeriod} setPeriod={setSelectedPeriod} notify={notify} />}
          {page === 'products' && <Products query={query} onCreate={openCreate} notify={notify} rows={dbData.products} categories={dbData.categories} onRefresh={refreshData} customerMode={false} />}
          {page === 'categories' && <Categories onCreate={openCreate} notify={notify} rows={dbData.categories} products={dbData.products} onRefresh={refreshData} />}
          {page === 'tables' && <Tables onCreate={openCreate} notify={notify} rows={dbData.tables} />}
          {page === 'orders' && <Orders query={query} setQuery={setQuery} onCreate={openCreate} notify={notify} rows={dbData.orders} onRefresh={refreshData} />}
          {page === 'invoices' && <Invoices query={query} setQuery={setQuery} notify={notify} rows={dbData.orders} />}
          {page === 'inventory' && <Inventory notify={notify} rows={dbData.inventory} onRefresh={refreshData} />}
          {page === 'expenses' && <Expenses onCreate={openCreate} notify={notify} rows={dbData.expenses} />}
          {page === 'reports' && <Reports period={selectedPeriod} setPeriod={setSelectedPeriod} notify={notify} />}
          {page === 'employees' && <Employees onCreate={openCreate} notify={notify} rows={dbData.employees} />}
          {page === 'attendance' && <Attendance notify={notify} rows={dbData.attendance} onRefresh={refreshData} />}
          {page === 'payroll' && <Payroll notify={notify} rows={dbData.payroll} />}
          {page === 'settings' && <Settings notify={notify} />}
          {page === 'menu' && <Products query={query} onCreate={openCreate} notify={notify} rows={dbData.products} categories={dbData.categories} onRefresh={refreshData} customerMode />}
          {page === 'my-orders' && <CustomerOrders notify={notify} rows={dbData.orders} />}
        </div>
        <footer className="page-footer"><span>روی‌داد، حال خوب هر روز</span><span>نسخه آنلاین</span></footer>
      </main>
      {modal && <CreateModal kind={modal} close={() => setModal(null)} submit={handleCreate} />}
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

function SectionTitle({ title, link, onClick }: { title: string; link?: string; onClick?: () => void }) {
  return <div className="section-title"><h2>{title}</h2>{link && <button onClick={onClick}>{link}<span>←</span></button>}</div>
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

function Dashboard({ role, setPage, period, setPeriod, notify }: { role: Role; setPage: (page: PageId) => void; period: string; setPeriod: (period: string) => void; notify: (message: string) => void }) {
  if (role === 'customer') return <Products query="" onCreate={() => notify('برای ثبت سفارش، لطفاً با میزبان کافه صحبت کنید.')} notify={notify} customerMode />

  const isKitchen = role === 'kitchen'
  const isWaiter = role === 'waiter'
  const greeting = isKitchen ? 'وقتشه که خوشمزه بسازیم!' : isWaiter ? 'سلام پارسا، روزت بخیر!' : 'صبح بخیر، مریم جان!'

  if (isKitchen) {
    return (
      <>
        <PageHeading eyebrow="شنبه، ۲۴ آذر" title={greeting} description="این سفارش‌ها منتظر آماده‌سازی هستند." action={<Button variant="secondary" icon="clock" onClick={() => notify('به‌روزرسانی صف سفارش‌ها')}>صف زنده</Button>} />
        <div className="kitchen-stats"><MetricCard label="در صف آماده‌سازی" value="۴ سفارش" change="۲ مورد جدید" icon="receipt" data="M0 29 C15 24 18 27 31 16 S53 18 65 9 78 12 90 4" /><MetricCard label="آماده تحویل" value="۲ سفارش" change="در ۵ دقیقه اخیر" icon="coffee" tone="green" data="M0 24 C12 26 21 9 34 15 S52 27 62 12 78 11 90 4" /><MetricCard label="میانگین زمان" value="۸ دقیقه" change="۲ دقیقه کمتر" icon="clock" tone="orange" data="M0 6 C17 11 16 24 34 16 S54 15 65 26 80 13 90 8" /></div>
        <div className="section-title-row"><SectionTitle title="سفارش‌های در انتظار" link="نمایش همه" onClick={() => setPage('orders')} /><span className="live-dot">به‌روزرسانی لحظه‌ای</span></div>
        <div className="kitchen-orders">{orders.slice(0, 3).map((order, index) => <KitchenOrder key={order.id} order={order} index={index} notify={notify} />)}</div>
      </>
    )
  }

  return (
    <>
      <PageHeading eyebrow="جمعه، ۲۷ آذر ۱۴۰۵" title={greeting} description={isWaiter ? 'این میزها و سفارش‌های امروز شماست.' : 'آماده‌ایم تا یک روز خوشمزه بسازیم.'} action={<div className="period-picker"><button className="period-current" onClick={() => setPeriod(period === 'امروز' ? 'این هفته' : 'امروز')}>{period}<span>⌄</span></button><button className="button button-primary" onClick={() => notify('گزارش امروز آماده دریافت است.')}><Icon name="download" size={17} />دریافت گزارش</button></div>} />
      {isWaiter ? (
        <div className="waiter-overview">
          <MetricCard label="میزهای فعال" value="۳ میز" change="همین حالا" icon="table" data="M0 25 C13 19 21 21 33 12 S53 16 65 9 80 12 90 4" />
          <MetricCard label="سفارش‌های من" value="۵ سفارش" change="۲ آماده تحویل" icon="receipt" tone="orange" data="M0 26 C10 28 20 9 34 17 S54 9 67 18 77 9 90 4" />
          <MetricCard label="فروش امروز" value="۲٫۴ م" change="۱۲٪" icon="money" tone="green" data="M0 29 C15 20 19 25 31 17 S52 21 63 12 77 11 90 3" />
        </div>
      ) : (
        <div className="metrics-grid">
          <MetricCard label="فروش امروز" value="۱۲,۸۵۰,۰۰۰" change="۱۸٫۲٪" icon="wallet" data="M0 29 C14 24 20 27 32 18 S48 23 58 13 73 14 90 3" />
          <MetricCard label="سفارش‌های امروز" value="۸۶ سفارش" change="۱۲٫۵٪" icon="receipt" tone="orange" data="M0 25 C12 28 21 14 33 18 S51 9 62 14 78 9 90 4" />
          <MetricCard label="میانگین فاکتور" value="۲۴۵,۰۰۰" change="۸٫۴٪" icon="chart" tone="green" data="M0 28 C12 18 19 25 32 14 S52 20 62 8 77 13 90 3" />
          <MetricCard label="مشتری‌های امروز" value="۵۲ نفر" change="۲۲٫۱٪" icon="users" tone="blue" data="M0 28 C13 26 20 18 33 22 S50 8 63 13 77 8 90 4" />
        </div>
      )}
      <div className="dashboard-main-grid">
        <section className="panel sales-panel">
          <div className="panel-heading"><div><h2>گزارش فروش</h2><p>روند فروش کافه در طول هفته</p></div><button className="select-button" onClick={() => setPeriod(period === 'این هفته' ? 'این ماه' : 'این هفته')}>{period}<span>⌄</span></button></div>
          <div className="chart-legend"><span><i className="legend-dot legend-current" />این هفته</span><span><i className="legend-dot legend-previous" />هفته گذشته</span><strong>۱۲,۸۵۰,۰۰۰ <small>تومان</small></strong></div>
          <SalesChart />
        </section>
        <section className="panel popular-panel">
          <div className="panel-heading"><div><h2>محصولات پرفروش</h2><p>محبوب‌ترین انتخاب مشتری‌ها</p></div><button className="more-button" onClick={() => setPage('products')} aria-label="محصولات"><Icon name="dots" /></button></div>
          <div className="popular-list">
            {[['☕', 'لاته کارامل', 'قهوه گرم', '۴۸ فروش'], ['🥐', 'کروسان کره‌ای', 'صبحانه', '۳۶ فروش'], ['🍰', 'چیزکیک نیویورکی', 'کیک و دسر', '۲۹ فروش'], ['🧋', 'آیس آمریکانو', 'قهوه سرد', '۲۴ فروش']].map(([emoji, name, category, count], i) => <div className="popular-item" key={name}><span className={`product-emoji emoji-${i}`}>{emoji}</span><span className="popular-copy"><strong>{name}</strong><small>{category}</small></span><b>{count}</b></div>)}
          </div>
        </section>
      </div>
      <section className="panel recent-orders">
        <div className="panel-heading"><div><h2>{isWaiter ? 'آخرین سفارش‌های من' : 'آخرین سفارش‌ها'}</h2><p>سفارش‌های ثبت‌شده امروز در کافه</p></div><Button variant="secondary" onClick={() => setPage('orders')}>همه سفارش‌ها <span>←</span></Button></div>
        <OrderTable rows={orders.slice(0, 3)} notify={notify} />
      </section>
      <div className="bottom-grid">
        <section className="panel shift-card">
          <div className="shift-heading"><span className="shift-icon"><Icon name="clock" /></span><div><h2>شیفت امروز</h2><p>شیفت صبح · ۸:۰۰ تا ۱۶:۰۰</p></div><span className="state state-good">فعال</span></div>
          <div className="shift-progress"><div><span>زمان سپری‌شده</span><b>۴ ساعت و ۲۰ دقیقه</b></div><div className="progress-track"><span style={{ width: '54%' }} /></div><small>۵۴٪ از شیفت شما</small></div>
        </section>
        <section className="panel low-stock-card">
          <div className="panel-heading"><div><h2>نیاز به توجه</h2><p>مواردی که نیاز به پیگیری دارند</p></div><span className="alert-count">۲</span></div>
          <div className="alert-line"><span className="alert-icon">!</span><div><strong>شیر پرچرب رو به اتمام</strong><small>موجودی: ۴ لیتر · حداقل: ۵ لیتر</small></div><button onClick={() => setPage('inventory')}>بررسی</button></div>
          <div className="alert-line"><span className="alert-icon alert-muted">!</span><div><strong>۲ فاکتور پرداخت‌نشده</strong><small>جمع مبلغ: ۳,۴۰۰,۰۰۰ تومان</small></div><button onClick={() => setPage('invoices')}>بررسی</button></div>
        </section>
      </div>
    </>
  )
}

function SalesChart() {
  return (
    <div className="sales-chart">
      <div className="chart-y-labels"><span>۱۵ م</span><span>۱۰ م</span><span>۵ م</span><span>۰</span></div>
      <div className="chart-plot">
        <div className="chart-grid"><i /><i /><i /><i /></div>
        <svg viewBox="0 0 650 210" preserveAspectRatio="none" role="img" aria-label="نمودار فروش هفتگی">
          <defs><linearGradient id="salesFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#9b6946" stopOpacity=".22" /><stop offset="1" stopColor="#9b6946" stopOpacity="0" /></linearGradient></defs>
          <path d="M5 156 C35 142 44 131 92 141 S143 119 188 130 236 99 280 108 334 120 375 94 426 92 466 77 514 97 551 60 601 66 645 34 L645 205 L5 205Z" fill="url(#salesFill)" />
          <path d="M5 156 C35 142 44 131 92 141 S143 119 188 130 236 99 280 108 334 120 375 94 426 92 466 77 514 97 551 60 601 66 645 34" fill="none" stroke="#9b6946" strokeWidth="3" vectorEffect="non-scaling-stroke" />
          <path d="M5 171 C41 166 53 153 94 162 S151 146 193 154 243 133 281 146 336 133 377 141 424 125 468 137 516 117 554 125 602 113 645 102" fill="none" stroke="#c9c4bd" strokeWidth="2" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="chart-x-labels"><span>شنبه</span><span>یکشنبه</span><span>دوشنبه</span><span>سه‌شنبه</span><span>چهارشنبه</span><span>پنجشنبه</span><span>جمعه</span></div>
      </div>
    </div>
  )
}

function KitchenOrder({ order, index, notify }: { order: (typeof orders)[number]; index: number; notify: (message: string) => void }) {
  return <article className="kitchen-order"><div className="kitchen-order-top"><span className="order-id">{order.id}</span><span className={`kitchen-time ${index === 0 ? 'time-warning' : ''}`}>◷ {index === 0 ? '۱۲' : '۸'} دقیقه پیش</span></div><h3>{order.items}</h3><div className="kitchen-details"><span><Icon name="table" size={15} />{order.table}</span><span><Icon name="clock" size={15} />سفارش {order.time}</span></div><div className="kitchen-order-bottom"><span>{order.customer}</span><Button onClick={() => notify('وضعیت سفارش به‌روزرسانی شد')}>{index === 0 ? 'شروع آماده‌سازی' : 'آماده تحویل'}</Button></div></article>
}

function SearchToolbar({ placeholder = 'جستجو...', count, query, setQuery, notify }: { placeholder?: string; count?: string; query: string; setQuery: (value: string) => void; notify: (message: string) => void }) {
  return <div className="toolbar"><div className="table-search"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={placeholder} /><kbd>⌕</kbd></div><button className="filter-button" onClick={() => notify('فیلترهای نمایشی در نسخه بعدی اضافه می‌شوند.')}><Icon name="layers" size={16} />فیلترها</button>{count && <span className="toolbar-count">{count}</span>}</div>
}

function Products({ query, onCreate, notify, customerMode = false }: { query: string; onCreate: () => void; notify: (message: string) => void; customerMode?: boolean }) {
  const [category, setCategory] = useState('همه')
  const filtered = useMemo(() => products.filter((product) => (category === 'همه' || product.category === category) && product.name.toLowerCase().includes(query.toLowerCase())), [category, query])
  const categories = ['همه', 'قهوه گرم', 'قهوه سرد', 'کیک و دسر', 'صبحانه']
  return (
    <>
      <PageHeading eyebrow={customerMode ? 'با عشق آماده شده' : 'مدیریت منو'} title={customerMode ? 'یه چیزی خوشمزه انتخاب کن' : 'محصولات کافه'} description={customerMode ? 'طعم‌های تازه روی‌داد، درست همین‌جا منتظر تو هستند.' : 'منوی کافه را مدیریت کن و محصولات تازه اضافه کن.'} action={!customerMode ? <Button icon="plus" onClick={onCreate}>افزودن محصول</Button> : undefined} />
      <div className="catalog-tools"><div className="category-pills">{categories.map((name) => <button key={name} className={category === name ? 'pill-active' : ''} onClick={() => setCategory(name)}>{name}</button>)}</div><span>{filtered.length} محصول</span></div>
      <div className={`product-grid ${customerMode ? 'customer-product-grid' : ''}`}>{filtered.map((product, index) => <article className="product-card" key={product.name}>
        <div className={`product-art product-art-${index % 6}`}><span className="product-large-emoji">{['☕', '🧊', '☕', '🍰', '🍵', '🥐'][index % 6]}</span>{product.tag && <span className={`product-tag ${product.tag === 'موجودی کم' ? 'tag-warning' : ''}`}>{product.tag}</span>}<button className="product-more" aria-label="گزینه‌های محصول" onClick={() => notify(`گزینه‌های ${product.name}`)}><Icon name="dots" size={17} /></button></div>
        <div className="product-info"><span className="product-category">{product.category}</span><h3>{product.name}</h3><div className="product-card-bottom"><strong>{formatMoney(product.price)}</strong>{customerMode ? <button className="add-cart" onClick={() => notify('برای ثبت سفارش، لطفاً با میزبان کافه صحبت کنید.')}><Icon name="plus" size={17} /></button> : <small>{product.stock} عدد موجود</small>}</div></div>
      </article>)}</div>
    </>
  )
}

function Categories({ onCreate, notify }: { onCreate: () => void; notify: (message: string) => void }) {
  const rows = [
    { emoji: '☕', name: 'قهوه گرم', products: ۸, color: 'category-coffee' },
    { emoji: '🧊', name: 'قهوه سرد', products: ۶, color: 'category-ice' },
    { emoji: '🍰', name: 'کیک و دسر', products: ۹, color: 'category-cake' },
    { emoji: '🥐', name: 'صبحانه', products: ۵, color: 'category-breakfast' },
    { emoji: '🍵', name: 'نوشیدنی', products: ۷, color: 'category-tea' },
  ]
  return <><PageHeading eyebrow="مدیریت منو" title="دسته‌بندی‌ها" description="دسته‌بندی محصولات را مرتب و به‌روز نگه دار." action={<Button icon="plus" onClick={onCreate}>دسته‌بندی جدید</Button>} /><div className="category-grid">{rows.map((row) => <article className="category-card" key={row.name}><div className={`category-art ${row.color}`}><span>{row.emoji}</span><button className="product-more" onClick={() => notify(`گزینه‌های ${row.name}`)}><Icon name="dots" size={18} /></button></div><div className="category-details"><div><h3>{row.name}</h3><span>{row.products} محصول</span></div><button className="icon-button" aria-label="ویرایش دسته‌بندی" onClick={() => notify(`ویرایش ${row.name}`)}>✎</button></div></article>)}</div></>
}

function Tables({ onCreate, notify }: { onCreate: () => void; notify: (message: string) => void }) {
  return <><PageHeading eyebrow="فضای کافه" title="مدیریت میزها" description="وضعیت لحظه‌ای میزهای سالن را ببین و مدیریت کن." action={<Button icon="plus" onClick={onCreate}>ثبت سفارش</Button>} /><div className="table-summary"><div><span className="table-status-dot free-dot" />آزاد <strong>۵</strong></div><div><span className="table-status-dot busy-dot" />مشغول <strong>۲</strong></div><div><span className="table-status-dot reserved-dot" />رزرو <strong>۱</strong></div><Button variant="secondary" icon="table" onClick={() => notify('چیدمان سالن کافه')}>نمای سالن</Button></div><div className="tables-grid">{tables.map((table) => <button key={table.number} className={`table-card table-${table.state === 'آزاد' ? 'free' : table.state === 'مشغول' ? 'busy' : 'reserved'}`} onClick={() => notify(`میز ${table.number} · ${table.state} · ${table.seats} نفره`)}><div className="table-card-top"><span className="table-status-dot" /><span>میز {table.number}</span><Icon name="dots" size={17} /></div><span className="table-illustration"><Icon name="table" size={30} /></span><div className="table-card-bottom"><strong>{table.state}</strong><small>{table.seats} نفره</small></div>{table.state === 'مشغول' && <small className="table-order">سفارش فعال · ۱۲:۲۵</small>}</button>)}</div></>
}

function Orders({ query, setQuery, onCreate, notify }: { query: string; setQuery: (value: string) => void; onCreate: () => void; notify: (message: string) => void }) {
  const rows = orders.filter((order) => `${order.id} ${order.customer} ${order.table}`.toLowerCase().includes(query.toLowerCase()))
  return <><PageHeading eyebrow="عملیات کافه" title="سفارش‌ها" description="سفارش‌های روز را ببین و وضعیت آن‌ها را به‌روز کن." action={<Button icon="plus" onClick={onCreate}>سفارش جدید</Button>} /><div className="filter-tabs"><button className="tab-active">همه سفارش‌ها <b>۱۲</b></button><button onClick={() => notify('فیلتر: در حال آماده‌سازی')}>در حال آماده‌سازی <b>۴</b></button><button onClick={() => notify('فیلتر: آماده تحویل')}>آماده تحویل <b>۲</b></button><button onClick={() => notify('فیلتر: تکمیل شده')}>تکمیل شده</button></div><section className="panel table-panel"><SearchToolbar placeholder="جستجوی شماره سفارش، مشتری..." count={`${rows.length} سفارش`} query={query} setQuery={setQuery} notify={notify} /><OrderTable rows={rows} notify={notify} /></section></>
}

function OrderTable({ rows, notify }: { rows: typeof orders; notify: (message: string) => void }) {
  return <div className="table-scroll"><table><thead><tr><th>شماره سفارش</th><th>مشتری</th><th>اقلام</th><th>میز</th><th>زمان</th><th>مبلغ کل</th><th>وضعیت</th><th /></tr></thead><tbody>{rows.map((order) => <tr key={order.id}><td><strong className="order-id">{order.id}</strong></td><td>{order.customer}</td><td className="items-cell">{order.items}</td><td>{order.table}</td><td>{order.time}</td><td className="amount-cell">{formatMoney(order.amount)}</td><td><Status state={order.status} /></td><td><button className="row-action" aria-label={`گزینه‌های ${order.id}`} onClick={() => notify(`جزئیات ${order.id}`)}><Icon name="dots" size={18} /></button></td></tr>)}</tbody></table></div>
}

function Status({ state }: { state: string }) {
  const tone = state === 'تکمیل شده' || state === 'حاضر' || state === 'پرداخت شده' ? 'success' : state === 'آماده تحویل' ? 'info' : state === 'در حال آماده‌سازی' || state === 'در انتظار' ? 'warning' : 'neutral'
  return <span className={`status status-${tone}`}><i />{state}</span>
}

function Invoices({ query, setQuery, notify }: { query: string; setQuery: (value: string) => void; notify: (message: string) => void }) {
  const invoices = orders.filter((order) => `${order.id} ${order.customer}`.toLowerCase().includes(query.toLowerCase()))
  return <><PageHeading eyebrow="امور مالی" title="فاکتورها" description="فاکتورها و وضعیت پرداخت‌های کافه را مدیریت کن." action={<Button variant="secondary" icon="download" onClick={() => notify('گزارش فاکتورها آماده دریافت است.')}>خروجی فاکتورها</Button>} /><div className="invoice-summary"><MetricCard label="فروش این ماه" value="۱۸۶,۴۵۰,۰۰۰" change="۱۴٫۲٪" icon="wallet" data="M0 27 C15 20 22 22 35 15 S55 20 66 10 77 11 90 3" /><MetricCard label="پرداخت‌شده" value="۱۷۹,۲۵۰,۰۰۰" change="۹۶٪ از کل" icon="money" tone="green" data="M0 28 C12 23 20 24 32 14 S50 19 61 10 76 9 90 4" /><MetricCard label="در انتظار پرداخت" value="۷,۲۰۰,۰۰۰" change="۲ فاکتور" icon="clock" tone="orange" data="M0 8 C12 12 19 23 32 18 S51 11 63 20 77 15 90 9" /></div><section className="panel table-panel"><div className="panel-heading panel-heading-inner"><div><h2>همه فاکتورها</h2><p>فاکتورهای صادرشده در بازه اخیر</p></div><SearchToolbar placeholder="جستجو در فاکتورها..." count={`${invoices.length} فاکتور`} query={query} setQuery={setQuery} notify={notify} /></div><div className="table-scroll"><table><thead><tr><th>شماره فاکتور</th><th>مشتری</th><th>تاریخ</th><th>مبلغ</th><th>روش پرداخت</th><th>وضعیت</th><th /></tr></thead><tbody>{invoices.map((row, i) => <tr key={row.id}><td><strong className="order-id">INV-{row.id.slice(-3)}</strong></td><td>{row.customer}</td><td>۲۷ آذر ۱۴۰۵</td><td className="amount-cell">{formatMoney(row.amount)}</td><td>{i % 2 ? 'کارت‌خوان' : 'نقدی'}</td><td><Status state={i === 0 ? 'در انتظار' : 'پرداخت شده'} /></td><td><button className="row-action" onClick={() => notify(`نمایش فاکتور ${row.id}`)}><Icon name="dots" /></button></td></tr>)}</tbody></table></div></section></>
}

function Inventory({ notify }: { notify: (message: string) => void }) {
  return <><PageHeading eyebrow="مدیریت کافه" title="انبار و موجودی" description="مواد اولیه را زیر نظر داشته باش تا هیچ سفارشی منتظر نماند." action={<Button icon="plus" onClick={() => notify('فرم ثبت کالای جدید')}>ثبت کالای جدید</Button>} /><div className="inventory-summary"><MetricCard label="اقلام انبار" value="۲۸ قلم" change="۵ دسته‌بندی" icon="box" data="M0 29 C13 17 20 23 31 16 S52 19 64 10 78 12 90 4" /><MetricCard label="نیاز به سفارش" value="۳ قلم" change="نیاز به توجه" icon="clock" tone="orange" data="M0 23 C13 27 18 12 32 18 S52 8 65 13 80 8 90 5" /><MetricCard label="ارزش موجودی" value="۴۲,۸۰۰,۰۰۰" change="تومان" icon="wallet" tone="green" data="M0 29 C12 20 21 26 34 15 S52 19 63 12 77 14 90 4" /></div><section className="panel table-panel"><div className="panel-heading panel-heading-inner"><div><h2>موجودی مواد اولیه</h2><p>آخرین به‌روزرسانی: امروز، ۱۲:۳۰</p></div><Button variant="secondary" onClick={() => notify('فیلتر موجودی‌ها')}>همه دسته‌ها⌄</Button></div><div className="table-scroll"><table><thead><tr><th>نام کالا</th><th>موجودی فعلی</th><th>حداقل موجودی</th><th>وضعیت</th><th>سطح موجودی</th><th /></tr></thead><tbody>{inventory.map((item, i) => <tr key={item.name}><td><div className="inventory-name"><span className={`inventory-icon inventory-icon-${i}`}>{['☕', '🥛', '🍯', '🍵'][i]}</span><strong>{item.name}</strong></div></td><td><strong>{item.amount} {item.unit}</strong></td><td>{item.threshold}</td><td><Status state={item.state} /></td><td><div className="mini-progress"><span className={item.state === 'رو به اتمام' ? 'progress-low' : ''} style={{ width: item.state === 'رو به اتمام' ? '34%' : '72%' }} /></div></td><td><button className="row-action" onClick={() => notify(`ثبت ورود ${item.name}`)}><Icon name="dots" /></button></td></tr>)}</tbody></table></div></section></>
}

function Expenses({ onCreate, notify }: { onCreate: () => void; notify: (message: string) => void }) {
  return <><PageHeading eyebrow="امور مالی" title="هزینه‌ها" description="هزینه‌های روزانه کافه را ثبت و دسته‌بندی کن." action={<Button icon="plus" onClick={onCreate}>ثبت هزینه</Button>} /><div className="expense-total panel"><span className="metric-icon metric-orange"><Icon name="wallet" /></span><div><small>هزینه‌های این ماه</small><strong>۲۴,۸۵۰,۰۰۰ <small>تومان</small></strong></div><span className="metric-change">↘ ۶٪ کمتر از ماه قبل</span></div><section className="panel table-panel"><div className="panel-heading panel-heading-inner"><div><h2>تراکنش‌های اخیر</h2><p>هزینه‌های ثبت‌شده کافه</p></div><Button variant="secondary" onClick={() => notify('فیلتر هزینه‌ها')}>این ماه⌄</Button></div><div className="table-scroll"><table><thead><tr><th>عنوان</th><th>دسته‌بندی</th><th>تاریخ</th><th>مبلغ</th><th /></tr></thead><tbody>{expenses.map((item) => <tr key={item.title}><td><strong>{item.title}</strong></td><td><span className="category-label">{item.category}</span></td><td>{item.date}</td><td className="amount-cell">{formatMoney(item.amount)}</td><td><button className="row-action" onClick={() => notify(`جزئیات ${item.title}`)}><Icon name="dots" /></button></td></tr>)}</tbody></table></div></section></>
}

function Reports({ period, setPeriod, notify }: { period: string; setPeriod: (period: string) => void; notify: (message: string) => void }) {
  return <><PageHeading eyebrow="بینش کافه" title="گزارش‌ها" description="عملکرد کافه را بررسی کن و تصمیم‌های بهتری بگیر." action={<div className="period-picker"><button className="period-current" onClick={() => setPeriod(period === 'این ماه' ? 'این هفته' : 'این ماه')}>{period}<span>⌄</span></button><Button variant="secondary" icon="download" onClick={() => notify('گزارش آماده دریافت است.')}>خروجی گزارش</Button></div>} /><div className="metrics-grid"><MetricCard label="فروش کل" value="۱۸۶,۴۵۰,۰۰۰" change="۱۴٫۲٪" icon="wallet" data="M0 29 C15 21 21 24 33 14 S53 20 63 9 77 12 90 3" /><MetricCard label="تعداد سفارش" value="۷۴۲ سفارش" change="۸٫۶٪" icon="receipt" tone="orange" data="M0 26 C12 23 22 12 34 16 S52 20 62 11 78 13 90 4" /><MetricCard label="میانگین سفارش" value="۲۵۱,۰۰۰" change="۵٫۳٪" icon="chart" tone="green" data="M0 27 C13 19 21 22 33 16 S50 21 62 11 78 12 90 3" /><MetricCard label="مشتری‌های جدید" value="۱۲۸ نفر" change="۱۸٫۴٪" icon="users" tone="blue" data="M0 27 C13 25 22 13 33 18 S52 18 64 9 78 12 90 3" /></div><div className="report-grid"><section className="panel sales-panel"><div className="panel-heading"><div><h2>روند فروش</h2><p>مقایسه فروش در روزهای هفته</p></div></div><SalesChart /></section><section className="panel popular-panel"><div className="panel-heading"><div><h2>ترکیب فروش</h2><p>بر اساس دسته‌بندی محصول</p></div></div><div className="category-chart"><div className="donut"><span><strong>۷۴۲</strong><small>سفارش</small></span></div><div className="donut-legend"><span><i className="dot-coffee" />قهوه گرم <b>۴۲٪</b></span><span><i className="dot-dessert" />کیک و دسر <b>۲۶٪</b></span><span><i className="dot-cold" />قهوه سرد <b>۱۸٪</b></span><span><i className="dot-other" />سایر <b>۱۴٪</b></span></div></div></section></div></>
}

function Employees({ onCreate, notify }: { onCreate: () => void; notify: (message: string) => void }) {
  return <><PageHeading eyebrow="تیم روی‌داد" title="کارکنان" description="اعضای تیم و اطلاعات همکاری‌شان را مدیریت کن." action={<Button icon="plus" onClick={onCreate}>افزودن همکار</Button>} /><div className="employee-summary"><MetricCard label="اعضای تیم" value="۱۲ نفر" change="۴ شیفت" icon="users" data="M0 28 C12 22 19 24 32 14 S51 19 64 11 76 13 90 4" /><MetricCard label="حاضر امروز" value="۸ نفر" change="۲ نفر در شیفت" icon="clock" tone="green" data="M0 26 C13 22 22 12 34 18 S53 10 64 12 78 6 90 3" /><MetricCard label="مرخصی امروز" value="۱ نفر" change="از تیم" icon="file" tone="orange" data="M0 8 C12 14 22 23 33 17 S52 14 62 20 77 15 90 9" /></div><section className="panel table-panel"><div className="panel-heading panel-heading-inner"><div><h2>اعضای تیم</h2><p>همکاران فعال کافه روی‌داد</p></div><button className="filter-button" onClick={() => notify('فیلتر اعضای تیم')}>همه نقش‌ها⌄</button></div><div className="table-scroll"><table><thead><tr><th>نام و نام خانوادگی</th><th>نقش</th><th>شیفت</th><th>وضعیت امروز</th><th>حقوق ماهانه</th><th /></tr></thead><tbody>{employees.map((person, i) => <tr key={person.name}><td><div className="employee-name"><span className={`avatar employee-avatar employee-${i}`}>{person.initials}</span><strong>{person.name}</strong></div></td><td>{person.role}</td><td>{person.shift}</td><td><Status state={person.status} /></td><td>{formatMoney(18000000 + i * 1500000)}</td><td><button className="row-action" onClick={() => notify(`پروفایل ${person.name}`)}><Icon name="dots" /></button></td></tr>)}</tbody></table></div></section></>
}

function Attendance({ notify }: { notify: (message: string) => void }) {
  return <><PageHeading eyebrow="تیم روی‌داد" title="حضور و غیاب" description="شیفت‌ها و ساعت ورود و خروج همکاران را پیگیری کن." action={<Button variant="secondary" icon="download" onClick={() => notify('گزارش حضور و غیاب آماده است.')}>خروجی ماه</Button>} /><div className="attendance-banner"><span className="attendance-date">جمعه <strong>۲۷</strong> آذر ۱۴۰۵</span><span className="attendance-today"><i /> شیفت صبح در جریان است</span><Button onClick={() => notify('ورود شما برای امروز ثبت شد.')}>ثبت ورود</Button></div><section className="panel table-panel"><div className="panel-heading panel-heading-inner"><div><h2>وضعیت امروز</h2><p>شیفت صبح · ۸:۰۰ تا ۱۶:۰۰</p></div><Button variant="secondary" onClick={() => notify('تقویم حضور و غیاب')}>تقویم شیفت‌ها⌄</Button></div><div className="table-scroll"><table><thead><tr><th>همکار</th><th>نقش</th><th>زمان ورود</th><th>زمان خروج</th><th>ساعت کاری</th><th>وضعیت</th></tr></thead><tbody>{employees.map((person, i) => <tr key={person.name}><td><div className="employee-name"><span className="avatar employee-avatar">{person.initials}</span><strong>{person.name}</strong></div></td><td>{person.role}</td><td>{person.status === 'حاضر' ? `۰۸:${['۰۲', '۱۲', '۰۰', '۰۵'][i]}` : '—'}</td><td>—</td><td>{person.status === 'حاضر' ? '۴ ساعت و ۲۰ دقیقه' : '—'}</td><td><Status state={person.status} /></td></tr>)}</tbody></table></div></section></>
}

function Payroll({ notify }: { notify: (message: string) => void }) {
  return <><PageHeading eyebrow="امور مالی" title="حقوق و دستمزد" description="خلاصه حقوق ماهانه تیم را بررسی و پرداخت‌ها را پیگیری کن." action={<Button icon="plus" onClick={() => notify('محاسبه حقوق دی آغاز شد.')}>محاسبه حقوق</Button>} /><div className="payroll-hero panel"><span className="payroll-icon"><Icon name="money" /></span><div><small>مجموع حقوق پرداختی · آذر ۱۴۰۵</small><strong>۱۸۶,۰۰۰,۰۰۰ <small>تومان</small></strong><span>پرداخت حقوق تا پایان ماه فرصت دارد</span></div><span className="payroll-status"><i />در انتظار پرداخت</span></div><section className="panel table-panel"><div className="panel-heading panel-heading-inner"><div><h2>حقوق همکاران</h2><p>جزئیات حقوق و وضعیت پرداخت این ماه</p></div><Button variant="secondary" onClick={() => notify('فیلتر حقوق‌ها')}>آذر ۱۴۰۵⌄</Button></div><div className="table-scroll"><table><thead><tr><th>همکار</th><th>نقش</th><th>حقوق پایه</th><th>اضافه‌کاری</th><th>مبلغ نهایی</th><th>وضعیت</th><th /></tr></thead><tbody>{employees.map((person, i) => <tr key={person.name}><td><div className="employee-name"><span className="avatar employee-avatar">{person.initials}</span><strong>{person.name}</strong></div></td><td>{person.role}</td><td>{formatMoney(18000000 + i * 1500000)}</td><td>{formatMoney(i * 500000)}</td><td className="amount-cell">{formatMoney(18000000 + i * 2000000)}</td><td><Status state="در انتظار" /></td><td><button className="row-action" onClick={() => notify(`جزئیات حقوق ${person.name}`)}><Icon name="dots" /></button></td></tr>)}</tbody></table></div></section></>
}

function Settings({ notify }: { notify: (message: string) => void }) {
  return <><PageHeading eyebrow="مدیریت کافه" title="تنظیمات" description="اطلاعات و ترجیحات کافه را مدیریت کن." /><div className="settings-layout"><nav className="panel settings-nav"><button className="settings-active"><Icon name="settings" />اطلاعات کافه</button><button onClick={() => notify('تنظیمات ظاهری')}><Icon name="grid" />ظاهر و زبان</button><button onClick={() => notify('تنظیمات اعلان‌ها')}><Icon name="bell" />اعلان‌ها</button><button onClick={() => notify('تنظیمات دسترسی')}><Icon name="users" />نقش‌ها و دسترسی</button></nav><section className="panel settings-panel"><div className="settings-title"><h2>اطلاعات کافه</h2><p>اطلاعات پایه کافه روی‌داد را ویرایش کن.</p></div><div className="settings-brand-row"><span className="brand-mark"><Icon name="coffee" size={24} /></span><div><strong>کافه روی‌داد</strong><small>تصویر و نام کافه</small></div><Button variant="secondary" onClick={() => notify('آپلود تصویر در نسخه بعدی اضافه می‌شود.')}>تغییر تصویر</Button></div><div className="settings-form"><label>نام کافه<input defaultValue="کافه روی‌داد" /></label><label>شماره تماس<input defaultValue="۰۲۱ ـ ۲۲۳۳ ۴۵۶۷" /></label><label>نشانی<textarea defaultValue="تهران، خیابان ولیعصر، بالاتر از پارک ساعی" /></label><label>ساعت کاری<input defaultValue="هر روز، ۸:۰۰ تا ۲۳:۰۰" /></label></div><div className="settings-footer"><small>تغییرات فقط در نسخه نمایشی ذخیره نمی‌شوند.</small><Button onClick={() => notify('تنظیمات ذخیره شد (نمایشی).')}>ذخیره تغییرات</Button></div></section></div></>
}

function CustomerOrders({ notify }: { notify: (message: string) => void }) {
  return <><PageHeading eyebrow="روی‌داد برای شما" title="سفارش‌های من" description="از وضعیت سفارش‌های خوشمزه‌ات باخبر شو." /><div className="empty-orders panel"><div className="empty-illustration">☕</div><h2>هنوز سفارشی ثبت نکردی</h2><p>از منوی کافه یه نوشیدنی یا دسر خوشمزه انتخاب کن.</p><Button onClick={() => notify('از منوی کافه، انتخابت را انجام بده.')}>دیدن منوی کافه <span>←</span></Button></div></>
}

function CreateModal({ kind, close, submit }: { kind: Exclude<ModalKind, null>; close: () => void; submit: (message: string) => void }) {
  const labels = { product: ['افزودن محصول', 'نام محصول', 'قیمت محصول', 'محصول اضافه شد (نمایشی).'], category: ['افزودن دسته‌بندی', 'نام دسته‌بندی', 'توضیحات کوتاه', 'دسته‌بندی اضافه شد (نمایشی).'], order: ['ثبت سفارش جدید', 'نام مشتری یا میز', 'یادداشت سفارش', 'سفارش ثبت شد (نمایشی).'], expense: ['ثبت هزینه جدید', 'عنوان هزینه', 'مبلغ (تومان)', 'هزینه ثبت شد (نمایشی).'], employee: ['افزودن همکار', 'نام و نام خانوادگی', 'نقش همکار', 'همکار اضافه شد (نمایشی).'] }
  const [title, firstLabel, secondLabel, message] = labels[kind]
  return <div className="modal-backdrop" role="presentation" onClick={close}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={(event) => event.stopPropagation()}><div className="modal-heading"><div><span className="eyebrow">روی‌داد</span><h2 id="modal-title">{title}</h2></div><button className="icon-button" aria-label="بستن" onClick={close}><Icon name="close" /></button></div><form onSubmit={(event) => { event.preventDefault(); submit(message) }}><label>{firstLabel}<input required autoFocus placeholder={firstLabel} /></label><label>{secondLabel}<input required placeholder={secondLabel} /></label><div className="modal-actions"><Button variant="secondary" onClick={close}>انصراف</Button><Button type="submit">ثبت اطلاعات</Button></div><p className="modal-note">این فرم در نسخه نمایشی است و اطلاعات به سرور ارسال نمی‌شود.</p></form></section></div>
}

export default App
