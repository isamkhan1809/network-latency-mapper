import asyncio
import json
import logging
from contextlib import asynccontextmanager
from typing import Set

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from pinger import ENDPOINTS, LatencyMonitor, classify_latency
from pinger.probe import probe_all

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

monitor = LatencyMonitor()
active_websockets: Set[WebSocket] = set()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Start background monitoring loop
    task = asyncio.create_task(monitor.start(interval_seconds=30))
    logger.info("Latency monitor started")
    yield
    monitor.stop()
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass
    logger.info("Latency monitor stopped")


app = FastAPI(
    title="Network Latency Mapper API",
    description="Real-time global endpoint latency monitoring",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health():
    return {"status": "ok", "probe_count": monitor.probe_count}


@app.get("/endpoints")
async def get_endpoints():
    return {"endpoints": ENDPOINTS}


@app.get("/snapshot")
async def get_snapshot():
    return monitor.get_snapshot()


@app.get("/history/{endpoint_id}")
async def get_history(endpoint_id: str):
    hist = monitor.history.get(endpoint_id, [])
    ep_map = {ep["id"]: ep for ep in ENDPOINTS}
    meta = ep_map.get(endpoint_id)
    if meta is None:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Endpoint not found")
    return {
        "endpoint_id": endpoint_id,
        "meta": meta,
        "history": [
            {
                "latency_ms": r.latency_ms,
                "status": r.status,
                "timestamp": r.timestamp,
                "http_status": r.http_status,
                "classification": classify_latency(r.latency_ms),
            }
            for r in hist
        ],
    }


@app.post("/probe/now")
async def probe_now():
    results = await monitor.probe_now()
    snapshot = monitor.get_snapshot()
    # Notify all connected WebSocket clients
    if active_websockets:
        message = json.dumps({"type": "snapshot", "data": snapshot})
        dead = set()
        for ws in active_websockets:
            try:
                await ws.send_text(message)
            except Exception:
                dead.add(ws)
        active_websockets.difference_update(dead)
    return snapshot


@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    active_websockets.add(websocket)
    logger.info(f"WebSocket connected. Total: {len(active_websockets)}")

    try:
        # Send current snapshot immediately on connect
        snapshot = monitor.get_snapshot()
        await websocket.send_text(json.dumps({"type": "snapshot", "data": snapshot}))

        # Keep connection alive, push updates when monitor probes
        last_probe_count = monitor.probe_count

        while True:
            await asyncio.sleep(2)
            current_count = monitor.probe_count
            if current_count != last_probe_count:
                last_probe_count = current_count
                snapshot = monitor.get_snapshot()
                await websocket.send_text(json.dumps({"type": "snapshot", "data": snapshot}))

    except WebSocketDisconnect:
        logger.info("WebSocket disconnected")
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
    finally:
        active_websockets.discard(websocket)
        logger.info(f"WebSocket removed. Total: {len(active_websockets)}")


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
