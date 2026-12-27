'use client'
import dynamic from 'next/dynamic'
export const Revenue = dynamic(() => import('./chart').then((m) => m.Revenue), {
  ssr: false,
  loading: () => (
    <div className="skeleton" style={{ height: 240 }}>
      Loading chart...
    </div>
  ),
})
