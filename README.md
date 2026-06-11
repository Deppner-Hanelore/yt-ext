# YT Music MP3 Downloader Firefox Extension

A Firefox browser extension that adds a persistent "Download MP3" button to the YouTube Music web interface. It downloads the currently playing track directly from the source and converts it to a high-quality `320kbps` `.mp3` file on your machine.

## Architecture

Due to browser sandboxing and strict anti-bot protections (like Cloudflare and Turnstile) on public conversion APIs, this extension uses a **local bridge design**:
1. **Frontend Extension (Firefox)**: Injects a dark-themed download button next to the YouTube Music player bar controls. Clicking the button extracts the video ID and communicates with the background service script.
2. **Local Backend Server (PowerShell)**: A lightweight native HTTP server listening on `http://127.0.0.1:5000` that triggers a local download and conversion process using **`yt-dlp`** and **`ffmpeg`** installed on your system.

## Setup Instructions

### 1. Start the Local Server
To process downloads, keep the PowerShell server running in the background:
- Open a PowerShell or Terminal window.
- Navigate to this directory and run:
  ```powershell
  powershell -ExecutionPolicy Bypass -File .\downloader_server.ps1
  ```
- The server will start listening on `http://127.0.0.1:5000/`.

### 2. Install the Extension in Firefox
- Open Firefox.
- Navigate to **`about:debugging`**.
- Click **This Firefox** on the left menu.
- Click **Load Temporary Add-on...**.
- Select the `manifest.json` file in this directory.

### 3. Download Music
- Go to [music.youtube.com](https://music.youtube.com/) and play any song.
- Click the cloud download button on the bottom player bar next to the volume/skip controls.
- The track will download directly into your standard **Downloads** folder as a high-quality `320kbps` `.mp3` file.
