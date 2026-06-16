import React, { useState, useEffect, useRef, useCallback } from 'react'
import axios from 'axios'
import * as d3 from 'd3'
import WorldMap from './components/WorldMap.jsx'

const API_BASE = '/api'
const WS_URL = `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`

const PROVIDERS = ['All', 'AWS', 'Azure', 'GCP', 'Cloudflare', 'Google', 'Fastly']

const LATENCY_COLORS = {
  excellent: '#00e676',
  good: '#ffee58',
  fair: '#ffa726',
  poor: '#ef5350',
  very_poor: '#b71c1c',
  unreachable: '#546e7a',
  pending: '#546e7a',
}

function formatLatency(ms) {
  if (ms == null) return '—'
  return `${Math.round(ms)}ms`
}

function formatTime(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleTimeString()
}

function getLatencyColor(cls) {
  return LATENCY_COLORS[cls] || LATENCY_COLORS.unreachable
}

// Sparkline component using D3
function Sparkline({ history }) {
  const svgRef = useRef(null)

  useEffect(() => {
    if (!svgRef.current || !history?.length) return
    const data = history.filter(r => r.latency_ms != null).map(r => r.latency_ms)
    if (!data.length) return

    const W = svgRef.current.parentElement?.clientWidth || 260
    const H = 50
    const svg = d3.select(svgRef.current).attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'none')
    svg.selectAll('*').remove()

    const x = d3.scaleLinear().domain([0, data.length - 1]).range([0, W])
    const y = d3.scaleLinear().domain([0, d3.max(data) * 1.1]).range([H - 4, 4])

    const line = d3.line().x((_, i) => x(i)).y(d => y(d)).curve(d3.curveCatmullRom)
    const area = d3.area().x((_, i) => x(i)).y0(H).y1(d => y(d)).curve(d3.curveCatmullRom)

    const latestColor = getLatencyColor(history[history.length - 1]?.classification)

    svg.append('path').datum(data).attr('d', area)
      .attr('fill', latestColor).attr('opacity', 0.1)

    svg.append('path').datum(data).attr('d', line)
      .attr('fill', 'none').attr('stroke', latestColor).attr('stroke-width', 1.5)

    // Last dot
    svg.append('circle')
      .attr('cx', x(data.length - 1)).attr('cy', y(data[data.length - 1]))
      .attr('r', 3).attr('fill', latestColor)
  }, [history])

  return <svg ref={svgRef} style={{ width: '100%', height: 50 }} />
}

