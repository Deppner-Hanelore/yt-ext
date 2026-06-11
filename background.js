// background.js - Background script for YT Music MP3 Downloader
console.log("YT Music MP3 Downloader background script initialized.");

const runtime = (typeof chrome !== 'undefined' ? chrome : browser).runtime;

runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("[YT Music Downloader] Received runtime message:", message);

  if (message.action === "ping") {
    sendResponse({ status: "pong" });
    return false;
  }

  if (message.action === "download_mp3") {
    console.log(`[YT Music Downloader] Requesting local server download. Video ID: ${message.videoId}`);

    // Call the local backend server running on 127.0.0.1:5000
    fetch(`http://127.0.0.1:5000/download?v=${message.videoId}`)
      .then((response) => {
        if (!response.ok) {
          return response.json().then((err) => {
            throw new Error(err.error || `Server returned HTTP ${response.status}`);
          });
        }
        return response.json();
      })
      .then((data) => {
        if (data && data.status === "success") {
          console.log("[YT Music Downloader] Local download succeeded.");
          sendResponse({ status: "success" });
        } else {
          const errText = data ? data.error : "Unknown backend error";
          throw new Error(errText);
        }
      })
      .catch((error) => {
        console.error("[YT Music Downloader] Local server download failed:", error);
        
        let displayError = error.message;
        if (error.message.includes("Failed to fetch")) {
          displayError = "Local backend server is not running. Please start downloader_server.ps1.";
        }
        
        sendResponse({ status: "error", error: displayError });
      });

    return true; // Keep message channel open for async response
  }

  return false;
});
