$ErrorActionPreference='Stop'
$bin='.local\pg\node_modules\@embedded-postgres\windows-x64\native\bin'
if (!(Test-Path .env)){node scripts/setup.cjs}
$env:PGPASSWORD=((Get-Content .env | Where-Object {$_ -match '^POSTGRES_PASSWORD='}) -split '=')[1]
if (!(Test-Path .local)){New-Item -ItemType Directory .local}
if (!(Test-Path .local/utf8/PG_VERSION)){
  Set-Content .local/pass $env:PGPASSWORD -Encoding ASCII
  & "$bin\initdb.exe" -D .local/utf8 -U flipzon -A scram-sha-256 --pwfile=.local/pass --locale=C -E UTF8
  Clear-Content .local/pass
  if ($LASTEXITCODE){throw 'initdb failed'}
}
& "$bin\pg_ctl.exe" -D .local/utf8 status
if ($LASTEXITCODE) {& "$bin\pg_ctl.exe" -D .local/utf8 -o "-p 55439 -h 127.0.0.1" -l .local/utf8.log -w start}
if ($LASTEXITCODE){throw 'database start failed'}
node -e "const c=new (require('./.local/pg/node_modules/pg').Client)({host:'127.0.0.1',port:55439,user:'flipzon',database:'postgres'});(async()=>{await c.connect(); if(!(await c.query('SELECT FROM pg_database WHERE datname=`$1',['flipzon'])).rowCount)await c.query('CREATE DATABASE flipzon');await c.end()})()"
Remove-Item Env:PGPASSWORD


