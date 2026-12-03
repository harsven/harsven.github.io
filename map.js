// Sven A. Hartmann – Karte der Vorträge (Presentations-Seite)
// Liest die Vorträge direkt aus den Listen auf der Seite. Für einen neuen Vortrag
// genügt der Eintrag in presentations.html. Nur bei einer neuen Stadt muss diese
// unten in CITIES mit ihren Koordinaten (Breite, Länge) ergänzt werden.
(function () {
  var box = document.getElementById('talk-map');
  if (!box || !window.d3) return;

  // Städte: Name, wie er in der grauen Ortszeile vorkommt -> [Breite, Länge]
  var CITIES = {
    'Alcalá de Henares': [40.482, -3.364], 'Arlington': [38.880, -77.107], 'Bangkok': [13.756, 100.502],
    'Barcelona': [41.385, 2.173], 'Basel': [47.560, 7.589], 'Belgrade': [44.787, 20.457],
    'Bergen': [60.391, 5.322], 'Berlin': [52.520, 13.405], 'Birmingham': [52.486, -1.890],
    'Brno': [49.195, 16.608], 'Cologne': [50.938, 6.960], 'Dublin': [53.350, -6.260],
    'Freiburg': [47.999, 7.842], 'Glasgow': [55.864, -4.252], 'Goettingen': [51.541, 9.916],
    'Hannover': [52.376, 9.732], 'Jerusalem': [31.769, 35.216], 'Lausanne': [46.520, 6.633],
    'Leipzig': [51.340, 12.375], 'London': [51.507, -0.128], 'Lugano': [46.004, 8.951],
    'Munich': [48.137, 11.576], 'Münster': [51.960, 7.626], 'Naples': [40.852, 14.268],
    'New Orleans': [29.951, -90.072], 'Novara': [45.446, 8.622], 'Padua': [45.406, 11.877],
    'Paris': [48.857, 2.352], 'Philadelphia': [39.953, -75.165], 'Regensburg': [49.013, 12.102],
    'Rende': [39.331, 16.183], 'San Antonio': [29.424, -98.494], 'San Diego': [32.716, -117.161],
    'Seoul': [37.566, 126.978], 'Taipei': [25.033, 121.565], 'Tokyo': [35.676, 139.650]
  };
  // Trier (Quadrat) und Forschungsaufenthalte (Dreieck) mit den Jahren, in denen sie erscheinen
  var BASE = { name: 'Trier', note: 'Trier University & IAAEU', lat: 49.750, lon: 6.637 };
  var STAYS = [
    { name: 'Oxford', note: 'Research stay, University of Oxford (2021/22)', lat: 51.752, lon: -1.258, from: 2021, to: 2022 },
    { name: 'London', note: 'Research stay, UCL Social Research Institute (Fall 2025)', lat: 51.507, lon: -0.128, from: 2025, to: 2025 }
  ];
  var LAND = 'https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/land-110m.json';
  var NS = 'http://www.w3.org/2000/svg';
  function el(tag, cls, parent) { var e = document.createElementNS(NS, tag); if (cls) e.setAttribute('class', cls); parent.appendChild(e); return e; }

  // 1. Vorträge aus der Seite lesen
  var names = Object.keys(CITIES).sort(function (a, b) { return b.length - a.length; });
  var talks = [], unknown = [];
  document.querySelectorAll('main h2').forEach(function (h2) {
    var label = h2.textContent.trim();
    var year = /^\d{4}$/.test(label) ? +label : (/upcoming/i.test(label) ? 'upcoming' : null);
    if (year === null) return;
    var next = h2.nextElementSibling;
    var list = next && (next.matches('ul') ? next : next.querySelector('ul'));
    if (!list) return;
    list.querySelectorAll('li').forEach(function (li) {
      var sub = li.querySelector('.sub');
      var place = sub ? sub.textContent : '';
      if (/online/i.test(place)) return;
      var city = names.find(function (n) { return place.indexOf(n) !== -1; });
      if (!city) { unknown.push(place); return; }
      var title = (sub ? li.textContent.replace(sub.textContent, '') : li.textContent).trim();
      talks.push({ year: year, city: city, title: title });
    });
  });
  if (unknown.length) console.warn('Talk map: Stadt fehlt in CITIES für', unknown);
  var years = talks.map(function (t) { return t.year; })
    .filter(function (y, i, a) { return y !== 'upcoming' && a.indexOf(y) === i; })
    .sort(function (a, b) { return a - b; });
  var hasUpcoming = talks.some(function (t) { return t.year === 'upcoming'; });

  // 2. Projektion und Ansichten
  var W = 960;
  var proj = d3.geoNaturalEarth1().scale(175).translate([W / 2, 275]);
  var path = d3.geoPath(proj);
  function view(lonMin, latMin, lonMax, latMax) {
    var tl = proj([lonMin, latMax]), tr = proj([lonMax, latMax]), bl = proj([lonMin, latMin]), br = proj([lonMax, latMin]);
    var x0 = Math.min(tl[0], bl[0]), x1 = Math.max(tr[0], br[0]), y0 = Math.min(tl[1], tr[1]), y1 = Math.max(bl[1], br[1]);
    var w = x1 - x0, h = y1 - y0, ratio = W / 430;
    if (w / h < ratio) { var nw = h * ratio; x0 -= (nw - w) / 2; w = nw; } else { var nh = w / ratio; y0 -= (nh - h) / 2; h = nh; }
    return [x0, y0, w, h];
  }
  var VIEWS = { world: view(-130, -42, 155, 66), europe: view(-11, 35, 27, 61) };

  // 3. Aufbau
  box.innerHTML =
    '<div class="map-controls">' +
      '<button type="button" class="map-play" aria-label="Play"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="i-play" d="M7 4.5v15l13-7.5z"/><path class="i-pause" d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z"/></svg></button>' +
      '<div class="map-years" role="group" aria-label="Year"></div>' +
      '<div class="map-zoom" role="group" aria-label="Map view"><button type="button" data-view="world">World</button><button type="button" data-view="europe" aria-pressed="true">Europe</button></div>' +
    '</div>' +
    '<div class="map-frame"><svg class="map-svg" role="img" aria-label="Map of conference and seminar talks"></svg>' +
    '<div class="map-year-label" aria-live="polite"></div><div class="map-tip" hidden></div></div>' +
    '<p class="map-legend"><span class="lg-dot"></span>Talk (larger = more talks)' +
      (hasUpcoming ? '<span class="lg-up"></span>Upcoming' : '') +
      '<span class="lg-base"></span>Trier<span class="lg-stay"></span>Visiting stay</p>';

  var svg = box.querySelector('.map-svg'), tip = box.querySelector('.map-tip');
  var yearLabel = box.querySelector('.map-year-label'), playBtn = box.querySelector('.map-play');
  var land = el('path', 'map-land', svg);
  var lineLayer = el('g', 'map-lines', svg), markLayer = el('g', '', svg), labelLayer = el('g', 'map-labels', svg);

  var vb = VIEWS.europe.slice();
  function k() { return vb[2] / W; } // Maßstab, damit Punkte und Schrift beim Zoomen gleich groß bleiben

  // Markierungen: Vortragsorte (Kreise), Trier (Quadrat), Aufenthalte (Rauten)
  var marks = [];
  function addMark(kind, name, lat, lon, extra) {
    var p = proj([lon, lat]);
    var shape = el(kind === 'city' ? 'circle' : 'path', 'map-' + kind, markLayer);
    var text = el('text', 'map-label map-label-' + kind, labelLayer); text.textContent = name;
    var lead = el('line', 'map-lead', labelLayer);
    var m = { kind: kind, name: name, x: p[0], y: p[1], shape: shape, text: text, lead: lead, n: 0, on: false };
    for (var key in extra) m[key] = extra[key];
    shape.__mark = m; text.__mark = m;
    if (kind === 'city') { shape.setAttribute('cx', p[0]); shape.setAttribute('cy', p[1]); }
    marks.push(m); return m;
  }
  Object.keys(CITIES).forEach(function (c) { addMark('city', c, CITIES[c][0], CITIES[c][1], {}); });
  var base = addMark('base', BASE.name, BASE.lat, BASE.lon, { note: BASE.note, on: true });
  STAYS.forEach(function (s) { addMark('stay', s.name, s.lat, s.lon, { note: s.note, from: s.from, to: s.to }); });

  function radius(m) { return m.kind === 'city' ? (m.n > 0 ? 3 + 2.4 * Math.sqrt(m.n) : 4) : 5; }
  function sizeMarks() {
    var s = k();
    marks.forEach(function (m) {
      var r = radius(m) * s;
      if (m.kind === 'city') { m.shape.setAttribute('r', r); m.shape.style.strokeWidth = 1.5 * s; }
      else if (m.kind === 'base') m.shape.setAttribute('d', 'M' + (m.x - r) + ' ' + (m.y - r) + 'h' + 2 * r + 'v' + 2 * r + 'h' + -2 * r + 'z');
      else m.shape.setAttribute('d', 'M' + m.x + ' ' + (m.y - r * 1.4) + 'L' + (m.x + r * 1.25) + ' ' + (m.y + r * .8) + 'L' + (m.x - r * 1.25) + ' ' + (m.y + r * .8) + 'z');
      if (m.kind !== 'city') m.shape.style.strokeWidth = 1.6 * s;
    });
    lineLayer.querySelectorAll('path').forEach(function (l) { l.style.strokeWidth = 1.2 * s; });
  }

  // 4. Ortsnamen so setzen, dass sie sich nicht überdecken
  function placeLabels() {
    var s = k(), fs = 11 * s, pad = 2 * s;
    var visible = marks.filter(function (m) {
      return m.on && !(m.kind === 'stay' && marks.some(function (c) { return c.kind === 'city' && c.on && c.name === m.name; }));
    });
    // wichtige Orte zuerst: Trier, Aufenthalte, dann nach Zahl der Vorträge
    visible.sort(function (a, b) { return (b.kind !== 'city') - (a.kind !== 'city') || b.n - a.n; });
    var boxes = visible.map(function (m) { var r = radius(m) * s + pad; return [m.x - r, m.y - r, m.x + r, m.y + r]; });
    function hit(b) { return boxes.some(function (o) { return b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]; }); }
    marks.forEach(function (m) { m.text.style.display = 'none'; m.lead.style.display = 'none'; });
    visible.forEach(function (m) {
      var t = m.text; t.style.display = ''; t.setAttribute('font-size', fs); t.style.strokeWidth = 3 * s;
      t.setAttribute('x', 0); t.setAttribute('y', 0); t.setAttribute('text-anchor', 'start');
      var bb = t.getBBox(), w = bb.width, h = fs, r = radius(m) * s;
      var placed = false;
      [1, 2.6, 4.2].some(function (dist, ring) {
        var g = r + 3 * s + (dist - 1) * 9 * s;
        return [[1, 0], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 1], [-1, -1], [-1, 1]].some(function (d) {
          var ax = m.x + d[0] * g, ay = m.y + d[1] * g;
          var x0 = d[0] > 0 ? ax : d[0] < 0 ? ax - w : ax - w / 2;
          var y0 = d[1] > 0 ? ay : d[1] < 0 ? ay - h : ay - h / 2;
          var b = [x0 - pad, y0 - pad, x0 + w + pad, y0 + h + pad];
          if (hit(b) || x0 < vb[0] || x0 + w > vb[0] + vb[2] || y0 < vb[1] || y0 + h > vb[1] + vb[3]) return false;
          boxes.push(b);
          t.setAttribute('x', x0); t.setAttribute('y', y0 + h * .8);
          if (ring > 0) {
            var lx = d[0] > 0 ? x0 : d[0] < 0 ? x0 + w : x0 + w / 2, ly = d[1] > 0 ? y0 : d[1] < 0 ? y0 + h : y0 + h / 2;
            m.lead.setAttribute('x1', m.x); m.lead.setAttribute('y1', m.y); m.lead.setAttribute('x2', lx); m.lead.setAttribute('y2', ly);
            m.lead.style.strokeWidth = .8 * s; m.lead.style.display = '';
          }
          placed = true; return true;
        });
      });
      if (!placed) t.style.display = 'none'; // nur wenn wirklich kein Platz ist (Name dann beim Darüberfahren)
    });
  }

  function setViewBox(final) {
    svg.setAttribute('viewBox', vb.join(' ')); sizeMarks();
    labelLayer.style.opacity = final ? 1 : 0;
    if (final) placeLabels();
  }

  // 5. Verbindungslinien von Trier zu den Vortragsorten (beim Abspielen)
  function arc(m) {
    var x0 = base.x, y0 = base.y, x1 = m.x, y1 = m.y, dx = x1 - x0, dy = y1 - y0;
    var cx = (x0 + x1) / 2 - dy * .25, cy = (y0 + y1) / 2 + dx * .25;
    if (cy > (y0 + y1) / 2) { cx = (x0 + x1) / 2 + dy * .25; cy = (y0 + y1) / 2 - dx * .25; } // Bogen nach oben
    return 'M' + x0 + ' ' + y0 + 'Q' + cx + ' ' + cy + ' ' + x1 + ' ' + y1;
  }
  function clearLines() { lineLayer.innerHTML = ''; }
  function drawLines(year) {
    lineLayer.querySelectorAll('path').forEach(function (l) { l.classList.add('old'); });
    var cities = talks.filter(function (t) { return t.year === year && t.city !== base.name; })
      .map(function (t) { return t.city; }).filter(function (c, i, a) { return a.indexOf(c) === i; });
    cities.forEach(function (c) {
      var m = marks.find(function (x) { return x.kind === 'city' && x.name === c; });
      var l = el('path', 'map-line', lineLayer); l.setAttribute('d', arc(m)); l.setAttribute('pathLength', 1);
      l.style.strokeWidth = 1.2 * k();
      requestAnimationFrame(function () { requestAnimationFrame(function () { l.classList.add('drawn'); }); });
    });
  }

  // 6. Anzeige: 'all', ein Jahr, 'upcoming' oder kumuliert bis zu einem Jahr
  var shown = [];
  function show(sel, cumulative) {
    shown = talks.filter(function (t) {
      if (sel === 'all') return true;
      if (t.year === 'upcoming') return sel === 'upcoming';
      return cumulative ? t.year <= sel : t.year === sel;
    });
    marks.forEach(function (m) {
      if (m.kind === 'city') {
        var mine = shown.filter(function (t) { return t.city === m.name; });
        var past = mine.filter(function (t) { return t.year !== 'upcoming'; }).length;
        m.n = past || mine.length; m.on = mine.length > 0;
        m.shape.classList.toggle('upcoming', m.on && past === 0);
      } else if (m.kind === 'stay') {
        m.on = sel === 'all' || (sel !== 'upcoming' && (cumulative ? m.from <= sel : m.from <= sel && sel <= m.to));
      }
      m.shape.classList.toggle('on', m.on);
    });
    sizeMarks(); placeLabels();
    yearLabel.textContent = sel === 'all' ? '' : (sel === 'upcoming' ? 'Upcoming' : (cumulative && sel !== years[0] ? years[0] + '–' + sel : sel));
    box.querySelectorAll('.map-years button').forEach(function (b) {
      b.setAttribute('aria-pressed', String(!cumulative && b.dataset.sel === String(sel)));
    });
  }

  var yearsBox = box.querySelector('.map-years');
  ['all'].concat(years, hasUpcoming ? ['upcoming'] : []).forEach(function (y) {
    var b = document.createElement('button'); b.type = 'button'; b.dataset.sel = y;
    b.textContent = y === 'all' ? 'All years' : (y === 'upcoming' ? 'Upcoming' : y);
    b.addEventListener('click', function () { stop(); clearLines(); show(y === 'all' || y === 'upcoming' ? y : +y, false); });
    yearsBox.appendChild(b);
  });

  // 7. Abspielen: Jahr für Jahr kommen Orte und Linien hinzu
  var timer = null;
  function stop() { clearTimeout(timer); timer = null; playBtn.classList.remove('playing'); playBtn.setAttribute('aria-label', 'Play'); }
  function play() {
    var i = 0; clearLines();
    playBtn.classList.add('playing'); playBtn.setAttribute('aria-label', 'Pause');
    (function step() {
      if (i < years.length) { show(years[i], true); drawLines(years[i]); i++; timer = setTimeout(step, 1600); }
      else { stop(); show('all', false); }
    })();
  }
  playBtn.addEventListener('click', function () { if (timer) { stop(); clearLines(); show('all', false); } else play(); });

  // 8. Welt / Europa umschalten (weicher Übergang)
  box.querySelectorAll('.map-zoom button').forEach(function (b) {
    b.addEventListener('click', function () {
      var target = VIEWS[b.dataset.view];
      box.querySelectorAll('.map-zoom button').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      var from = vb.slice(), t0 = performance.now(); tip.hidden = true;
      (function anim(now) {
        var t = Math.min(1, (now - t0) / 600), e = t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        vb = from.map(function (v, j) { return v + (target[j] - v) * e; });
        setViewBox(t === 1);
        if (t < 1) requestAnimationFrame(anim);
      })(t0);
    });
  });

  // 9. Details beim Darüberfahren oder Antippen
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function showTip(m, evt) {
    var lines = [];
    if (m.note) lines.push(m.note);
    shown.filter(function (t) { return t.city === m.name; }).forEach(function (t) {
      lines.push((t.year === 'upcoming' ? 'Upcoming' : t.year) + ' · ' + t.title);
    });
    if (m.kind === 'city' && !m.on) return;
    tip.innerHTML = '<strong>' + esc(m.name) + '</strong>' + lines.map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('');
    tip.hidden = false;
    var frame = box.querySelector('.map-frame').getBoundingClientRect();
    var x = evt.clientX - frame.left, y = evt.clientY - frame.top;
    tip.style.left = Math.max(6, Math.min(x + 14, frame.width - tip.offsetWidth - 6)) + 'px';
    tip.style.top = (y + 14 + tip.offsetHeight > frame.height ? Math.max(6, y - tip.offsetHeight - 10) : y + 14) + 'px';
  }
  svg.addEventListener('pointermove', function (e) {
    var t = e.target.closest('.on, .map-base, text');
    if (t && t.__mark) showTip(t.__mark, e); else tip.hidden = true;
  });
  svg.addEventListener('pointerleave', function () { tip.hidden = true; });

  base.shape.classList.add('on');
  svg.setAttribute('viewBox', vb.join(' '));
  show('all', false);

  // 10. Weltkarte laden (Natural Earth über jsDelivr)
  fetch(LAND).then(function (r) { return r.json(); }).then(function (topo) {
    land.setAttribute('d', path(topoFeature(topo, topo.objects.land)));
  }).catch(function () { box.classList.add('map-noland'); });

  // kleiner TopoJSON-Leser (statt einer weiteren Bibliothek)
  function topoFeature(topo, obj) {
    var tr = topo.transform;
    var arcs = topo.arcs.map(function (a) {
      var x = 0, y = 0;
      return a.map(function (p) {
        if (!tr) return p.slice();
        x += p[0]; y += p[1];
        return [x * tr.scale[0] + tr.translate[0], y * tr.scale[1] + tr.translate[1]];
      });
    });
    function ring(ids) {
      var pts = [];
      ids.forEach(function (i, n) { var a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; pts = pts.concat(n ? a.slice(1) : a); });
      return pts;
    }
    function geom(g) {
      if (g.type === 'GeometryCollection') return { type: 'GeometryCollection', geometries: g.geometries.map(geom) };
      if (g.type === 'Polygon') return { type: 'Polygon', coordinates: g.arcs.map(ring) };
      if (g.type === 'MultiPolygon') return { type: 'MultiPolygon', coordinates: g.arcs.map(function (p) { return p.map(ring); }) };
      return null;
    }
    return { type: 'Feature', properties: {}, geometry: geom(obj) };
  }
})();
