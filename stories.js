'use strict';

const state = {
  glyphYear: 0,
  priceYear: 0,
  prodStep: 0,
  exportStep: 0
};

const PRO_COLORS = ['#3b82f6', '#60a5fa', '#93c5fd', '#2563eb', '#1d4ed8', '#bfdbfe'];
const CON_COLORS = ['#f97316', '#ef4444', '#fb923c', '#dc2626', '#c2410c'];

const fmt = d3.format(',.0f');
const fmtB = v => '$' + d3.format('.2s')(v).replace('G', 'B');
const fmtPct = d3.format('+.1%');

function showTooltip(tooltipEl, html, event) {
  tooltipEl.innerHTML = html;
  tooltipEl.classList.add('visible');
}

function moveTooltip(tooltipEl, event) {
  const x = event.clientX + 14;
  const y = event.clientY - 10;
  tooltipEl.style.left = Math.min(x, window.innerWidth - 240) + 'px';
  tooltipEl.style.top = y + 'px';
}

function hideTooltip(tooltipEl) {
  tooltipEl.classList.remove('visible');
}

const PATHS = {
  china: 'data/pro/China_Imports_HTS2_2018-2025.csv',
  production: 'data/pro/US_Production_IndustrialIndex_2018-2025.csv',
  prices: 'data/con/US_Consumer_Prices_Tariff_Period_2018-2025.csv',
  exports: 'data/con/US_Exports_CustomsValue_Monthly_2018-2025.csv'
};

// ═══════════════════════════════════════════════════════════════
// PRO VIZ 1
// ═══════════════════════════════════════════════════════════════

async function initGlyphChart() {
  const rawData = await d3.csv(PATHS.china);

  const YEARS = ['2018','2019','2020','2021','2022','2023','2024','2025'];
  const sectors = rawData
    .filter(d => d.country === 'china' && d.HTS !== '')
    .map(d => ({
      hts: +d.HTS,
      name: shortSectorName(d.description),
      fullName: d.description,
      values: YEARS.map(y => +d[y])
    }));

  const glyphShapes = {
    85: drawHexagon,
    84: drawDiamond,
    87: drawCar,
    90: drawCircle,
    39: drawSquare,
    72: drawBar,
  };

  const glyphColors = {
    85: '#3b82f6',
    84: '#60a5fa',
    87: '#93c5fd',
    90: '#2563eb',
    39: '#1e40af',
    72: '#bfdbfe',
  };

  const container = document.getElementById('glyph-chart');
  const tooltip = document.getElementById('glyph-tooltip');

  const margin = { top: 20, right: 20, bottom: 60, left: 20 };
  const W = container.clientWidth || 700;
  const H = 360;
  const innerW = W - margin.left - margin.right;
  const innerH = H - margin.top - margin.bottom;

  const svg = d3.select('#glyph-chart')
    .append('svg')
    .attr('width', '100%')
    .attr('viewBox', `0 0 ${W} ${H}`)
    .attr('preserveAspectRatio', 'xMidYMid meet');

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xPos = sectors.map((_, i) => (innerW / sectors.length) * i + innerW / sectors.length / 2);

  const maxVal = d3.max(sectors, d => d3.max(d.values));

  const rScale = d3.scaleSqrt().domain([0, maxVal]).range([4, 64]);

  const activeSectors = new Set(sectors.map(d => d.hts));

  let currentYearIdx = 0;

  const xScale = d3.scaleLinear().domain([0, 7]).range([0, innerW]);
  const yearAxis = g.append('g').attr('transform', `translate(0,${innerH + 30})`);

  YEARS.forEach((yr, i) => {
    yearAxis.append('text')
      .attr('x', xScale(i))
      .attr('y', 10)
      .attr('text-anchor', 'middle')
      .style('font-family', 'DM Mono, monospace')
      .style('font-size', '11px')
      .style('fill', '#9095ab')
      .text(yr);
  });

  const progressLine = yearAxis.append('line')
    .attr('x1', 0).attr('y1', -8)
    .attr('x2', 0).attr('y2', -8)
    .attr('stroke', '#3b82f6')
    .attr('stroke-width', 2)
    .attr('stroke-linecap', 'round');

  const labelY = innerH + 10;

  const glyphGroups = g.selectAll('.glyph-group')
    .data(sectors)
    .join('g')
    .attr('class', 'glyph-group')
    .attr('transform', (d, i) => `translate(${xPos[i]}, ${innerH / 2})`);

  glyphGroups.each(function(d, i) {
    const grp = d3.select(this);
    const shapeFn = glyphShapes[d.hts] || drawCircle;
    const color = glyphColors[d.hts] || '#3b82f6';
    const r = rScale(d.values[0]);

    shapeFn(grp, r, color, 'glyph-shape');

    grp.append('text')
      .attr('class', 'sector-label')
      .attr('y', 80)
      .attr('text-anchor', 'middle')
      .style('font-family', 'DM Mono, monospace')
      .style('font-size', '10px')
      .style('fill', '#b1b6c8')
      .text(d.name);
  });

  glyphGroups
    .on('mousemove', function(event, d) {
      const yr = YEARS[currentYearIdx];
      const val = d.values[currentYearIdx];
      const pct = (val - d.values[0]) / d.values[0];
      const html = `<strong>${d.name}</strong>
        <div class="t-row"><span>Year</span><span class="t-val">${yr}</span></div>
        <div class="t-row"><span>Imports</span><span class="t-val">${fmtB(val)}</span></div>
        <div class="t-row"><span>vs 2018</span><span class="t-val" style="color:${pct < 0 ? '#f97316':'#60a5fa'}">${fmtPct(pct)}</span></div>`;
      showTooltip(tooltip, html, event);
      moveTooltip(tooltip, event);
    })
    .on('mouseleave', () => hideTooltip(tooltip));

  const toggleRow = document.getElementById('sector-toggles');
  sectors.forEach(d => {
    const btn = document.createElement('button');
    btn.className = 'toggle-btn active-pro';
    btn.textContent = d.name;
    btn.dataset.hts = d.hts;
    btn.addEventListener('click', function() {
      if (activeSectors.has(d.hts)) {
        activeSectors.delete(d.hts);
        btn.classList.remove('active-pro');
      } else {
        activeSectors.add(d.hts);
        btn.classList.add('active-pro');
      }
      updateGlyphs(currentYearIdx);
    });
    toggleRow.appendChild(btn);
  });

  function updateGlyphs(yearIdx) {
    currentYearIdx = yearIdx;
    state.glyphYear = yearIdx;

    document.getElementById('glyph-year').textContent = YEARS[yearIdx];

    progressLine
      .transition().duration(600).ease(d3.easeCubicOut)
      .attr('x2', xScale(yearIdx));

    glyphGroups.each(function(d, i) {
      const grp = d3.select(this);
      const val = d.values[yearIdx];
      const r = rScale(val);
      const color = glyphColors[d.hts] || '#3b82f6';
      const visible = activeSectors.has(d.hts);

      grp.selectAll('.glyph-shape').remove();
      const shapeFn = glyphShapes[d.hts] || drawCircle;
      shapeFn(grp, r, color, 'glyph-shape');

      grp.style('opacity', visible ? 1 : 0.1);
    });
  }

  window._updateGlyphs = updateGlyphs;

  updateGlyphs(0);
}


