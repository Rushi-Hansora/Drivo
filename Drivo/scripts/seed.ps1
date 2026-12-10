# Run Drivo Prisma database seed script from workspace root
Set-Location (Join-Path $PSScriptRoot "..\backend")
npm run prisma:seed
