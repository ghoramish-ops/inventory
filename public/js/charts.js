'use strict';

window.HoraloCharts = {
  stackedHoursSvg(series, mode = 'Hours') {
    const width = 620;
    const height = 220;
    const padL = 36;
    const padB = 28;
    const padT = 14;
    const chartW = width - padL - 12;
    const chartH = height - padB - padT;

    const values = series.map((s) => mode === 'Employees' ? s.employees : s.productive + s.idle);
    const maxVal = Math.max(10, ...values) * 1.12;
    const step = chartW / series.length;
    const barW = Math.min(44, step * 0.56);

    const gridLines = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const y = padT + chartH * (1 - t);
      const lbl = Math.round(maxVal * t);
      return `<line x1="${padL}" y1="${y}" x2="${width - 10}" y2="${y}" stroke="var(--line)" stroke-width="1"/>
              <text x="${padL - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="var(--muted)">${lbl}</text>`;
    }).join('');

    const bars = series.map((s, i) => {
      const cx = padL + i * step + step / 2;
      const x = cx - barW / 2;
      if (mode === 'Employees') {
        const h = (s.employees / maxVal) * chartH;
        const y = padT + chartH - h;
        return `<rect x="${x}" y="${y}" width="${barW}" height="${h}" rx="6" fill="var(--accent)"/>
                <text x="${cx}" y="${height - 8}" text-anchor="middle" font-size="11" fill="var(--muted)">${s.label}</text>`;
      }
      const prodH = (s.productive / maxVal) * chartH;
      const idleH = (s.idle / maxVal) * chartH;
      const prodY = padT + chartH - prodH;
      const idleY = prodY - idleH - 2;
      return `<rect x="${x}" y="${prodY}" width="${barW}" height="${Math.max(0, prodH)}" rx="5" fill="var(--accent)"/>
              <rect x="${x}" y="${Math.max(padT, idleY)}" width="${barW}" height="${Math.max(0, idleH)}" rx="4" fill="var(--accent-2)"/>
              <text x="${cx}" y="${height - 8}" text-anchor="middle" font-size="11" fill="var(--muted)">${s.label}</text>`;
    }).join('');

    return `<svg class="chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="Tracked hours overview chart">${gridLines}${bars}</svg>`;
  },

  attendanceBarsSvg(att) {
    const width = 340;
    const height = 160;
    const padB = 26;
    const padT = 14;
    const chartH = height - padB - padT;
    const step = (width - 20) / att.days.length;
    const bars = att.days.map((day, i) => {
      const cx = 10 + i * step + step / 2;
      const h1 = (att.thisWeek[i] / 100) * chartH;
      const h2 = (att.lastWeek[i] / 100) * chartH;
      return `
        <rect x="${cx - 13}" y="${padT + chartH - h1}" width="11" height="${h1}" rx="4" fill="var(--accent)"/>
        <rect x="${cx + 2}" y="${padT + chartH - h2}" width="11" height="${h2}" rx="4" fill="var(--accent-2)"/>
        <text x="${cx}" y="${height - 8}" text-anchor="middle" font-size="11" fill="var(--muted)">${day}</text>
      `;
    }).join('');
    return `<svg viewBox="0 0 ${width} ${height}" style="width:100%;height:155px;display:block" role="img" aria-label="Weekly attendance chart">${bars}</svg>`;
  },

  donutSvg(productive, idle, offline) {
    const r = 46;
    const c = 2 * Math.PI * r;
    const pLen = (productive / 100) * c;
    const iLen = (idle / 100) * c;
    const oLen = (offline / 100) * c;
    return `
      <svg viewBox="0 0 130 130" width="130" height="130" role="img" aria-label="Productivity breakdown chart">
        <circle cx="65" cy="65" r="${r}" fill="none" stroke="var(--track)" stroke-width="14"/>
        <circle cx="65" cy="65" r="${r}" fill="none" stroke="var(--accent)" stroke-width="14"
          stroke-dasharray="${pLen} ${c}" transform="rotate(-90 65 65)"/>
        <circle cx="65" cy="65" r="${r}" fill="none" stroke="var(--accent-2)" stroke-width="14"
          stroke-dasharray="${iLen} ${c}" stroke-dashoffset="${-pLen}" transform="rotate(-90 65 65)"/>
        <circle cx="65" cy="65" r="${r}" fill="none" stroke="var(--line-2)" stroke-width="14"
          stroke-dasharray="${oLen} ${c}" stroke-dashoffset="${-(pLen + iLen)}" transform="rotate(-90 65 65)"/>
        <text x="65" y="63" text-anchor="middle" font-size="22" font-weight="700" fill="var(--ink)">${productive}%</text>
        <text x="65" y="79" text-anchor="middle" font-size="10" fill="var(--muted)">Productive</text>
      </svg>
    `;
  }
};