function drawHexagon(g, r, color, cls) {
  const pts = d3.range(6).map(i => {
    const angle = (Math.PI / 3) * i - Math.PI / 6;
    return [r * Math.cos(angle), r * Math.sin(angle)];
  });
  g.append('polygon')
    .attr('class', cls)
    .attr('points', pts.map(p => p.join(',')).join(' '))
    .attr('fill', color)
    .attr('fill-opacity', 0.7)
    .attr('stroke', color)
    .attr('stroke-width', 1.5);
}

function drawDiamond(g, r, color, cls) {
  g.append('polygon')
    .attr('class', cls)
    .attr('points', `0,${-r} ${r * 0.7},0 0,${r} ${-r * 0.7},0`)
    .attr('fill', color)
    .attr('fill-opacity', 0.7)
    .attr('stroke', color)
    .attr('stroke-width', 1.5);
}

function drawCar(g, r, color, cls) {
  const s = r / 40;
  g.append('rect')
    .attr('class', cls)
    .attr('x', -r).attr('y', -r * 0.4)
    .attr('width', r * 2).attr('height', r * 0.8)
    .attr('rx', r * 0.2)
    .attr('fill', color)
    .attr('fill-opacity', 0.7)
    .attr('stroke', color)
    .attr('stroke-width', 1.5);
  g.append('rect')
    .attr('class', cls)
    .attr('x', -r * 0.6).attr('y', -r * 0.9)
    .attr('width', r * 1.2).attr('height', r * 0.55)
    .attr('rx', r * 0.15)
    .attr('fill', color)
    .attr('fill-opacity', 0.5);

  [-r * 0.55, r * 0.55].forEach(cx => {
    g.append('circle')
      .attr('class', cls)
      .attr('cx', cx).attr('cy', r * 0.4)
      .attr('r', r * 0.2)
      .attr('fill', '#0c0c0f')
      .attr('stroke', color)
      .attr('stroke-width', 1.5);
  });
}

function drawCircle(g, r, color, cls) {
  g.append('circle')
    .attr('class', cls)
    .attr('r', r)
    .attr('fill', color)
    .attr('fill-opacity', 0.6)
    .attr('stroke', color)
    .attr('stroke-width', 1.5);
}

function drawSquare(g, r, color, cls) {
  g.append('rect')
    .attr('class', cls)
    .attr('x', -r * 0.85).attr('y', -r * 0.85)
    .attr('width', r * 1.7).attr('height', r * 1.7)
    .attr('fill', color)
    .attr('fill-opacity', 0.7)
    .attr('stroke', color)
    .attr('stroke-width', 1.5);
}

function drawBar(g, r, color, cls) {
  const bars = 4;
  const bw = (r * 2) / (bars * 1.5);
  d3.range(bars).forEach(i => {
    const h = r * (0.4 + i * 0.2);
    g.append('rect')
      .attr('class', cls)
      .attr('x', -r + i * bw * 1.5)
      .attr('y', -h)
      .attr('width', bw)
      .attr('height', h * 2)
      .attr('fill', color)
      .attr('fill-opacity', 0.7 - i * 0.1);
  });
}

function shortSectorName(desc) {
  const map = {
    'ELECTRICAL': 'Electronics',
    'NUCLEAR': 'Machinery',
    'VEHICLES': 'Vehicles',
    'OPTICAL': 'Optical/Medical',
    'PLASTICS': 'Plastics',
    'IRON': 'Iron & Steel',
  };
  for (const [k, v] of Object.entries(map)) {
    if (desc.toUpperCase().startsWith(k)) return v;
  }
  return desc.substring(0, 12);
}

// ═══════════════════════════════════════════════════════════════
// PRO VIZ 2
// ═══════════════════════════════════════════════════════════════

