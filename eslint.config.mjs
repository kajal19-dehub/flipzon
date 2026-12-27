import next from 'eslint-config-next/core-web-vitals'
import ts from 'eslint-config-next/typescript'
const config = [
  ...next,
  ...ts,
  { ignores: ['.local/**', '.next/**', 'next-env.d.ts', 'scripts/*.cjs', 'test-results/**'] },
]

export default config
