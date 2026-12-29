'use strict';

window.HoraloUtils = {
  esc(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  fmtMinutes(mins) {
    const m = Math.max(0, Math.round(Number(mins) || 0));
    const h = Math.floor(m / 60);
    const rem = m % 60;
    return h > 0 ? `${h}h ${rem}m` : `${rem}m`;
  },

  fmtHours(hours) {
    const n = Number(hours) || 0;
    return `${n.toFixed(n >= 100 ? 0 : 1)}h`;
  },

  badgeClass(status) {
    const s = String(status || '').toLowerCase();
    if (['working', 'approved', 'on time', 'active', 'done', 'free', 'yours'].includes(s)) return 'badge badge-good';
    if (['declined', 'absent', 'urgent', 'paused'].includes(s)) return 'badge badge-bad';
    if (['pending', 'late', 'on break', 'high', 'review', 'maintenance'].includes(s)) return 'badge badge-warn';
    if (['in meeting', 'remote', 'in progress', 'on leave', 'draft'].includes(s)) return 'badge badge-info';
    return 'badge';
  },

  toast(message, kind = 'info') {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `toast ${kind === 'error' ? 'toast-error' : kind === 'good' ? 'toast-good' : ''}`;
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  },

  applyAppearance(settings = {}) {
    const root = document.documentElement;
    if (settings.theme) {
      const resolved = settings.theme === 'system'
        ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : settings.theme;
      root.setAttribute('data-theme', resolved);
    }
    if (settings.palette) root.setAttribute('data-palette', settings.palette);
    if (settings.density) root.setAttribute('data-density', settings.density);
    if (settings.motion) root.setAttribute('data-motion', settings.motion);
    if (settings.text_scale) root.style.setProperty('--text-scale', settings.text_scale);
    if (settings.radius) root.style.setProperty('--radius', `${Number(settings.radius)}px`);
    if (settings.focus_ring) root.style.setProperty('--focus-ring', `${Number(settings.focus_ring)}px`);
    if (settings.heading_font) {
      root.style.setProperty(
        '--font-heading',
        settings.heading_font === 'Oswald' ? '"Oswald", var(--font-sans)' : 'var(--font-sans)'
      );
    }
    if (settings.profile_name) {
      const el = document.getElementById('sidebarProfileName');
      if (el) el.textContent = settings.profile_name;
    }
  }
};
