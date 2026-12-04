import { Button } from '@heroui/react';
import { useForm } from '@pollium/readable-react/forms/useForm';
import Form from '@/shared/components/forms/Form';
import Field from '@/shared/components/forms/Field';
import { organizationRoutes } from '@quantum/contracts/modules/organization/routes';
import { tenancyCopy } from '@/modules/organization/utils/error-messages';
import { useTenantStore } from '@/shared/store/tenant';

interface CreateOrganizationFormProps{
    onCreated: () => void;
}

const CreateOrganizationForm = ({ onCreated }: CreateOrganizationFormProps) => {
    const setOrganizationId = useTenantStore((state) => state.setOrganizationId);

    const form = useForm(organizationRoutes.create, {
        initial: { name: '' },
        copy: tenancyCopy,
        onDone: (organization) => {
            setOrganizationId(organization.id);
            onCreated();
        }
    });

    return (
        <Form form={form} className='flex w-full flex-col gap-3.5'>
            <Field form={form} name='name' label='Organization name' placeholder='Acme Inc.' />

            <Button type='submit' fullWidth isPending={form.submitting}>Create organization</Button>
        </Form>
    );
};

export default CreateOrganizationForm;
