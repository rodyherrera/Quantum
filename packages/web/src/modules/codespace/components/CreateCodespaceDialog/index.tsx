import typia from 'typia';
import { useForm } from '@pollium/readable-react/forms/useForm';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import SingleFieldDialog from '@/shared/components/SingleFieldDialog';
import { codespaceRoutes } from '@quantum/contracts/modules/codespace/routes';
import { codespaceCopy } from '@/modules/codespace/utils/error-messages';
import type { CreateCodespaceInput } from '@quantum/contracts/modules/codespace/http';

interface CreateCodespaceDialogProps{
    projectId: number;
    isOpen: boolean;
    onClose: (isOpen: boolean) => void;
}

const CreateCodespaceDialog = ({ projectId, isOpen, onClose }: CreateCodespaceDialogProps) => {
    const create = useMutation(codespaceRoutes.create, { path: { projectId } });
    const form = useForm({
        initial: { name: '' } as CreateCodespaceInput,
        validate: typia.createValidate<CreateCodespaceInput>(),
        copy: codespaceCopy,
        submit: ({ name }) => create.run({ body: { name: name.trim() } }),
        onDone: () => onClose(false)
    });

    return (
        <SingleFieldDialog
            isOpen={isOpen}
            onOpenChange={(open) => { if(!open && !form.submitting) onClose(false); }}
            title='New codespace'
            form={form}
            fieldName='name'
            fieldLabel='Name'
            fieldPlaceholder='my-codespace'
            submitLabel='Create codespace'
            submitDisabled={!form.isValid}
            onCancel={() => onClose(false)}
        />
    );
};

export default CreateCodespaceDialog;
