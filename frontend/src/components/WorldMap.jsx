import React, { useEffect, useRef, useState, useCallback } from 'react'
import * as d3 from 'd3'
import * as topojson from 'topojson-client'

const LATENCY_COLORS = {
  excellent: '#00e676',
  good: '#ffee58',
  fair: '#ffa726',
  poor: '#ef5350',
  very_poor: '#b71c1c',
  unreachable: '#546e7a',
  pending: '#546e7a',
}

const PROVIDER_COLORS = {
  AWS: '#FF9900',
  Azure: '#0078D4',
  GCP: '#4285F4',
  Cloudflare: '#F48120',
  Google: '#34A853',
  Fastly: '#FF282D',
}

function getLatencyColor(classification) {
  return LATENCY_COLORS[classification] || LATENCY_COLORS.unreachable
}

function formatLatency(ms) {
  if (ms == null) return 'N/A'
  if (ms < 1000) return `${Math.round(ms)}ms`
  return `${(ms / 1000).toFixed(1)}s`
}

function formatTime(ts) {
  if (!ts) return 'N/A'
  return new Date(ts).toLocaleTimeString()
}

export default function WorldMap({ results, endpointsMeta, selectedId, onSelectEndpoint }) {
  const svgRef = useRef(null)
  const containerRef = useRef(null)
  const [tooltip, setTooltip] = useState(null)
  const [geoData, setGeoData] = useState(null)
  const [dimensions, setDimensions] = useState({ width: 800, height: 450 })
  const projectionRef = useRef(null)

  // Fetch GeoJSON once
  useEffect(() => {
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json')
      .then(r => r.json())
      .then(setGeoData)
      .catch(console.error)
  }, [])

  // Observe container size
  useEffect(() => {
    if (!containerRef.current) return
    const ro = new ResizeObserver(entries => {
      const { width, height } = entries[0].contentRect
      setDimensions({ width: Math.max(width, 300), height: Math.max(height, 200) })
    })
    ro.observe(containerRef.current)
    return () => ro.disconnect()
  }, [])

  // Build result lookup map
  const resultMap = React.useMemo(() => {
    const m = {}
    if (results) results.forEach(r => { m[r.endpoint_id] = r })
    return m
  }, [results])

  const metaMap = React.useMemo(() => {
    const m = {}
    if (endpointsMeta) endpointsMeta.forEach(ep => { m[ep.id] = ep })
    return m
  }, [endpointsMeta])

  // Draw/update the map
  useEffect(() => {
    if (!geoData || !svgRef.current) return
    const { width, height } = dimensions

    const svg = d3.select(svgRef.current)
    svg.attr('width', width).attr('height', height)

    // Projection
    const projection = d3.geoNaturalEarth1()
      .scale(width / 6.5)
      .translate([width / 2, height / 2])
    projectionRef.current = projection

    const pathGen = d3.geoPath().projection(projection)
    const countries = topojson.feature(geoData, geoData.objects.countries)

    // Background
    svg.selectAll('.map-bg').data([null]).join('rect')
      .attr('class', 'map-bg')
      .attr('width', width)
      .attr('height', height)
      .attr('fill', '#0d1117')

    // Graticule
    const graticule = d3.geoGraticule()()
    svg.selectAll('.graticule').data([null]).join('path')
      .attr('class', 'graticule')
      .attr('d', pathGen(graticule))
      .attr('fill', 'none')
      .attr('stroke', '#1c2128')
      .attr('stroke-width', 0.5)

    // Countries
    svg.selectAll('.country').data(countries.features)
      .join('path')
      .attr('class', 'country')
      .attr('d', pathGen)
      .attr('fill', '#21262d')
      .attr('stroke', '#30363d')
      .attr('stroke-width', 0.5)

    // Sphere border
    svg.selectAll('.sphere').data([null]).join('path')
      .attr('class', 'sphere')
      .attr('d', pathGen({ type: 'Sphere' }))
      .attr('fill', 'none')
      .attr('stroke', '#30363d')
      .attr('stroke-width', 1)

    // Endpoint dots
    const endpoints = endpointsMeta || []
    const dotsGroup = svg.selectAll('.dots-group').data([null]).join('g').attr('class', 'dots-group')

    const dotData = endpoints.map(ep => {
      const r = resultMap[ep.id]
      const projected = projection([ep.lon, ep.lat])
      return { ep, r, x: projected ? projected[0] : null, y: projected ? projected[1] : null }
    }).filter(d => d.x != null && d.y != null)

    // Pulse rings for recently updated (within last 60s)
    const now = Date.now()
    dotsGroup.selectAll('.pulse-ring').data(dotData.filter(d => {
      if (!d.r?.timestamp) return false
      return now - new Date(d.r.timestamp).getTime() < 60000
    }), d => d.ep.id + '-pulse')
      .join(
        enter => enter.append('circle')
          .attr('class', 'pulse-ring')
          .attr('cx', d => d.x)
          .attr('cy', d => d.y)
          .attr('r', 8)
          .attr('fill', 'none')
          .attr('stroke', d => getLatencyColor(d.r?.classification || 'unreachable'))
          .attr('stroke-width', 1.5)
          .attr('opacity', 0),
        update => update
          .attr('cx', d => d.x)
          .attr('cy', d => d.y)
          .attr('stroke', d => getLatencyColor(d.r?.classification || 'unreachable')),
        exit => exit.remove()
      )

    // Animate pulse rings
    dotsGroup.selectAll('.pulse-ring').each(function() {
      const circle = d3.select(this)
      function repeat() {
        circle.attr('r', 8).attr('opacity', 0.8)
          .transition().duration(1500)
          .attr('r', 20).attr('opacity', 0)
          .on('end', repeat)
      }
      repeat()
    })

    // Main dots
    dotsGroup.selectAll('.endpoint-dot').data(dotData, d => d.ep.id)
      .join(
        enter => enter.append('circle')
          .attr('class', 'endpoint-dot')
          .attr('cx', d => d.x)
          .attr('cy', d => d.y)
          .attr('r', 0)
          .call(e => e.transition().duration(400).attr('r', 7)),
        update => update
          .call(u => u.transition().duration(300)
            .attr('cx', d => d.x)
            .attr('cy', d => d.y)),
        exit => exit.transition().duration(200).attr('r', 0).remove()
      )
      .attr('fill', d => getLatencyColor(d.r?.classification || 'unreachable'))
      .attr('stroke', d => d.ep.id === selectedId ? '#ffffff' : 'rgba(0,0,0,0.4)')
      .attr('stroke-width', d => d.ep.id === selectedId ? 2.5 : 1)
      .attr('cursor', 'pointer')
      .on('mouseenter', (event, d) => {
        d3.select(event.currentTarget).transition().duration(100).attr('r', 10)
        setTooltip({
          x: event.clientX,
          y: event.clientY,
          ep: d.ep,
          r: d.r,
        })
      })
      .on('mousemove', (event) => {
        setTooltip(prev => prev ? { ...prev, x: event.clientX, y: event.clientY } : null)
      })
      .on('mouseleave', (event, d) => {
        d3.select(event.currentTarget).transition().duration(100).attr('r', d.ep.id === selectedId ? 9 : 7)
        setTooltip(null)
      })
      .on('click', (event, d) => {
        event.stopPropagation()
        onSelectEndpoint && onSelectEndpoint(d.ep.id === selectedId ? null : d.ep.id)
      })

    // Update selected ring size
    dotsGroup.selectAll('.endpoint-dot')
      .attr('r', d => d.ep.id === selectedId ? 9 : 7)
      .attr('stroke', d => d.ep.id === selectedId ? '#ffffff' : 'rgba(0,0,0,0.4)')
      .attr('stroke-width', d => d.ep.id === selectedId ? 2.5 : 1)

    // Click on background to deselect
    svg.on('click', () => { onSelectEndpoint && onSelectEndpoint(null) })

    // Legend - latency
    const legendData = [
      { label: '<50ms', color: LATENCY_COLORS.excellent },
      { label: '<100ms', color: LATENCY_COLORS.good },
      { label: '<200ms', color: LATENCY_COLORS.fair },
      { label: '<500ms', color: LATENCY_COLORS.poor },
      { label: '≥500ms', color: LATENCY_COLORS.very_poor },
      { label: 'N/A', color: LATENCY_COLORS.unreachable },
    ]

    const lg = svg.selectAll('.legend-group').data([null]).join('g')
      .attr('class', 'legend-group')
      .attr('transform', `translate(12, ${height - legendData.length * 18 - 16})`)

    lg.selectAll('.legend-bg').data([null]).join('rect')
      .attr('class', 'legend-bg')
      .attr('x', -6)
      .attr('y', -6)
      .attr('width', 100)
      .attr('height', legendData.length * 18 + 12)
      .attr('rx', 6)
      .attr('fill', 'rgba(13,17,23,0.75)')

    const items = lg.selectAll('.legend-item').data(legendData)
      .join('g').attr('class', 'legend-item')
      .attr('transform', (_, i) => `translate(0, ${i * 18})`)

    items.selectAll('circle').data(d => [d]).join('circle')
      .attr('r', 5).attr('cx', 5).attr('cy', 6)
      .attr('fill', d => d.color)

    items.selectAll('text').data(d => [d]).join('text')
      .attr('x', 16).attr('y', 10)
      .attr('fill', '#8b949e')
      .attr('font-size', '11px')
      .text(d => d.label)

  }, [geoData, dimensions, resultMap, endpointsMeta, selectedId])

  return (
    <div ref={containerRef} style={{ width: '100%', height: '100%', position: 'relative' }}>
      <svg ref={svgRef} style={{ display: 'block' }} />
      {tooltip && (
        <div
          className="map-tooltip"
          style={{
            left: Math.min(tooltip.x + 12, window.innerWidth - 220),
            top: Math.min(tooltip.y + 12, window.innerHeight - 160),
          }}
        >
          <div className="tooltip-name">{tooltip.ep.name}</div>
          <div className="tooltip-row"><span>Provider</span><span>{tooltip.ep.provider}</span></div>
          <div className="tooltip-row"><span>Region</span><span>{tooltip.ep.region}</span></div>
          <div className="tooltip-row">
            <span>Latency</span>
            <span style={{ color: getLatencyColor(tooltip.r?.classification || 'unreachable') }}>
              {formatLatency(tooltip.r?.latency_ms)}
            </span>
          </div>
          <div className="tooltip-row"><span>Status</span><span>{tooltip.r?.status || 'pending'}</span></div>
          <div className="tooltip-row"><span>Updated</span><span>{formatTime(tooltip.r?.timestamp)}</span></div>
        </div>
      )}
    </div>
  )
}
