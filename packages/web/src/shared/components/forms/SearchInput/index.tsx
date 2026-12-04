import { Input, Label, TextField } from '@heroui/react';
import { Search } from 'lucide-react';

interface SearchInputProps{
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
}

/* A text field with a magnifier in front, for narrowing what a page shows. */
const SearchInput = ({ label, value, onChange, placeholder, className }: SearchInputProps) => (
    <TextField value={value} onChange={onChange} validationBehavior='aria' className={`relative ${className ?? ''}`}>
        <Label className='sr-only'>{label}</Label>
        <Search aria-hidden='true' className='pointer-events-none absolute left-2.5 top-1/2 z-[1] size-3.5 -translate-y-1/2 text-subtle' />
        <Input type='search' placeholder={placeholder} autoComplete='off' className='h-7 w-full pl-8' />
    </TextField>
);

export default SearchInput;
