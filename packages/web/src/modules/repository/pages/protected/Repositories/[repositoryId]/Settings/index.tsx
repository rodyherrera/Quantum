import { useState } from 'react';
import { FieldsSkeleton } from '@/shared/components/skeletons';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@heroui/react';
import typia from 'typia';
import { useForm } from '@pollium/readable-react/forms/useForm';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import ErrorState from '@/shared/components/ErrorState';
import SettingsSection from '@/shared/components/SettingsSection';
import SettingsDisclosure from '@/shared/components/SettingsDisclosure';
import PageBody from '@/shared/components/layout/PageBody';
import RepositoryBar from '@/modules/repository/components/RepositoryBar';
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
    name: string;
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
    name: repository.name,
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
    const name = optional(values.name);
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
        ...(name !== undefined ? { name } : {}),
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

const CONTROL = 'w-full sm:w-60';
const WIDE_CONTROL = 'w-full sm:w-[22rem]';

const summaryOf = (...parts: string[]): string => parts.map((part) => part.trim()).filter((part) => part !== '').join(' · ') || 'Detected on deploy';

/*
 * The repository's settings in Linear's manner: a card per section, one row per setting with what
 * it is on the left and its control on the right. Commands and directories fold behind one line
 * each. Nothing is sent until Save, since a change to how it builds redeploys the app.
 */
