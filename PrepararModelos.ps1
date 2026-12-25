$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
Write-Host 'FiveDays Community Preview - preparação local'
Write-Host 'Baixa o modelo Qwen oficial (aprox. 1,12 GB) e o runtime CPU llama.cpp. Não executa os arquivos.'
if ((Read-Host 'Digite SIM para iniciar os downloads') -ne 'SIM') { Write-Host 'Cancelado.'; exit 0 }
$base = Join-Path $root 'local-models'
$models = Join-Path $base 'models'
$runtime = Join-Path $base 'runtime'
New-Item -ItemType Directory -Path $models -Force | Out-Null
function Get-VerifiedFile($url,$target,$sha) {
    if (Test-Path -LiteralPath $target) {
        if ((Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash -ne $sha) { throw "Arquivo existente com hash divergente; mova-o manualmente: $target" }
        Write-Host "Já verificado: $target"
        return
    }
    $part = "$target.part"
    if (Test-Path -LiteralPath $part) { throw "Download parcial encontrado; revise ou mova manualmente: $part" }
    & curl.exe -L --fail --show-error --output $part $url
    if ($LASTEXITCODE -ne 0) { throw "Download interrompido. Arquivo parcial preservado: $part" }
    if ((Get-FileHash -LiteralPath $part -Algorithm SHA256).Hash -ne $sha) { throw "Hash divergente; arquivo parcial preservado: $part" }
    Move-Item -LiteralPath $part -Destination $target
}
$model = Join-Path $models 'qwen2.5-coder-1.5b-instruct-q4_k_m.gguf'
Get-VerifiedFile 'https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/resolve/main/qwen2.5-coder-1.5b-instruct-q4_k_m.gguf' $model 'cc324af070c2ecbfd324a30884d2f951a7ff756aba85cb811a6ec436933bb046'
$zip = Join-Path $base 'llama-b10661-bin-win-cpu-x64.zip'
Get-VerifiedFile 'https://github.com/ggml-org/llama.cpp/releases/download/b10661/llama-b10661-bin-win-cpu-x64.zip' $zip '3b6f60586da145371cea04ed3a1d02dea58122b4cc33a5885e304194663d7b13'
if (Test-Path -LiteralPath $runtime) {
    Write-Host "Pasta runtime já existente; nenhuma substituição foi feita. Confira manualmente os arquivos."
} else {
    $stage=Join-Path $base ('runtime-staging-'+[guid]::NewGuid().ToString('N'))
    Expand-Archive -LiteralPath $zip -DestinationPath $stage
    $servers=@(Get-ChildItem -LiteralPath $stage -Recurse -File -Filter 'llama-server.exe')
    if($servers.Count -ne 1){throw "Estrutura do ZIP inesperada; arquivos preservados em $stage"}
    $resolved=(Resolve-Path -LiteralPath $servers[0].Directory.FullName).Path
    $stageroot=(Resolve-Path -LiteralPath $stage).Path
    if ($resolved -ne $stageroot -and -not $resolved.StartsWith($stageroot+[IO.Path]::DirectorySeparatorChar,[StringComparison]::OrdinalIgnoreCase)){throw 'Pasta de origem fora da extração'}
    New-Item -ItemType Directory -Path $runtime | Out-Null
    Get-ChildItem -LiteralPath $resolved -File | ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $runtime }
}
if (-not (Test-Path -LiteralPath (Join-Path $runtime 'llama-server.exe'))) { throw 'Runtime não localizado; consulte o README.' }
Write-Host 'Arquivos preparados. Abra FiveDays Community Preview.exe quando desejar.'

