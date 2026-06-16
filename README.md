<div align="center">

<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0d1117,50:1c2128,100:58a6ff&height=180&section=header&text=Network%20Latency%20Mapper&fontSize=38&fontColor=e6edf3&fontAlignY=38&desc=Global%20Endpoint%20Monitoring%20%7C%20D3.js%20World%20Map%20%7C%20Real-Time&descAlignY=58&descSize=16&descColor=8b949e" width="100%" />

<br/>

<a href="https://git.io/typing-svg">
  <img src="https://readme-typing-svg.demolab.com?font=Fira+Code&weight=600&size=18&pause=1000&color=58A6FF&center=true&vCenter=true&multiline=true&repeat=true&width=600&height=100&lines=Network+Latency+Mapper;AWS+%7C+Azure+%7C+GCP+%7C+Cloudflare+%E2%80%94+Global+Latency;D3.js+World+Map+%7C+WebSocket+Updates;Async+Python+Prober+%7C+React+Dashboard" alt="Typing SVG" />
</a>

<br/><br/>

<img src="https://img.shields.io/badge/Python-3.11+-3776AB?style=for-the-badge&logo=python&logoColor=white"/>
<img src="https://img.shields.io/badge/FastAPI-0.115-009688?style=for-the-badge&logo=fastapi&logoColor=white"/>
<img src="https://img.shields.io/badge/React-18.3-61DAFB?style=for-the-badge&logo=react&logoColor=black"/>
<img src="https://img.shields.io/badge/D3.js-7.9-F9A03C?style=for-the-badge&logo=d3dotjs&logoColor=white"/>
<img src="https://img.shields.io/badge/AWS-Cloud-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white"/>
<img src="https://img.shields.io/badge/Azure-Cloud-0078D4?style=for-the-badge&logo=microsoftazure&logoColor=white"/>
<img src="https://img.shields.io/badge/GCP-Cloud-4285F4?style=for-the-badge&logo=googlecloud&logoColor=white"/>
<img src="https://img.shields.io/badge/License-MIT-green?style=for-the-badge"/>

</div>

---

## Overview

**Network Latency Mapper** is a real-time global endpoint monitoring dashboard. It concurrently pings cloud provider endpoints (AWS, Azure, GCP) and CDN nodes using Python asyncio, then streams the results over WebSocket to a React frontend that renders a live D3.js world map — colour-coded by latency.

Perfect for understanding CDN performance, cloud region selection, and network topology from your vantage point.

---

## Supported Providers

| Provider | Regions Monitored | Endpoint Type |
|---|---|---|
| **AWS** | 7 regions (US, EU, APAC, SA) | DynamoDB endpoints |
| **Azure** | 3 regions (US, EU, APAC) | Blob Storage |
| **GCP** | 2 regions (US, EU) | Google Storage/APIs |
| **Cloudflare** | Global CDN | cloudflare.com |
| **Google** | Global DNS | dns.google (8.8.8.8) |
| **Fastly** | London (EU West) | fastly.com |

---

## Latency Color Scale

| Colour | Range | Classification |
|---|---|---|
| 🟢 **Bright Green** | < 50 ms | Excellent |
| 🟡 **Yellow** | 50 – 99 ms | Good |
| 🟠 **Orange** | 100 – 199 ms | Fair |
| 🔴 **Red** | 200 – 499 ms | Poor |
| 🔴 **Dark Red** | ≥ 500 ms | Very Poor |
| ⚫ **Grey** | N/A | Unreachable |

---

## Features

- **Real-time world map** — D3 Natural Earth projection with endpoint dots pulsing on update
- **WebSocket push** — backend pushes new readings to all connected clients every 30 seconds
- **Concurrent async probing** — all 15 endpoints probed simultaneously via `httpx.AsyncClient` + `asyncio.gather`
- **Provider filter** — sidebar tabs to filter by AWS / Azure / GCP / CDN
- **Latency sparkline** — click any endpoint to reveal a 20-reading history sparkline
- **Probe Now button** — trigger an immediate out-of-cycle probe
- **Summary bar** — fastest region, slowest region, % reachable
- **REST API** — `/snapshot`, `/history/{id}`, `/endpoints`, `/probe/now`, `/health`
- **Rolling history** — last 20 probe results per endpoint stored in memory

---

## Installation

### Prerequisites

- Python 3.11+
- Node.js 18+

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

The API will be available at `http://localhost:8000`.  
Swagger docs: `http://localhost:8000/docs`

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` — the Vite dev server proxies `/api` and `/ws` to the backend automatically.

---

## Usage

1. Start the backend — it immediately runs an initial probe of all 15 endpoints on startup.
2. Start the frontend — the world map populates within a few seconds with colour-coded dots.
3. Hover over any dot to see endpoint name, provider, latency, HTTP status and last-updated time.
4. Click a dot (or sidebar entry) to select it and reveal the latency sparkline history.
5. Use **Probe Now** to trigger an immediate re-probe outside the 30-second cycle.
6. Use provider filter tabs to focus on a specific cloud.

### API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Liveness check |
| `GET` | `/snapshot` | Full current snapshot (results + meta + summary) |
| `GET` | `/endpoints` | List all configured endpoints |
| `GET` | `/history/{endpoint_id}` | Last 20 readings for one endpoint |
| `POST` | `/probe/now` | Trigger immediate probe, returns snapshot |
| `WS` | `/ws` | WebSocket — receives `{type:"snapshot", data:{...}}` on each probe |

---

## Project Structure

```
network-latency-mapper/
├── backend/
│   ├── main.py              # FastAPI app, CORS, WebSocket, REST routes
│   ├── pinger/
│   │   ├── __init__.py
│   │   ├── endpoints.py     # 15 global endpoint definitions
│   │   └── probe.py         # Async prober, LatencyMonitor, classify_latency
│   └── requirements.txt
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js       # Proxy /api → :8000, /ws → ws://:8000
│   └── src/
│       ├── main.jsx
│       ├── App.jsx           # Layout, WebSocket client, sidebar, bottom bar
│       ├── App.css           # Dark theme design system
│       └── components/
│           └── WorldMap.jsx  # D3 Natural Earth map, dots, pulse, tooltip, legend
└── README.md
```

---

## License

MIT

---

<div align="center">
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:58a6ff,50:1c2128,100:0d1117&height=120&section=footer" width="100%" />
</div>
