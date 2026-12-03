import { readFileSync } from 'node:fs';
import { freemem } from 'node:os';

const MEMINFO = '/proc/meminfo';
const AVAILABLE = /^MemAvailable:\s+(\d+) kB$/m;
const KB_PER_MB = 1024;

export interface MemoryGauge{
    availableMb(): number;
}

/*
 * MemAvailable counts the page cache the kernel can give back, which is what a build can really use;
 * `freemem` counts only untouched pages, so it is the fallback where /proc is not there.
 */
export const hostMemory: MemoryGauge = {
    availableMb(){
        try{
            const match = AVAILABLE.exec(readFileSync(MEMINFO, 'utf8'));
            if(match) return Number(match[1]) / KB_PER_MB;
        }catch{
            return freemem() / KB_PER_MB / KB_PER_MB;
        }
        return freemem() / KB_PER_MB / KB_PER_MB;
    }
};