async function initProductionChart() {
  const raw = await d3.csv(PATHS.production, d => ({
    date: new Date(d.date),
    total: +d['Total(INDPRO)'],
    mfg: +d['Manufacturing(IPMAN)'],
    vehicles: +d['Vehicles(IPG3361T3S)'],
    electronics: +d['Electronics(IPG3344S)']
  }));

  const series = [
    { key: 'total', label: 'Total Industrial', color: '#3b82f6' },
    { key: 'mfg', label: 'Manufacturing', color: '#60a5fa' },
    { key: 'vehicles', label: 'Vehicles', color: '#93c5fd' },
    { key: 'electronics', label: 'Electronics', color: '#d4af37' }
  ];

  const container = document.getElementById('production-chart');
  const tooltip = document.getElementById('prod-tooltip');
  const W = container.clientWidth || 700;
  const H = 320;
  const margin = { top: 20, right: 20, bottom: 40, left: 50 };
  const iW = W - margin.left - margin.right;
  const iH = H - margin.top - margin.bottom;

  const svg = d3.select('#production-chart')
    .append('svg')
    .attr('width', '100%')
    .attr('viewBox', `0 0 ${W} ${H}`);

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xScale = d3.scaleTime().domain(d3.extent(raw, d => d.date)).range([0, iW]);
  const yScale = d3.scaleLinear().domain([15, 175]).range([iH, 0]);

  g.append('g').attr('class', 'grid')
    .call(d3.axisLeft(yScale).ticks(6).tickSize(-iW).tickFormat(''));

  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${iH})`)
    .call(d3.axisBottom(xScale).ticks(8).tickFormat(d3.timeFormat('%Y')));
  g.append('g').attr('class', 'axis')
    .call(d3.axisLeft(yScale).ticks(6).tickFormat(d => d));

  g.append('text').attr('transform', 'rotate(-90)')
    .attr('y', -40).attr('x', -iH / 2)
    .attr('text-anchor', 'middle')
    .style('font-family', 'DM Mono, monospace')
    .style('font-size', '10px')
    .style('fill', '#98a0b7')
    .text('Index (2017=100)');

  const line = d3.line().x(d => xScale(d.date)).y(d => yScale(d.val))
    .defined(d => !isNaN(d.val));

  const active = new Set(series.map(s => s.key));

  const annotations = [
    { date: new Date('2018-07-01'), label: 'Tariffs Begin', y: 0.15 },
    { date: new Date('2020-04-01'), label: 'COVID Low', y: 0.4 },
    { date: new Date('2021-06-01'), label: 'Recovery', y: 0.2 },
  ];

  annotations.forEach(ann => {
    const x = xScale(ann.date);
    g.append('line').attr('class', 'annotation-line')
      .attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', iH);
    g.append('text').attr('class', 'annotation-text')
      .attr('x', x + 3).attr('y', iH * ann.y)
      .text(ann.label);
  });

  const paths = {};
  series.forEach(s => {
    const data = raw.map(d => ({ date: d.date, val: d[s.key] }));
    const totalLength = iW * 2;
    paths[s.key] = g.append('path')
      .datum(data)
      .attr('fill', 'none')
      .attr('stroke', s.color)
      .attr('stroke-width', s.key === 'electronics' ? 2.5 : 1.5)
      .attr('stroke-dasharray', totalLength)
      .attr('stroke-dashoffset', totalLength)
      .attr('d', line);
  });

  const bisect = d3.bisector(d => d.date).left;
  g.append('rect')
    .attr('width', iW).attr('height', iH)
    .attr('fill', 'none')
    .attr('pointer-events', 'all')
    .on('mousemove', function(event) {
      const [mx] = d3.pointer(event);
      const date = xScale.invert(mx);
      const idx = bisect(raw, date);
      const d = raw[Math.min(idx, raw.length - 1)];
      if (!d) return;
      const html = `<strong>${d3.timeFormat('%b %Y')(d.date)}</strong>
        ${series.filter(s => active.has(s.key)).map(s =>
          `<div class="t-row"><span style="color:${s.color}">${s.label}</span><span class="t-val">${d[s.key].toFixed(1)}</span></div>`
        ).join('')}`;
      showTooltip(tooltip, html, event);
      moveTooltip(tooltip, event);
    })
    .on('mouseleave', () => hideTooltip(tooltip));

  const toggleRow = document.getElementById('prod-toggles');
  series.forEach(s => {
    const btn = document.createElement('button');
    btn.className = 'toggle-btn active-pro';
    btn.textContent = s.label;
    btn.style.borderColor = s.color;
    btn.style.color = s.color;
    btn.style.background = s.color + '22';
    btn.addEventListener('click', function() {
      if (active.has(s.key)) {
        active.delete(s.key);
        btn.classList.remove('active-pro');
        btn.style.background = 'transparent';
        paths[s.key].transition().duration(300).style('opacity', 0.1);
      } else {
        active.add(s.key);
        btn.classList.add('active-pro');
        btn.style.background = s.color + '22';
        paths[s.key].transition().duration(300).style('opacity', 1);
      }
    });
    toggleRow.appendChild(btn);
  });

  function animateStep(step) {
    const highlights = {
      0: { total: 1, mfg: 0.8, vehicles: 0.6, electronics: 0.5 },
      1: { total: 1, mfg: 0.9, vehicles: 1,   electronics: 0.3 },
      2: { total: 1, mfg: 1,   vehicles: 1,   electronics: 1   },
      3: { total: 0.25, mfg: 0.25, vehicles: 0.25, electronics: 1 }
    };

    const opacities = highlights[Math.min(step, 3)];

    series.forEach(s => {
      paths[s.key]
        .transition().duration(step === 0 ? 1400 : 500).ease(d3.easeCubicOut)
        .attr('stroke-dashoffset', 0)
        .style('opacity', opacities[s.key])
        .attr('stroke-width', opacities[s.key] === 1 ? (s.key === 'electronics' ? 2.8 : 2) : 1);
    });
  }

  window._updateProduction = animateStep;
}

// ═══════════════════════════════════════════════════════════════
// CON VIZ 1
// ═══════════════════════════════════════════════════════════════

async function initPriceChart() {
  const raw = await d3.csv(PATHS.prices, d => ({
    date: new Date(d.date),
    cpi: +d['CPI(CPIAUCSL)'] || null,
    ipi: +d['Import_Price_Index(IR)'] || null
  }));

  const data = raw.filter(d => d.cpi && d.ipi);

  const container = document.getElementById('price-chart');
  const tooltip = document.getElementById('price-tooltip');
  const W = container.clientWidth || 700;
  const H = 340;
  const margin = { top: 20, right: 20, bottom: 50, left: 20 };
  const iW = W - margin.left - margin.right;
  const iH = H - margin.top - margin.bottom;

  const svg = d3.select('#price-chart')
    .append('svg')
    .attr('width', '100%')
    .attr('viewBox', `0 0 ${W} ${H}`);

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const xScale = d3.scaleTime().domain(d3.extent(data, d => d.date)).range([0, iW]);
  const cpiExtent = d3.extent(data, d => d.cpi);
  const ipiExtent = d3.extent(data, d => d.ipi);

  const rScale = d3.scaleLinear().domain(cpiExtent).range([4, 28]);
  const colorScale = d3.scaleSequential(d3.interpolateOranges).domain(ipiExtent);

  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${iH + 10})`)
    .call(d3.axisBottom(xScale).ticks(8).tickFormat(d3.timeFormat('%Y')));

  const tariffDate = new Date('2018-07-01');
  g.append('line').attr('class', 'annotation-line')
    .attr('x1', xScale(tariffDate)).attr('x2', xScale(tariffDate))
    .attr('y1', 0).attr('y2', iH);
  g.append('text').attr('class', 'annotation-text')
    .attr('x', xScale(tariffDate) + 3).attr('y', 15)
    .text('Tariffs');

  const peakDate = new Date('2022-06-01');
  g.append('line').attr('class', 'annotation-line')
    .attr('x1', xScale(peakDate)).attr('x2', xScale(peakDate))
    .attr('y1', 0).attr('y2', iH);
  g.append('text').attr('class', 'annotation-text')
    .attr('x', xScale(peakDate) + 3).attr('y', 15)
    .text('IPI Peak');

  g.append('line')
    .attr('x1', 0).attr('x2', iW)
    .attr('y1', iH / 2).attr('y2', iH / 2)
    .attr('stroke', '#8a90a6').attr('stroke-width', 0.8).attr('stroke-dasharray', '2 4');

  let currentCount = data.length;

  const glyphs = g.selectAll('.price-glyph')
    .data(data)
    .join('g')
    .attr('class', 'price-glyph')
    .attr('transform', d => `translate(${xScale(d.date)}, ${iH / 2})`)
    .style('cursor', 'pointer');

  glyphs.append('circle')
    .attr('class', 'cpi-circle')
    .attr('r', 0)
    .attr('fill', d => colorScale(d.ipi))
    .attr('fill-opacity', 0.85)
    .attr('stroke', d => colorScale(d.ipi))
    .attr('stroke-width', 1);

  glyphs.append('circle')
    .attr('class', 'ipi-dot')
    .attr('r', 0)
    .attr('fill', '#ef4444')
    .attr('fill-opacity', 0.6);

  glyphs
    .on('mousemove', function(event, d) {
      const pctCpi = (d.cpi - data[0].cpi) / data[0].cpi;
      const html = `<strong>${d3.timeFormat('%b %Y')(d.date)}</strong>
        <div class="t-row"><span>CPI</span><span class="t-val">${d.cpi.toFixed(1)}</span></div>
        <div class="t-row"><span>vs 2018</span><span class="t-val" style="color:#f97316">${fmtPct(pctCpi)}</span></div>
        <div class="t-row"><span>Import Price</span><span class="t-val">${d.ipi.toFixed(1)}</span></div>`;
      showTooltip(tooltip, html, event);
      moveTooltip(tooltip, event);
    })
    .on('mouseleave', () => hideTooltip(tooltip));

  function updatePrices(endIdx) {
    const visible = data.slice(0, endIdx + 1);

    glyphs.transition().duration(600).ease(d3.easeCubicOut)
      .style('opacity', (d, i) => i <= endIdx ? 1 : 0.08);

    glyphs.select('.cpi-circle')
      .transition().duration(600).ease(d3.easeCubicOut)
      .attr('r', (d, i) => i <= endIdx ? rScale(d.cpi) : 0);

    glyphs.select('.ipi-dot')
      .transition().duration(600).ease(d3.easeCubicOut)
      .attr('r', (d, i) => i <= endIdx ? rScale(d.cpi) * 0.3 : 0);

    if (data[endIdx]) {
      document.getElementById('price-year').textContent =
        d3.timeFormat('%Y')(data[endIdx].date);
    }
  }

  window._updatePrices = updatePrices;

  updatePrices(11);
}

