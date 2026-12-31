# Existing hosted demo only. Validate the saved server key and apply via stdin.
$ErrorActionPreference='Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)
$project='19695a63-f00e-453b-8b3b-5d224861bbb6'
$service='a0e984b6-e468-4174-9ac5-eb435496a953'
$envId='552ab663-923d-48c5-98e0-1dbeb2153a74'
$key = .venv/Scripts/python.exe -c "from dotenv import dotenv_values;print((dotenv_values('.env',encoding='utf-8-sig').get('ANTHROPIC_API_KEY') or '').strip())"
if (-not $key) { throw 'Save ANTHROPIC_API_KEY in the root .env file first.' }
if ($key -is [array] -or $key -match '\s') { throw 'Save one key on a single line.' }
.venv/Scripts/python.exe -c "from dotenv import dotenv_values; from anthropic import Anthropic; import sys
try:
    Anthropic(api_key=dotenv_values('.env',encoding='utf-8-sig')['ANTHROPIC_API_KEY'].strip(),timeout=12.0,max_retries=1).models.retrieve('claude-haiku-4-5')
except Exception as err:
    print('Anthropic model lookup failed',type(err).__name__)
    sys.exit(1)"
if ($LASTEXITCODE) {throw 'Check the model, key and network. No Railway changes were made.'}
$key | npx --yes @railway/cli variable set ANTHROPIC_API_KEY --stdin -s $service -p $project -e $envId
if ($LASTEXITCODE) {throw 'Railway update failed.'}
$key=$null
$headers=@{'X-Demo'=[guid]::NewGuid().ToString('N')}
for ($attempt=0; $attempt -lt 36; $attempt++) {
    Start-Sleep -Seconds 5
    try {
        $info=Invoke-RestMethod 'https://api-production-8849c506.up.railway.app/cases' -Headers $headers
        if ($info.claude -and !$info.locked) {Write-Output 'Claude is configured for the public upload flow. Verify a new analysis before presenting.';return}
    } catch {continue}
}
throw 'Update submitted. Check the Railway deployment before using Claude.'
