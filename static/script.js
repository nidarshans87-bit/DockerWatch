
let loading = false;

async function loadContainers() {

    if (loading) return;
    loading = true;

    try {
        const response = await fetch("/api/containers");
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error);
        }

        document.getElementById("connection").textContent =
            "Docker Engine Connected | Live Monitoring";

        document.getElementById("total").textContent =
            data.length;

        document.getElementById("running").textContent =
            data.filter(c => c.status === "running").length;

        document.getElementById("stopped").textContent =
            data.filter(c => c.status !== "running").length;

        document.getElementById("unhealthy").textContent =
            data.filter(c => c.health === "unhealthy").length;

        const table = document.getElementById("containerTable");
        table.replaceChildren();

        data.forEach(c => {

            const row = document.createElement("tr");

            const values = [
                c.name,
                c.image,
                c.status,
                c.health,
                c.cpu === null ? "N/A" : c.cpu + "%",
                c.memory === null ? "N/A" : c.memory + " MB"
            ];

            values.forEach((value, index) => {
                const cell = document.createElement("td");
                cell.textContent = value;

                if (index === 2) {
                    cell.className =
                        c.status === "running" ? "running" : "stopped";
                }

                row.appendChild(cell);
            });

            const actions = document.createElement("td");

            function addButton(label, style, callback) {
                const button = document.createElement("button");
                button.textContent = label;
                button.className = style;
                button.onclick = callback;
                actions.appendChild(button);
            }

            if (c.name.startsWith("watch-")) {
                addButton("Start", "start",
                    () => control(c.id, "start"));

                addButton("Stop", "stop",
                    () => control(c.id, "stop"));

                addButton("Restart", "restart",
                    () => control(c.id, "restart"));
            }

            addButton("Logs", "logs", () => viewLogs(c.id));

            row.appendChild(actions);
            table.appendChild(row);
        });

    } catch (error) {

        document.getElementById("connection").textContent =
            "Docker connection error: " + error.message;

    } finally {
        loading = false;
    }
}


async function control(id, action) {

    try {
        const response = await fetch(
            `/api/container/${id}/${action}`,
            { method: "POST" }
        );

        const result = await response.json();

        alert(result.message || result.error);

        loadContainers();

    } catch (error) {
        alert(error.message);
    }
}


async function viewLogs(id) {

    try {
        const response = await fetch(`/api/logs/${id}`);
        const data = await response.json();

        document.getElementById("logs").textContent =
            data.logs || data.error || "No logs available.";

    } catch (error) {
        document.getElementById("logs").textContent =
            error.message;
    }
}

loadContainers();

setInterval(loadContainers, 5000);

function createChart(id, label, color) {
    return new Chart(document.getElementById(id), {
        type: "line",
        data: {
            labels: [],
            datasets: [{
                label: label,
                data: [],
                borderColor: color,
                backgroundColor: color + "22",
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            animation: false,
            plugins: {
                legend: {
                    labels: { color: "#ffffff" }
                }
            },
            scales: {
                x: {
                    ticks: { color: "#94a3b8" }
                },
                y: {
                    beginAtZero: true,
                    ticks: { color: "#94a3b8" }
                }
            }
        }
    });
}

let cpuChart;
let memoryChart;

if (typeof Chart !== "undefined") {
    cpuChart = createChart(
        "cpuChart", "CPU (%)", "#38bdf8"
    );

    memoryChart = createChart(
        "memoryChart", "Memory (MB)", "#22c55e"
    );
}

function addPoint(chart, time, value) {
    chart.data.labels.push(time);
    chart.data.datasets[0].data.push(value);

    if (chart.data.labels.length > 15) {
        chart.data.labels.shift();
        chart.data.datasets[0].data.shift();
    }

    chart.update();
}

async function updateGraphs() {
    if (!cpuChart || !memoryChart) return;

    try {
        const response = await fetch("/api/containers");
        if (!response.ok) return;

        const data = await response.json();

        const running = data.filter(
            c => c.status === "running"
        );

        const cpu = running.reduce(
            (sum, c) => sum + (c.cpu || 0), 0
        );

        const memory = running.reduce(
            (sum, c) => sum + (c.memory || 0), 0
        );

        const time = new Date().toLocaleTimeString();

        addPoint(cpuChart, time, cpu);
        addPoint(memoryChart, time, memory);

    } catch (error) {
        console.log(error);
    }
}

async function loadAlerts() {
    try {
        const response = await fetch("/api/alerts");
        if (!response.ok) return;

        const data = await response.json();

        document.getElementById("alertHistory")
            .textContent = data.length
                ? data.join("\n")
                : "No recovery alerts yet.";

    } catch (error) {
        console.log(error);
    }
}

async function refreshMonitoring() {
    await Promise.all([updateGraphs(), loadAlerts()]);
    setTimeout(refreshMonitoring, 5000);
}

refreshMonitoring();