const RepositorySettingsForm = ({ repository }: RepositorySettingsFormProps) => {
    const [saved, flashSaved] = useSavedFlash();
    const [baseline, setBaseline] = useState(() => toRepositorySettingsFormValues(repository));
    const update = useMutation(repositoryRoutes.update, { path: { id: repository.id }, invalidates: [repositoryRoutes.mine, repositoryRoutes.get] });
    const form = useForm({
        initial: baseline,
        validate: validateRepositorySettingsForm,
        copy,
        submit: (values) => update.run({ body: toUpdateRepositoryInput(values) }),
        onDone: (_, values) => {
            setBaseline(values);
            flashSaved();
        }
    });
    const { values, errors } = form;
    const dirty = JSON.stringify(values) !== JSON.stringify(baseline);

    return (
        <Form form={form} className='flex flex-col gap-8'>
            <SettingsSection title='General'>
                <SettingsRow title='Name' description='How it reads across Quantum.' actionClassName={CONTROL} action={<Field form={form} name='name' ariaLabel='Name' placeholder={repository.alias} />} />
                <SettingsRow title='Alias' description='Its internal address on the network, and in the logs.' actionClassName={CONTROL} action={<Field form={form} name='alias' ariaLabel='Alias' placeholder='my-repository' />} />
                <SettingsRow title='Branch' description='Every push to it deploys.' actionClassName={CONTROL} action={<Field form={form} name='branch' mono ariaLabel='Branch' placeholder='main' />} />
            </SettingsSection>

            <SettingsSection title='Build'>
                <SettingsRow
                    title='Strategy'
                    description='Let Quantum detect the build, or point it at a Dockerfile or a prebuilt image.'
                    action={(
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
                    )}
                />

                {values.buildStrategy === BuildStrategy.Dockerfile && (
                    <SettingsRow title='Dockerfile path' description='Relative to the root directory.' actionClassName={CONTROL} action={<Field form={form} name='dockerfilePath' mono ariaLabel='Dockerfile path' placeholder='Dockerfile' />} />
                )}

                {values.buildStrategy === BuildStrategy.PrebuiltImage && (
                    <SettingsRow title='Image' description='Pulled on every deploy instead of a build.' actionClassName={WIDE_CONTROL} action={<Field form={form} name='image' mono ariaLabel='Image' placeholder='registry.example.com/app:latest' />} />
                )}

                <SettingsRow title='Framework' description='Detected from the repository; set it to override.' actionClassName={CONTROL} action={<Field form={form} name='framework' ariaLabel='Framework' placeholder='Next.js' />} />
                <SettingsRow
                    title='Runtime'
                    description='What it runs on, and which version.'
                    actionClassName={CONTROL}
                    action={(
                        <div className='grid w-full grid-cols-[minmax(0,1fr)_5rem] gap-1.5'>
                            <Field form={form} name='runtime' ariaLabel='Runtime' placeholder='node' />
                            <Field form={form} name='runtimeVersion' ariaLabel='Runtime version' placeholder='20' />
                        </div>
                    )}
                />
                <SettingsRow title='Port' description='The port the app listens on.' actionClassName='w-full sm:w-28' action={<Field form={form} name='port' mono type='number' ariaLabel='Port' placeholder='3000' />} />

                <SettingsDisclosure
                    title='Commands'
                    summary={summaryOf(values.installCommand, values.buildCommand, values.startCommand)}
                    invalid={errors.installCommand !== undefined || errors.buildCommand !== undefined || errors.startCommand !== undefined}
                >
                    <SettingsRow title='Install' actionClassName={WIDE_CONTROL} action={<Field form={form} name='installCommand' mono ariaLabel='Install command' placeholder='npm install' />} />
                    <SettingsRow title='Build' actionClassName={WIDE_CONTROL} action={<Field form={form} name='buildCommand' mono ariaLabel='Build command' placeholder='npm run build' />} />
                    <SettingsRow title='Start' actionClassName={WIDE_CONTROL} action={<Field form={form} name='startCommand' mono ariaLabel='Start command' placeholder='npm start' />} />
                </SettingsDisclosure>

                <SettingsDisclosure
                    title='Directories'
                    summary={summaryOf(values.rootDirectory === '' ? '' : `root ${values.rootDirectory}`, values.outputDirectory === '' ? '' : `output ${values.outputDirectory}`)}
                    invalid={errors.rootDirectory !== undefined || errors.outputDirectory !== undefined}
                >
                    <SettingsRow title='Root directory' description='Where the app lives in the repository.' actionClassName={CONTROL} action={<Field form={form} name='rootDirectory' mono ariaLabel='Root directory' placeholder='/' />} />
                    <SettingsRow title='Output directory' description='What the build leaves behind.' actionClassName={CONTROL} action={<Field form={form} name='outputDirectory' mono ariaLabel='Output directory' placeholder='dist' />} />
                </SettingsDisclosure>
            </SettingsSection>

            <SettingsSection title='Health check'>
                <SettingsRow
                    title='Path'
                    description='A new version takes traffic only once it answers here. Left blank, the port accepting connections is enough.'
                    actionClassName={CONTROL}
                    action={<Field form={form} name='healthCheckPath' mono ariaLabel='Health check path' placeholder='/health' />}
                />
            </SettingsSection>

            {(dirty || saved) && (
                <div className='sticky bottom-4 z-10 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-overlay px-4 py-2.5 shadow-[var(--overlay-shadow)]'>
                    {dirty ? <span className='text-muted'>Unsaved changes</span> : <SaveStatus state='saved' />}
                    {dirty && (
                        <div className='flex items-center gap-1.5'>
                            <Button size='sm' variant='secondary' isDisabled={form.submitting} onPress={() => form.reset(baseline)}>Discard</Button>
                            <Button size='sm' type='submit' isPending={form.submitting} isDisabled={!form.isValid}>Save changes</Button>
                        </div>
                    )}
                </div>
            )}
        </Form>
    );
};

const DangerZone = ({ repository }: { repository: Repository }) => {
    const navigate = useNavigate();
    const [deleteOpen, setDeleteOpen] = useState(false);

    return (
        <SettingsSection title='Danger zone' tone='danger'>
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

    const body = (() => {
        if(repository.data !== null) return (
            <>
                <RepositorySettingsForm key={repository.data.id} repository={repository.data} />
                <PersistentVolumes key={`volumes-${repository.data.id}`} repository={repository.data} />
                <PublishedPorts ports={repository.data.ports} />
                <DangerZone repository={repository.data} />
            </>
        );
        if(repository.error === undefined) return <FieldsSkeleton rows={5} />;
        return (
            <ErrorState
                title='Could not load repository'
                description={copy(repository.error) ?? ''}
                onRetry={repository.reload}
            />
        );
    })();

    return (
        <>
            <RepositoryBar title='Settings' />
            <PageBody variant='narrow' className='flex max-w-[52rem] flex-col gap-8'>
                {body}
            </PageBody>
        </>
    );
};

export default RepositorySettings;
