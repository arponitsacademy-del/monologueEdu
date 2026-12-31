/**
 * Monologue Edu 2.0 Motion Helpers
 * - 28-particle brand confetti burst
 * - Animated pill toast notification
 */

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export function burstConfetti(x?: number, y?: number): void {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const cx = x ?? window.innerWidth / 2;
    const cy = y ?? window.innerHeight / 2;
    const colors = ['#1E3A8A', '#FD731C', '#10B981', '#3B82F6', '#FACC15'];

    for (let i = 0; i < 28; i++) {
        const p = document.createElement('span');
        p.className = 'confetti-piece';
        const a = (Math.PI * 2 * i) / 28 + (Math.random() - 0.5) * 0.4;
        const d = 75 + Math.random() * 130;
        p.style.left = `${cx}px`;
        p.style.top = `${cy}px`;
        p.style.background = colors[i % colors.length];
        p.style.setProperty('--dx', `${Math.cos(a) * d}px`);
        p.style.setProperty('--dy', `${Math.sin(a) * d - 40}px`);
        p.style.setProperty('--rot', `${(Math.random() - 0.5) * 520}deg`);
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 1200);
    }
}

export function showMotionToast(message: string): void {
    if (typeof document === 'undefined') return;

    const existing = document.getElementById('mono-motion-toast');
    if (existing) existing.remove();
    if (toastTimer) clearTimeout(toastTimer);

    const el = document.createElement('div');
    el.id = 'mono-motion-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.className =
        'fixed bottom-6 left-1/2 -translate-x-1/2 z-[250] px-5 py-2.5 rounded-full text-sm font-semibold shadow-2xl animate-pop-in bg-slate-900 text-white dark:bg-white dark:text-slate-900 whitespace-nowrap pointer-events-none';
    el.textContent = message;

    document.body.appendChild(el);
    toastTimer = setTimeout(() => {
        el.remove();
    }, 2600);
}
