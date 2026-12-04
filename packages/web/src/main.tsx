import '@/assets/styles/index.css';
import { initTheme } from '@/shared/utils/theme';

initTheme();

// The dashboard and the public landing share one entry; `--mode landing` builds the landing alone.
if(import.meta.env.MODE === 'landing') await import('@/landing/main');
else await import('@/app/main');
