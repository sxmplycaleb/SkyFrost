const state = {
    city: null,
    coords: null,
    place: null,
    weather: null,
    aqi: null,
    favorites: JSON.parse(localStorage.getItem("skyfrost:favorites") || "[]"),
    history: JSON.parse(localStorage.getItem("skyfrost:history") || "[]"),
    alertsEnabled: false
};

const els = {
    form: document.querySelector("#searchForm"),
    input: document.querySelector("#cityInput"),
    geoButton: document.querySelector("#geoButton"),
    themeToggle: document.querySelector("#themeToggle"),
    themeIcon: document.querySelector("#themeIcon"),
    notifyButton: document.querySelector("#notifyButton"),
    refreshButton: document.querySelector("#refreshButton"),
    favoriteButton: document.querySelector("#favoriteButton"),
    historyChips: document.querySelector("#historyChips"),
    locationName: document.querySelector("#locationName"),
    conditionText: document.querySelector("#conditionText"),
    temperature: document.querySelector("#temperature"),
    feelsLike: document.querySelector("#feelsLike"),
    humidity: document.querySelector("#humidity"),
    wind: document.querySelector("#wind"),
    aqi: document.querySelector("#aqi"),
    aiSummary: document.querySelector("#aiSummary"),
    wearTip: document.querySelector("#wearTip"),
    hourlyStrip: document.querySelector("#hourlyStrip"),
    forecastGrid: document.querySelector("#forecastGrid"),
    updatedAt: document.querySelector("#updatedAt"),
    timezoneLabel: document.querySelector("#timezoneLabel"),
    sunrise: document.querySelector("#sunrise"),
    sunset: document.querySelector("#sunset"),
    pressure: document.querySelector("#pressure"),
    uvIndex: document.querySelector("#uvIndex"),
    tempChart: document.querySelector("#tempChart"),
    mapFrame: document.querySelector("#mapFrame"),
    mapLink: document.querySelector("#mapLink"),
    favoritesList: document.querySelector("#favoritesList"),
    statusLine: document.querySelector("#statusLine")
};

const weatherCodes = {
    0: "Clear sky",
    1: "Mostly clear",
    2: "Partly cloudy",
    3: "Overcast",
    45: "Fog",
    48: "Rime fog",
    51: "Light drizzle",
    53: "Drizzle",
    55: "Heavy drizzle",
    61: "Light rain",
    63: "Rain",
    65: "Heavy rain",
    71: "Light snow",
    73: "Snow",
    75: "Heavy snow",
    80: "Rain showers",
    81: "Showers",
    82: "Violent showers",
    95: "Thunderstorm",
    96: "Storm with hail",
    99: "Severe storm"
};

function setStatus(message, isError = false) {
    els.statusLine.textContent = message;
    els.statusLine.style.color = isError ? "var(--coral)" : "var(--muted)";
}

function formatTime(value) {
    return new Intl.DateTimeFormat([], { hour: "numeric", minute: "2-digit" }).format(new Date(value));
}

function formatDay(value) {
    return new Intl.DateTimeFormat([], { weekday: "short" }).format(new Date(value));
}

function weatherLabel(code) {
    return weatherCodes[code] || "Changing weather";
}

function weatherKind(code) {
    if ([95, 96, 99].includes(code)) return "stormy";
    if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return "rainy";
    if ([2, 3, 45, 48].includes(code)) return "cloudy";
    return "sunny";
}

function aqiLabel(value) {
    if (value == null || Number.isNaN(value)) return "--";
    if (value <= 20) return `${Math.round(value)} Good`;
    if (value <= 40) return `${Math.round(value)} Fair`;
    if (value <= 60) return `${Math.round(value)} Moderate`;
    if (value <= 80) return `${Math.round(value)} Poor`;
    return `${Math.round(value)} Very poor`;
}

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        "\"": "&quot;",
        "'": "&#39;"
    })[char]);
}

