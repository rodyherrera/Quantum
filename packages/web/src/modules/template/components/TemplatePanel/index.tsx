import { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { Button, cn, FieldError, Input, Label, TextField } from '@heroui/react';
import { ArrowRight, Code, Globe, KeyRound, Star, X } from 'lucide-react';
import InlineError from '@/shared/components/InlineError';
import StatusText from '@/shared/components/StatusText';
import GithubIcon from '@/shared/components/icons/GithubIcon';
import TemplateLogo from '@/modules/template/components/TemplateLogo';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { templateInstallRoutes, templateRoutes } from '@quantum/contracts/modules/template/routes';
import { compactCount } from '@/modules/template/utils/catalogue-groups';
import { installStatusColor, installStatusLabel } from '@/modules/template/utils/install-status';
import { templateCopy as copy } from '@/modules/template/utils/error-messages';
import type { Template, TemplateInstall } from '@quantum/contracts/modules/template/domain';
import type { TemplateGroup } from '@/modules/template/utils/catalogue-groups';

type InputValue = string | number | boolean;

const inputTypeOf = (type: string): string => {
    if(type === 'number') return 'number';
    if(type === 'secret') return 'password';
    return 'text';
};

const Services = ({ template }: { template: Template }) => (
    <span className='flex flex-wrap gap-1'>
        {Object.keys(template.spec.services).map((service) => (
            <code key={service} className='rounded bg-surface-tertiary px-1.5 py-0.5 font-mono text-[0.6875rem] text-muted'>{service}</code>
        ))}
    </span>
);

interface TemplatePanelProps{
    group: TemplateGroup;
    /* The installs of this app already in the organization. */
    installs: TemplateInstall[];
    onClose: () => void;
    className?: string;
}

/* An app of the catalogue beside the list: what it is, which way it installs, and the install itself. */
const TemplatePanel = ({ group, installs, onClose, className }: TemplatePanelProps) => {
    const navigate = useNavigate();
    const [variantId, setVariantId] = useState(group.variants[0]!.id);
    const template = group.variants.find((variant) => variant.id === variantId) ?? group.variants[0]!;
    const [name, setName] = useState(group.variants[0]!.slug);
    const [inputs, setInputs] = useState<Record<string, InputValue>>({});

    const install = useMutation(templateRoutes.install, { invalidates: [templateInstallRoutes.list] });

    const fields = template.inputsSchema.filter((def) => !def.generate);
    const generated = template.inputsSchema.filter((def) => def.generate);

    const valueOf = (key: string, fallback: InputValue | undefined): string =>
        inputs[key] !== undefined ? String(inputs[key]) : fallback !== undefined ? String(fallback) : '';

    const ready = name.trim() !== '' && fields.every((def) => !def.required || valueOf(def.key, def.default).trim() !== '');

    useEffect(() => {
        const close = (event: KeyboardEvent) => {
            if(event.key === 'Escape' && !install.loading) onClose();
        };
        window.addEventListener('keydown', close);
        return () => window.removeEventListener('keydown', close);
    }, [install.loading, onClose]);

    const pick = (id: number) => {
        setVariantId(id);
        setInputs({});
    };

    const handleInstall = async () => {
        if(!ready) return;

        const created = await install
            .run({ body: { templateId: template.id, name: name.trim(), inputs } })
            .then((result) => result, () => null);

        if(created !== null) navigate(`/installs/${created.id}/overview`);
    };

    return (
        <aside aria-label={group.name} className={cn('flex min-h-0 w-full flex-col bg-surface lg:w-[28rem] lg:shrink-0 lg:border-l lg:border-separator', className)}>
            <div className='flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5'>
                <header className='flex items-start gap-3'>
                    <TemplateLogo group={group} size='lg' />

                    <div className='flex min-w-0 flex-1 flex-col gap-1'>
                        <h2 className='truncate text-[0.9375rem] font-semibold leading-tight'>{group.name}</h2>
                        <div className='flex items-center gap-3 text-xs text-subtle'>
                            {group.stars > 0 && (
                                <span className='flex items-center gap-1 tabular-nums'>
                                    <Star aria-hidden='true' className='size-3' />
                                    {compactCount(group.stars)}
                                    <span className='sr-only'> stars</span>
                                </span>
                            )}
                            {group.website && (
                                <a href={group.website} target='_blank' rel='noreferrer' aria-label='Website' className='hover:text-foreground'>
                                    <Globe aria-hidden='true' className='size-3.5' />
                                </a>
                            )}
                            {group.repository && (
                                <a href={group.repository} target='_blank' rel='noreferrer' aria-label='Source code' className='hover:text-foreground'>
                                    {/github\.com/i.test(group.repository) ? <GithubIcon className='size-3.5' /> : <Code aria-hidden='true' className='size-3.5' />}
                                </a>
                            )}
                            {group.license && <span className='truncate'>{group.license}</span>}
                        </div>
                    </div>

                    <Button isIconOnly size='sm' variant='ghost' aria-label='Close' onPress={onClose}>
                        <X aria-hidden='true' />
                    </Button>
                </header>

                {group.description && <p className='text-muted'>{group.description}</p>}

                {installs.length > 0 && (
                    <ul aria-label='Installed' className='flex flex-col divide-y divide-separator overflow-hidden rounded-lg border border-separator'>
                        {installs.map((entry) => (
                            <li key={entry.id}>
                                <RouterLink to={`/installs/${entry.id}/overview`} className='flex items-center gap-2 px-3 py-2 transition-colors hover:bg-default motion-reduce:transition-none'>
                                    <span className='truncate font-medium'>{entry.name}</span>
                                    <StatusText color={installStatusColor(entry.status)} label={installStatusLabel(entry.status)} className='ml-auto text-xs' />
                                    <ArrowRight aria-hidden='true' className='size-3.5 shrink-0 text-subtle' />
                                </RouterLink>
                            </li>
                        ))}
                    </ul>
                )}

                {group.variants.length > 1 ? (
                    <div role='radiogroup' aria-label='Variant' className='flex flex-col gap-1.5'>
                        {group.variants.map((variant) => {
                            const active = variant.id === template.id;

                            return (
                                <button
                                    key={variant.id}
                                    type='button'
                                    role='radio'
                                    aria-checked={active}
                                    disabled={install.loading}
                                    onClick={() => pick(variant.id)}
                                    className={cn(
                                        'grid grid-cols-[0.875rem_minmax(0,1fr)] items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-accent motion-reduce:transition-none',
                                        active ? 'border-muted bg-default' : 'border-separator hover:bg-default'
                                    )}
                                >
                                    <span aria-hidden='true' className={cn('mt-0.5 grid size-3.5 place-items-center rounded-full border', active ? 'border-foreground' : 'border-border')}>
                                        {active && <span className='size-1.5 rounded-full bg-foreground' />}
                                    </span>
                                    <span className='flex min-w-0 flex-col gap-1.5'>
                                        <span className='font-medium'>{variant.name}</span>
                                        <Services template={variant} />
                                    </span>
                                </button>
                            );
                        })}
                    </div>
                ) : (
                    <Services template={template} />
                )}

                <TextField value={name} onChange={setName} isDisabled={install.loading} isRequired validationBehavior='aria' fullWidth>
                    <Label>Name</Label>
                    <Input autoComplete='off' />
                </TextField>

                {fields.map((def) => (
                    <TextField
                        key={`${template.id}-${def.key}`}
                        type={inputTypeOf(def.type)}
                        value={valueOf(def.key, def.default)}
                        onChange={(value) => setInputs((previous) => ({ ...previous, [def.key]: def.type === 'number' ? Number(value) : value }))}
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

                {generated.length > 0 && (
                    <ul aria-label='Generated' className='flex flex-wrap gap-1.5'>
                        {generated.map((def) => (
                            <li key={def.key} title={def.label} className='inline-flex items-center gap-1 rounded bg-surface-tertiary px-1.5 py-0.5 font-mono text-[0.6875rem] text-muted'>
                                <KeyRound aria-hidden='true' className='size-3' />
                                {def.key}
                            </li>
                        ))}
                    </ul>
                )}

                {install.error !== undefined && <InlineError>{copy(install.error)}</InlineError>}
            </div>

            <footer className='flex shrink-0 justify-end border-t border-separator px-5 py-3'>
                <Button isPending={install.loading} isDisabled={!ready} onPress={() => { void handleInstall(); }}>
                    Install
                </Button>
            </footer>
        </aside>
    );
};

export default TemplatePanel;
