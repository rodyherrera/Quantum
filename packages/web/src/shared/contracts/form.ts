export type SaveState = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

export interface UseAutosaveOptions<T>{
    value: T;
    save: (value: T) => void | Promise<void>;
    enabled?: boolean;
    delayMs?: number;
    canSave?: (value: T) => boolean;
}

export interface AutosaveApi{
    state: SaveState;
    flush: () => void;
}
