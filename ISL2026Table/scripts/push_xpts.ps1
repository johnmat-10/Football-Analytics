# Sync latest 2026-27 xG/xGOT/xPts CSVs from TotalFootball pipeline and push to GitHub
$src = "D:\TotalFootball\Data\Aggregated\ISL_2026-27"
$repo = "C:\Users\user\.gemini\antigravity\scratch\Football-Analytics"

Copy-Item "$src\ISL_2026-27_Season_xPts_Table.csv" "$repo\ISL2026Table\ISL_2026-27_Season_xPts_Table.csv" -Force
Copy-Item "$src\ISL_2026-27_Match_xPts.csv" "$repo\ISL2026Table\ISL_2026-27_Match_xPts.csv" -Force

Set-Location $repo
git add ISL2026Table/ISL_2026-27_Season_xPts_Table.csv ISL2026Table/ISL_2026-27_Match_xPts.csv
if (-not (git diff --cached --quiet)) {
    git commit -m "chore(xpts): update 2026-27 matchweek xG/xGOT/xPts tables"
    $tok = gh auth token
    git -c http.sslBackend=openssl push https://x-access-token:$tok@github.com/johnmat-10/Football-Analytics.git main
} else {
    Write-Host "No changes in xPts CSVs."
}
