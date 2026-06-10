# SkyFrost

A modern, mobile-style weather forecast web app built with plain HTML, CSS, and Javascript.

## Features

- Current weather by city
- 7-day forecast
- Next 24-hour weather strip
- Search history and favorite cities saved in local storage
- Geolocation weather near me
- Air quality index
- Sunrise and sunset times
- Wind, humidity, pressure, UV index, and feels-like temperature
- Temperature trend chart
- OpenStreetMap location view
- Dark and light mode
- Browser rain/storm notifications
- Auto-refresh every 10 minutes
- Rule-based weather summary and outfit suggestion

## Run

Open `index.html` in a browser. No package install or API key is required.

Or run a local preview server:

```bash
node preview-server.js
```

Then visit `http://127.0.0.1:5175`.

The app uses Open-Meteo's public APIs for forecast, geocoding, and air quality data.
