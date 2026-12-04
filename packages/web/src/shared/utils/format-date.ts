const formatter = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

export const formatDate = (iso: string): string => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '—' : formatter.format(date);
};

const dayFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

export const formatDay = (iso: string): string => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '—' : dayFormatter.format(date);
};

const clockFormatter = new Intl.DateTimeFormat('en-US', { hour: '2-digit', minute: '2-digit' });

export const formatClock = (iso: string): string => {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '—' : clockFormatter.format(date);
};

const relative = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' });
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [['second', 60], ['minute', 60], ['hour', 24], ['day', 30], ['month', 12], ['year', Infinity]];

/* How long ago, in the largest unit that fits: "12 minutes ago", "yesterday". */
export const formatAgo = (iso: string, now: number = Date.now()): string => {
    const time = new Date(iso).getTime();
    if(Number.isNaN(time)) return '—';
    let value = (time - now) / 1000;
    for(const [unit, size] of STEPS){
        if(Math.abs(value) < size) return relative.format(Math.round(value), unit);
        value /= size;
    }
    return relative.format(Math.round(value), 'year');
};
