'use client'
import { ResponsiveContainer, BarChart, Bar, Tooltip, XAxis, YAxis } from 'recharts'
export function Revenue({ data }: { data: { day: string; net: number }[] }) {
  return (
    <div style={{ height: 240 }}>
      <ResponsiveContainer>
        <BarChart data={data}>
          <XAxis dataKey="day" stroke="var(--muted)" />
          <YAxis stroke="var(--muted)" />
          <Tooltip contentStyle={{ background: 'var(--card)' }} />
          <Bar
            dataKey="net"
            fill="var(--brand)"
            maxBarSize={80}
            radius={[8, 8, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
