document.addEventListener("DOMContentLoaded", () => {
    // ------------------- LIVE CHART SETUP (Setup code remains the same) -------------------
    const ctx = document.getElementById('sensorChart').getContext('2d');
    const CHART_DATA_LIMIT = 10;

    Chart.defaults.font.family = "'Outfit', sans-serif";
    Chart.defaults.color = '#b0bec5';

    const sensorChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'Temperature (°C)',
                    data: [],
                    borderColor: '#ff5252',
                    backgroundColor: 'rgba(255, 82, 82, 0.1)',
                    yAxisID: 'yTemp',
                    tension: 0.4,
                    fill: true,
                    borderWidth: 3,
                    pointRadius: 4,
                    pointBackgroundColor: '#ff5252'
                },
                {
                    label: 'Humidity (%)',
                    data: [],
                    borderColor: '#42a5f5',
                    backgroundColor: 'rgba(66, 165, 245, 0.1)',
                    yAxisID: 'yHumSoil',
                    tension: 0.4,
                    fill: true,
                    borderWidth: 3,
                    pointRadius: 4,
                    pointBackgroundColor: '#42a5f5'
                },
                {
                    label: 'Soil Moisture (%)',
                    data: [],
                    borderColor: '#66bb6a',
                    backgroundColor: 'rgba(102, 187, 106, 0.1)',
                    yAxisID: 'yHumSoil',
                    tension: 0.4,
                    fill: true,
                    borderWidth: 3,
                    pointRadius: 4,
                    pointBackgroundColor: '#66bb6a'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        padding: 20,
                        usePointStyle: true,
                        font: { size: 12, weight: '600' }
                    }
                }
            },
            scales: {
                yTemp: {
                    type: 'linear',
                    position: 'left',
                    title: {
                        display: true,
                        text: 'TEMP (°C)',
                        font: { weight: '700' }
                    },
                    min: 0,
                    max: 50,
                    grid: { color: 'rgba(255, 255, 255, 0.05)' }
                },
                yHumSoil: {
                    type: 'linear',
                    position: 'right',
                    title: {
                        display: true,
                        text: 'HUMIDITY/SOIL (%)',
                        font: { weight: '700' }
                    },
                    min: 0,
                    max: 100,
                    grid: { display: false }
                },
                x: {
                    grid: { color: 'rgba(255, 255, 255, 0.05)' }
                }
            }
        }
    });

    // ------------------- UTILITY FUNCTIONS -------------------

    function formatTime(timestamp) {
        const date = new Date(timestamp);
        return date.toLocaleTimeString();
    }

    /**
     * Renders the 5-day weather forecast data into the HTML table.
     */
    function renderForecastTable(forecastData) {
        const tableBody = document.getElementById('forecast-table-body');
        if (!forecastData || forecastData.length === 0) {
            tableBody.innerHTML = '<tr><td colspan="4">Forecast data unavailable. Check server logs.</td></tr>';
            return;
        }

        let html = '';
        forecastData.forEach(day => {
            html += `
                <tr>
                    <td>${day.date}</td>
                    <td>${day.conditions}</td>
                    <td>${Math.round(day.minTemp)}°C - ${Math.round(day.maxTemp)}°C</td>
                    <td class="rain-chance-cell">${day.maxRainChance}%</td>
                </tr>
            `;
        });
        tableBody.innerHTML = html;
    }

    // Function to update the main sensor and recommendation displays
    function updateUI(data) {
        // Update live data cards
        document.getElementById('temp-data').textContent = `${parseFloat(data.temperature).toFixed(1)} °C`;
        document.getElementById('hum-data').textContent = `${parseFloat(data.humidity).toFixed(1)} %`;
        document.getElementById('soil-data').textContent = `${data.soil} %`;
        document.getElementById('rain-data').textContent = data.rain;

        // Update 24h Rain Chance display
        if (data.rain_chance !== undefined) {
            document.getElementById('rain-chance-data').textContent = `${data.rain_chance} %`;
        } else {
            document.getElementById('rain-chance-data').textContent = 'N/A';
        }

        // Render the 5-day table
        if (data.five_day_forecast) {
            renderForecastTable(data.five_day_forecast);
        }

        // UPDATE: The single 'recommendation' field now holds the final Water Suggestion
        document.getElementById('reco-text').innerHTML = data.recommendation || "Awaiting sensor data...";

        // Update other fields (Crop and Disease Risk remain separate lines)
        document.getElementById('crop-text').textContent = data.crop || "No crop data.";
        document.getElementById('disease-text').textContent = data.disease || "No disease data.";
    }

    function addReadingToChart(data) {
        if (sensorChart.data.labels.length >= CHART_DATA_LIMIT) {
            sensorChart.data.labels.shift();
            sensorChart.data.datasets.forEach(dataset => {
                dataset.data.shift();
            });
        }

        const timestamp = data.ts || new Date().toISOString();
        sensorChart.data.labels.push(formatTime(timestamp));
        sensorChart.data.datasets[0].data.push(data.temperature);
        sensorChart.data.datasets[1].data.push(data.humidity);
        sensorChart.data.datasets[2].data.push(data.soil);

        sensorChart.update();

        updateUI(data);
    }

    function populateChart(history) {
        const labels = history.map(d => formatTime(d.ts));
        const temperatures = history.map(d => d.temperature);
        const humidities = history.map(d => d.humidity);
        const soils = history.map(d => d.soil);

        sensorChart.data.labels = labels;
        sensorChart.data.datasets[0].data = temperatures;
        sensorChart.data.datasets[1].data = humidities;
        sensorChart.data.datasets[2].data = soils;

        sensorChart.update();
    }

    // ------------------- DATA FETCHING & SOCKET.IO -------------------

    // Fetch initial data: Get the latest reading (including the forecast) when the page loads
    fetch('/api/latest')
        .then(res => res.json())
        .then(latestData => {
            updateUI(latestData);
            return fetch('/api/history?n=10');
        })
        .then(res => res.json())
        .then(history => {
            if (history && history.length > 0) {
                populateChart(history);
            }
        })
        .catch(error => console.error("Error fetching initial data (latest/history):", error));


    // Connect to Socket.io
    const socket = io();

    socket.on('connect', () => {
        console.log('Socket.io connected to server.');
    });

    // Handle new incoming readings from the ESP8266
    socket.on('reading', (data) => {
        addReadingToChart(data);
    });

    socket.on('disconnect', () => {
        console.log('Socket.io disconnected.');
    });

    // Periodic fallback poll every 5s in case Socket.io misses an update
    setInterval(() => {
        fetch('/api/latest')
            .then(res => res.json())
            .then(latestData => {
                if (latestData && latestData.temperature !== undefined) {
                    updateUI(latestData);
                }
            })
            .catch(() => {});
    }, 5000);
});