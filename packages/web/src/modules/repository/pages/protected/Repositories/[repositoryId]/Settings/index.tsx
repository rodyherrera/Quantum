import { useState } from 'react';
import { FieldsSkeleton } from '@/shared/components/skeletons';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@heroui/react';
import typia from 'typia';
import { useForm } from '@pollium/readable-react/forms/useForm';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import ErrorState from '@/shared/components/ErrorState';
import SettingsSection, { SettingsBlock } from '@/shared/components/SettingsSection';
import SettingsRow from '@/shared/components/SettingsRow';
import Segmented from '@/shared/components/layout/Segmented';
import DeleteRepositoryDialog from '@/modules/repository/components/DeleteRepositoryDialog';
import Form from '@/shared/components/forms/Form';
import Field from '@/shared/components/forms/Field';
import SaveStatus from '@/shared/components/forms/SaveStatus';
import PersistentVolumes from '@/modules/repository/components/PersistentVolumes';
import PublishedPorts from '@/modules/repository/components/PublishedPorts';
import { useSavedFlash } from '@/shared/hooks/forms/use-saved-flash';
import { repositoryRoutes } from '@quantum/contracts/modules/repository/routes';
import { BUILD_STRATEGIES, BUILD_STRATEGY_LABELS } from '@/modules/repository/utils/build-strategy';
import { repositoryCopy as copy } from '@/modules/repository/utils/error-messages';
import { BuildStrategy } from '@quantum/contracts/modules/repository/domain';
import type { Repository } from '@quantum/contracts/modules/repository/domain';
import type { UpdateRepositoryInput } from '@quantum/contracts/modules/repository/http';

const BUILD_STRATEGY_OPTIONS = BUILD_STRATEGIES.map((strategy) => ({ value: strategy, label: BUILD_STRATEGY_LABELS[strategy] }));

interface RepositorySettingsFormValues{
    alias: string;
    branch: string;
    buildCommand: string;
    installCommand: string;
    startCommand: string;
    rootDirectory: string;
    outputDirectory: string;
    framework: string;
    runtime: string;
    runtimeVersion: string;
    port: string;
    healthCheckPath: string;
    buildStrategy: BuildStrategy;
    dockerfilePath: string;
    image: string;
}

const toRepositorySettingsFormValues = (repository: Repository): RepositorySettingsFormValues => ({
    alias: repository.alias,
    branch: repository.branch,
    buildCommand: repository.buildCommand,
    installCommand: repository.installCommand,
    startCommand: repository.startCommand,
    rootDirectory: repository.rootDirectory,
    outputDirectory: repository.outputDirectory ?? '',
    framework: repository.framework ?? '',
    runtime: repository.runtime ?? '',
    runtimeVersion: repository.runtimeVersion ?? '',
    port: repository.port === null ? '' : String(repository.port),
    healthCheckPath: repository.healthCheckPath ?? '',
    buildStrategy: repository.buildStrategy,
    dockerfilePath: repository.dockerfilePath ?? '',
    image: repository.image ?? ''
});

const optional = (value: string): string | undefined => {
    const trimmed = value.trim();
    return trimmed === '' ? undefined : trimmed;
};

const toUpdateRepositoryInput = (values: RepositorySettingsFormValues): UpdateRepositoryInput => {
    const alias = optional(values.alias);
    const branch = optional(values.branch);
    const buildCommand = optional(values.buildCommand);
    const installCommand = optional(values.installCommand);
    const startCommand = optional(values.startCommand);
    const rootDirectory = optional(values.rootDirectory);
    const outputDirectory = optional(values.outputDirectory);
    const framework = optional(values.framework);
    const runtime = optional(values.runtime);
    const runtimeVersion = optional(values.runtimeVersion);
    const port = optional(values.port);
    const dockerfilePath = optional(values.dockerfilePath);
    const image = optional(values.image);

    return {
        ...(alias !== undefined ? { alias } : {}),
        ...(branch !== undefined ? { branch } : {}),
        ...(buildCommand !== undefined ? { buildCommand } : {}),
        ...(installCommand !== undefined ? { installCommand } : {}),
        ...(startCommand !== undefined ? { startCommand } : {}),
        ...(rootDirectory !== undefined ? { rootDirectory } : {}),
        ...(outputDirectory !== undefined ? { outputDirectory } : {}),
        ...(framework !== undefined ? { framework } : {}),
        ...(runtime !== undefined ? { runtime } : {}),
        ...(runtimeVersion !== undefined ? { runtimeVersion } : {}),
        ...(port !== undefined ? { port: Number(port) } : {}),
        // Always sent, since clearing it is how a repository goes back to waiting for the port alone.
        healthCheckPath: values.healthCheckPath.trim(),
        buildStrategy: values.buildStrategy,
        ...(dockerfilePath !== undefined ? { dockerfilePath } : {}),
        ...(image !== undefined ? { image } : {})
    };
};

const validateInput = typia.createValidate<UpdateRepositoryInput>();

/* The form holds text for every field; what the api is sent, and so what is checked, is the input it makes. */
const validateRepositorySettingsForm = (values: RepositorySettingsFormValues) => validateInput(toUpdateRepositoryInput(values));

interface RepositorySettingsFormProps{
    repository: Repository;
}

