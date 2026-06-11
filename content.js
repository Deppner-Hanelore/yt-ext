// content.js - Content script for YT Music MP3 Downloader

console.log("[YT Music Downloader] Content script injected.");

// Insert keyframe animation styles for the spinning loader
function injectStyles() {
  if (document.getElementById("yt-downloader-global-styles")) return;
  const style = document.createElement("style");
  style.id = "yt-downloader-global-styles";
  style.textContent = `
    @keyframes yt-downloader-spin {
      0% { transform: rotate(0deg); }
      100% { transform: rotate(360deg); }
    }
    .yt-downloader-loading {
      animation: yt-downloader-spin 1.2s linear infinite;
      transform-origin: center;
    }
  `;
  document.head.appendChild(style);
}

// Sanitization function to clean Windows invalid filename characters: \ / : * ? " < > |
function sanitizeFilename(name) {
  const invalidChars = /[\\/:*?"<>|]/g;
  let sanitized = name.replace(invalidChars, "");
  // Replace multiple spaces/newlines with a single space
  sanitized = sanitized.replace(/\s+/g, " ");
  return sanitized.trim();
}

// Parse the current video ID from the page URL or player bar metadata links
function getCurrentVideoId() {
  const url = window.location.href;
  const urlMatch = url.match(/[?&]v=([^&]+)/);
  if (urlMatch) {
    return urlMatch[1];
  }

  const titleLink = document.querySelector("ytmusic-player-bar .title a") || 
                    document.querySelector("ytmusic-player-bar a.yt-simple-endpoint");
  if (titleLink && titleLink.href) {
    const linkMatch = titleLink.href.match(/[?&]v=([^&]+)/);
    if (linkMatch) {
      return linkMatch[1];
    }
  }

  return null;
}

// Scrape song title and artist name from YT Music player bar elements
function getSanitizedMetadata() {
  const titleEl = document.querySelector("ytmusic-player-bar .title") || 
                  document.querySelector("ytmusic-player-bar .song-title");
                  
  const bylineEl = document.querySelector("ytmusic-player-bar .byline") || 
                   document.querySelector("ytmusic-player-bar .subtitle");
                   
  let trackTitle = "Track";
  if (titleEl) {
    trackTitle = (titleEl.innerText || titleEl.textContent || "").trim();
  }
  
  let artistName = "Unknown Artist";
  if (bylineEl) {
    const bylineText = (bylineEl.innerText || bylineEl.textContent || "").trim();
    if (bylineText) {
      const parts = bylineText.split(/[•·\u2022\u2027]/);
      artistName = parts[0].trim();
    }
  }
  
  if (!trackTitle) trackTitle = "Track";
  if (!artistName) artistName = "Unknown Artist";
  
  const rawFilename = `${artistName} - ${trackTitle}`;
  const sanitizedFilename = sanitizeFilename(rawFilename);
  
  return {
    title: trackTitle,
    artist: artistName,
    filename: sanitizedFilename ? `${sanitizedFilename}.mp3` : "download.mp3"
  };
}

// Update download button visual states, SVG icons, and error tooltips
function updateButtonState(state, errorMessage = "") {
  const btn = document.getElementById("yt-music-mp3-download-btn");
  if (!btn) return;
  
  switch(state) {
    case "idle":
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" style="display: block;">
          <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM17 13l-5 5-5-5h3V9h4v4h3z"/>
        </svg>
      `;
      btn.style.color = "var(--ytmusic-text-primary, #ffffff)";
      btn.disabled = false;
      btn.style.cursor = "pointer";
      btn.setAttribute("title", "Download MP3");
      break;
      
    case "converting":
      btn.innerHTML = `
        <svg class="yt-downloader-loading" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" style="display: block;">
          <circle cx="12" cy="12" r="10" stroke="rgba(255, 255, 255, 0.2)"/>
          <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor"/>
        </svg>
      `;
      btn.style.color = "#3498db";
      btn.disabled = true;
      btn.style.cursor = "not-allowed";
      btn.setAttribute("title", "Downloading & Converting via yt-dlp...");
      break;
      
    case "success":
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" width="24" height="24" fill="#2ecc71" style="display: block;">
          <path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/>
        </svg>
      `;
      btn.style.color = "#2ecc71";
      btn.disabled = true;
      btn.style.cursor = "default";
      btn.setAttribute("title", "Downloaded successfully!");
      setTimeout(() => updateButtonState("idle"), 3000);
      break;
      
    case "error":
      btn.innerHTML = `
        <svg viewBox="0 0 24 24" width="24" height="24" fill="#e74c3c" style="display: block;">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/>
        </svg>
      `;
      btn.style.color = "#e74c3c";
      btn.disabled = true;
      btn.style.cursor = "default";
      btn.setAttribute("title", errorMessage || "Download failed");
      setTimeout(() => updateButtonState("idle"), 4000);
      break;
  }
}

// Standard button styling that matches YouTube Music's dark-theme aesthetic
function createDownloadButton() {
  const btn = document.createElement("button");
  btn.id = "yt-music-mp3-download-btn";
  btn.className = "style-scope ytmusic-player-bar";
  btn.setAttribute("title", "Download MP3");

  // Apply CSS styles directly
  Object.assign(btn.style, {
    background: "none",
    border: "none",
    color: "var(--ytmusic-text-primary, #ffffff)",
    cursor: "pointer",
    padding: "8px",
    margin: "0 6px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "50%",
    transition: "background-color 0.2s, transform 0.1s, color 0.2s",
    width: "40px",
    height: "40px",
    outline: "none"
  });

  // Default state: idle
  btn.innerHTML = `
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" style="display: block;">
      <path d="M19.35 10.04C18.67 6.59 15.64 4 12 4 9.11 4 6.6 5.64 5.35 8.04 2.34 8.36 0 10.91 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96zM17 13l-5 5-5-5h3V9h4v4h3z"/>
    </svg>
  `;

  // Interactivity and micro-animations
  btn.addEventListener("mouseenter", () => {
    if (!btn.disabled) {
      btn.style.backgroundColor = "rgba(255, 255, 255, 0.1)";
    }
  });

  btn.addEventListener("mouseleave", () => {
    btn.style.backgroundColor = "transparent";
  });

  btn.addEventListener("mousedown", () => {
    if (!btn.disabled) {
      btn.style.transform = "scale(0.9)";
    }
  });

  btn.addEventListener("mouseup", () => {
    btn.style.transform = "scale(1)";
  });

  btn.addEventListener("click", () => {
    console.log("[YT Music Downloader] Download button clicked.");
    const videoId = getCurrentVideoId();
    if (!videoId) {
      console.warn("[YT Music Downloader] No playing track video ID detected.");
      updateButtonState("error", "No song currently playing.");
      return;
    }

    const metadata = getSanitizedMetadata();
    console.log("[YT Music Downloader] Scraped Metadata:", metadata);
    
    // Transition to converting state
    updateButtonState("converting");

    // Send download message to background script
    const runtime = (typeof chrome !== 'undefined' ? chrome : browser).runtime;
    runtime.sendMessage({
      action: "download_mp3",
      videoId: videoId,
      filename: metadata.filename
    }, (response) => {
      const lastError = runtime.lastError;
      if (lastError) {
        console.error("[YT Music Downloader] Message channel error:", lastError.message);
        updateButtonState("error", lastError.message);
        return;
      }

      console.log("[YT Music Downloader] Response from background:", response);
      if (response && response.status === "success") {
        updateButtonState("success");
      } else {
        const errText = response ? response.error : "Unknown error";
        console.error("[YT Music Downloader] Download failed:", errText);
        updateButtonState("error", errText);

        // Notify user with action instructions if the server is offline
        if (errText.includes("downloader_server.ps1")) {
          alert("Local Backend Server Not Running!\n\nPlease open PowerShell and start the local downloader server using the instructions in walkthrough.md before clicking download.");
        }
      }
    });
  });

  return btn;
}

// Injects the button into YouTube Music's player controls bar
function injectDownloadButton() {
  if (document.getElementById("yt-music-mp3-download-btn")) {
    return; // Already injected
  }

  const playerBar = document.querySelector("ytmusic-player-bar");
  if (!playerBar) {
    return; // Player bar not rendered yet
  }

  const rightControls = playerBar.querySelector(".right-controls-buttons") || playerBar.querySelector(".right-controls");
  if (rightControls) {
    injectStyles();
    const btn = createDownloadButton();
    rightControls.insertBefore(btn, rightControls.firstChild);
    console.log("[YT Music Downloader] Button injected next to right player controls.");
  } else {
    injectStyles();
    const btn = createDownloadButton();
    playerBar.appendChild(btn);
    console.log("[YT Music Downloader] Button appended directly to playerBar.");
  }
}

// Setup MutationObserver to watch for SPA player updates and maintain button presence
function init() {
  injectDownloadButton();

  const observer = new MutationObserver((mutations) => {
    if (!document.getElementById("yt-music-mp3-download-btn")) {
      injectDownloadButton();
    }
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}

// Run when document is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", init);
} else {
  init();
}
