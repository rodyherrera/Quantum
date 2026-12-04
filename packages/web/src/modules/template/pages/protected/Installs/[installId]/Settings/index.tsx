import { useState } from 'react';
import { useOutletContext, useParams } from 'react-router-dom';
import { Input, TextField } from '@heroui/react';
import PageBody from '@/shared/components/layout/PageBody';
import SettingsRow from '@/shared/components/SettingsRow';
import EntitySelect from '@/shared/components/EntitySelect';
import ErrorState from '@/shared/components/ErrorState';
import SaveStatus from '@/shared/components/forms/SaveStatus';
import EnvironmentVariablesEditor from '@/shared/components/EnvironmentVariablesEditor';
import Panel from '@/modules/template/components/Panel';
import { FieldsSkeleton } from '@/shared/components/skeletons';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { useAutosave } from '@/shared/hooks/forms/use-autosave';
import { templateInstallRoutes } from '@quantum/contracts/modules/template/routes';
import { DEPLOY_TRIGGERS, deployTriggerLabel } from '@/modules/template/utils/deploy-trigger';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';
import type { StackDeployTrigger, StackSource, TemplateInstall } from '@quantum/contracts/modules/template/domain';
import type { UpdateStackSourceInput } from '@quantum/contracts/modules/template/http';

const CONTROL = 'w-64 max-w-full';

interface SourceSectionProps{
    installId: number;
    source: StackSource;
}

const SourceSection = ({ installId, source }: SourceSectionProps) => {
    const [form, setForm] = useState<UpdateStackSourceInput>({ branch: source.branch, composePath: source.composePath, deployOn: source.deployOn });
    const update = useMutation(templateInstallRoutes.updateSource, { path: { id: installId } });
    const saver = useAutosave<UpdateStackSourceInput>({
        value: form,
        canSave: (value) => value.branch.trim() !== '' && value.composePath.trim() !== '',
        save: async (value) => {
            await update.run({ body: value });
        }
    });

    return (
        <Panel title='Source' description='Where the compose file comes from. Changes apply on the next deploy.' aside={<SaveStatus state={saver.state} />}>
            <SettingsRow
                title='Repository'
                description='Quantum reads the compose file from it on every deploy.'
                action={(
                    <a
                        href={`https://github.com/${source.owner}/${source.repo}`}
                        target='_blank'
                        rel='noreferrer'
                        className='font-mono text-xs text-foreground underline-offset-4 hover:underline'
                    >
                        {source.owner}/{source.repo}
                    </a>
                )}
            />

            <SettingsRow
                title='Branch'
                action={(
                    <TextField
                        aria-label='Branch'
                        value={form.branch}
                        onChange={(branch) => setForm((current) => ({ ...current, branch }))}
                        validationBehavior='aria'
                        fullWidth
                        className={CONTROL}
                    >
                        <Input className='font-mono' autoComplete='off' />
                    </TextField>
                )}
            />

            <SettingsRow
                title='Compose file'
                action={(
                    <TextField
                        aria-label='Compose file'
                        value={form.composePath}
                        onChange={(composePath) => setForm((current) => ({ ...current, composePath }))}
                        validationBehavior='aria'
                        fullWidth
                        className={CONTROL}
                    >
                        <Input className='font-mono' autoComplete='off' />
                    </TextField>
                )}
            />

            <SettingsRow
                title='Deploy on'
                action={(
                    <div className={CONTROL}>
                        <EntitySelect
                            items={DEPLOY_TRIGGERS}
                            getKey={(entry) => entry}
                            getLabel={(entry) => deployTriggerLabel(entry, form.branch)}
                            value={form.deployOn}
                            onChange={(key) => setForm((current) => ({ ...current, deployOn: key as StackDeployTrigger }))}
                            ariaLabel='Deploy on'
                        />
                    </div>
                )}
            />
        </Panel>
    );
};

const InstallSettings = () => {
    const { installId } = useParams<{ installId: string }>();
    const id = Number(installId);
    const install = useOutletContext<TemplateInstall>();
    const variables = useQuery(templateInstallRoutes.variables, { path: { id } });
    const updateVariables = useMutation(templateInstallRoutes.updateVariables, { path: { id } });

    if(install.compose === null) return null;

    return (
        <PageBody className='flex max-w-[52rem] flex-col gap-6'>
            {install.source !== null && <SourceSection installId={id} source={install.source} />}

            {variables.data === null && variables.error === undefined && <FieldsSkeleton rows={2} />}

            {variables.data === null && variables.error !== undefined && (
                <ErrorState title='Could not load the variables' description={copy(variables.error) ?? ''} onRetry={variables.reload} />
            )}

            {variables.data !== null && (
                <EnvironmentVariablesEditor
                    title='Variables'
                    variables={variables.data}
                    save={(next) => updateVariables.run({ body: { variables: next } })}
                    getErrorMessage={copy}
                    description='Values for the ${VAR} placeholders in the compose file. Saved automatically, applied on the next deploy.'
                    emptyDescription='The compose file uses no ${VAR} placeholders yet, or none needs a value.'
                    fills={false}
                />
            )}
        </PageBody>
    );
};

export default InstallSettings;
