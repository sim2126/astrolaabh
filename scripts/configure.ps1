# Only provider keys are transferred via stdin to the linked Railway API.
$ErrorActionPreference = 'Stop'
foreach ($name in @('ANTHROPIC_API_KEY','DEEPGRAM_API_KEY')) {
    $value = .venv/Scripts/python.exe -c "from dotenv import dotenv_values;print(dotenv_values('.env',encoding='utf-8-sig').get('$name') or '')"
    if ($value) {
        $value | npx --yes @railway/cli variable set $name --stdin -s api --skip-deploys
        if ($LASTEXITCODE) {throw "Configuration failed"}
    }
}