// ═══════════════════════════════════════════════════════════════
// CON VIZ 2
// ═══════════════════════════════════════════════════════════════

async function initExportChart() {
  const raw = await d3.csv(PATHS.exports);

  const MONTHS = ['January','February','March','April','May','June',
                  'July','August','September','October','November','December'];
  const MONTH_IDX = { January:0, February:1, March:2, April:3, May:4, June:5,
                       July:6, August:7, September:8, October:9, November:10, December:11 };

  const countries = ['China','Canada','Mexico'];
  const countryColors = {
    China: '#f97316',
    Canada: '#ef4444',
    Mexico: '#fb923c'
  };

  const records = [];
  raw.forEach(row => {
    if (!countries.includes(row.Country)) return;
    const year = +row.Year;
    if (isNaN(year)) return;
    MONTHS.forEach(m => {
      const raw_val = row[m];
      if (!raw_val) return;
      const val = +String(raw_val).replace(/,/g, '');
      if (isNaN(val)) return;
      records.push({
        date: new Date(year, MONTH_IDX[m], 1),
        country: row.Country,
        value: val
      });
    });
  });

  const seriesData = {};
  countries.forEach(c => {
    seriesData[c] = records.filter(r => r.country === c)
      .sort((a, b) => a.date - b.date);
  });

  const container = document.getElementById('exports-chart');
  const tooltip = document.getElementById('export-tooltip');
  const W = container.clientWidth || 700;
  const H = 320;
  const margin = { top: 20, right: 20, bottom: 40, left: 65 };
  const iW = W - margin.left - margin.right;
  const iH = H - margin.top - margin.bottom;

  const svg = d3.select('#exports-chart')
    .append('svg')
    .attr('width', '100%')
    .attr('viewBox', `0 0 ${W} ${H}`);

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);

  const allDates = records.map(d => d.date);
  const xScale = d3.scaleTime().domain(d3.extent(allDates)).range([0, iW]);
  const yScale = d3.scaleLinear()
    .domain([0, d3.max(records, d => d.value) * 1.05])
    .range([iH, 0]);

  g.append('g').attr('class', 'grid')
    .call(d3.axisLeft(yScale).ticks(5).tickSize(-iW).tickFormat(''));

  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${iH})`)
    .call(d3.axisBottom(xScale).ticks(8).tickFormat(d3.timeFormat('%Y')));
  g.append('g').attr('class', 'axis')
    .call(d3.axisLeft(yScale).ticks(5).tickFormat(d => '$' + d3.format('.0s')(d)));

  const downturns = [
    { start: new Date('2019-09-01'), end: new Date('2020-06-01'), label: 'Trade War + COVID' },
    { start: new Date('2025-03-01'), end: new Date('2025-12-31'), label: '2025 Collapse' },
  ];

  downturns.forEach(dt => {
    g.append('rect')
      .attr('x', xScale(dt.start))
      .attr('width', Math.max(0, xScale(dt.end) - xScale(dt.start)))
      .attr('y', 0).attr('height', iH)
      .attr('fill', '#ef4444').attr('fill-opacity', 0.06);
    g.append('text').attr('class', 'annotation-text')
      .attr('x', xScale(dt.start) + 3).attr('y', 12)
      .text(dt.label);
  });

  const line = d3.line().x(d => xScale(d.date)).y(d => yScale(d.value)).curve(d3.curveMonotoneX);

  const active = new Set(countries);
  const linePaths = {};

  countries.forEach(c => {
    const totalLength = iW * 3;
    linePaths[c] = g.append('path')
      .datum(seriesData[c])
      .attr('fill', 'none')
      .attr('stroke', countryColors[c])
      .attr('stroke-width', 2)
      .attr('stroke-dasharray', totalLength)
      .attr('stroke-dashoffset', totalLength)
      .attr('d', line);
  });

  countries.forEach(c => {
    const last = seriesData[c][seriesData[c].length - 1];
    if (!last) return;
    g.append('text')
      .attr('x', xScale(last.date) + 4)
      .attr('y', yScale(last.value))
      .style('font-family', 'DM Mono, monospace')
      .style('font-size', '10px')
      .style('fill', countryColors[c])
      .text(c);
  });

  const bisect = d3.bisector(d => d.date).left;
  g.append('rect').attr('width', iW).attr('height', iH)
    .attr('fill', 'none').attr('pointer-events', 'all')
    .on('mousemove', function(event) {
      const [mx] = d3.pointer(event);
      const date = xScale.invert(mx);
      const html = `<strong>${d3.timeFormat('%b %Y')(date)}</strong>` +
        countries.filter(c => active.has(c)).map(c => {
          const arr = seriesData[c];
          const i = bisect(arr, date);
          const d = arr[Math.min(i, arr.length - 1)];
          if (!d) return '';
          return `<div class="t-row"><span style="color:${countryColors[c]}">${c}</span><span class="t-val">${fmtB(d.value)}</span></div>`;
        }).join('');
      showTooltip(tooltip, html, event);
      moveTooltip(tooltip, event);
    })
    .on('mouseleave', () => hideTooltip(tooltip));

  const toggleRow = document.getElementById('export-toggles');
  countries.forEach(c => {
    const btn = document.createElement('button');
    btn.className = 'toggle-btn active-con';
    btn.textContent = c;
    btn.style.borderColor = countryColors[c];
    btn.style.color = countryColors[c];
    btn.style.background = countryColors[c] + '22';
    btn.addEventListener('click', function() {
      if (active.has(c)) {
        active.delete(c);
        btn.classList.remove('active-con');
        btn.style.background = 'transparent';
        linePaths[c].transition().duration(300).style('opacity', 0.1);
      } else {
        active.add(c);
        btn.classList.add('active-con');
        btn.style.background = countryColors[c] + '22';
        linePaths[c].transition().duration(300).style('opacity', 1);
      }
    });
    toggleRow.appendChild(btn);
  });

  function animateExports(step) {
    const focus = {
      0: { China: 1,    Canada: 1,    Mexico: 1    },
      1: { China: 1,    Canada: 0.15, Mexico: 0.15 },
      2: { China: 0.15, Canada: 1,    Mexico: 1    },
      3: { China: 1,    Canada: 1,    Mexico: 1    }
    };

    const opacities = focus[Math.min(step, 3)];

    countries.forEach(c => {
      if (active.has(c)) {
        linePaths[c]
          .transition().duration(step === 0 ? 1400 : 500).ease(d3.easeCubicOut)
          .attr('stroke-dashoffset', 0)
          .style('opacity', opacities[c])
          .attr('stroke-width', opacities[c] === 1 ? 2.5 : 1);
      }
    });
  }

  window._updateExports = animateExports;
}

// ═══════════════════════════════════════════════════════════════
// SUPPORTING VISUALS
// ═══════════════════════════════════════════════════════════════

const SUPPORT_PRO_COLORS = {
  85: '#3b82f6',
  84: '#60a5fa',
  87: '#93c5fd',
  90: '#2563eb',
  39: '#1d4ed8',
  72: '#bfdbfe'
};

const SUPPORT_COUNTRY_COLORS = {
  China: '#f97316',
  Canada: '#ef4444',
  Mexico: '#fb923c'
};

const SUPPORT_YEARS = ['2018','2019','2020','2021','2022','2023','2024','2025'];

function createSupportSvg(containerId, width, height, margin) {
  const container = document.getElementById(containerId);
  container.innerHTML = '';
  const svg = d3.select(container)
    .append('svg')
    .attr('width', '100%')
    .attr('viewBox', `0 0 ${width} ${height}`)
    .attr('preserveAspectRatio', 'xMidYMid meet');

  const g = svg.append('g').attr('transform', `translate(${margin.left},${margin.top})`);
  return {
    svg,
    g,
    innerWidth: width - margin.left - margin.right,
    innerHeight: height - margin.top - margin.bottom
  };
}

function addSupportFrame(svg, title, subtitle) {
  svg.append('text')
    .attr('x', 12)
    .attr('y', 12)
    .attr('dominant-baseline', 'hanging')
    .attr('class', 'chart-title')
    .text(title);

  svg.append('text')
    .attr('x', 12)
    .attr('y', 48)
    .attr('dominant-baseline', 'hanging')
    .attr('class', 'chart-subtitle')
    .text(subtitle);
}

function addSupportLegend(svg, items, x, y) {
  const legend = svg.append('g').attr('class', 'support-mini-legend').attr('transform', `translate(${x},${y})`);
  const item = legend.selectAll('g').data(items).join('g').attr('transform', (_, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    return `translate(${col * 220},${row * 24})`;
  });
  item.append('circle').attr('r', 5).attr('cx', 0).attr('cy', 0).attr('fill', d => d.color);
  item.append('text').attr('x', 10).attr('y', 4).attr('class', 'support-mini-legend-text').text(d => d.label);
}

function loadSupportExports(raw) {
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const monthIdx = Object.fromEntries(months.map((m, i) => [m, i]));
  const rows = [];
  raw.forEach(d => {
    if (!['China','Canada','Mexico'].includes(d.Country) || d['Data Type'] !== 'Customs Value') return;
    const year = +d.Year;
    months.forEach(m => {
      const rawValue = d[m];
      if (!rawValue) return;
      rows.push({
        country: d.Country,
        year,
        date: new Date(year, monthIdx[m], 1),
        value: +String(rawValue).replace(/,/g, '')
      });
    });
  });
  return rows;
}

function getSupportTooltip() {
  return document.getElementById('support-tooltip');
}

function renderSupportProArea(sectors) {
  const { svg, g, innerWidth, innerHeight } = createSupportSvg('pro-area-chart', 900, 500, { top: 146, right: 28, bottom: 40, left: 60 });
  addSupportFrame(svg, 'Showing which sectors stayed largest as total dependence fell.', '');
  addSupportLegend(
    svg,
    sectors.slice(0, 4).map(s => ({ label: s.name, color: SUPPORT_PRO_COLORS[s.hts] || '#3b82f6' })),
    18,
    94
  );

  const stackInput = SUPPORT_YEARS.map((year, idx) => {
    const row = { year: +year };
    sectors.forEach(s => { row[s.name] = s.values[idx]; });
    return row;
  });
  const keys = sectors.map(s => s.name);
  const stack = d3.stack().keys(keys)(stackInput);
  const x = d3.scaleLinear().domain(d3.extent(stackInput, d => d.year)).range([0, innerWidth]);
  const y = d3.scaleLinear().domain([0, d3.max(stackInput, d => d3.sum(keys, k => d[k]))]).nice().range([innerHeight, 0]);
  const area = d3.area().x(d => x(d.data.year)).y0(d => y(d[0])).y1(d => y(d[1])).curve(d3.curveMonotoneX);

  g.append('g').attr('class', 'grid').call(d3.axisLeft(y).ticks(5).tickSize(-innerWidth).tickFormat(''));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x).tickFormat(d3.format('d')));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y).ticks(5).tickFormat(v => '$' + d3.format('.2s')(v).replace('G','B')));

  g.selectAll('.layer')
    .data(stack)
    .join('path')
    .attr('fill', d => SUPPORT_PRO_COLORS[sectors.find(s => s.name === d.key).hts] || '#3b82f6')
    .attr('fill-opacity', 0.72)
    .attr('stroke', '#0c0c0f')
    .attr('stroke-width', 0.6)
    .attr('d', area);
}

function renderSupportProDumbbell(sectors) {
  const tooltip = getSupportTooltip();
  const data = sectors.map(s => ({
    name: s.name,
    start: s.values[0],
    end: s.values[s.values.length - 1],
    delta: (s.values[s.values.length - 1] - s.values[0]) / s.values[0]
  })).sort((a, b) => a.delta - b.delta);

  const { svg, g, innerWidth, innerHeight } = createSupportSvg('pro-dumbbell-chart', 900, 500, { top: 136, right: 28, bottom: 40, left: 180 });
  addSupportFrame(svg, 'Longer leftward shifts indicate bigger reductions in imports from China.', '');
  addSupportLegend(svg, [
    { label: '2018', color: '#7cb2ff' },
    { label: '2025', color: '#d4af37' }
  ], 18, 94);

  const x = d3.scaleLinear().domain([0, d3.max(data, d => Math.max(d.start, d.end)) * 1.05]).range([0, innerWidth]);
  const y = d3.scalePoint().domain(data.map(d => d.name)).range([0, innerHeight]).padding(0.8);

  g.append('g').attr('class', 'grid').call(d3.axisBottom(x).ticks(5).tickSize(innerHeight).tickFormat(''));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x).ticks(5).tickFormat(v => '$' + d3.format('.2s')(v).replace('G','B')));

  const rows = g.selectAll('.row').data(data).join('g');
  rows.append('line')
    .attr('x1', d => x(d.start)).attr('x2', d => x(d.end))
    .attr('y1', d => y(d.name)).attr('y2', d => y(d.name))
    .attr('stroke', 'rgba(255,255,255,0.28)').attr('stroke-width', 2);
  rows.append('circle').attr('cx', d => x(d.start)).attr('cy', d => y(d.name)).attr('r', 7).attr('fill', '#7cb2ff');
  rows.append('circle').attr('cx', d => x(d.end)).attr('cy', d => y(d.name)).attr('r', 7).attr('fill', '#d4af37');
  rows.append('text')
    .attr('x', d => Math.min(innerWidth - 6, x(Math.max(d.start, d.end)) + 14))
    .attr('y', d => y(d.name) - 11)
    .attr('text-anchor', 'start')
    .attr('class', 'legend-label')
    .text(d => fmtPct(d.delta));
  rows.selectAll('text.legend-label').attr('fill', '#c7ccda');

  rows.on('mousemove', function(event, d) {
    showTooltip(tooltip, `<strong>${d.name}</strong><div class="t-row"><span>2018</span><span class="t-val">${fmtB(d.start)}</span></div><div class="t-row"><span>2025</span><span class="t-val">${fmtB(d.end)}</span></div><div class="t-row"><span>Change</span><span class="t-val">${fmtPct(d.delta)}</span></div>`);
    moveTooltip(tooltip, event);
  }).on('mouseleave', () => hideTooltip(tooltip));
}

function renderSupportProHeatmap(sectors) {
  const tooltip = getSupportTooltip();
  const data = [];
  sectors.forEach(s => {
    s.values.forEach((v, i) => {
      data.push({ sector: s.name, year: SUPPORT_YEARS[i], index: (v / s.values[0]) * 100, raw: v });
    });
  });

  const { svg, g, innerWidth, innerHeight } = createSupportSvg('pro-heatmap-chart', 900, 450, { top: 96, right: 20, bottom: 40, left: 180 });
  addSupportFrame(svg, 'Lighter cells show stronger decline.', '');

  const x = d3.scaleBand().domain(SUPPORT_YEARS).range([0, innerWidth]).padding(0.08);
  const y = d3.scaleBand().domain(sectors.map(s => s.name)).range([0, innerHeight]).padding(0.08);
  const color = d3.scaleSequential().domain([40, 110]).interpolator(d3.interpolateBlues);

  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y));

  g.selectAll('.cell')
    .data(data)
    .join('rect')
    .attr('x', d => x(d.year))
    .attr('y', d => y(d.sector))
    .attr('width', x.bandwidth())
    .attr('height', y.bandwidth())
    .attr('rx', 4)
    .attr('fill', d => color(d.index))
    .on('mousemove', function(event, d) {
      showTooltip(tooltip, `<strong>${d.sector}</strong><div class="t-row"><span>Year</span><span class="t-val">${d.year}</span></div><div class="t-row"><span>Indexed</span><span class="t-val">${d.index.toFixed(1)}</span></div><div class="t-row"><span>Raw imports</span><span class="t-val">${fmtB(d.raw)}</span></div>`);
      moveTooltip(tooltip, event);
    })
    .on('mouseleave', () => hideTooltip(tooltip));
}

function renderSupportProLollipop(raw) {
  const series = [
    { key: 'total', label: 'Total Industrial', color: '#3b82f6' },
    { key: 'mfg', label: 'Manufacturing', color: '#60a5fa' },
    { key: 'vehicles', label: 'Vehicles', color: '#93c5fd' },
    { key: 'electronics', label: 'Electronics', color: '#d4af37' }
  ].map(s => {
    const start = raw[0][s.key];
    const end = raw[raw.length - 1][s.key];
    return { ...s, change: (end - start) / start };
  });

  const { svg, g, innerWidth, innerHeight } = createSupportSvg('pro-lollipop-chart', 900, 430, { top: 96, right: 28, bottom: 40, left: 170 });
  addSupportFrame(svg, 'Positive movement means the series ended above its 2018 starting point.', '');

  const x = d3.scaleLinear().domain([d3.min(series, d => d.change) * 1.2, d3.max(series, d => d.change) * 1.2]).range([0, innerWidth]);
  const y = d3.scalePoint().domain(series.map(d => d.label)).range([0, innerHeight]).padding(0.8);

  g.append('g').attr('class', 'grid').call(d3.axisBottom(x).ticks(6).tickSize(innerHeight).tickFormat(''));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x).ticks(6).tickFormat(d3.format('+,.0%')));
  g.append('line').attr('x1', x(0)).attr('x2', x(0)).attr('y1', 0).attr('y2', innerHeight).attr('stroke', '#d4af37').attr('stroke-dasharray', '4 4');

  g.selectAll('.stem')
    .data(series)
    .join('line')
    .attr('x1', x(0)).attr('x2', d => x(d.change))
    .attr('y1', d => y(d.label)).attr('y2', d => y(d.label))
    .attr('stroke', d => d.color).attr('stroke-width', 3);

  g.selectAll('.dot')
    .data(series)
    .join('circle')
    .attr('cx', d => x(d.change)).attr('cy', d => y(d.label))
    .attr('r', 8).attr('fill', d => d.color);

  g.selectAll('.value')
    .data(series)
    .join('text')
    .attr('x', d => x(d.change) + (d.change >= 0 ? 10 : -10))
    .attr('y', d => y(d.label) + 4)
    .attr('text-anchor', d => d.change >= 0 ? 'start' : 'end')
    .attr('class', 'legend-label')
    .attr('fill', '#c7ccda')
    .text(d => d3.format('+.0%')(d.change));
}

function renderSupportConBand(data) {
  const tooltip = getSupportTooltip();
  const indexed = data.map(d => ({
    date: d.date,
    cpi: (d.cpi / data[0].cpi) * 100,
    ipi: (d.ipi / data[0].ipi) * 100
  }));
  const { svg, g, innerWidth, innerHeight } = createSupportSvg('con-band-chart', 920, 500, { top: 136, right: 28, bottom: 42, left: 56 });
  addSupportFrame(svg, 'Compare cumulative growth directly.', '');
  addSupportLegend(svg, [
    { label: 'CPI', color: '#f97316' },
    { label: 'Import', color: '#ef4444' }
  ], 18, 94);

  const x = d3.scaleTime().domain(d3.extent(indexed, d => d.date)).range([0, innerWidth]);
  const y = d3.scaleLinear().domain([95, d3.max(indexed, d => Math.max(d.cpi, d.ipi)) * 1.02]).nice().range([innerHeight, 0]);
  const cpiLine = d3.line().x(d => x(d.date)).y(d => y(d.cpi)).curve(d3.curveMonotoneX);
  const ipiLine = d3.line().x(d => x(d.date)).y(d => y(d.ipi)).curve(d3.curveMonotoneX);
  const area = d3.area().x(d => x(d.date)).y0(d => y(d.cpi)).y1(d => y(d.ipi)).curve(d3.curveMonotoneX);

  g.append('g').attr('class', 'grid').call(d3.axisLeft(y).ticks(5).tickSize(-innerWidth).tickFormat(''));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x).ticks(8).tickFormat(d3.timeFormat('%Y')));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y));
  g.append('line')
    .attr('x1', 0).attr('x2', innerWidth)
    .attr('y1', y(100)).attr('y2', y(100))
    .attr('stroke', '#d4af37')
    .attr('stroke-width', 1.4)
    .attr('stroke-dasharray', '4 4');

  g.append('path').datum(indexed).attr('d', area).attr('fill', '#f97316').attr('fill-opacity', 0.16);
  g.append('path').datum(indexed).attr('d', cpiLine).attr('fill', 'none').attr('stroke', '#f97316').attr('stroke-width', 2.3);
  g.append('path').datum(indexed).attr('d', ipiLine).attr('fill', 'none').attr('stroke', '#ef4444').attr('stroke-width', 2.3);
  const last = indexed[indexed.length - 1];
  g.append('text').attr('x', innerWidth - 4).attr('y', y(last.cpi) - 8).attr('text-anchor', 'end').attr('class', 'legend-label').text(`CPI ${last.cpi.toFixed(1)}`);
  g.append('text').attr('x', innerWidth - 4).attr('y', y(last.ipi) + 16).attr('text-anchor', 'end').attr('class', 'legend-label').text(`Import ${last.ipi.toFixed(1)}`);

  const bisect = d3.bisector(d => d.date).left;
  g.append('rect').attr('width', innerWidth).attr('height', innerHeight).attr('fill', 'none').attr('pointer-events', 'all')
    .on('mousemove', function(event) {
      const [mx] = d3.pointer(event);
      const idx = Math.min(bisect(indexed, x.invert(mx)), indexed.length - 1);
      const d = indexed[idx];
      showTooltip(tooltip, `<strong>${d3.timeFormat('%b %Y')(d.date)}</strong><div class="t-row"><span>CPI index</span><span class="t-val">${d.cpi.toFixed(1)}</span></div><div class="t-row"><span>Import-price index</span><span class="t-val">${d.ipi.toFixed(1)}</span></div>`);
      moveTooltip(tooltip, event);
    })
    .on('mouseleave', () => hideTooltip(tooltip));
}

function renderSupportConBar(data) {
  const annual = d3.groups(data, d => d.date.getFullYear()).map(([year, rows]) => ({
    year,
    cpiChange: (rows[rows.length - 1].cpi - rows[0].cpi) / rows[0].cpi,
    ipiChange: (rows[rows.length - 1].ipi - rows[0].ipi) / rows[0].ipi
  }));
  const { svg, g, innerWidth, innerHeight } = createSupportSvg('con-bar-chart', 920, 500, { top: 136, right: 28, bottom: 48, left: 56 });
  addSupportFrame(svg, 'Positive bars mark years when CPI and import prices ended above where they started.', '');
  addSupportLegend(svg, [
    { label: 'CPI', color: '#f97316' },
    { label: 'Import', color: '#ef4444' }
  ], 18, 94);

  const x0 = d3.scaleBand().domain(annual.map(d => d.year)).range([0, innerWidth]).padding(0.18);
  const x1 = d3.scaleBand().domain(['CPI','Import']).range([0, x0.bandwidth()]).padding(0.18);
  const y = d3.scaleLinear().domain([d3.min(annual, d => Math.min(d.cpiChange, d.ipiChange, 0)) * 1.15, d3.max(annual, d => Math.max(d.cpiChange, d.ipiChange, 0)) * 1.15]).nice().range([innerHeight, 0]);

  g.append('g').attr('class', 'grid').call(d3.axisLeft(y).ticks(5).tickSize(-innerWidth).tickFormat(''));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x0).tickFormat(d3.format('d')));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y).ticks(5).tickFormat(d3.format('+,.0%')));
  g.append('line').attr('x1', 0).attr('x2', innerWidth).attr('y1', y(0)).attr('y2', y(0)).attr('stroke', '#d4af37').attr('stroke-width', 1.5).attr('stroke-dasharray', '4 4');

  annual.forEach(d => {
    g.append('rect').attr('x', x0(d.year) + x1('CPI')).attr('y', Math.min(y(d.cpiChange), y(0))).attr('width', x1.bandwidth()).attr('height', Math.abs(y(d.cpiChange) - y(0))).attr('fill', '#f97316');
    g.append('rect').attr('x', x0(d.year) + x1('Import')).attr('y', Math.min(y(d.ipiChange), y(0))).attr('width', x1.bandwidth()).attr('height', Math.abs(y(d.ipiChange) - y(0))).attr('fill', '#ef4444');
  });
}

function renderSupportConHeatmap(records) {
  const tooltip = getSupportTooltip();
  const annual = d3.groups(records, d => d.country).flatMap(([country, rows]) => {
    const byYear = d3.groups(rows, d => d.year).map(([year, r]) => ({ year: +year, total: d3.sum(r, d => d.value) })).sort((a, b) => a.year - b.year);
    const base = byYear.find(d => d.year === 2018 || d.year === 2019) || byYear[0];
    return byYear.map(d => ({ country, year: String(d.year), total: d.total, index: (d.total / base.total) * 100 }));
  });
  const countries = ['China','Canada','Mexico'];
  const years = Array.from(new Set(annual.map(d => d.year))).sort();

  const { svg, g, innerWidth, innerHeight } = createSupportSvg('con-heatmap-chart', 900, 400, { top: 96, right: 18, bottom: 40, left: 110 });
  addSupportFrame(svg, 'Lighter cells indicate weaker years.', '');
  svg.append('text').attr('x', 690).attr('y', 84).attr('class', 'support-note').text('Weaker');
  svg.append('text').attr('x', 828).attr('y', 84).attr('class', 'support-note').attr('text-anchor', 'end').text('Stronger');

  const x = d3.scaleBand().domain(years).range([0, innerWidth]).padding(0.08);
  const y = d3.scaleBand().domain(countries).range([0, innerHeight]).padding(0.08);
  const color = d3.scaleSequential().domain([60, 130]).interpolator(d3.interpolateOranges);

  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y));

  g.selectAll('.cell')
    .data(annual)
    .join('rect')
    .attr('x', d => x(d.year))
    .attr('y', d => y(d.country))
    .attr('width', x.bandwidth())
    .attr('height', y.bandwidth())
    .attr('rx', 4)
    .attr('fill', d => color(d.index))
    .on('mousemove', function(event, d) {
      showTooltip(tooltip, `<strong>${d.country}</strong><div class="t-row"><span>Year</span><span class="t-val">${d.year}</span></div><div class="t-row"><span>Indexed</span><span class="t-val">${d.index.toFixed(1)}</span></div><div class="t-row"><span>Annual total</span><span class="t-val">${fmtB(d.total)}</span></div>`);
      moveTooltip(tooltip, event);
    })
    .on('mouseleave', () => hideTooltip(tooltip));
}

function renderSupportConDumbbell(records) {
  const annual = d3.groups(records, d => d.country).map(([country, rows]) => {
    const byYear = d3.groups(rows, d => d.year).map(([year, r]) => ({ year: +year, total: d3.sum(r, d => d.value) })).sort((a, b) => a.year - b.year);
    const start = byYear[0].total;
    const end = byYear[byYear.length - 1].total;
    return { country, start, end, delta: (end - start) / start };
  }).sort((a, b) => a.delta - b.delta);

  const { svg, g, innerWidth, innerHeight } = createSupportSvg('con-dumbbell-chart', 900, 400, { top: 96, right: 28, bottom: 40, left: 120 });
  addSupportFrame(svg, 'Comparison between export relationships, timelines and their starting levels.', '');
  addSupportLegend(svg, [
    { label: '2018', color: '#ffd3b3' },
    { label: '2025', color: '#f97316' }
  ], 18, 84);

  const x = d3.scaleLinear().domain([0, d3.max(annual, d => Math.max(d.start, d.end)) * 1.08]).range([0, innerWidth]);
  const y = d3.scalePoint().domain(annual.map(d => d.country)).range([0, innerHeight]).padding(0.8);

  g.append('g').attr('class', 'grid').call(d3.axisBottom(x).ticks(5).tickSize(innerHeight).tickFormat(''));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${innerHeight})`).call(d3.axisBottom(x).ticks(5).tickFormat(v => '$' + d3.format('.2s')(v).replace('G','B')));

  const rows = g.selectAll('.row').data(annual).join('g');
  rows.append('line')
    .attr('x1', d => x(d.start)).attr('x2', d => x(d.end))
    .attr('y1', d => y(d.country)).attr('y2', d => y(d.country))
    .attr('stroke', 'rgba(255,255,255,0.3)').attr('stroke-width', 2);
  rows.append('circle').attr('cx', d => x(d.start)).attr('cy', d => y(d.country)).attr('r', 7).attr('fill', '#ffd3b3');
  rows.append('circle').attr('cx', d => x(d.end)).attr('cy', d => y(d.country)).attr('r', 7).attr('fill', d => SUPPORT_COUNTRY_COLORS[d.country]);
  rows.append('text')
    .attr('x', d => Math.min(innerWidth - 8, x(Math.max(d.start, d.end)) + 14))
    .attr('y', d => y(d.country) - 11)
    .attr('class', 'legend-label')
    .text(d => fmtPct(d.delta));
  rows.selectAll('text.legend-label').attr('fill', '#c7ccda');
}

