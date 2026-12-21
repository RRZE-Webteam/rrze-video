// Video.js Web Components registrieren.
// Diese Imports machen <video-player> und <video-skin> dem Browser bekannt.
import "@videojs/html/video/player";
import "@videojs/html/video/skin";
import "./clipped-video.js";


// Status-Anzeige für Debugging
const status = document.getElementById("status");
const video = document.querySelector("video");

if (!video) {
  status.textContent = "Kein <video>-Element gefunden.";
} else {
  video.addEventListener("loadedmetadata", () => {
    status.textContent =
      `Player läuft.\n` +
      `duration: ${video.duration.toFixed(2)}s\n` +
      `readyState: ${video.readyState}`;
  });

  video.addEventListener("timeupdate", () => {
    status.textContent =
      `currentTime: ${video.currentTime.toFixed(2)}s\n` +
      `duration: ${video.duration.toFixed(2)}s\n` +
      `paused: ${video.paused}`;
  });

  video.addEventListener("error", () => {
    status.textContent = `Fehler: ${video.error?.message || "unbekannt"}`;
  });
}

// Clip-Player Status
const clipStatus = document.getElementById('clip-status');
const clippedVideo = document.querySelector('rrze-clipped-video');

if (clippedVideo) {
  clippedVideo.addEventListener('loadedmetadata', () => {
    clipStatus.textContent =
      `Clip-Player läuft.\n` +
      `duration (soll ~60): ${clippedVideo.duration?.toFixed(2) ?? '?'}s`;
  });

  clippedVideo.addEventListener('timeupdate', () => {
    clipStatus.textContent =
      `currentTime: ${clippedVideo.currentTime?.toFixed(2) ?? '?'}s\n` +
      `duration: ${clippedVideo.duration?.toFixed(2) ?? '?'}s\n` +
      `ended: ${clippedVideo.ended}`;
  });

  clippedVideo.addEventListener('ended', () => {
    clipStatus.textContent += '\n>>> CLIP ENDED';
  });
}


