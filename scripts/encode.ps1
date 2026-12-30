$ErrorActionPreference='Stop'
$ffmpeg = .venv/Scripts/python.exe -c "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"
$delay = [int](Get-Content .local/seek.txt)
$filter = "[0:v]fps=24,pad=1440:908:0:0:color=0x233f34,subtitles=.local/walk.srt:force_style='Fontname=Arial,Fontsize=8,Outline=0,Shadow=0,MarginV=10,PrimaryColour=&H00FFFFFF'[v];[1:a]atrim=start=10.048:end=15.38,asetpts=PTS-STARTPTS,adelay=$delay[a]"
& $ffmpeg -loglevel error -y -i .local/walk.webm -i api/demo/consultation.mp3 -filter_complex $filter -map '[v]' -map '[a]' -c:v libx264 -threads 4 -crf 19 -preset veryfast -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart docs/walkthrough.mp4
if ($LASTEXITCODE) { throw 'Video encoding failed' }
