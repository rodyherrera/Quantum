import { cn, ListBox, ListBoxItem, Select } from '@heroui/react';

export interface ViewOption<T extends string>{
    id: T;
    label: string;
    count?: number;
}

interface ViewSelectProps<T extends string>{
    label: string;
    items: ViewOption<T>[];
    value: T;
    onChange: (value: T) => void;
    className?: string;
}

/*
 * A select next to the page title that narrows what the page shows. The trigger names only the
 * current view; how many of each there are waits in the list until it is opened. Its margin keeps
 * the focus ring inside the page bar's scrolling filter row, which would clip it.
 */
const ViewSelect = <T extends string>({ label, items, value, onChange, className }: ViewSelectProps<T>) => (
    <Select
        aria-label={label}
        selectedKey={value}
        onSelectionChange={(key) => { if(key !== null) onChange(key as T); }}
        className={cn('m-1 w-40 shrink-0', className)}
    >
        <Select.Trigger>
            <Select.Value>{({ selectedText }) => selectedText}</Select.Value>
            <Select.Indicator />
        </Select.Trigger>

        <Select.Popover placement='bottom start' className='min-w-44'>
            <ListBox>
                {items.map((item) => (
                    <ListBoxItem key={item.id} id={item.id} textValue={item.label}>
                        <span className='flex w-full items-center justify-between gap-4'>
                            {item.label}
                            {item.count !== undefined && <span className='tabular-nums text-subtle'>{item.count}</span>}
                        </span>
                    </ListBoxItem>
                ))}
            </ListBox>
        </Select.Popover>
    </Select>
);

export default ViewSelect;