export default function App() {
  const [snapshot, setSnapshot] = useState(null)
  const [wsStatus, setWsStatus] = useState('connecting')
  const [selectedId, setSelectedId] = useState(null)
  const [providerFilter, setProviderFilter] = useState('All')
  const [history, setHistory] = useState(null)
  const [probing, setProbing] = useState(false)
  const wsRef = useRef(null)
  const reconnectRef = useRef(null)

  // WebSocket connection
  const connectWs = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return
    const ws = new WebSocket(WS_URL)
    wsRef.current = ws

    ws.onopen = () => {
      setWsStatus('connected')
      if (reconnectRef.current) clearTimeout(reconnectRef.current)
    }

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data)
        if (msg.type === 'snapshot') setSnapshot(msg.data)
      } catch {}
    }

    ws.onclose = () => {
      setWsStatus('disconnected')
      reconnectRef.current = setTimeout(connectWs, 3000)
    }

    ws.onerror = () => {
      setWsStatus('disconnected')
      ws.close()
    }
  }, [])

  useEffect(() => {
    connectWs()
    // Fallback: fetch snapshot if WS not yet connected
    axios.get(`${API_BASE}/snapshot`).then(r => setSnapshot(r.data)).catch(() => {})
    return () => {
      if (reconnectRef.current) clearTimeout(reconnectRef.current)
      wsRef.current?.close()
    }
  }, [connectWs])

  // Fetch history when endpoint selected
  useEffect(() => {
    if (!selectedId) { setHistory(null); return }
    axios.get(`${API_BASE}/history/${selectedId}`)
      .then(r => setHistory(r.data))
      .catch(() => setHistory(null))
  }, [selectedId, snapshot])

  const handleProbeNow = async () => {
    setProbing(true)
    try {
      const r = await axios.post(`${API_BASE}/probe/now`)
      setSnapshot(r.data)
    } catch {}
    setProbing(false)
  }

  const results = snapshot?.results || []
  const endpointsMeta = snapshot?.endpoints_meta || []
  const summary = snapshot?.summary || {}

  // Build result map
  const resultMap = {}
  results.forEach(r => { resultMap[r.endpoint_id] = r })

  // Filtered + sorted endpoints
  const filteredEndpoints = endpointsMeta
    .filter(ep => providerFilter === 'All' || ep.provider === providerFilter)
    .sort((a, b) => {
      const ra = resultMap[a.id]
      const rb = resultMap[b.id]
      const la = ra?.latency_ms ?? Infinity
      const lb = rb?.latency_ms ?? Infinity
      return la - lb
    })

  const selectedMeta = endpointsMeta.find(ep => ep.id === selectedId)
  const selectedResult = resultMap[selectedId]

  return (
    <div className="app">
      {/* Top Bar */}
      <div className="topbar">
        <div className="topbar-title">
          <span className="icon">🌐</span>
          Network Latency Mapper
        </div>

        <div className="topbar-meta">
          <span>Updated: <strong>{formatTime(snapshot?.last_updated)}</strong></span>
          <span className="sep">|</span>
          <span>Probes: <strong>{snapshot?.probe_count ?? 0}</strong></span>
          <span className="sep">|</span>
          <span>Endpoints: <strong>{endpointsMeta.length}</strong></span>
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className={`ws-badge ${wsStatus}`}>
            <div className="ws-dot" />
            {wsStatus}
          </div>
          <button className="btn primary" onClick={handleProbeNow} disabled={probing}>
            {probing ? '⏳ Probing...' : '⚡ Probe Now'}
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="content">
        {/* Map */}
        <div className="map-area">
          {!snapshot && (
            <div className="loading-overlay">
              <div className="spinner" />
              <span>Connecting to backend & running initial probe...</span>
            </div>
          )}
          <WorldMap
            results={results}
            endpointsMeta={endpointsMeta}
            selectedId={selectedId}
            onSelectEndpoint={setSelectedId}
          />
        </div>

        {/* Sidebar */}
        <div className="sidebar">
          {/* Provider filter */}
          <div className="sidebar-section">
            <div className="sidebar-section-title">Filter by Provider</div>
            <div className="provider-tabs">
              {PROVIDERS.map(p => (
                <button
                  key={p}
                  className={`provider-tab ${providerFilter === p ? 'active' : ''}`}
                  onClick={() => setProviderFilter(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Endpoint list */}
          <div className="endpoint-list">
            {filteredEndpoints.map(ep => {
              const r = resultMap[ep.id]
              const cls = r?.classification || 'pending'
              const color = getLatencyColor(cls)
              return (
                <div
                  key={ep.id}
                  className={`endpoint-item ${selectedId === ep.id ? 'selected' : ''}`}
                  onClick={() => setSelectedId(selectedId === ep.id ? null : ep.id)}
                >
                  <div className="endpoint-dot" style={{ background: color }} />
                  <div className="endpoint-info">
                    <div className="endpoint-name" title={ep.name}>{ep.name}</div>
                    <div className="endpoint-provider">{ep.provider} · {ep.region}</div>
                  </div>
                  <div className="latency-badge" style={{ color }}>
                    {r?.status === 'ok' ? formatLatency(r.latency_ms) :
                      r?.status === 'timeout' ? 'TIMEOUT' :
                      r?.status === 'error' ? 'ERROR' : '…'}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Sparkline for selected endpoint */}
          {selectedId && history && (
            <div className="sparkline-section">
              <div className="sparkline-title">
                {selectedMeta?.name} — last {history.history.length} readings
              </div>
              {history.history.length > 1 ? (
                <Sparkline history={history.history} />
              ) : (
                <div style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                  Not enough data yet. Probe again soon.
                </div>
              )}
              {selectedResult?.latency_ms != null && (
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                  Current: <span style={{ color: getLatencyColor(selectedResult.classification) }}>
                    {formatLatency(selectedResult.latency_ms)}
                  </span> · HTTP {selectedResult.http_status || '—'}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="bottombar">
        <div className="stat-item">
          <div className="stat-label">Reachable</div>
          <div className={`stat-value ${summary.pct_reachable >= 80 ? 'green' : 'red'}`}>
            {summary.reachable ?? '—'} / {summary.total ?? '—'}
            {summary.pct_reachable != null ? ` (${summary.pct_reachable}%)` : ''}
          </div>
        </div>
        <div className="stat-item">
          <div className="stat-label">Fastest Region</div>
          <div className="stat-value green">
            {summary.fastest_region
              ? `${summary.fastest_region.replace(/^(AWS|Azure|GCP) /, '')} — ${formatLatency(summary.fastest_ms)}`
              : '—'}
          </div>
        </div>
        <div className="stat-item">
          <div className="stat-label">Slowest Region</div>
          <div className="stat-value red">
            {summary.slowest_region
              ? `${summary.slowest_region.replace(/^(AWS|Azure|GCP) /, '')} — ${formatLatency(summary.slowest_ms)}`
              : '—'}
          </div>
        </div>
        <div className="stat-item">
          <div className="stat-label">Auto-refresh</div>
          <div className="stat-value accent">Every 30s via WebSocket</div>
        </div>
      </div>
    </div>
  )
}