async function initSupportCharts() {
  const [chinaRaw, productionRaw, pricesRaw, exportsRaw] = await Promise.all([
    d3.csv(PATHS.china),
    d3.csv(PATHS.production, d => ({
      date: new Date(d.date),
      total: +d['Total(INDPRO)'],
      mfg: +d['Manufacturing(IPMAN)'],
      vehicles: +d['Vehicles(IPG3361T3S)'],
      electronics: +d['Electronics(IPG3344S)']
    })),
    d3.csv(PATHS.prices, d => ({
      date: new Date(d.date),
      cpi: +d['CPI(CPIAUCSL)'],
      ipi: +d['Import_Price_Index(IR)']
    })),
    d3.csv(PATHS.exports),
  ]);

  const sectors = chinaRaw
    .filter(d => d.country === 'china' && d.HTS !== '')
    .map(d => ({
      hts: +d.HTS,
      name: shortSectorName(d.description),
      values: SUPPORT_YEARS.map(y => +d[y])
    }));

  const priceData = pricesRaw.filter(d => d.cpi && d.ipi);
  const exportRecords = loadSupportExports(exportsRaw);

  if (document.getElementById('pro-area-chart')) renderSupportProArea(sectors);
  if (document.getElementById('pro-dumbbell-chart')) renderSupportProDumbbell(sectors);
  if (document.getElementById('pro-heatmap-chart')) renderSupportProHeatmap(sectors);
  if (document.getElementById('pro-lollipop-chart')) renderSupportProLollipop(productionRaw);
  if (document.getElementById('con-band-chart')) renderSupportConBand(priceData);
  if (document.getElementById('con-bar-chart')) renderSupportConBar(priceData);
  if (document.getElementById('con-heatmap-chart')) renderSupportConHeatmap(exportRecords);
  if (document.getElementById('con-dumbbell-chart')) renderSupportConDumbbell(exportRecords);
}

