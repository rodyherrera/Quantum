import { useQuery } from '@pollium/readable-react/query/useQuery';
import Property, { PropertyGroup } from '@/shared/components/detail/Property';
import StatusText from '@/shared/components/StatusText';
import InternalAddress from '@/shared/components/InternalAddress';
import ConnectionStringField from '@/modules/database/components/ConnectionStringField';
import { databaseRoutes } from '@quantum/contracts/modules/database/routes';
import { databaseStatusColor, databaseStatusLabel } from '@/modules/application/utils/status';
import { ENGINE_LABEL } from '@/modules/database/utils/engine';
import { formatDate } from '@/shared/utils/format-date';
import type { Database } from '@quantum/contracts/modules/database/domain';

/*
 * What a database is and how to reach it, beside its charts. The connection string needs the
 * deploy permission, so for anyone without it the block is simply not there.
 */
const DatabaseProperties = ({ database }: { database: Database }) => {
    const connection = useQuery(databaseRoutes.connectionString, { path: { id: database.id } });

    return (
        <>
            <PropertyGroup title='Properties'>
                <Property label='Status'>
                    <StatusText color={databaseStatusColor(database.status)} label={databaseStatusLabel(database.status)} />
                </Property>
                <Property label='Engine'>{ENGINE_LABEL[database.engine]}</Property>
                <Property label='Version'>
                    <span className='truncate font-mono text-xs font-normal'>{database.version ?? 'latest'}</span>
                </Property>
                <Property label='Created'>
                    <time dateTime={database.createdAt} className='truncate'>{formatDate(database.createdAt)}</time>
                </Property>
            </PropertyGroup>

            <PropertyGroup title='Network'>
                <Property label='Address'>
                    <InternalAddress address={database.address} />
                </Property>
            </PropertyGroup>

            {connection.data !== null && (
                <div className='pt-4'>
                    <ConnectionStringField value={connection.data.connectionString} />
                </div>
            )}
        </>
    );
};

export default DatabaseProperties;
