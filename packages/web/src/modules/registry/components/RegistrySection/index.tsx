import { useState } from 'react';
import { Button } from '@heroui/react';
import { Trash2 } from 'lucide-react';
import typia from 'typia';
import { useForm } from '@pollium/readable-react/forms/useForm';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import SettingsSection from '@/shared/components/SettingsSection';
import SettingsRow from '@/shared/components/SettingsRow';
import Modal from '@/shared/components/Modal';
import Form from '@/shared/components/forms/Form';
import Field from '@/shared/components/forms/Field';
import InlineError from '@/shared/components/InlineError';
import DeleteConfirmDialog from '@/shared/components/DeleteConfirmDialog';
import { registryCredentialRoutes } from '@quantum/contracts/modules/registry/routes';
import { registryCopy as copy } from '@/modules/registry/utils/error-messages';
import type { CreateRegistryCredentialInput } from '@quantum/contracts/modules/registry/http';
import type { RegistryCredential } from '@quantum/contracts/modules/registry/domain';

const INITIAL_VALUES: CreateRegistryCredentialInput = { registry: 'ghcr.io', username: '', secret: '' };

const complete = (values: CreateRegistryCredentialInput): boolean =>
    values.registry.trim() !== '' && values.username.trim() !== '' && values.secret !== '';

interface AddRegistryDialogProps{
    organizationId: number;
    isOpen: boolean;
    onClose: () => void;
}

const AddRegistryDialog = ({ organizationId, isOpen, onClose }: AddRegistryDialogProps) => {
    const create = useMutation(registryCredentialRoutes.create, { path: { orgId: organizationId } });
    const form = useForm({
        initial: INITIAL_VALUES,
        validate: typia.createValidate<CreateRegistryCredentialInput>(),
        copy,
        submit: (values) => create.run({ body: { registry: values.registry.trim(), username: values.username.trim(), secret: values.secret } }),
        onDone: () => {
            form.reset();
            onClose();
        }
    });

    const cancel = () => {
        form.reset();
        onClose();
    };

    return (
        <Modal isOpen={isOpen} onOpenChange={(open) => { if(!open) cancel(); }} title='Add registry'>
            <Form form={form} className='flex flex-col gap-3.5'>
                <Field form={form} name='registry' label='Registry host' placeholder='ghcr.io' autoComplete='off' />

                <div className='grid gap-3.5 sm:grid-cols-2'>
                    <Field form={form} name='username' label='Username' placeholder='octocat' autoComplete='off' />
                    <Field form={form} name='secret' label='Token or password' type='password' autoComplete='off' />
                </div>

                <p className='text-xs text-subtle'>
                    For GitHub Container Registry, use your GitHub username and a classic personal access token with
                    the <span className='font-mono'>read:packages</span> scope.
                </p>

                <div className='flex justify-end gap-2'>
                    <Button variant='secondary' isDisabled={form.submitting} onPress={cancel}>Cancel</Button>
                    <Button type='submit' isPending={form.submitting} isDisabled={!complete(form.values)}>Add registry</Button>
                </div>
            </Form>
        </Modal>
    );
};

interface RegistrySectionProps{
    organizationId: number;
}

const RegistrySection = ({ organizationId }: RegistrySectionProps) => {
    const credentials = useQuery(registryCredentialRoutes.listByOrganization, { path: { orgId: organizationId } });
    const [adding, setAdding] = useState(false);
    const [removing, setRemoving] = useState<RegistryCredential | null>(null);

    const rows = credentials.data ?? [];

    return (
        <>
            <SettingsSection
                title='Container registries'
                description='Credentials Docker uses to pull private images, one per registry. Without an entry for ghcr.io, Quantum falls back to the connected GitHub account.'
            >
                {rows.length === 0 && credentials.data !== null && (
                    <p className='px-4 py-3 text-muted'>No registry credentials yet. Public images need none.</p>
                )}

                {rows.map((credential) => (
                    <SettingsRow
                        key={credential.id}
                        title={<span className='font-mono'>{credential.registry}</span>}
                        description={credential.username}
                        action={(
                            <Button
                                isIconOnly
                                size='sm'
                                variant='ghost'
                                aria-label={`Remove credentials for ${credential.registry}`}
                                onPress={() => setRemoving(credential)}
                            >
                                <Trash2 aria-hidden='true' />
                            </Button>
                        )}
                    />
                ))}

                {credentials.error !== undefined && <InlineError className='px-4 py-3'>{copy(credentials.error)}</InlineError>}

                <div className='px-2.5 py-2'>
                    <Button size='sm' variant='ghost' onPress={() => setAdding(true)}>
                        Add registry
                    </Button>
                </div>
            </SettingsSection>

            <AddRegistryDialog
                organizationId={organizationId}
                isOpen={adding}
                onClose={() => setAdding(false)}
            />

            <DeleteConfirmDialog
                isOpen={removing !== null}
                title='Remove registry credentials'
                description={removing === null
                    ? ''
                    : `Images from ${removing.registry} will be pulled anonymously from now on. Running containers are not affected.`}
                confirmLabel='Remove'
                endpoint={registryCredentialRoutes.remove}
                entityId={removing?.id ?? null}
                invalidates={[registryCredentialRoutes.listByOrganization]}
                copy={copy}
                onClose={() => setRemoving(null)}
            />
        </>
    );
};

export default RegistrySection;
