import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Button, Chip, FieldError, Input, Label, TextField } from '@heroui/react';
import Modal from '@/shared/components/Modal';
import InlineError from '@/shared/components/InlineError';
import EntitySelect from '@/shared/components/EntitySelect';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { templateInstallRoutes, templateRoutes } from '@quantum/contracts/modules/template/routes';
import { pickProject, useProjects } from '@/modules/project/hooks/use-projects';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';
import type { Template } from '@quantum/contracts/modules/template/domain';

const inputTypeOf = (type: string): string => {
    if(type === 'number') return 'number';
    if(type === 'secret') return 'password';
    return 'text';
};

interface InstallTemplateDialogProps{
    template: Template | null;
    /* The other ways the same app installs; picking one starts its inputs over. */
    variants?: Template[];
    onClose: () => void;
}

const InstallTemplateDialog = ({ template: initial, variants = [], onClose }: InstallTemplateDialogProps) => {
    const navigate = useNavigate();
    const [variantId, setVariantId] = useState<number | null>(null);
    const template = variants.find((variant) => variant.id === variantId) ?? initial;
    const projects = useProjects();
    const [chosenProjectId, setProjectId] = useState<number | null>(null);
    const projectId = chosenProjectId ?? pickProject(projects.data ?? [])?.id ?? null;
    const [name, setName] = useState('');
    const [inputs, setInputs] = useState<Record<string, string | number | boolean>>({});

    const install = useMutation(templateRoutes.install, { invalidates: [templateInstallRoutes.listByProject] });

    const fields = (template?.inputsSchema ?? []).filter((def) => !def.generate);
    const generated = (template?.inputsSchema ?? []).length - fields.length;
    const services = Object.keys(template?.spec.services ?? {}).length;

    const selectProject = (id: number) => {
        setProjectId(id);
    };

    const setInput = (key: string, value: string | number | boolean) => {
        setInputs((previous) => ({ ...previous, [key]: value }));
    };

    const valueOf = (key: string, fallback: string | number | boolean | undefined): string =>
        inputs[key] !== undefined ? String(inputs[key]) : fallback !== undefined ? String(fallback) : '';

    const handleInstall = async () => {
        if(projectId === null || name.trim() === '') return;

        const installed = await install
            .run({ path: { projectId }, body: { templateId: template?.id ?? 0, name: name.trim(), inputs } })
            .then(() => true, () => false);

        if(!installed) return;
        onClose();
        navigate(`/applications?project=${projectId}`);
    };

    return (
        <Modal
            isOpen={template !== null}
            onOpenChange={(isOpen) => { if(!isOpen && !install.loading) onClose(); }}
            title={template === null ? 'Install template' : `Install ${template.name}`}
        >
            <div className='flex flex-col gap-4'>
                {template?.description && <p className='text-muted'>{template.description}</p>}

                {variants.length > 1 && (
                    <div className='flex flex-col gap-1.5'>
                        <Label>Variant</Label>
                        <EntitySelect
                            items={variants}
                            getKey={(variant) => variant.id}
                            getLabel={(variant) => `${variant.name} · ${Object.keys(variant.spec.services).length} ${Object.keys(variant.spec.services).length === 1 ? 'service' : 'services'}`}
                            value={template?.id ?? null}
                            onChange={(key) => {
                                setVariantId(Number(key));
                                setInputs({});
                            }}
                            ariaLabel='Variant'
                            isDisabled={install.loading}
                        />
                    </div>
                )}

                <TextField
                    value={name}
                    onChange={setName}
                    isDisabled={install.loading}
                    validationBehavior='aria'
                    fullWidth
                >
                    <Label>Name</Label>
                    <Input placeholder='my-service' autoComplete='off' />
                </TextField>

                <div className='flex flex-col gap-1.5'>
                    <Label>Project</Label>
                    <EntitySelect
                        items={projects.data ?? []}
                        getKey={(project) => project.id}
                        getLabel={(project) => project.name}
                        value={projectId}
                        onChange={(key) => selectProject(Number(key))}
                        placeholder='Select a project'
                        ariaLabel='Project'
                        isDisabled={install.loading || projects.data === null}
                        emptyLabel='This organization has no projects yet'
                    />

                    {projects.data !== null && projects.data.length === 0 && (
                        <p className='text-muted'>
                            A template installs into a project, and this organization has none yet.{' '}
                            <RouterLink
                                to='/projects'
                                onClick={onClose}
                                className='text-foreground underline underline-offset-4 hover:no-underline'
                            >
                                Create one in Projects
                            </RouterLink>
                            .
                        </p>
                    )}
                </div>

                <div className='flex flex-wrap gap-1.5'>
                    <Chip>
                        {services} {services === 1 ? 'service' : 'services'}
                    </Chip>
                    {generated > 0 && (
                        <Chip>
                            {generated} {generated === 1 ? 'value' : 'values'} generated for you
                        </Chip>
                    )}
                </div>

                {fields.map((def) => (
                    <TextField
                        key={def.key}
                        type={inputTypeOf(def.type)}
                        value={valueOf(def.key, def.default)}
                        onChange={(value) => setInput(def.key, def.type === 'number' ? Number(value) : value)}
                        isDisabled={install.loading}
                        isRequired={def.required}
                        validationBehavior='aria'
                        fullWidth
                    >
                        <Label>{def.label}</Label>
                        <Input autoComplete='off' />
                        <FieldError />
                    </TextField>
                ))}

                {template?.website && (
                    <a href={template.website} target='_blank' rel='noreferrer' className='self-start text-muted underline underline-offset-4 hover:text-foreground'>
                        {template.website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
                    </a>
                )}

                {install.error !== undefined && <InlineError>{copy(install.error)}</InlineError>}

                <div className='mt-1 flex justify-end gap-2 border-t border-separator pt-4'>
                    <Button variant='ghost' isDisabled={install.loading} onPress={onClose}>Cancel</Button>
                    <Button
                        isPending={install.loading}
                        isDisabled={projectId === null || name.trim() === ''}
                        onPress={() => { void handleInstall(); }}
                    >
                        Install
                    </Button>
                </div>
            </div>
        </Modal>
    );
};

export default InstallTemplateDialog;