async function fetchJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Request failed: ${response.status}`);
    return response.json();
}

async function geocodeCity(city) {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.searchParams.set("name", city);
    url.searchParams.set("count", "1");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");

    const data = await fetchJson(url);
    if (!data.results || data.results.length === 0) {
        throw new Error("City not found");
    }

    const result = data.results[0];
    return {
        name: [result.name, result.admin1, result.country].filter(Boolean).join(", "),
        latitude: result.latitude,
        longitude: result.longitude,
        timezone: result.timezone
    };
}

async function reverseName(latitude, longitude) {
    return {
        name: "Current location",
        latitude,
        longitude,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "auto"
    };
}

async function loadForecast(place) {
    document.body.classList.add("is-loading");
    setStatus("Fetching live weather...");
    state.city = place.name;
    state.place = place;
    state.coords = { latitude: place.latitude, longitude: place.longitude };

    try {
        const forecastUrl = new URL("https://api.open-meteo.com/v1/forecast");
        forecastUrl.searchParams.set("latitude", place.latitude);
        forecastUrl.searchParams.set("longitude", place.longitude);
        forecastUrl.searchParams.set("timezone", "auto");
        forecastUrl.searchParams.set("current", [
            "temperature_2m",
            "apparent_temperature",
            "relative_humidity_2m",
            "weather_code",
            "wind_speed_10m",
            "pressure_msl"
        ].join(","));
        forecastUrl.searchParams.set("hourly", [
            "temperature_2m",
            "precipitation_probability",
            "weather_code",
            "relative_humidity_2m"
        ].join(","));
        forecastUrl.searchParams.set("daily", [
            "temperature_2m_max",
            "temperature_2m_min",
            "weather_code",
            "sunrise",
            "sunset",
            "uv_index_max",
            "precipitation_probability_max"
        ].join(","));
        forecastUrl.searchParams.set("forecast_days", "7");

        const aqiUrl = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
        aqiUrl.searchParams.set("latitude", place.latitude);
        aqiUrl.searchParams.set("longitude", place.longitude);
        aqiUrl.searchParams.set("timezone", "auto");
        aqiUrl.searchParams.set("current", "european_aqi,pm2_5,pm10");

        const [weather, aqi] = await Promise.all([
            fetchJson(forecastUrl),
            fetchJson(aqiUrl).catch(() => ({ current: {} }))
        ]);

        state.weather = weather;
        state.aqi = aqi.current || {};
        addToHistory(place.name);
        render();
        maybeNotifyRain();
        setStatus("Live data updated. Auto-refreshes every 10 minutes.");
    } catch (error) {
        console.error(error);
        setStatus("Weather data is unavailable right now.", true);
    } finally {
        document.body.classList.remove("is-loading");
    }
}

function saveCollections() {
    localStorage.setItem("skyfrost:favorites", JSON.stringify(state.favorites));
    localStorage.setItem("skyfrost:history", JSON.stringify(state.history));
}

function addToHistory(city) {
    state.history = [city, ...state.history.filter((item) => item !== city)].slice(0, 6);
    saveCollections();
    renderHistory();
}

function render() {
    const current = state.weather.current;
    const daily = state.weather.daily;
    const code = current.weather_code;
    const condition = weatherLabel(code);
    const kind = weatherKind(code);
    const temp = Math.round(current.temperature_2m);
    const high = Math.round(daily.temperature_2m_max[0]);
    const low = Math.round(daily.temperature_2m_min[0]);
    const rainChance = daily.precipitation_probability_max[0] || 0;

    els.locationName.textContent = state.place.name;
    els.conditionText.textContent = `${condition}. H:${high} L:${low}`;
    els.temperature.textContent = temp;
    els.feelsLike.textContent = `${Math.round(current.apparent_temperature)}°`;
    els.humidity.textContent = `${current.relative_humidity_2m}%`;
    els.wind.textContent = `${Math.round(current.wind_speed_10m)} km/h`;
    els.aqi.textContent = aqiLabel(state.aqi.european_aqi);
    els.sunrise.textContent = formatTime(daily.sunrise[0]);
    els.sunset.textContent = formatTime(daily.sunset[0]);
    els.pressure.textContent = `${Math.round(current.pressure_msl)} hPa`;
    els.uvIndex.textContent = Math.round(daily.uv_index_max[0] || 0);
    els.updatedAt.textContent = `Updated ${formatTime(new Date())}`;
    els.timezoneLabel.textContent = state.weather.timezone_abbreviation || "Local time";
    els.aiSummary.textContent = buildSummary(condition, temp, rainChance, current.wind_speed_10m);
    els.wearTip.textContent = buildWearTip(temp, rainChance, current.wind_speed_10m, kind);
    els.favoriteButton.textContent = state.favorites.includes(state.city) ? "Saved" : "Save favorite";

    renderHourly();
    renderForecast();
    renderChart();
    renderMap();
    renderFavorites();
}

function buildSummary(condition, temp, rainChance, wind) {
    const rainText = rainChance > 65 ? "Rain is likely" : rainChance > 35 ? "There is a possible shower window" : "Rain risk stays low";
    const windText = wind > 28 ? "with noticeable wind" : "with manageable wind";
    return `${condition} around ${Math.round(temp)}°C. ${rainText} today, ${windText}.`;
}

function buildWearTip(temp, rainChance, wind, kind) {
    if (rainChance > 60 || kind === "rainy" || kind === "stormy") return "Carry a rain jacket or umbrella, and choose shoes that can handle wet streets.";
    if (temp >= 29) return "Light breathable clothes, sunglasses, and water will make the day crisp.";
    if (temp <= 12) return "Layer up with a warm outer layer; the air will feel crisp.";
    if (wind > 30) return "A light windbreaker is the smartest layer today.";
    return "Comfortable everyday layers should work well today.";
}

function renderHourly() {
    const { hourly } = state.weather;
    const now = Date.now();
    const cards = hourly.time
        .map((time, index) => ({ time, index }))
        .filter(({ time }) => new Date(time).getTime() >= now - 60 * 60 * 1000)
        .slice(0, 24)
        .map(({ time, index }) => {
            const code = hourly.weather_code[index];
            return `
        <article class="hour-card">
        <span>${formatTime(time)}</span>
        <div class="weather-mini ${weatherKind(code)}"></div>
        <strong>${Math.round(hourly.temperature_2m[index])}°</strong>
        <small>${hourly.precipitation_probability[index] || 0}% rain</small>
        </article>
        `;
        })
        .join("");

    els.hourlyStrip.innerHTML = cards;
}

function renderForecast() {
    const { daily } = state.weather;
    els.forecastGrid.innerHTML = daily.time.map((time, index) => {
        const code = daily.weather_code[index];
        const high = Math.round(daily.temperature_2m_max[index]);
        const low = Math.round(daily.temperature_2m_min[index]);
        const rainChance = daily.precipitation_probability_max[index] || 0;

        return `
        <article class="day-card">
        <span>${index === 0 ? "Today" : formatDay(time)}</span>
        <div class="weather-mini ${weatherKind(code)}"></div>
        <strong>${high}° / ${low}°</strong>
        <small>${weatherLabel(code)}</small>
        <small>${rainChance}% rain</small>
        </article>
        `;
    }).join("");
}

function renderChart() {
    const canvas = els.tempChart;
    const ctx = canvas.getContext("2d");
    const { daily } = state.weather;
    const width = canvas.width;
    const height = canvas.height;
    const pad = 34;
    const maxes = daily.temperature_2m_max;
    const mins = daily.temperature_2m_min;
    const all = [...maxes, ...mins];
    const min = Math.floor(Math.min(...all) - 2);
    const max = Math.ceil(Math.max(...all) + 2);

    ctx.clearRect(0, 0, width, height);
    ctx.lineWidth = 1;
    ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue("--line");
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--muted");
    ctx.font = "700 13px system-ui";

    for (let i = 0; i < 4; i += 1) {
        const y = pad + ((height - pad * 2) / 3) * i;
        ctx.beginPath();
        ctx.moveTo(pad, y);
        ctx.lineTo(width - pad, y);
        ctx.stroke();
    }

    const point = (value, index) => {
        const x = pad + ((width - pad * 2) / (daily.time.length - 1)) * index;
        const y = height - pad - ((value - min) / (max - min)) * (height - pad * 2);
        return { x, y };
    };

    drawLine(ctx, maxes, point, "#f26b5e");
    drawLine(ctx, mins, point, "#087f8c");

    daily.time.forEach((time, index) => {
        const p = point(mins[index], index);
        ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--muted");
        ctx.fillText(formatDay(time), p.x - 14, height - 8);
    });
}

function drawLine(ctx, values, point, color) {
    ctx.beginPath();
    values.forEach((value, index) => {
        const p = point(value, index);
        if (index === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
    });

    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.strokeStyle = color;
    ctx.stroke();

    values.forEach((value, index) => {
        const p = point(value, index);
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
    });
}

function renderMap() {
    const { latitude, longitude } = state.coords;
    const delta = 0.08;
    const bbox = `${longitude - delta},${latitude - delta},${longitude + delta},${latitude + delta}`;
    const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${latitude},${longitude}`;
    els.mapFrame.src = src;
    els.mapLink.href = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=11/${latitude}/${longitude}`;
}

function renderHistory() {
    els.historyChips.innerHTML = state.history.map((city) => (
        `<button class="chip" type="button" data-city="${escapeHtml(city)}">${escapeHtml(city)}</button>`
    )).join("");
}

function renderFavorites() {
    els.favoritesList.innerHTML = state.favorites.length
        ? state.favorites.map((city) => `
    <div class="favorite-item">
    <button type="button" data-load-favorite="${escapeHtml(city)}">${escapeHtml(city)}</button>
    <button type="button" aria-label="Remove ${escapeHtml(city)}" data-remove-favorite="${escapeHtml(city)}">×</button>
    </div>
    `).join("")
        : `<p class="status-line">Saved cities will appear here.</p>`;
}

function maybeNotifyRain() {
    if (!state.weather) return;
    if (!state.alertsEnabled || Notification.permission !== "granted") return;
    
    const rainChance = state.weather.daily.precipitation_probability_max[0] || 0;
    const code = state.weather.current.weather_code;
    
    if (rainChance > 65 || weatherKind(code) === "stormy") {
        new Notification("SkyCast rain alert", {
            body: `${state.city}: ${rainChance}% rain chance today.`
        });
    }
}

async function search(city) {
    try {
        const place = await geocodeCity(city);
        await loadForecast(place);
    } catch (error) {
        console.error(error);
        document.body.classList.remove("is-loading");
        setStatus(error.message === "City not found" ? "I could not find that city. Try a nearby larger city." : "Weather data is unavailable right now.", true);
    }
}

function toggleFavorite() {
    if (!state.city) return;
    if (state.favorites.includes(state.city)) {
        state.favorites = state.favorites.filter((city) => city !== state.city);
    } else {
        state.favorites = [state.city, ...state.favorites].slice(0, 8);
    }
    saveCollections();
    renderFavorites();
    els.favoriteButton.textContent = state.favorites.includes(state.city) ? "Saved" : "Save favorite";
}

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;
    els.themeIcon.textContent = theme === "dark" ? "☀" : "☾";
    localStorage.setItem("skyfrost:theme", theme);
    if (state.weather) renderChart();
}

els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    const city = els.input.value.trim();
    if (city) search(city);
});

els.historyChips.addEventListener("click", (event) => {
    const city = event.target.dataset.city;
    if (city) {
        els.input.value = city;
        search(city);
    }
});

els.favoritesList.addEventListener("click", (event) => {
    const loadCity = event.target.dataset.loadFavorite;
    const removeCity = event.target.dataset.removeFavorite;
    if (loadCity) search(loadCity);
    if (removeCity) {
        state.favorites = state.favorites.filter((city) => city !== removeCity);
        saveCollections();
        renderFavorites();
    }
    
    if (!window.isSecureContext) {
        setStatus("Location only works on localhost or HTTPS.", true);
        return;

    }
});

els.geoButton.addEventListener("click", () => {
    if (!navigator.geolocation) {
        setStatus("Geolocation is not available in this browser.", true);
        return;
    }

    setStatus("Requesting your location...");
    navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
            const place = await reverseName(coords.latitude, coords.longitude);
            loadForecast(place);
        },
        () => setStatus("Location permission was not granted.", true),
        { enableHighAccuracy: true, timeout: 10000 }
    );
});

els.notifyButton.addEventListener("click", async () => {
    if (!("Notification" in window)) {
        setStatus("Push notifications are not supported in this browser.", true);
        return;
    }

    const permission = await Notification.requestPermission();
    state.alertsEnabled = permission === "granted";
    els.notifyButton.classList.toggle("active", state.alertsEnabled);
    setStatus(state.alertsEnabled ? "Rain and storm alerts are enabled." : "Notifications were not enabled.", !state.alertsEnabled);
    maybeNotifyRain();
});

els.refreshButton.addEventListener("click", () => {
    if (state.city && state.coords) {
        loadForecast({
            name: state.city,
            latitude: state.coords.latitude,
            longitude: state.coords.longitude
        });
    }
});

els.favoriteButton.addEventListener("click", toggleFavorite);
els.themeToggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(nextTheme);
});

window.addEventListener("resize", () => {
    if (state.weather) renderChart();
});

setInterval(() => {
    if (state.city && state.coords) {
        loadForecast({
            name: state.city,
            latitude: state.coords.latitude,
            longitude: state.coords.longitude
        });
    }
}, 10 * 60 * 1000);

renderHistory();
renderFavorites();
applyTheme(localStorage.getItem("skyfrost:theme") || "light");
search(state.history[0] || "Nairobi");
