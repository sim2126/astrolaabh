# Stage only application files. Never upload the workspace root.
$ErrorActionPreference='Stop'
$stage=Join-Path $PWD (".local/api-"+[guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path "$stage/api/demo","$stage/scripts" | Out-Null
Copy-Item -Path api/*.py,api/*.json -Destination "$stage/api"
Copy-Item -LiteralPath api/demo/consultation.mp3 -Destination "$stage/api/demo"
Copy-Item -LiteralPath scripts/models.py -Destination "$stage/scripts"
Copy-Item -LiteralPath pyproject.toml,uv.lock,Dockerfile -Destination $stage
Push-Location $stage
try { npx --yes @railway/cli up --no-gitignore --service api --ci } finally { Pop-Location }
