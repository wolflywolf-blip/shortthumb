# ShortThumb — Chrome Extension

**Pick the perfect frame for your YouTube Shorts thumbnail — right inside YouTube Studio.**

YouTube Studio on PC doesn't let you choose a frame from your Short as a thumbnail. ShortThumb fixes that by injecting a native-feeling filmstrip scrubber directly into the Studio interface.

---

## Features

- 🎬 **Filmstrip scrubber** — visual frame-by-frame timeline of your Short
- 🖼️ **Live preview** — see exactly which frame you're setting before you confirm
- 🔴 **One-click set** — auto-uploads the frame as your thumbnail via YouTube API
- 📁 **Upload your own** — set any custom image you've designed as the thumbnail
- 🌙 **Dark / Light mode** — follows your preference, remembers your choice
- 💡 **Long-form hint** — detects regular videos and reminds you Studio already handles those

---

## Setup

### 1. Get a Google API Client ID (required for the "Set as Thumbnail" button)

1. Go to [console.cloud.google.com](https://console.cloud.google.com)
2. Create a new project (e.g. "ShortThumb")
3. Enable the **YouTube Data API v3**
4. Go to **Credentials → Create OAuth 2.0 Client ID**
5. Application type: **Chrome Extension**
6. Add your extension ID (load unpacked first to get it)
7. Copy the Client ID

### 2. Add your Client ID to the manifest

Open `manifest.json` and replace:
```
"YOUR_CLIENT_ID_HERE.apps.googleusercontent.com"
```
with your actual Client ID.

### 3. Load the extension in Chrome

1. Open Chrome → `chrome://extensions`
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked**
4. Select the `shortthumb` folder
5. Done — the extension is now active

### 4. Use it

1. Go to [studio.youtube.com](https://studio.youtube.com)
2. Open any Short for editing
3. ShortThumb appears below the thumbnail section
4. Click **Sign in** → connects your Google account (one time only)
5. Scrub the filmstrip → pick your frame → **Set as Thumbnail**

---

## Publishing to Chrome Web Store

When ready to publish:
1. Zip the `shortthumb` folder
2. Go to [chrome.google.com/webstore/devconsole](https://chrome.google.com/webstore/devconsole)
3. Pay the one-time $5 developer fee
4. Upload your zip and fill in the listing

---

## Monetization Ideas

- **Free tier**: Frame picking + custom upload
- **Pro tier** ($3-5/mo): AI best-frame suggestion, bulk thumbnail processing
- **Donations**: Add a Ko-fi/Buy Me a Coffee link in the popup

---

## File Structure

```
shortthumb/
├── manifest.json          — Extension config + permissions
├── src/
│   ├── content.js         — Main UI injected into YouTube Studio
│   ├── shortthumb.css     — All styles (light + dark mode)
│   ├── background.js      — OAuth + YouTube API calls
│   ├── popup.html         — Extension popup
│   └── popup.js           — Popup logic
└── icons/                 — Add your icons here (16, 48, 128px)
```

---

## Notes

- The YouTube Data API v3 is **free** up to 10,000 units/day. Setting a thumbnail costs 50 units. That's 200 thumbnail sets per day for free.
- ShortThumb does **not** collect any data. All processing happens locally in your browser.
- The extension only activates on `studio.youtube.com`.
