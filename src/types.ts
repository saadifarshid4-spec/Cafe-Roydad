export type Role = 'admin' | 'waiter' | 'kitchen' | 'customer'

export type PageId =
  | 'dashboard'
  | 'products'
  | 'categories'
  | 'tables'
  | 'orders'
  | 'invoices'
  | 'inventory'
  | 'expenses'
  | 'reports'
  | 'employees'
  | 'users'
  | 'attendance'
  | 'payroll'
  | 'settings'
  | 'menu'
  | 'my-orders'

export interface NavigationItem {
  id: PageId
  label: string
  icon: string
}
