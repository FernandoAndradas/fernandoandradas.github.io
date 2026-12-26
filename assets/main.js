// Dibuja cada gráfico a partir de la tabla que lleva debajo: la tabla es la única fuente de datos.
(() => {
  const en = document.documentElement.lang === 'en';
  const T = en
    ? { value: 'My valuation', price: 'Market price', ref: 'Usual references', actual: 'Reported', est: 'My forecast' }
    : { value: 'Mi valoración', price: 'Precio de mercado', ref: 'Referencias habituales', actual: 'Real', est: 'Mi previsión' };

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const pct = (n) => `${n}%`;

  const tip = el('div', 'tip');
  tip.hidden = true;
  tip.setAttribute('aria-hidden', 'true');
  document.body.append(tip);
  const place = (x, y) => {
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = `${Math.max(8, Math.min(x + 14, innerWidth - w - 8))}px`;
    tip.style.top = `${y - h - 14 < 8 ? y + 18 : y - h - 14}px`;
  };
  // lines: [[valor, etiqueta], ...]
  const addTip = (node, title, lines) => {
    node.tabIndex = 0;
    node.setAttribute('role', 'img');
    node.setAttribute('aria-label', `${title}: ${lines.map(([v, l]) => (l ? `${l} ${v}` : v)).join(', ')}`);
    const show = (x, y) => {
      tip.replaceChildren(el('span', '', title));
      lines.forEach(([v, l]) => { tip.append(el('strong', '', v)); if (l) tip.append(el('span', '', l)); });
      tip.hidden = false;
      place(x, y);
    };
    const hide = () => { tip.hidden = true; };
    node.addEventListener('pointermove', (e) => show(e.clientX, e.clientY));
    node.addEventListener('pointerleave', hide);
    node.addEventListener('focus', () => {
      if (!node.matches(':focus-visible')) return;
      const r = node.getBoundingClientRect();
      show(r.left + r.width / 2, r.top);
    });
    node.addEventListener('blur', hide);
  };
  addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

  const legend = (items) => {
    const box = el('div', 'legend');
    items.forEach(([k, label]) => { const s = el('span'); s.append(el('i', `key ${k}`), label); box.append(s); });
    return box;
  };
  const read = (fig) => [...fig.querySelectorAll('tbody tr')].map((tr) => ({
    role: tr.dataset.role || '',
    name: tr.cells[0].textContent,
    cells: [...tr.cells].slice(1).map((c) => ({ text: c.textContent, v: c.dataset.v.split(';').map(Number) })),
  }));

  const hbar = (fig, plot, rows) => {
    const max = +fig.dataset.max;
    const band = rows.find((r) => r.role === 'band');
    const ref = rows.find((r) => r.role === 'ref');
    if (band) plot.append(legend([['b', `${band.name}: ${band.cells[0].text}`]]));
    if (ref) plot.append(legend([['r', `${ref.name}: ${ref.cells[0].text}`]]));
    rows.filter((r) => r !== band && r !== ref).forEach((r) => {
      const [c] = r.cells;
      const row = el('div', `row ${r.role === 'price' ? 'isprice' : r.role} ${fig.dataset.all ? 'all' : ''}`);
      const track = el('div', 'track');
      if (band) {
        const b = el('div', 'refband');
        b.style.left = pct(band.cells[0].v[0] / max * 100);
        b.style.width = pct((band.cells[0].v[1] - band.cells[0].v[0]) / max * 100);
        track.append(b);
      }
      const fill = el('div', 'fill');
      fill.style.width = pct(c.v[0] / max * 100);
      const val = el('span', 'val', c.text);
      val.style.left = fill.style.width;
      track.append(fill, val);
      if (ref) {
        const l = el('div', 'refline');
        l.style.left = pct(ref.cells[0].v[0] / max * 100);
        track.append(l);
      }
      row.append(el('span', 'name', r.name), track);
      const lines = [[c.text, '']];
      if (band || ref) lines.push([(band || ref).cells[0].text, (band || ref).name]);
      addTip(row, r.name, lines);
      plot.append(row);
    });
  };

  const gap = (fig, plot, rows) => {
    const max = +fig.dataset.max;
    plot.append(legend([['', T.value], ['p', T.price]]));
    rows.forEach((r) => {
      const [value, price, diff] = r.cells;
      const a = value.v[0] / max * 100, b = price.v[0] / max * 100;
      const row = el('div', 'row');
      const track = el('div', 'track');
      const link = el('div', 'link');
      link.style.left = pct(Math.min(a, b));
      link.style.width = pct(Math.abs(a - b));
      const label = (text, at, left) => {
        const v = el('span', `val ${left ? 'l' : ''}`, text);
        v.style.left = `calc(${at}% ${left ? '-' : '+'} 6px)`;
        return v;
      };
      const dp = el('i', 'dot p'), dv = el('i', 'dot');
      dp.style.left = pct(b);
      dv.style.left = pct(a);
      track.append(link, dp, dv, label(value.text, a, a < b), label(price.text, b, b <= a));
      row.append(el('span', 'name', r.name), track);
      addTip(row, r.name, [[value.text, T.value], [price.text, T.price], [diff.text, '']]);
      plot.append(row);
    });
  };

  const years = (fig, plot, rows) => {
    const heads = [...fig.querySelectorAll('thead th')].slice(1).map((h) => h.textContent);
    const isEst = (r) => r.name.endsWith('e');
    const pair = el('div', 'pair');
    [{ lo: 0, hi: 420, ticks: [100, 200, 300, 400] }, { lo: 7, hi: 11.5, ticks: [8, 9, 10, 11] }].forEach((s, k) => {
      const y = (v) => (v - s.lo) / (s.hi - s.lo) * 100;
      const box = el('div');
      const cols = el('div', 'cols');
      s.ticks.forEach((t) => {
        const g = el('div', 'grid', k ? (en ? `${t}%` : `${t} %`) : t);
        g.style.bottom = pct(y(t));
        g.style.height = '0';
        cols.append(g);
      });
      if (k) {
        const ns = 'http://www.w3.org/2000/svg';
        const svg = document.createElementNS(ns, 'svg');
        svg.setAttribute('viewBox', '0 0 100 100');
        svg.setAttribute('preserveAspectRatio', 'none');
        svg.setAttribute('aria-hidden', 'true');
        const pts = rows.map((r, i) => `${(i + 0.5) / rows.length * 100},${100 - y(r.cells[1].v[0])}`);
        const cut = rows.findIndex(isEst);
        [[pts.slice(0, cut), ''], [pts.slice(cut - 1), 'est']].forEach(([p, c]) => {
          const line = document.createElementNS(ns, 'polyline');
          line.setAttribute('points', p.join(' '));
          if (c) line.setAttribute('class', c);
          svg.append(line);
        });
        cols.append(svg);
      }
      const last = rows.length - 1, real = rows.findIndex(isEst) - 1;
      rows.forEach((r, i) => {
        const c = r.cells[k];
        const col = el('div', `col ${isEst(r) ? 'est' : ''}`);
        const mark = el('i', k ? 'dot' : '');
        if (k) mark.style.top = pct(100 - y(c.v[0])); else mark.style.height = pct(y(c.v[0]));
        col.append(mark);
        if (i === 0 || i === real || i === last) {
          const b = el('b', '', c.text);
          b.style.top = k ? `calc(${100 - y(c.v[0])}% - 6px)` : pct(100 - y(c.v[0]));
          col.append(b);
        }
        addTip(col, r.name, [[c.text, heads[k]]]);
        cols.append(col);
      });
      const axis = el('div', 'years');
      axis.setAttribute('aria-hidden', 'true');
      rows.forEach((r) => axis.append(el('span', '', r.name)));
      box.append(el('p', 'mini', heads[k]), cols, axis);
      pair.append(box);
    });
    plot.append(legend([['a', T.actual], ['f', T.est]]), pair);
  };

  const kinds = { hbar, gap, years };
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const seen = 'IntersectionObserver' in window && !calm.matches
    ? new IntersectionObserver((list) => list.forEach((x) => {
      if (x.isIntersecting) { x.target.classList.remove('wait'); seen.unobserve(x.target); }
    }), { threshold: 0.3 }) : null;
  document.querySelectorAll('.chart').forEach((fig) => {
    const plot = fig.querySelector('.plot');
    kinds[fig.dataset.chart](fig, plot, read(fig));
    if (seen) { plot.classList.add('wait'); seen.observe(plot); }
  });

  // Luz que sigue al puntero en las tarjetas
  document.querySelectorAll('.card').forEach((card) => {
    card.addEventListener('pointermove', (e) => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--x', `${x * 100}%`);
      card.style.setProperty('--y', `${y * 100}%`);
      if (!calm.matches && e.pointerType === 'mouse') card.style.transform = `perspective(900px) rotateX(${(0.5 - y) * 5}deg) rotateY(${(x - 0.5) * 5}deg)`;
    });
    card.addEventListener('pointerleave', () => { card.style.transform = ''; });
  });

  // Burbujas: se explotan con un toque y vuelven a salir
  document.querySelectorAll('.bubbles i').forEach((b) => b.addEventListener('pointerdown', () => {
    b.classList.add('pop');
    setTimeout(() => { b.style.animation = 'none'; b.classList.remove('pop'); b.style.visibility = 'hidden'; }, 240);
    setTimeout(() => { b.style.animation = ''; b.style.animationDelay = '0s'; b.style.visibility = ''; }, 1500);
  }));

  // Fondo animado en WebGL. Si no hay WebGL queda el degradado del CSS.
  const heat = document.querySelector('.heat');
  const button = document.querySelector('.pause');
  let still = false;
  try { still = localStorage.getItem('still') === '1'; } catch { /* sin almacenamiento */ }
  let wake = () => {};
  const paint = (cv) => {
    const gl = cv.getContext('webgl', { antialias: false, alpha: false });
    if (!gl) { cv.remove(); return; }
    const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, make(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(prog, make(gl.FRAGMENT_SHADER, `
      precision highp float;
      uniform vec2 r, m; uniform float t; uniform vec3 a, b, c;
      void main(){
        vec2 u = gl_FragCoord.xy / r, q = (gl_FragCoord.xy - .5 * r) / min(r.x, r.y);
        vec2 d = q - m; float g = exp(-dot(d, d) * 5.);
        q += d * g * .55;
        for (float i = 1.; i < 5.; i++) {
          q.x += .42 / i * sin(i * 1.7 * q.y + t * .34 + i);
          q.y += .42 / i * cos(i * 1.4 * q.x + t * .27 + i * 2.);
        }
        float f = .5 + .5 * sin(q.x * 1.9 + q.y), h = .5 + .5 * cos(q.y * 2.3 - q.x * .8 + 1.);
        vec3 k = mix(mix(a, b, smoothstep(.1, .9, f)), c, smoothstep(.45, 1., h) * .85);
        k = mix(k, c, g * .45);
        k += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .035;
        gl_FragColor = vec4(k, 1.);
      }`));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.remove(); return; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(prog, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    const U = (n) => gl.getUniformLocation(prog, n);
    const css = getComputedStyle(cv.parentElement);
    ['a', 'b', 'c'].forEach((n, i) => {
      const hex = css.getPropertyValue(`--c${i + 1}`).trim();
      gl.uniform3f(U(n), ...[1, 3, 5].map((k) => parseInt(hex.slice(k, k + 2), 16) / 255));
    });
    const [ur, um, ut] = [U('r'), U('m'), U('t')];
    let time = 8, last = 0, frame = 0, visible = true;
    const to = [0.6, 0.1], at = [0.6, 0.1];
    const draw = () => {
      gl.uniform2f(ur, cv.width, cv.height);
      gl.uniform2f(um, at[0], at[1]);
      gl.uniform1f(ut, time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const tick = (now) => {
      frame = 0;
      if (still || !visible || calm.matches || document.hidden) return;
      time += Math.min(0.05, (now - last) / 1000);
      last = now;
      at[0] += (to[0] - at[0]) * 0.06;
      at[1] += (to[1] - at[1]) * 0.06;
      draw();
      frame = requestAnimationFrame(tick);
    };
    wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
    new ResizeObserver(() => {
      cv.width = Math.max(1, Math.round(cv.clientWidth * 0.6));
      cv.height = Math.max(1, Math.round(cv.clientHeight * 0.6));
      gl.viewport(0, 0, cv.width, cv.height);
      draw();
    }).observe(cv);
    new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) wake(); }).observe(cv);
    document.addEventListener('visibilitychange', () => wake());
    calm.addEventListener('change', () => wake());
    cv.parentElement.addEventListener('pointermove', (e) => {
      const b = cv.getBoundingClientRect(), s = Math.min(b.width, b.height);
      to[0] = (e.clientX - b.left - b.width / 2) / s;
      to[1] = -(e.clientY - b.top - b.height / 2) / s;
    });
    wake();
  };
  if (heat) paint(heat);
  if (button && !calm.matches) {
    const apply = () => {
      document.documentElement.classList.toggle('still', still);
      button.textContent = still ? button.dataset.off : button.dataset.on;
      if (!still) wake();
    };
    button.hidden = false;
    button.addEventListener('click', () => {
      still = !still;
      try { localStorage.setItem('still', still ? '1' : '0'); } catch { /* sin almacenamiento */ }
      apply();
    });
    apply();
  }
})();
