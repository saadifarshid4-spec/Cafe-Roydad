import type { NavigationItem, Role } from './types'

export const roleLabels: Record<Role, string> = {
  admin: 'مدیر کافه',
  waiter: 'میزبان',
  kitchen: 'آشپزخانه',
  customer: 'مشتری',
}

export const navigation: Record<Role, NavigationItem[]> = {
  admin: [
    { id: 'dashboard', label: 'داشبورد', icon: 'grid' },
    { id: 'products', label: 'محصولات', icon: 'cup' },
    { id: 'categories', label: 'دسته‌بندی‌ها', icon: 'layers' },
    { id: 'tables', label: 'میزها', icon: 'table' },
    { id: 'orders', label: 'سفارش‌ها', icon: 'receipt' },
    { id: 'invoices', label: 'فاکتورها', icon: 'file' },
    { id: 'inventory', label: 'انبار و موجودی', icon: 'box' },
    { id: 'expenses', label: 'هزینه‌ها', icon: 'wallet' },
    { id: 'reports', label: 'گزارش‌ها', icon: 'chart' },
    { id: 'employees', label: 'کارکنان', icon: 'users' },
    { id: 'users', label: 'کاربران و دسترسی', icon: 'shield' },
    { id: 'attendance', label: 'حضور و غیاب', icon: 'clock' },
    { id: 'payroll', label: 'حقوق و دستمزد', icon: 'money' },
    { id: 'settings', label: 'تنظیمات', icon: 'settings' },
  ],
  waiter: [
    { id: 'dashboard', label: 'میز کار من', icon: 'grid' },
    { id: 'tables', label: 'میزها', icon: 'table' },
    { id: 'orders', label: 'سفارش‌ها', icon: 'receipt' },
    { id: 'menu', label: 'منوی کافه', icon: 'cup' },
  ],
  kitchen: [
    { id: 'dashboard', label: 'نمای کلی', icon: 'grid' },
    { id: 'orders', label: 'صف سفارش‌ها', icon: 'receipt' },
    { id: 'inventory', label: 'موجودی مواد', icon: 'box' },
  ],
  customer: [
    { id: 'menu', label: 'منوی کافه', icon: 'cup' },
    { id: 'my-orders', label: 'سفارش‌های من', icon: 'receipt' },
  ],
}

export const pageTitles: Record<string, string> = {
  dashboard: 'نمای کلی',
  products: 'محصولات',
  categories: 'دسته‌بندی‌ها',
  tables: 'مدیریت میزها',
  orders: 'سفارش‌ها',
  invoices: 'فاکتورها',
  inventory: 'انبار و موجودی',
  expenses: 'هزینه‌ها',
  reports: 'گزارش‌ها',
  employees: 'کارکنان',
  users: 'کاربران و دسترسی',
  attendance: 'حضور و غیاب',
  payroll: 'حقوق و دستمزد',
  settings: 'تنظیمات کافه',
  menu: 'منوی کافه',
  'my-orders': 'سفارش‌های من',
}

export const products = [
  { name: 'لاته کارامل', category: 'قهوه گرم', price: 185000, stock: 18, tag: 'پرفروش' },
  { name: 'آیس آمریکانو', category: 'قهوه سرد', price: 145000, stock: 12, tag: '' },
  { name: 'کاپوچینو', category: 'قهوه گرم', price: 165000, stock: 24, tag: '' },
  { name: 'چیزکیک نیویورکی', category: 'کیک و دسر', price: 210000, stock: 7, tag: 'موجودی کم' },
  { name: 'ماچا لاته', category: 'نوشیدنی', price: 195000, stock: 15, tag: 'جدید' },
  { name: 'کروسان کره‌ای', category: 'صبحانه', price: 125000, stock: 10, tag: '' },
]

export const orders = [
  { id: 'ORD-284', customer: 'آرمان رضایی', items: 'لاته کارامل، چیزکیک', table: 'میز ۴', time: '۱۲:۴۲', amount: 395000, status: 'در حال آماده‌سازی' },
  { id: 'ORD-283', customer: 'سارا محمدی', items: 'آیس آمریکانو × ۲', table: 'میز ۲', time: '۱۲:۳۶', amount: 290000, status: 'آماده تحویل' },
  { id: 'ORD-282', customer: 'مهمان حضوری', items: 'کاپوچینو، کروسان', table: 'بیرون‌بر', time: '۱۲:۲۱', amount: 290000, status: 'تکمیل شده' },
  { id: 'ORD-281', customer: 'نیما کاظمی', items: 'ماچا لاته', table: 'میز ۷', time: '۱۲:۱۰', amount: 195000, status: 'تکمیل شده' },
]

export const inventory = [
  { name: 'دانه قهوه اسپرسو', amount: '۳٫۲', unit: 'کیلوگرم', threshold: '۲ کیلوگرم', state: 'مناسب' },
  { name: 'شیر پرچرب', amount: '۴', unit: 'لیتر', threshold: '۵ لیتر', state: 'رو به اتمام' },
  { name: 'سیروپ کارامل', amount: '۲٫۵', unit: 'بطری', threshold: '۱ بطری', state: 'مناسب' },
  { name: 'پودر ماچا', amount: '۰٫۴', unit: 'کیلوگرم', threshold: '۰٫۷ کیلوگرم', state: 'رو به اتمام' },
]

export const tables = [
  { number: 1, seats: 2, state: 'آزاد' },
  { number: 2, seats: 2, state: 'مشغول' },
  { number: 3, seats: 4, state: 'آزاد' },
  { number: 4, seats: 4, state: 'مشغول' },
  { number: 5, seats: 2, state: 'رزرو' },
  { number: 6, seats: 4, state: 'آزاد' },
  { number: 7, seats: 6, state: 'مشغول' },
  { number: 8, seats: 2, state: 'آزاد' },
]

export const employees = [
  { name: 'آوا کریمی', role: 'باریستا', shift: 'صبح', status: 'حاضر', initials: 'آک' },
  { name: 'پارسا نادری', role: 'میزبان', shift: 'صبح', status: 'حاضر', initials: 'پن' },
  { name: 'هلیا موسوی', role: 'آشپز', shift: 'عصر', status: 'مرخصی', initials: 'هم' },
  { name: 'کیان حیدری', role: 'مدیر شیفت', shift: 'صبح', status: 'حاضر', initials: 'کح' },
]

export const expenses = [
  { title: 'خرید دانه قهوه', category: 'مواد اولیه', date: 'امروز، ۱۰:۲۰', amount: 2850000 },
  { title: 'قبض برق', category: 'قبوض', date: 'دیروز', amount: 1240000 },
  { title: 'خرید شیر و لبنیات', category: 'مواد اولیه', date: 'دیروز', amount: 980000 },
]

export const formatMoney = (value: number) => `${new Intl.NumberFormat('fa-IR').format(value)} تومان`
