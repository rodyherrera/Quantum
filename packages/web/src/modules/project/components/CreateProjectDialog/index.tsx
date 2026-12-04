import typia from 'typia';
import { useForm } from '@pollium/readable-react/forms/useForm';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import SingleFieldDialog from '@/shared/components/SingleFieldDialog';
import { projectRoutes } from '@quantum/contracts/modules/project/routes';
import { projectCopy } from '@/modules/project/utils/error-messages';
import type { CreateProjectInput } from '@quantum/contracts/modules/project/http';

interface CreateProjectDialogProps{
    organizationId: number;
    isOpen: boolean;
    onClose: (isOpen: boolean) => void;
}

const CreateProjectDialog = ({ organizationId, isOpen, onClose }: CreateProjectDialogProps) => {
    const create = useMutation(projectRoutes.create, { path: { orgId: organizationId } });
    const form = useForm({
        initial: { name: '' } as CreateProjectInput,
        validate: typia.createValidate<CreateProjectInput>(),
        copy: projectCopy,
        submit: ({ name }) => create.run({ body: { name: name.trim() } }),
        onDone: () => onClose(false)
    });

    return (
        <SingleFieldDialog
            isOpen={isOpen}
            onOpenChange={(open) => { if(!open && !form.submitting) onClose(false); }}
            title='New project'
            description='Projects group related applications.'
            form={form}
            fieldName='name'
            fieldLabel='Project name'
            fieldPlaceholder='Marketing'
            submitLabel='Create project'
            submitDisabled={!form.isValid}
            onCancel={() => onClose(false)}
        />
    );
};

export default CreateProjectDialog;
