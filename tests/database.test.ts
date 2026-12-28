import { test, expect } from 'vitest'
import { databaseUrl } from '@/lib/db'

test('Supabase transaction pooling preserves credentials, SSL and schema', () => {
  const raw = 'postgresql://user:a%40b%23c@aws-0.example.pooler.supabase.com:6543/postgres'
  const result = databaseUrl(raw + '?schema=shop&sslmode=require')
  expect(result).toBe(raw + '?schema=shop&sslmode=require&pgbouncer=true')
  expect(databaseUrl(result)).toBe(result)
  expect(databaseUrl(raw + '?pgbouncer=false&pgbouncer=true')).toBe(raw + '?pgbouncer=true')
})

test('Session poolers, local QA and unrelated hosts keep their original URLs', () => {
  for (const host of ['aws-0.example.pooler.supabase.com:5432', 'localhost:6543', 'db.example:6543']) {
    const raw = 'postgres://' + host + '/postgres?schema=qa'
    expect(databaseUrl(raw)).toBe(raw)
  }
})
