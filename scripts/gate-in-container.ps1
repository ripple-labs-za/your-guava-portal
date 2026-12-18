<#
.SYNOPSIS
  Type-checks a portal tree and runs the test files you name, inside guava-rc-portal-1218.

.DESCRIPTION
  The host portal has no node_modules and must never get them (no npm install on this machine).
  This copies the exact tree under test, without node_modules, to /gate/<id> in the container,
  links /work/node_modules into it, then runs:
    tsc -p tsconfig.app.json and tsc -p tsconfig.node.json (as npm run typecheck does)
    vitest run <test files> --maxWorkers=2
  It never runs the full suite: every test argument must be a *.test.ts(x) file, and with none it
  type-checks only. One run at a time: while another run holds /gate/.lock it exits 3 (a lock older
  than 30 minutes is treated as stale). The copy is removed afterwards unless -Keep.

  <Tree> is a commit of this repo (sha, branch or tag; copied with git archive), or a folder inside a
  git worktree (copied as it is on disk: tracked and untracked files, ignored files left out).

.EXAMPLE
  scripts\gate-in-container.ps1 c00da28 src/components/ui/button.test.tsx
.EXAMPLE
  scripts\gate-in-container.ps1 C:\dev\your-guava\_wt\q06 src/pages/auth/Login.test.tsx src/pages/History.test.tsx

  Exit codes: 0 green, 1 red, 2 usage or copy error, 3 the gate is busy.

.NOTES
  Backend jest, which this script does not run: in guava-rc-backend-1218 (copy the tree to /gate/<id> and link
  /work/node_modules the same way), set NODE_OPTIONS=--experimental-vm-modules, then run
  node node_modules/jest/bin/jest.js <file> --maxWorkers=1. Without it, the memory replica set's driver
  handshake fails under jest ("Missing required sub-document 'driver' in the client metadata document")
  and every test dies in beforeAll(setup) after about 4 minutes. That is not a red result. With it, a file
  takes about 5 seconds.
#>
param(
  [Parameter(Mandatory = $true, Position = 0)][string]$Tree,
  [Parameter(Position = 1, ValueFromRemainingArguments = $true)][string[]]$TestFiles = @(),
  [string]$Container = 'guava-rc-portal-1218',
  [switch]$Keep
)

$repo = Split-Path -Parent $PSScriptRoot
$tar = Join-Path $env:TEMP ('gate-' + [guid]::NewGuid().ToString('N') + '.tar')
$started = Get-Date

function Stop-Gate([string]$Message, [int]$Code) {
  Write-Host "gate-in-container: $Message"
  exit $Code
}

# Runs a sh script inside the container. CRs are stripped so a CRLF checkout of this file still
# works, and the script ends on a comment because PowerShell appends CRLF to the last piped line.
function Invoke-InContainer([string]$Script, [string[]]$Arguments) {
  (($Script -replace "`r", '') + "`n#") | docker exec -i -e NO_COLOR=1 $Container sh -s -- @Arguments | Out-Host
  return $LASTEXITCODE
}

# Resolve the tree and pack it.
if (Test-Path -LiteralPath $Tree -PathType Container) {
  $top = git -C (Resolve-Path -LiteralPath $Tree).Path rev-parse --show-toplevel
  if ($LASTEXITCODE -ne 0 -or -not $top) { Stop-Gate "$Tree is not inside a git worktree" 2 }
  $head = git -C $top rev-parse --short HEAD
  $id = "wt-$head-" + (Get-Date -Format 'HHmmss')
  $files = @(git -C $top ls-files -co --exclude-standard | Where-Object {
      $_ -notmatch '(^|/)node_modules/' -and (Test-Path -LiteralPath (Join-Path $top $_) -PathType Leaf)
    })
  $list = "$tar.txt"
  [System.IO.File]::WriteAllLines($list, [string[]]$files, (New-Object System.Text.UTF8Encoding $false))
  & "$env:SystemRoot\System32\tar.exe" -cf $tar -C $top -T $list
  $packed = $LASTEXITCODE
  Remove-Item -LiteralPath $list -ErrorAction SilentlyContinue
  if ($packed -ne 0) { Stop-Gate "could not pack $top" 2 }
  $exists = { param($path) Test-Path -LiteralPath (Join-Path $top $path) -PathType Leaf }
  Write-Host "gate-in-container: worktree $top (HEAD $head, $($files.Count) files) -> /gate/$id"
} else {
  $sha = git -C $repo rev-parse --verify --quiet "$Tree^{commit}"
  if ($LASTEXITCODE -ne 0 -or -not $sha) { Stop-Gate "$Tree is neither a folder nor a commit in $repo" 2 }
  $id = $sha.Substring(0, 7)
  git -C $repo archive --format=tar -o $tar $sha
  if ($LASTEXITCODE -ne 0) { Stop-Gate "git archive failed for $sha" 2 }
  $exists = { param($path) git -C $repo cat-file -e "${sha}:$path" 2>$null; $LASTEXITCODE -eq 0 }
  Write-Host "gate-in-container: commit $sha -> /gate/$id"
}

