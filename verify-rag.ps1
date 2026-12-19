$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
function Invoke-RecruitIQCompose {
    docker compose -p recruitiq @args
    if ($LASTEXITCODE -ne 0) { throw 'RecruitIQ check stopped at the failed Docker command.' }
}
Invoke-RecruitIQCompose up -d --build app
Invoke-RecruitIQCompose exec -T app node check-semantic.js
Invoke-RecruitIQCompose up -d --force-recreate --no-deps app
Invoke-RecruitIQCompose exec -T -e MODEL_OFFLINE=1 app node check-semantic.js
Invoke-RecruitIQCompose exec -T app node check-rag.js
