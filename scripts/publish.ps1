param([Parameter(Mandatory)][string]$ApiUrl,[Parameter(Mandatory)][string]$Scope,[string]$Project='astrolaabh')
$ErrorActionPreference='Stop'
$env:NEXT_PUBLIC_API_URL=$ApiUrl.TrimEnd('/')
$env:NEXT_TELEMETRY_DISABLED='1'
Push-Location web
try {
    npm run build
    if ($LASTEXITCODE) { throw 'Build failed' }
    Set-Location out
    vercel link --yes --scope $Scope --project $Project
    if ($LASTEXITCODE) { throw 'Vercel link failed' }
    vercel deploy --prod --yes --scope $Scope
    if ($LASTEXITCODE) { throw 'Vercel deploy failed' }
} finally { Pop-Location }
