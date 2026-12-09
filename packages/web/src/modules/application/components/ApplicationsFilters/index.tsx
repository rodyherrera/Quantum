import { cn } from '@heroui/react';
import EntitySelect from '@/shared/components/EntitySelect';
import SearchInput from '@/shared/components/forms/SearchInput';

export interface ApplicationsFiltersProps{
    projects: { id: number; name: string }[];
    projectId: number | null;
    search: string;
    onProjectChange: (projectId: number) => void;
    onSearchChange: (search: string) => void;
}

/* Whose applications, and which of them by name. The page bar holds it, or the row under it when the bar is too narrow. */
const ApplicationsFilters = ({ projects, projectId, search, onProjectChange, onSearchChange, className }: ApplicationsFiltersProps & { className?: string }) => (
    <div className={cn('flex min-w-0 items-center gap-1.5', className)}>
        <div className='w-36 shrink-0'>
            <EntitySelect
                items={projects}
                getKey={(project) => project.id}
                getLabel={(project) => project.name}
                value={projectId}
                onChange={(key) => onProjectChange(Number(key))}
                placeholder='Select a project'
                ariaLabel='Project'
            />
        </div>

        <SearchInput label='Search applications' value={search} onChange={onSearchChange} placeholder='Search by name' className='w-48 min-w-0 shrink' />
    </div>
);

export default ApplicationsFilters;
