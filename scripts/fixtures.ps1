# All voices and scenarios are synthetic. Run in Windows PowerShell.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Speech
$fixtures = Get-Content -Encoding UTF8 -Raw samples/expected.json | ConvertFrom-Json
$ffmpeg = .venv/Scripts/python.exe -c "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"
New-Item -Force -ItemType Directory -Path .local/voices, api/demo | Out-Null
$utf8 = New-Object System.Text.UTF8Encoding($false)
foreach ($f in $fixtures) {
    $name = $f[0]
    $question = $f[1].Replace('\n', "\n".Replace('\n',[string][char]10))
    $reply = $f[2]
    if ($name -notmatch '\.') {
        $chat = "31/01/26, 10:10 AM - Customer: $question"
        if ($reply) { $chat += [char]10 + "31/01/26, 10:12 AM - Team: $reply" }
        [IO.File]::WriteAllText("$PWD\samples\$name.txt", $chat, $utf8)
    } elseif ($name -match 'meet') {
        [IO.File]::WriteAllText("$PWD\samples\$name", "[00:02] Customer: $question" + [char]10 + "[00:08] Team: $reply", $utf8)
    } elseif ($name -match 'wav|m4a|mp4|mp3') {
        $idx=0
        $manifest = @()
        foreach ($line in (@($question) + ($reply -split '\|'))) {
            $voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
            $speaker = if ($idx -eq 0) { "Microsoft Zira Desktop" } else { "Microsoft David Desktop" }
            $voice.SelectVoice($speaker)
            $voice.Rate = -1
            $voice.SetOutputToWaveFile("$PWD\.local\voices\$idx.wav")
            $voice.Speak($line)
            $voice.Dispose()
            $manifest += "file '$idx.wav'"
            $idx++
        }
        $manifest | Set-Content -Encoding ASCII .local/voices/files.txt
        $extra = @()
        if ($name -match 'mp4') {$extra = @('-f','lavfi','-i','color=c=0x315b4b:s=320x180:r=5','-c:v','libx264','-shortest')}
        if ($name -match 'noisy') {$extra = @('-f','lavfi','-i','anoisesrc=amplitude=0.022:color=white:seed=5','-filter_complex','amix=duration=first')}
        & $ffmpeg -loglevel error -y -f concat -safe 0 -i .local/voices/files.txt @extra -ar 24000 "samples/$name"
        if ($LASTEXITCODE) { throw "Encoding failed" }
        if ($name -match 'sample') {
            Copy-Item "samples/$name" api/demo/consultation.mp3
            .venv/Scripts/python.exe -c "import wave;print('Segment seconds', [round(wave.open(f'.local/voices/{n}.wav').getnframes()/wave.open(f'.local/voices/{n}.wav').getframerate(),3) for n in range(4)])"
        }
    }
}
