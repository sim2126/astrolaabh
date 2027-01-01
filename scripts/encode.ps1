$ErrorActionPreference = 'Stop'
$ffmpeg = .venv/Scripts/python.exe -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())"
$delay = [int](Get-Content .local/seek.txt)
$invariant = [Globalization.CultureInfo]::InvariantCulture
function Read-CaptionTime([string]$stamp) {
    [int][TimeSpan]::ParseExact($stamp, 'hh\:mm\:ss\,fff', $invariant).TotalMilliseconds
}
function Format-CaptionTime([int]$ms) {
    [TimeSpan]::FromMilliseconds($ms).ToString('hh\:mm\:ss\,fff')
}

# Keep all user interactions intact. Condense long waits for recognition and inference.
$removed = 0
$cuts = @()
$captions = @()
$chapters = @(0)
$vtt = @("WEBVTT`n")
$raw = Get-Content -Raw -Encoding UTF8 .local/walk.srt
foreach ($block in $raw.Trim() -split '\r?\n\r?\n') {
    $number, $range, $caption = $block -split '\r?\n', 3
    $start, $end = $range -split ' --> '
    $a = Read-CaptionTime $start
    $b = Read-CaptionTime $end
    $from = $a - $removed
    if ($caption -match '^(Roles and |The voice clusters |The old approval |FFmpeg normalizes |The image is read |Only visible |Both call routes )' -and ($b - $a) -gt 11200) {
        $keep = if ($caption -match '^(FFmpeg|The image is read)') { 4300 } else { 9000 }
        $i = [int][Math]::Ceiling(($a + $keep) * 24 / 1000)
        $j = [int][Math]::Floor(($b - 1200) * 24 / 1000)
        $cuts += "between(n,$i,$($j-1))"
        $removed += [int](($j - $i) * 1000 / 24)
        $caption += '  (Wait shortened)'
    }
    $captions += "$number`n$(Format-CaptionTime $from) --> $(Format-CaptionTime ($b - $removed))`n$caption`n"
    if ($caption -match '^(\d+   /   |Offline evaluation)') {
        $chapters += $from / 1000
    }
    $vtt += "$((Format-CaptionTime $from).Replace(',','.')) --> $((Format-CaptionTime ($b - $removed)).Replace(',','.'))`n$caption`n"
    if ($caption.StartsWith('Listen at 00:10')) { $delay = $from }
}
[IO.File]::WriteAllText((Join-Path $PWD '.local/walk-edit.srt'), ($captions -join "`n"), [Text.Encoding]::UTF8)
$edit = if ($cuts.Length) { "select='not($($cuts -join '+'))',setpts=N/(24*TB)," } else { '' }
$filter = "[0:v]fps=24,${edit}pad=1440:908:0:0:color=0x103e34,subtitles=.local/walk-edit.srt:force_style='Fontname=Arial,Fontsize=8,Outline=0,Shadow=0,MarginV=10,PrimaryColour=&H00FFFFFF'[v];[1:a]atrim=start=10.048:end=15.38,asetpts=PTS-STARTPTS,adelay=$delay[a]"
$endTime = (($b - $removed) / 1000).ToString($invariant)
& $ffmpeg -loglevel error -y -i .local/walk.webm -i api/demo/consultation.mp3 -filter_complex $filter -map '[v]' -map '[a]' -t $endTime -c:v libx264 -threads 4 -crf 19 -preset veryfast -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart docs/walkthrough.mp4
if ($LASTEXITCODE) { throw 'Video encoding failed' }
if ($chapters.Count -ne 8) {throw 'Check chapter markers in the captions.'}
$utf8 = [Text.UTF8Encoding]::new($false)
[IO.File]::WriteAllText((Join-Path $PWD 'web/app/walkthrough/times.json'), (ConvertTo-Json -InputObject $chapters -Compress) + "`n", $utf8)
[IO.File]::WriteAllText((Join-Path $PWD 'web/public/walkthrough.vtt'), ($vtt -join "`n"), $utf8)
