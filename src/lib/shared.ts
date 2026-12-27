export const passwordMin = 8
export const passwordMax = 128

export const categories = [
  'Electronics',
  'Phones',
  'Laptops',
  'Fashion',
  'Footwear',
  'Home',
  'Beauty',
  'Groceries',
  'Sports',
  'Accessories',
]
export const covers = [0, 5, 10, 15, 20, 26, 33, 38, 40, 45]
export const money = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 ? 2 : 0,
  }).format(paise / 100)
export const sellerNav = [
  'Dashboard',
  'Products',
  'Inventory',
  'Orders',
  'Returns',
  'Analytics',
  'Earnings',
  'Coupons',
  'Settings',
  'Notifications',
  'Savia',
]
export const adminNav = [
  'Overview',
  'Sellers',
  'Users',
  'Products',
  'Categories',
  'Orders',
  'Refunds',
  'Support',
  'Settings',
  'Audit',
]
export const home = (role?: string) =>
  role === 'seller' ? '/seller/dashboard' : role === 'admin' ? '/admin' : '/dashboard'
