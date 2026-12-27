# Starts Flipzon on loopback. Stop Next with Ctrl+C.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
if (Test-Path '.local/runtime/node_modules/node-win-x64/bin/node.exe') {
    $env:Path = (Resolve-Path '.local/runtime/node_modules/node-win-x64/bin').Path + ';' + $env:Path
}
if (!(Test-Path '.local/pg/node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe')) {
    npm.cmd install --prefix .local/pg @embedded-postgres/windows-x64@18.7.0-beta.19 pg@8.23.1
    if ($LASTEXITCODE) { throw 'PostgreSQL package installation failed' }
}
& "$PSScriptRoot/local.ps1"
if ($LASTEXITCODE) { throw 'Database setup failed' }
if (!(Test-Path 'node_modules/.bin/next.cmd')) {
    npm.cmd ci
    if ($LASTEXITCODE) { throw 'npm ci failed' }
}
npx.cmd prisma generate
if ($LASTEXITCODE) { throw 'Client generation failed' }
npm.cmd run db
if ($LASTEXITCODE) { throw 'Migration failed' }
npm.cmd run seed
if ($LASTEXITCODE) { throw 'Seed failed' }
npm.cmd run dev -- -H 127.0.0.1
