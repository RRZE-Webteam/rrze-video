// clipped-video.js
//
// Custom media element that clips a <video> to a time range.
// The player's timeline, time display, and seeking automatically
// show only the clipped portion — no skin changes needed.

import { CustomMediaElement, HTMLVideoAdapter } from "@videojs/media/dom";
import { MediaAttachMixin } from "@videojs/html";


// --- Hilfsfunktion: TimeRanges verschieben und begrenzen ---
//
// Der Browser liefert buffered/seekable/played als TimeRanges-Objekt.
// Wir müssen die Zeiten um clipStart verschieben und auf clipEnd begrenzen.
// Da TimeRanges nicht direkt erzeugbar sind, bauen wir ein kompatibles Objekt.

function shiftTimeRanges(ranges, clipStart, clipDuration) {
  if (!ranges || ranges.length === 0) {
    return { length: 0, start: () => 0, end: () => 0 };
  }

  const shifted = [];
  for (let i = 0; i < ranges.length; i++) {
    const start = Math.max(0, ranges.start(i) - clipStart);
    const end = Math.min(clipDuration, ranges.end(i) - clipStart);
    if (end > start) {
      shifted.push({ start, end });
    }
  }

  return {
    length: shifted.length,
    start: (i) => shifted[i]?.start ?? 0,
    end: (i) => shifted[i]?.end ?? 0,
  };
}

// --- Adapter: rechnet Zeiten um ---
//
// HTMLVideoAdapter leitet normalerweise alles 1:1 an das <video> weiter.
// Wir importieren ihn nicht direkt, weil er aus @videojs/media kommt.
// Stattdessen importieren wir HTMLMediaAdapter und ergänzen die
// Video-spezifischen Dinge, die wir brauchen.

// Einfacher: Wir nehmen den gleichen Adapter, den auch das Standard-
// <video> nutzt, und überschreiben nur die Zeit-Properties.


class ClippedVideoAdapter extends HTMLVideoAdapter {
  #clipStart = 0;
  #clipEnd = 0;
  #clipActive = false;
  #hasEnded = false;

  // Wird vom Custom Element aufgerufen, wenn Attribute gesetzt werden
  setClipRange(start, end) {
    this.#clipStart = start > 0 ? start : 0;
    this.#clipEnd = end > 0 ? end : 0;
    this.#clipActive = this.#clipStart > 0 || this.#clipEnd > 0;

    // Falls das Video schon geladen ist, sofort zum Clip-Start springen
    const target = this.target;
    if (this.#clipActive && target && target.readyState >= 1) {
      if (target.currentTime < this.#clipStart) {
        target.currentTime = this.#clipStart;
      }
    }
  }

  // Echte Duration des Clips
  get #realClipEnd() {
    if (this.#clipEnd > 0) return this.#clipEnd;
    // Kein clipEnd gesetzt: bis zum echten Ende
    return this.target?.duration ?? 0;
  }

  get #clipDuration() {
    const realEnd = this.#realClipEnd;
    return realEnd > this.#clipStart ? realEnd - this.#clipStart : 0;
  }

  // --- Überschriebene Properties ---

  get currentTime() {
    if (!this.#clipActive) return super.currentTime;
    return Math.max(0, super.currentTime - this.#clipStart);
  }

  set currentTime(value) {
    if (!this.#clipActive) {
      super.currentTime = value;
      return;
    }
    // Auf den Clip-Bereich begrenzen
    const clamped = Math.min(Math.max(0, value), this.#clipDuration);
    super.currentTime = clamped + this.#clipStart;
    this.#hasEnded = false;
  }

  get duration() {
    if (!this.#clipActive) return super.duration;
    // Solange die echte Duration noch nicht geladen ist, NaN liefern
    const realDuration = super.duration;
    if (Number.isNaN(realDuration)) return NaN;
    return this.#clipDuration;
  }

  get ended() {
    if (!this.#clipActive) return super.ended;
    return this.#hasEnded;
  }

  get buffered() {
    if (!this.#clipActive) return super.buffered;
    return shiftTimeRanges(super.buffered, this.#clipStart, this.#clipDuration);
  }

  get seekable() {
    if (!this.#clipActive) return super.seekable;
    return shiftTimeRanges(super.seekable, this.#clipStart, this.#clipDuration);
  }

  get played() {
    if (!this.#clipActive) return super.played;
    return shiftTimeRanges(super.played, this.#clipStart, this.#clipDuration);
  }

  /// --- Clip-Verhalten ---

  attach(target) {
    super.attach(target);
    if (!target) return;

    // Beim Laden zum Clip-Start springen
    target.addEventListener("loadedmetadata", () => {
      if (!this.#clipActive) return;
      if (target.currentTime < this.#clipStart) {
        target.currentTime = this.#clipStart;
      }
    });

    // Am Clip-Ende: pausieren und ended auslösen
    target.addEventListener("timeupdate", () => {
      if (!this.#clipActive || this.#hasEnded) return;
      const realEnd = this.#realClipEnd;
      if (realEnd > 0 && target.currentTime >= realEnd - 0.05) {
        this.#hasEnded = true;
        target.pause();
        this.dispatchEvent(new Event("ended"));
      }
    });

    // Bei erneutem Play nach Clip-Ende: an den Anfang springen
    target.addEventListener("play", () => {
      if (!this.#clipActive) return;
      if (this.#hasEnded) {
        target.currentTime = this.#clipStart;
        this.#hasEnded = false;
      }
    });
  }
}

// --- Custom Element registrieren ---

class RRZEClippedVideo extends MediaAttachMixin(
  CustomMediaElement('video', ClippedVideoAdapter)
) {
  // Eigene Attribute für Clip-Zeiten
  static get observedAttributes() {
    return [
      ...super.observedAttributes,
      'clip-start',
      'clip-end',
    ];
  }

  attributeChangedCallback(name, oldValue, newValue) {
    super.attributeChangedCallback(name, oldValue, newValue);

    if (name === 'clip-start' || name === 'clip-end') {
      const start = parseFloat(this.getAttribute('clip-start') || '0');
      const end = parseFloat(this.getAttribute('clip-end') || '0');
      this.adapter.setClipRange(start, end);
    }
  }
}

// Als Custom Element im Browser registrieren
customElements.define('rrze-clipped-video', RRZEClippedVideo);

export { RRZEClippedVideo };


