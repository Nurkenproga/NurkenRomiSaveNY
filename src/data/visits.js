// Сколько Ромы не было: store.visit — когда игра была открыта в последний раз (обновляется, пока экран включён).
import { store } from '../store.js';
import { nowMs } from './days.js';

let gap = 0;
const mark = () => { store.visit = nowMs(); };
const measure = () => { if (store.visit) gap = Math.max(gap, nowMs() - store.visit); mark(); };
measure();
setInterval(() => { if (!document.hidden) mark(); }, 30000);
document.addEventListener('visibilitychange', () => (document.hidden ? mark() : measure()));
// часы отсутствия; после чтения обнуляется, чтобы Нуркен не соскучился дважды
export function hoursAway(keep = false) { const h = gap / 3600000; if (!keep) gap = 0; return h; }
