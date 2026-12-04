import Property, { PropertyGroup } from '@/shared/components/detail/Property';
import StatusText from '@/shared/components/StatusText';
import { PortLink } from '@/modules/repository/components/PortLinks';
import { usePublicHost } from '@/shared/hooks/use-public-host';
import { installStatusColor, installStatusLabel } from '@/modules/template/utils/install-status';
import { deployTriggerLabel } from '@/modules/template/utils/deploy-trigger';
import { installSourceLabel } from '@/modules/template/utils/install-source';
import { formatDate } from '@/shared/utils/format-date';
import type { TemplateInstall } from '@quantum/contracts/modules/template/domain';

/* What a stack is and where it is reachable, in the column beside its charts. */
const InstallProperties = ({ install }: { install: TemplateInstall }) => {
    const { source } = install;
    const host = usePublicHost();
    const published = install.services.flatMap((service) => service.ports.map((port) => ({ service: service.name, port })));

    return (
        <>
            <PropertyGroup title='Properties'>
                <Property label='Status'>
                    <StatusText color={installStatusColor(install.status)} label={installStatusLabel(install.status)} />
                </Property>
                <Property label='Source'>
                    {source === null ? installSourceLabel(install) : (
                        <a href={`https://github.com/${source.owner}/${source.repo}`} target='_blank' rel='noreferrer' className='truncate underline-offset-2 hover:underline'>
                            {installSourceLabel(install)}
                        </a>
                    )}
                </Property>
                {source !== null && (
                    <>
                        <Property label='Branch'>
                            <span className='truncate font-mono text-xs font-normal'>{source.branch}</span>
                        </Property>
                        <Property label='Compose file'>
                            <span className='truncate font-mono text-xs font-normal'>{source.composePath}</span>
                        </Property>
                        <Property label='Deploy on'>
                            <span className='truncate'>{deployTriggerLabel(source.deployOn, source.branch)}</span>
                        </Property>
                    </>
                )}
                <Property label='Created'>
                    <time dateTime={install.createdAt} className='truncate'>{formatDate(install.createdAt)}</time>
                </Property>
            </PropertyGroup>

            <PropertyGroup title='Network'>
                <Property label='Services'>
                    {install.services.length}
                </Property>
                <Property label='Published'>
                    {published.length === 0 ? <span className='font-normal text-subtle'>None</span> : (
                        <ul className='grid min-w-0 grid-cols-[minmax(0,max-content)_auto] items-center justify-items-start gap-x-2 gap-y-1 py-1.5'>
                            {published.map(({ service, port }) => (
                                <li key={`${service}:${port.externalPort}`} className='contents'>
                                    <span className='min-w-0 truncate font-normal text-muted'>{service}</span>
                                    <PortLink host={host} port={port} />
                                </li>
                            ))}
                        </ul>
                    )}
                </Property>
            </PropertyGroup>
        </>
    );
};

export default InstallProperties;
