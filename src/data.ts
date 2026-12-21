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
    { id: 'users', label: 'کاربران و دسترسی', icon: 'users' },
    { id: 'attendance', label: 'حضور و غیاب', icon: 'clock' },
    { id: 'payroll', label: 'حقوق و دستمزد', icon: 'money' },
    { id: 'settings', label: 'تنظیمات', icon: 'settings' },
  ],
  waiter: [
    { id: 'dashboard', label: 'میز کار من', icon: 'grid' },
    { id: 'tables', label: 'میزها', icon: 'table' },
    { id: 'orders', label: 'سفارش‌ها', icon: 'receipt' },
    { id: 'invoices', label: 'فاکتورها', icon: 'file' },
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

export const formatMoney = (value: number) => `${new Intl.NumberFormat('fa-IR').format(value)} تومان`
