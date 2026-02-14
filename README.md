# vRecall - Vocabulary Learning PWA

A Progressive Web App that helps you learn and memorize new English vocabulary through spaced repetition notifications.

## Features

- 📚 **Dictionary Integration** - Automatic definition lookup via Free Dictionary API
- 💾 **Local Storage** - All vocabulary stored in IndexedDB
- 🔔 **Smart Notifications** - Spaced repetition reminders (1hr → 12hr → 1d → 3d → 7d → 14d → 30d → 60d)
- 📱 **PWA Support** - Install as app on mobile devices
- 🌙 **Dark Theme** - Modern, minimal design
- ⚙️ **Configurable** - Daily limits, quiet hours, theme settings

## Getting Started

### Development

```bash
npm install
npm start
```

App runs at http://localhost:3000

**Optional – generate PWA icons** (if icons are missing):
```bash
node scripts/generate-icons.js
# Or open icons/generate-icons.html in a browser
```

### Testing on Mobile

**Option 1: Same WiFi Network**
```bash
# Get your local IP
ipconfig getifaddr en0

# Access from phone: http://YOUR-IP:3000
```

**Option 2: Cloudflare Tunnel (Public URL)**
```bash
npx cloudflared tunnel --url http://localhost:3000
# Use the generated HTTPS URL on any device
```

## Notification Support

### ✅ Supported Browsers
- **Chrome/Edge Desktop** - Full support
- **Firefox Desktop** - Full support
- **Safari Desktop (macOS)** - Full support
- **Android PWA** - Full support

### ❌ NOT Supported
- **iOS Safari** - No notification API support
- **iOS PWA (Add to Home Screen)** - No notification API support
- This is an **Apple/iOS limitation**, not a bug

### Testing Notifications

1. Open the app in a **supported browser** (Chrome/Firefox/Safari on desktop)
2. Click **"Test Notification"** button at the top
3. Grant permission when prompted
4. You should see a test notification immediately

### Why iOS Doesn't Work

Apple restricts web notifications on iOS to encourage native app development:
- iOS Safari does not support the Web Notifications API
- PWAs installed via "Add to Home Screen" cannot send notifications
- Only native iOS apps can send notifications on iPhone/iPad

**Workaround for iOS users:**
- Use the app in desktop Safari/Chrome instead
- Or build a native iOS app (requires App Store distribution)

## Project Structure

```
vRecall/
├── index.html          # Main app HTML
├── manifest.json       # PWA manifest
├── sw.js               # Service worker
├── package.json        # Dependencies & scripts
├── css/
│   └── styles.css      # Styles
├── js/
│   ├── db.js           # IndexedDB module
│   ├── api.js          # Dictionary API
│   ├── notifications.js # Notification manager
│   └── app.js          # Main app logic
├── icons/              # PWA icons
│   ├── icon.svg        # Source icon
│   ├── generate-icons.html # Browser-based icon generator (fallback)
│   └── icon-*.png      # Generated PNGs (72, 96, 128, 144, 152, 192, 384, 512)
└── scripts/
    └── generate-icons.js # Icon generator (run: node scripts/generate-icons.js)
```

## Spaced Repetition Schedule

The app uses a scientifically-proven spaced repetition algorithm:

1. **Review 1:** 1 hour after adding word
2. **Review 2:** 12 hours after Review 1
3. **Review 3:** 1 day after Review 2
4. **Review 4:** 3 days after Review 3
5. **Review 5:** 7 days after Review 4
6. **Review 6:** 14 days after Review 5
7. **Review 7:** 30 days after Review 6
8. **Review 8+:** 60 days (maintenance)

Based on the Ebbinghaus Forgetting Curve and SuperMemo SM-2 algorithm.

## Configuration

Settings accessible via the gear icon:

- **Notifications** - Enable/disable notifications
- **Daily Limit** - Max notifications per day (default: 5)
- **Quiet Hours** - No notifications during these hours (default: 22:00-07:00)
- **Theme** - Dark or light mode

## API

Uses the [Free Dictionary API](https://dictionaryapi.dev/):
- No authentication required
- No rate limiting
- Returns definitions, examples, phonetics

## Browser Compatibility

| Feature | Chrome | Firefox | Safari | Safari iOS |
|---------|--------|---------|--------|------------|
| PWA Install | ✅ | ✅ | ✅ | ✅ |
| Offline Mode | ✅ | ✅ | ✅ | ✅ |
| IndexedDB | ✅ | ✅ | ✅ | ✅ |
| Notifications | ✅ | ✅ | ✅ | ❌ |

## Troubleshooting

### Notifications not working?

1. Click the **"Test Notification"** button
2. Check the status message:
   - **"Notifications Not Supported"** → You're on iOS, use desktop browser
   - **"Notifications Blocked"** → Enable in browser settings
   - **"Currently in quiet hours"** → Wait until quiet hours end or adjust in settings

### Words not showing notifications?

- First review is scheduled **1 hour** after adding a word
- Check that you're not in quiet hours (default: 22:00-07:00)
- Verify daily limit hasn't been reached (default: 5/day)
- Ensure notifications are enabled in Settings

### PWA not installing on iPhone?

- Must use **Safari** browser (not Chrome/Firefox)
- Tap Share button → "Add to Home Screen"
- Note: Notifications still won't work on iOS (Apple limitation)

## License

MIT

## Credits

- Dictionary data: [Free Dictionary API](https://dictionaryapi.dev/)
- Spaced repetition: Based on SuperMemo SM-2 algorithm
- Icons: Generated via canvas/SVG
