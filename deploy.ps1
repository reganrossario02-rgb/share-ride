param([string]$msg = "Update")
Set-Location $PSScriptRoot

if (git ls-files .env .env.local) { Write-Host "STOP: a secret file is tracked by Git"; exit 1 }

git add .
if (git status --porcelain) {
  git commit -m $msg
  if ($LASTEXITCODE -ne 0) { Write-Host "Commit failed"; exit 1 }
}

git push
if ($LASTEXITCODE -ne 0) { Write-Host "Push failed"; exit 1 }
Write-Host "Sent to GitHub. Vercel will publish it if connected."

if ((Test-Path wrangler.jsonc) -and -not (Select-String -Quiet "PASTE_HYPERDRIVE_ID" wrangler.jsonc)) {
  npx wrangler deploy
}
