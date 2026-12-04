import typia from 'typia';
import { useForm } from '@pollium/readable-react/forms/useForm';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import SingleFieldDialog from '@/shared/components/SingleFieldDialog';
import { projectRoutes } from '@quantum/contracts/modules/project/routes';
import { projectCopy } from '@/modules/project/utils/error-messages';
import type { Project } from '@quantum/contracts/modules/project/domain';
import type { UpdateProjectInput } from '@quantum/contracts/modules/project/http';

interface RenameProjectDialogProps{
    project: Project | null;
    onClose: () => void;
}

const RenameProjectDialog = ({ project, onClose }: RenameProjectDialogProps) => {
    const rename = useMutation(projectRoutes.update, { invalidates: [projectRoutes.listByOrganization] });
    const form = useForm({
        initial: { name: project?.name ?? '' } as UpdateProjectInput,
        validate: typia.createValidate<UpdateProjectInput>(),
        copy: projectCopy,
        submit: async ({ name }) => {
            if(project !== null) await rename.run({ path: { id: project.id }, body: { name: name?.trim() } });
        },
        onDone: onClose
    });

    const name = form.values.name ?? '';

    return (
        <SingleFieldDialog
            isOpen={project !== null}
            onOpenChange={(isOpen) => { if(!isOpen && !form.submitting) onClose(); }}
            title='Rename project'
            form={form}
            fieldName='name'
            fieldLabel='Project name'
            submitLabel='Save'
            submitDisabled={name.trim() === ''}
            onCancel={onClose}
        />
    );
};

export default RenameProjectDialog;
