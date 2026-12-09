import { cn } from '@heroui/react';
import SearchInput from '@/shared/components/forms/SearchInput';

export interface ApplicationsFiltersProps{
    search: string;
    onSearchChange: (search: string) => void;
}

/* Which applications, by name. The page bar holds it, or the row under it when the bar is too narrow. */
const ApplicationsFilters = ({ search, onSearchChange, className }: ApplicationsFiltersProps & { className?: string }) => (
    <div className={cn('flex min-w-0 items-center gap-1.5', className)}>
        <SearchInput label='Search applications' value={search} onChange={onSearchChange} placeholder='Search by name' className='w-48 min-w-0 shrink' />
    </div>
);

export default ApplicationsFilters;