# Only named test files, so nobody runs the full suite by passing a folder.
$tests = @()
foreach ($file in $TestFiles) {
  $path = ($file -replace '\\', '/') -replace '^\./', ''
  if ($path -notmatch '\.test\.tsx?$') { Remove-Item -LiteralPath $tar; Stop-Gate "not a test file: $file (name *.test.ts or *.test.tsx files only)" 2 }
  if (-not (& $exists $path)) { Remove-Item -LiteralPath $tar; Stop-Gate "no such file in the tree: $path" 2 }
  $tests += $path
}

$lock = @'
mkdir -p /gate
take() { mkdir /gate/.lock 2>/dev/null && echo "$1 since $(date -u +%H:%M:%SZ)" > /gate/.lock/owner; }
if ! take "$1"; then
  if [ -n "$(find /gate/.lock -maxdepth 0 -mmin +30 2>/dev/null)" ]; then
    echo "gate-in-container: removing a stale lock ($(cat /gate/.lock/owner 2>/dev/null))"
    rm -rf /gate/.lock
    take "$1" || exit 3
  else
    echo "gate-in-container: busy, held by $(cat /gate/.lock/owner 2>/dev/null); try again shortly"
    exit 3
  fi
fi
rm -rf "/gate/$1" && mkdir -p "/gate/$1"
'@

$run = @'
cd "/gate/$1" || exit 2
shift
ln -s /work/node_modules node_modules
rc=0
echo "== tsc -p tsconfig.app.json"
node node_modules/typescript/bin/tsc -p tsconfig.app.json --noEmit --incremental false || rc=1
echo "== tsc -p tsconfig.node.json"
node node_modules/typescript/bin/tsc -p tsconfig.node.json --noEmit --incremental false || rc=1
if [ "$#" -gt 0 ]; then
  echo "== vitest run $*"
  node node_modules/vitest/vitest.mjs run "$@" --maxWorkers=2 || rc=1
else
  echo "== no test files named: type-check only"
fi
exit $rc
'@

$release = @'
[ -n "$2" ] || rm -rf "/gate/$1"
case "$(cat /gate/.lock/owner 2>/dev/null)" in "$1 "*) rm -rf /gate/.lock ;; esac
'@

$locked = Invoke-InContainer $lock @($id)
if ($locked -ne 0) {
  Remove-Item -LiteralPath $tar -ErrorAction SilentlyContinue
  if ($locked -eq 3) { exit 3 }
  Stop-Gate "could not reach $Container (is it running?)" 2
}

$code = 2
try {
  # cmd keeps the tar bytes intact; a PowerShell 5.1 pipe would re-encode them.
  cmd /c "docker cp - ${Container}:/gate/$id < `"$tar`""
  if ($LASTEXITCODE -ne 0) { Stop-Gate "copy into $Container failed" 2 }
  $code = Invoke-InContainer $run (@($id) + $tests)
} finally {
  $keepFlag = ''
  if ($Keep) { $keepFlag = 'keep' }
  Invoke-InContainer $release @($id, $keepFlag) | Out-Null
  Remove-Item -LiteralPath $tar -ErrorAction SilentlyContinue
}

$seconds = [int]((Get-Date) - $started).TotalSeconds
if ($code -eq 0) { $verdict = 'GREEN' } else { $verdict = 'RED' }
Write-Host "gate-in-container $verdict in ${seconds}s: /gate/$id, type-check + $($tests.Count) test file(s)"
exit $code
