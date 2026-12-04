import { TextField, Label, Input, TextArea, FieldError } from '@heroui/react';
import type { ReactNode } from 'react';
import type { FieldBinding, Form } from '@pollium/readable-react/forms/useForm';

interface FieldProps<T extends object, O>{
    form: Form<T, O>;
    name: keyof T & string;
    label?: string;
    ariaLabel?: string;
    type?: string;
    placeholder?: string;
    autoComplete?: string;
    multiline?: boolean;
    /* For commands, paths and other values read character by character. */
    mono?: boolean;
    children?: (binding: FieldBinding<unknown>) => ReactNode;
}

const Field = <T extends object, O>({
    form,
    name,
    label,
    ariaLabel,
    type = 'text',
    placeholder,
    autoComplete,
    multiline,
    mono = false,
    children
}: FieldProps<T, O>) => {
    const binding = form.field(name);

    if(children) return <>{children(binding as FieldBinding<unknown>)}</>;

    const text = binding as unknown as FieldBinding<string>;

    return (
        <TextField
            name={text.name}
            aria-label={label === undefined ? ariaLabel : undefined}
            type={type}
            value={text.value ?? ''}
            onChange={text.onChange}
            onBlur={text.onBlur}
            isInvalid={text.isInvalid}
            isDisabled={form.submitting}
            validationBehavior='aria'
            fullWidth
        >
            {label ? <Label>{label}</Label> : null}
            {multiline
                ? <TextArea rows={3} placeholder={placeholder} />
                : <Input placeholder={placeholder} autoComplete={autoComplete} className={mono ? 'font-mono text-xs' : undefined} />}
            <FieldError>{text.errorMessage}</FieldError>
        </TextField>
    );
};

export default Field;