// ═══════════════════════════════════════════════════════════════
// SCROLLAMA SETUP
// ═══════════════════════════════════════════════════════════════

function initScrollama() {
  const scrollers = [];

  if (document.querySelector('#steps-glyphs .step')) {
    const glyphScroller = scrollama();
    glyphScroller.setup({
      step: '#steps-glyphs .step',
      offset: 0.55,
      debug: false
    })
    .onStepEnter(({ element, index }) => {
      document.querySelectorAll('#steps-glyphs .step').forEach(s => s.querySelector('.step-inner').classList.remove('is-active'));
      element.querySelector('.step-inner').classList.add('is-active');
      const yearIdx = parseInt(element.dataset.step, 10);
      if (window._updateGlyphs) window._updateGlyphs(yearIdx);
    });
    scrollers.push(glyphScroller);
  }

  if (document.querySelector('#steps-production .step')) {
    const prodScroller = scrollama();
    prodScroller.setup({
      step: '#steps-production .step',
      offset: 0.55
    })
    .onStepEnter(({ element, index }) => {
      document.querySelectorAll('#steps-production .step').forEach(s => s.querySelector('.step-inner').classList.remove('is-active'));
      element.querySelector('.step-inner').classList.add('is-active');
      if (window._updateProduction) window._updateProduction(index);
    });
    scrollers.push(prodScroller);
  }

  if (document.querySelector('#steps-prices .step')) {
    const priceScroller = scrollama();
    priceScroller.setup({
      step: '#steps-prices .step',
      offset: 0.55
    })
    .onStepEnter(({ element, index }) => {
      document.querySelectorAll('#steps-prices .step').forEach(s => s.querySelector('.step-inner').classList.remove('is-active'));
      element.querySelector('.step-inner').classList.add('is-active');
      const idxMap = [11, 35, 59, 9999];
      const endIdx = Math.min(idxMap[index], 999);
      if (window._updatePrices) window._updatePrices(endIdx);
    });
    scrollers.push(priceScroller);
  }

  if (document.querySelector('#steps-exports .step')) {
    const exportScroller = scrollama();
    exportScroller.setup({
      step: '#steps-exports .step',
      offset: 0.55
    })
    .onStepEnter(({ element, index }) => {
      document.querySelectorAll('#steps-exports .step').forEach(s => s.querySelector('.step-inner').classList.remove('is-active'));
      element.querySelector('.step-inner').classList.add('is-active');
      if (window._updateExports) window._updateExports(index);
    });
    scrollers.push(exportScroller);
  }

  if (scrollers.length) {
    window.addEventListener('resize', () => {
      scrollers.forEach(scroller => scroller.resize());
    });
  }
}

// ═══════════════════════════════════════════════════════════════
// INIT
// ═══════════════════════════════════════════════════════════════

async function main() {
  try {
    const tasks = [];
    if (document.getElementById('glyph-chart')) tasks.push(initGlyphChart());
    if (document.getElementById('production-chart')) tasks.push(initProductionChart());
    if (document.getElementById('price-chart')) tasks.push(initPriceChart());
    if (document.getElementById('exports-chart')) tasks.push(initExportChart());
    await Promise.all(tasks);
    await initSupportCharts();
    initScrollama();
    initSupportReveal();
  } catch (err) {
    console.error('Initialization error:', err);
  }
}

function initSupportReveal() {
  const cards = document.querySelectorAll('.support-card');
  if (!cards.length) return;

  cards.forEach(card => {
    card.style.opacity = '0';
    card.style.transform = 'translateY(24px)';
    card.style.transition = 'opacity 0.6s ease, transform 0.6s ease';
  });

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.style.opacity = '1';
        entry.target.style.transform = 'translateY(0)';
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.15 });

  cards.forEach(card => observer.observe(card));
}

document.addEventListener('DOMContentLoaded', main);
