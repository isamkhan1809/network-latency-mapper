import asyncio
import time
from dataclasses import dataclass, field
from typing import Optional
from datetime import datetime, timezone

import httpx

from .endpoints import ENDPOINTS


@dataclass
class LatencyResult:
    endpoint_id: str
    latency_ms: Optional[float]
    status: str  # "ok" | "timeout" | "error"
    timestamp: str
    http_status: Optional[int] = None


def classify_latency(ms: Optional[float]) -> str:
    if ms is None:
        return "unreachable"
    if ms < 50:
        return "excellent"
    if ms < 100:
        return "good"
    if ms < 200:
        return "fair"
    if ms < 500:
        return "poor"
    return "very_poor"


async def probe_endpoint(client: httpx.AsyncClient, endpoint: dict, timeout: float = 5.0) -> LatencyResult:
    endpoint_id = endpoint["id"]
    url = endpoint["url"]
    timestamp = datetime.now(timezone.utc).isoformat()

    start = time.perf_counter()
    try:
        response = await client.head(url, timeout=timeout, follow_redirects=True)
        elapsed_ms = (time.perf_counter() - start) * 1000
        return LatencyResult(
            endpoint_id=endpoint_id,
            latency_ms=round(elapsed_ms, 2),
            status="ok",
            timestamp=timestamp,
            http_status=response.status_code,
        )
    except httpx.TimeoutException:
        return LatencyResult(
            endpoint_id=endpoint_id,
            latency_ms=None,
            status="timeout",
            timestamp=timestamp,
            http_status=None,
        )
    except Exception:
        # Fallback to GET if HEAD fails
        try:
            start = time.perf_counter()
            response = await client.get(url, timeout=timeout, follow_redirects=True)
            elapsed_ms = (time.perf_counter() - start) * 1000
            return LatencyResult(
                endpoint_id=endpoint_id,
                latency_ms=round(elapsed_ms, 2),
                status="ok",
                timestamp=timestamp,
                http_status=response.status_code,
            )
        except httpx.TimeoutException:
            return LatencyResult(
                endpoint_id=endpoint_id,
                latency_ms=None,
                status="timeout",
                timestamp=timestamp,
                http_status=None,
            )
        except Exception:
            return LatencyResult(
                endpoint_id=endpoint_id,
                latency_ms=None,
                status="error",
                timestamp=timestamp,
                http_status=None,
            )


async def probe_all(endpoints: list, timeout: float = 5.0) -> list[LatencyResult]:
    async with httpx.AsyncClient(
        timeout=httpx.Timeout(timeout),
        headers={"User-Agent": "NetworkLatencyMapper/1.0"},
    ) as client:
        tasks = [probe_endpoint(client, ep, timeout) for ep in endpoints]
        results = await asyncio.gather(*tasks, return_exceptions=True)

    out = []
    for i, result in enumerate(results):
        if isinstance(result, Exception):
            out.append(LatencyResult(
                endpoint_id=endpoints[i]["id"],
                latency_ms=None,
                status="error",
                timestamp=datetime.now(timezone.utc).isoformat(),
                http_status=None,
            ))
        else:
            out.append(result)
    return out


class LatencyMonitor:
    HISTORY_MAX = 20

    def __init__(self):
        self.latest_results: dict[str, LatencyResult] = {}
        self.history: dict[str, list[LatencyResult]] = {ep["id"]: [] for ep in ENDPOINTS}
        self.last_updated: Optional[str] = None
        self.probe_count: int = 0
        self._running = False

    def _update(self, results: list[LatencyResult]):
        for r in results:
            self.latest_results[r.endpoint_id] = r
            hist = self.history.setdefault(r.endpoint_id, [])
            hist.append(r)
            if len(hist) > self.HISTORY_MAX:
                hist.pop(0)
        self.last_updated = datetime.now(timezone.utc).isoformat()
        self.probe_count += 1

    def get_snapshot(self) -> dict:
        results_list = []
        for ep in ENDPOINTS:
            eid = ep["id"]
            r = self.latest_results.get(eid)
            results_list.append({
                "endpoint_id": eid,
                "latency_ms": r.latency_ms if r else None,
                "status": r.status if r else "pending",
                "timestamp": r.timestamp if r else None,
                "http_status": r.http_status if r else None,
                "classification": classify_latency(r.latency_ms if r else None),
            })

        reachable = [r for r in results_list if r["status"] == "ok" and r["latency_ms"] is not None]
        fastest = min(reachable, key=lambda x: x["latency_ms"]) if reachable else None
        slowest = max(reachable, key=lambda x: x["latency_ms"]) if reachable else None

        fastest_name = None
        slowest_name = None
        if fastest:
            ep_map = {ep["id"]: ep for ep in ENDPOINTS}
            fastest_name = ep_map.get(fastest["endpoint_id"], {}).get("name")
            slowest_name = ep_map.get(slowest["endpoint_id"], {}).get("name") if slowest else None

        return {
            "results": results_list,
            "endpoints_meta": ENDPOINTS,
            "last_updated": self.last_updated,
            "probe_count": self.probe_count,
            "summary": {
                "total": len(ENDPOINTS),
                "reachable": len(reachable),
                "unreachable": len(ENDPOINTS) - len(reachable),
                "pct_reachable": round(len(reachable) / len(ENDPOINTS) * 100, 1) if ENDPOINTS else 0,
                "fastest_region": fastest_name,
                "fastest_ms": fastest["latency_ms"] if fastest else None,
                "slowest_region": slowest_name,
                "slowest_ms": slowest["latency_ms"] if slowest else None,
            },
        }

    async def probe_now(self) -> list[LatencyResult]:
        results = await probe_all(ENDPOINTS)
        self._update(results)
        return results

    async def start(self, interval_seconds: int = 30):
        self._running = True
        # Initial probe immediately
        await self.probe_now()
        while self._running:
            await asyncio.sleep(interval_seconds)
            if self._running:
                await self.probe_now()

    def stop(self):
        self._running = False
