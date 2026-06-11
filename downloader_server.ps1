# downloader_server.ps1
# Local HTTP Server to bridge browser extension and local yt-dlp

$port = 5000
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$port/")

try {
  $listener.Start()
  Write-Host "=========================================================="
  Write-Host "YT Music Downloader Local Backend Server started!"
  Write-Host "Listening on http://127.0.0.1:$port/"
  Write-Host "Press Ctrl+C in this terminal to stop the server."
  Write-Host "=========================================================="
} catch {
  Write-Error "Failed to start HTTP listener: $_"
  Exit 1
}

# Define absolute paths for reliability
$ytDlpPath = "C:\Users\Admin\AppData\Local\Microsoft\WinGet\Packages\yt-dlp.yt-dlp_Microsoft.Winget.Source_8wekyb3d8bbwe\yt-dlp.exe"
$ffmpegPath = "C:\Users\Admin\AppData\Local\Microsoft\WinGet\Packages\yt-dlp.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-N-124716-g054dffd133-win64-gpl\bin\ffmpeg.exe"
$downloadsFolder = [System.IO.Path]::Combine([Environment]::GetFolderPath("UserProfile"), "Downloads")

while ($listener.IsListening) {
  try {
    $context = $listener.GetContext()
    $request = $context.Request
    $response = $context.Response

    # CORS Headers to allow browser extension access
    $response.Headers.Add("Access-Control-Allow-Origin", "*")
    $response.Headers.Add("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
    $response.Headers.Add("Access-Control-Allow-Headers", "Content-Type")

    # Handle Preflight OPTIONS request
    if ($request.HttpMethod -eq "OPTIONS") {
      $response.StatusCode = 200
      $response.Close()
      continue
    }

    $videoId = $request.QueryString["v"]
    if ($request.Url.AbsolutePath -eq "/download" -and $videoId) {
      Write-Host "[Server] Received download request for Video ID: $videoId"
      
      $videoUrl = "https://www.youtube.com/watch?v=$videoId"
      $outputPath = [System.IO.Path]::Combine($downloadsFolder, "%(title)s.%(ext)s")

      # Build Process parameters
      $args = @(
        "-x",
        "--audio-format", "mp3",
        "--audio-quality", "320k",
        "--ffmpeg-location", "`"$ffmpegPath`"",
        "-o", "`"$outputPath`"",
        "`"$videoUrl`""
      ) -join " "

      Write-Host "[Server] Running command: $ytDlpPath $args"
      
      $processInfo = New-Object System.Diagnostics.ProcessStartInfo
      $processInfo.FileName = $ytDlpPath
      $processInfo.Arguments = $args
      $processInfo.RedirectStandardOutput = $true
      $processInfo.RedirectStandardError = $true
      $processInfo.UseShellExecute = $false
      $processInfo.CreateNoWindow = $true

      $process = New-Object System.Diagnostics.Process
      $process.StartInfo = $processInfo
      
      $startTime = Get-Date
      [void]$process.Start()
      
      $stdout = $process.StandardOutput.ReadToEnd()
      $stderr = $process.StandardError.ReadToEnd()
      $process.WaitForExit()
      
      $duration = (Get-Date) - $startTime
      Write-Host "[Server] Process finished in $($duration.TotalSeconds) seconds. Exit Code: $($process.ExitCode)"

      if ($process.ExitCode -eq 0) {
        Write-Host "[Server] Download succeeded!"
        $jsonResponse = @{ status = "success"; message = "Song downloaded successfully to Downloads folder." } | ConvertTo-Json
        $response.StatusCode = 200
      } else {
        Write-Host "[Server] Download failed!"
        Write-Host "STDOUT: $stdout"
        Write-Host "STDERR: $stderr"
        $jsonResponse = @{ status = "error"; error = $stderr } | ConvertTo-Json
        $response.StatusCode = 500
      }

      $buffer = [System.Text.Encoding]::UTF8.GetBytes($jsonResponse)
      $response.ContentType = "application/json"
      $response.ContentLength64 = $buffer.Length
      $response.OutputStream.Write($buffer, 0, $buffer.Length)
      $response.Close()
    } else {
      # Return status/health check info for base URL
      $jsonResponse = @{ status = "alive"; message = "YT Music Downloader Local Server is running." } | ConvertTo-Json
      $buffer = [System.Text.Encoding]::UTF8.GetBytes($jsonResponse)
      $response.ContentType = "application/json"
      $response.StatusCode = 200
      $response.ContentLength64 = $buffer.Length
      $response.OutputStream.Write($buffer, 0, $buffer.Length)
      $response.Close()
    }
  } catch {
    Write-Host "[Server] Exception occurred: $_"
    if ($response) {
      try {
        $jsonResponse = @{ status = "error"; error = $_.Exception.Message } | ConvertTo-Json
        $buffer = [System.Text.Encoding]::UTF8.GetBytes($jsonResponse)
        $response.ContentType = "application/json"
        $response.StatusCode = 500
        $response.ContentLength64 = $buffer.Length
        $response.OutputStream.Write($buffer, 0, $buffer.Length)
        $response.Close()
      } catch {}
    }
  }
}
