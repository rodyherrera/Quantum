import InlineError from '@/shared/components/InlineError';
import type { ReactNode } from 'react';
import type { Form as FormState } from '@pollium/readable-react/forms/useForm';

interface FormProps<T extends object, O>{
    form: FormState<T, O>;
    children: ReactNode;
    className?: string;
}

const Form = <T extends object, O>({ form, children, className }: FormProps<T, O>) => (
    <form noValidate className={className} onSubmit={(event) => form.handleSubmit(event)}>
        <fieldset disabled={form.submitting} className='contents'>
            {children}
        </fieldset>
        {form.submitError ? (
            <InlineError className='text-sm'>{form.submitError}</InlineError>
        ) : null}
    </form>
);

export default Form;
