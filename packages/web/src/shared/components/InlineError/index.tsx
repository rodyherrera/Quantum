import { cn } from '@heroui/react';

interface InlineErrorProps{
    children: string | null;
    className?: string;
}

/* Nothing shows for no message, so the copy of an error that is not there can go straight in. */
const InlineError = ({ children, className }: InlineErrorProps) => children === null ? null : (
    <p role='alert' className={cn('text-danger', className)}>
        {children}
    </p>
);

export default InlineError;
