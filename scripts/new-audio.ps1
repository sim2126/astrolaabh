# Consented synthetic test. Uses only built-in Windows voices.
Add-Type -AssemblyName System.Speech
$ffmpeg = .venv/Scripts/python.exe -c "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"
foreach ($name in @("Zira","David")){
    $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $s.SelectVoice("Microsoft $name Desktop")
    $s.SetOutputToWaveFile("$PWD\.local\$name.wav")
    if ($name -eq "Zira") { $s.Speak("Can you send my order details by email?") }
    else { $s.Speak("Yes. I will email your order details this afternoon.") }
    $s.Dispose()
}
& $ffmpeg -loglevel error -y -i .local/Zira.wav -i .local/David.wav -filter_complex 'concat=n=2:v=0:a=1' .local/new.wav
