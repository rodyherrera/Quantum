import { useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Button, Input, TextField } from '@heroui/react';
import PageBody from '@/shared/components/layout/PageBody';
import SettingsRow from '@/shared/components/SettingsRow';
import SettingsSection from '@/shared/components/SettingsSection';
import EntitySelect from '@/shared/components/EntitySelect';
import ErrorState from '@/shared/components/ErrorState';
import InlineError from '@/shared/components/InlineError';
import SaveStatus from '@/shared/components/forms/SaveStatus';
import DeleteConfirmDialog from '@/shared/components/DeleteConfirmDialog';
import EnvironmentVariablesEditor from '@/shared/components/EnvironmentVariablesEditor';
import InstallBar from '@/modules/template/components/InstallBar';
import { FieldsSkeleton } from '@/shared/components/skeletons';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { useAutosave } from '@/shared/hooks/forms/use-autosave';
import { templateInstallRoutes } from '@quantum/contracts/modules/template/routes';
import { DEPLOY_TRIGGERS, deployTriggerLabel } from '@/modules/template/utils/deploy-trigger';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';
import type { StackDeployTrigger, StackSource, TemplateInstall } from '@quantum/contracts/modules/template/domain';
import type { UpdateStackSourceInput } from '@quantum/contracts/modules/template/http';

const CONTROL = 'w-full sm:w-60';

/* The stack's name, saved as it is typed. */
const GeneralSection = ({ install }: { install: TemplateInstall }) => {
    const [name, setName] = useState(install.name);
    const rename = useMutation(templateInstallRoutes.update, { path: { id: install.id }, invalidates: [templateInstallRoutes.listByProject] });
    const saver = useAutosave<string>({
        value: name,
        canSave: (value) => value.trim() !== '',
        save: async (value) => {
            await rename.run({ body: { name: value.trim() } });
        }
    });

    return (
        <SettingsSection title='General' aside={<SaveStatus state={saver.state} />}>
            <SettingsRow
                title='Name'
                description='How it reads across Quantum.'
                actionClassName={CONTROL}
                action={(
                    <TextField aria-label='Name' value={name} onChange={setName} isInvalid={rename.error !== undefined} validationBehavior='aria' fullWidth>
                        <Input autoComplete='off' />
                    </TextField>
                )}
            >
                {rename.error !== undefined && <InlineError>{copy(rename.error)}</InlineError>}
            </SettingsRow>
        </SettingsSection>
    );
};

/* Where a repository stack reads its compose file, and what deploys it. */
const SourceSection = ({ installId, source }: { installId: number; source: StackSource }) => {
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
        <SettingsSection title='Source' description='Where the compose file comes from. Changes apply on the next deploy.' aside={<SaveStatus state={saver.state} />}>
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
                actionClassName={CONTROL}
                action={(
                    <TextField aria-label='Branch' value={form.branch} onChange={(branch) => setForm((current) => ({ ...current, branch }))} validationBehavior='aria' fullWidth>
                        <Input className='font-mono' autoComplete='off' />
                    </TextField>
                )}
            />

            <SettingsRow
                title='Compose file'
                actionClassName={CONTROL}
                action={(
                    <TextField aria-label='Compose file' value={form.composePath} onChange={(composePath) => setForm((current) => ({ ...current, composePath }))} validationBehavior='aria' fullWidth>
                        <Input className='font-mono' autoComplete='off' />
                    </TextField>
                )}
            />

            <SettingsRow
                title='Deploy on'
                actionClassName={CONTROL}
                action={(
                    <div className='w-full'>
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
        </SettingsSection>
    );
};

/* Values for the ${VAR} placeholders of a compose stack. */
const VariablesSection = ({ installId }: { installId: number }) => {
    const variables = useQuery(templateInstallRoutes.variables, { path: { id: installId } });
    const update = useMutation(templateInstallRoutes.updateVariables, { path: { id: installId } });

    if(variables.data === null && variables.error === undefined) return <FieldsSkeleton rows={2} />;
    if(variables.data === null) return <ErrorState title='Could not load the variables' description={copy(variables.error) ?? ''} onRetry={variables.reload} />;

    return (
        <EnvironmentVariablesEditor
            title='Variables'
            variables={variables.data}
            save={(next) => update.run({ body: { variables: next } })}
            getErrorMessage={copy}
            description='Values for the ${VAR} placeholders in the compose file. Saved automatically, applied on the next deploy.'
            emptyDescription='The compose file uses no ${VAR} placeholders yet, or none needs a value.'
            fills={false}
        />
    );
};

const DangerZone = ({ install }: { install: TemplateInstall }) => {
    const navigate = useNavigate();
    const [open, setOpen] = useState(false);

    return (
        <SettingsSection title='Danger zone' tone='danger'>
            <SettingsRow
                title={`Uninstall ${install.name}`}
                description='Permanently removes the stack and its services. This cannot be undone.'
                action={<Button variant='danger' onPress={() => setOpen(true)}>Uninstall</Button>}
            />

            <DeleteConfirmDialog
                isOpen={open}
                title='Uninstall stack'
                description={`This permanently removes "${install.name}" and its services. This action cannot be undone.`}
                confirmLabel='Uninstall'
                endpoint={templateInstallRoutes.remove}
                entityId={install.id}
                invalidates={[templateInstallRoutes.listByProject]}
                copy={copy}
                onClose={() => setOpen(false)}
                onRemoved={() => navigate(`/applications?project=${install.projectId}`)}
            />
        </SettingsSection>
    );
};

/* A stack's settings in the same cards as a repository's; the compose sections only for a compose stack. */
const InstallSettings = () => {
    const install = useOutletContext<TemplateInstall>();

    return (
        <>
            <InstallBar title='Settings' />
            <PageBody variant='narrow' className='flex max-w-[52rem] flex-col gap-8'>
                <GeneralSection key={install.id} install={install} />
                {install.source !== null && <SourceSection key={`source-${install.id}`} installId={install.id} source={install.source} />}
                {install.compose !== null && <VariablesSection installId={install.id} />}
                <DangerZone install={install} />
            </PageBody>
        </>
    );
};

export default InstallSettings;