const RepositorySettingsForm = ({ repository }: RepositorySettingsFormProps) => {
    const [saved, flashSaved] = useSavedFlash();
    const update = useMutation(repositoryRoutes.update, { path: { id: repository.id }, invalidates: [repositoryRoutes.mine] });
    const form = useForm({
        initial: toRepositorySettingsFormValues(repository),
        validate: validateRepositorySettingsForm,
        copy,
        submit: (values) => update.run({ body: toUpdateRepositoryInput(values) }),
        onDone: flashSaved
    });

    return (
        <Form form={form} className='flex flex-col gap-7'>
            <SettingsSection title='General' description='How this repository is named and which branch is deployed.'>
                <SettingsBlock>
                    <div className='grid gap-4 sm:grid-cols-2'>
                        <Field form={form} name='alias' label='Alias' placeholder='my-repository' />
                        <Field form={form} name='branch' label='Branch' placeholder='main' />
                    </div>
                </SettingsBlock>
            </SettingsSection>

            <SettingsSection title='Build' description='The runtime it runs on and the commands that build and start it.'>
                <SettingsBlock>
                    <div className='grid gap-4 sm:grid-cols-2'>
                        <Field form={form} name='framework' label='Framework' placeholder='Next.js' />
                        <Field form={form} name='runtime' label='Runtime' placeholder='node' />
                        <Field form={form} name='runtimeVersion' label='Runtime version' placeholder='20' />
                        <Field form={form} name='port' label='Port' type='number' placeholder='3000' />
                    </div>

                    <div className='grid gap-4 sm:grid-cols-3'>
                        <Field form={form} name='installCommand' label='Install command' placeholder='npm install' />
                        <Field form={form} name='buildCommand' label='Build command' placeholder='npm run build' />
                        <Field form={form} name='startCommand' label='Start command' placeholder='npm start' />
                    </div>

                    <div className='grid gap-4 sm:grid-cols-2'>
                        <Field form={form} name='rootDirectory' label='Root directory' placeholder='/' />
                        <Field form={form} name='outputDirectory' label='Output directory' placeholder='dist' />
                    </div>
                </SettingsBlock>
            </SettingsSection>

            <SettingsSection title='Build strategy' description='Let Quantum detect the build, or point it at a Dockerfile or a prebuilt image.'>
                <SettingsBlock>
                    <Field form={form} name='buildStrategy'>
                        {(binding) => (
                            <Segmented
                                label='Build strategy'
                                options={BUILD_STRATEGY_OPTIONS}
                                value={binding.value as BuildStrategy}
                                isDisabled={form.submitting}
                                onChange={binding.onChange}
                            />
                        )}
                    </Field>

                    {form.values.buildStrategy === BuildStrategy.Dockerfile && (
                        <Field form={form} name='dockerfilePath' label='Dockerfile path' placeholder='Dockerfile' />
                    )}

                    {form.values.buildStrategy === BuildStrategy.PrebuiltImage && (
                        <Field form={form} name='image' label='Image' placeholder='registry.example.com/app:latest' />
                    )}
                </SettingsBlock>
            </SettingsSection>

            <SettingsSection
                title='Health check'
                description='A new version takes traffic only once it answers here. Left blank, the port accepting connections is enough.'
            >
                <SettingsBlock>
                    <Field form={form} name='healthCheckPath' label='Path' placeholder='/health' />
                </SettingsBlock>
            </SettingsSection>

            <div className='flex items-center gap-3'>
                <Button type='submit' isPending={form.submitting} isDisabled={!form.isValid}>Save changes</Button>
                {saved && <SaveStatus state='saved' />}
            </div>
        </Form>
    );
};

const DangerZone = ({ repository }: { repository: Repository }) => {
    const navigate = useNavigate();
    const [deleteOpen, setDeleteOpen] = useState(false);

    return (
        <SettingsSection title='Delete repository' tone='danger'>
            <SettingsRow
                title={`Delete ${repository.alias}`}
                description='Permanently removes the repository and all of its deployments. This cannot be undone.'
                action={(
                    <Button variant='danger' onPress={() => setDeleteOpen(true)}>
                        Delete repository
                    </Button>
                )}
            />

            <DeleteRepositoryDialog
                repository={deleteOpen ? repository : null}
                onClose={() => setDeleteOpen(false)}
                onRemoved={() => navigate('/applications')}
            />
        </SettingsSection>
    );
};

const RepositorySettings = () => {
    const { repositoryId } = useParams<{ repositoryId: string }>();
    const repository = useQuery(repositoryRoutes.get, { path: { id: Number(repositoryId) } });

    if(repository.data === null){
        if(repository.error === undefined) return <FieldsSkeleton rows={5} />;
        return (
            <ErrorState
                title='Could not load repository'
                description={copy(repository.error) ?? ''}
                onRetry={repository.reload}
            />
        );
    }

    return (
        <div className='flex w-full max-w-[46rem] flex-col gap-7'>
            <RepositorySettingsForm key={repository.data.id} repository={repository.data} />
            <PersistentVolumes key={`volumes-${repository.data.id}`} repository={repository.data} />
            <PublishedPorts ports={repository.data.ports} />
            <DangerZone repository={repository.data} />
        </div>
    );
};

export default RepositorySettings;
