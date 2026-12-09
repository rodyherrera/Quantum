import { useState } from 'react';
import { FieldsSkeleton } from '@/shared/components/skeletons';
import { Button, Chip, Label } from '@heroui/react';
import { Trash2 } from 'lucide-react';
import { useForm } from '@pollium/readable-react/forms/useForm';
import { useQuery } from '@pollium/readable-react/query/useQuery';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { setData } from '@pollium/readable-react/query/data';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import PageIntro from '@/shared/components/layout/PageIntro';
import Segmented from '@/shared/components/layout/Segmented';
import SettingsSection from '@/shared/components/SettingsSection';
import ListPageShell from '@/shared/components/ListPageShell';
import InlineError from '@/shared/components/InlineError';
import DeleteConfirmDialog from '@/shared/components/DeleteConfirmDialog';
import SingleFieldDialog from '@/shared/components/SingleFieldDialog';
import Field from '@/shared/components/forms/Field';
import EntitySelect from '@/shared/components/EntitySelect';
import { useCurrentUser } from '@/modules/auth/hooks/use-current-user';
import { organizationRoutes } from '@quantum/contracts/modules/organization/routes';
import { useCurrentOrganizationId } from '@/modules/organization/hooks/use-current-organization-id';
import { tenancyCopy as copy } from '@/modules/organization/utils/error-messages';
import { SETTINGS_TRAIL } from '@/modules/organization/utils/settings-trail';
import { formatDate, formatDay } from '@/shared/utils/format-date';
import { OrganizationRole } from '@quantum/contracts/modules/organization/domain';
import type { Member } from '@quantum/contracts/modules/organization/domain';

const ROLES: OrganizationRole[] = [
    OrganizationRole.Owner,
    OrganizationRole.Admin,
    OrganizationRole.Member,
    OrganizationRole.Viewer
];

const ROLE_LABELS: Record<OrganizationRole, string> = {
    [OrganizationRole.Owner]: 'Owner',
    [OrganizationRole.Admin]: 'Admin',
    [OrganizationRole.Member]: 'Member',
    [OrganizationRole.Viewer]: 'Viewer'
};

interface InviteMemberDialogProps{
    organizationId: number;
    onClose: () => void;
}

const InviteMemberDialog = ({ organizationId, onClose }: InviteMemberDialogProps) => {
    const form = useForm(organizationRoutes.invite, {
        initial: { email: '', role: OrganizationRole.Member },
        path: { orgId: organizationId },
        copy,
        onDone: onClose
    });

    return (
        <SingleFieldDialog
            isOpen
            onOpenChange={(isOpen) => { if(!isOpen && !form.submitting) onClose(); }}
            title='Invite member'
            form={form}
            fieldName='email'
            fieldLabel='Email'
            fieldType='email'
            fieldPlaceholder='teammate@quantum.dev'
            extra={(
                <Field form={form} name='role'>
                    {(binding) => (
                        <div className='flex flex-col items-start gap-1.5'>
                            <Label>Role</Label>
                            <Segmented
                                label='Role'
                                options={ROLES.map((role) => ({ value: role, label: ROLE_LABELS[role] }))}
                                value={binding.value as OrganizationRole}
                                onChange={(role) => binding.onChange(role)}
                                isDisabled={form.submitting}
                            />
                        </div>
                    )}
                </Field>
            )}
            submitLabel='Add member'
            onCancel={onClose}
        />
    );
};

interface MemberRowProps{
    member: Member;
    isYou: boolean;
    isBusy: boolean;
    onRoleChange: (role: OrganizationRole) => void;
    onRemove: () => void;
}

const MemberRow = ({ member, isYou, isBusy, onRoleChange, onRemove }: MemberRowProps) => {
    const isOwner = member.role === OrganizationRole.Owner;
    const name = member.fullname === '' ? member.username : member.fullname;

    return (
        <div className='flex min-h-14 flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2.5'>
            <div className='flex min-w-0 flex-1 basis-56 flex-col'>
                <span className='truncate font-medium text-foreground'>
                    {name}
                    {isYou && <span className='font-normal text-subtle'> (you)</span>}
                </span>
                <span className='truncate text-xs text-subtle'>{member.email}</span>
            </div>

            <div className='flex shrink-0 items-center gap-3'>
                <time dateTime={member.createdAt} title={formatDate(member.createdAt)} className='hidden text-xs text-subtle sm:block'>
                    Joined {formatDay(member.createdAt)}
                </time>

                {isOwner ? <Chip size='sm'>{ROLE_LABELS[member.role]}</Chip> : (
                    <div className='w-28'>
                        <EntitySelect
                            items={ROLES}
                            getKey={(role) => role}
                            getLabel={(role) => ROLE_LABELS[role]}
                            ariaLabel={`Role of ${member.username}`}
                            value={member.role}
                            onChange={(key) => onRoleChange(key as OrganizationRole)}
                            isDisabled={isBusy}
                        />
                    </div>
                )}

                <Button
                    isIconOnly
                    size='sm'
                    variant='ghost'
                    isDisabled={isOwner}
                    aria-label={`Remove ${member.username}`}
                    onPress={onRemove}
                >
                    <Trash2 aria-hidden='true' />
                </Button>
            </div>
        </div>
    );
};

interface RemoveMemberDialogProps{
    organizationId: number;
    member: Member | null;
    onClose: () => void;
}

const RemoveMemberDialog = ({ organizationId, member, onClose }: RemoveMemberDialogProps) => (
    <DeleteConfirmDialog
        isOpen={member !== null}
        title='Remove member'
        description={member === null
            ? ''
            : `This removes ${member.username} from the organization. They will lose access to its applications.`}
        confirmLabel='Remove'
        endpoint={organizationRoutes.removeMember}
        entityId={member?.id ?? null}
        path={{ orgId: organizationId }}
        copy={copy}
        optimistic={() => setData(organizationRoutes.members, { path: { orgId: organizationId } },
            (list) => list?.filter((item) => item.id !== member?.id))}
        onClose={onClose}
    />
);

interface MembersProps{
    organizationId: number;
    members: Member[];
}

const Members = ({ organizationId, members }: MembersProps) => {
    const user = useCurrentUser();
    const updateRole = useMutation(organizationRoutes.updateMember, { path: { orgId: organizationId } });
    const [removeTarget, setRemoveTarget] = useState<Member | null>(null);

    const changeRole = (member: Member, role: OrganizationRole) => {
        void updateRole.run({ path: { id: member.id }, body: { role } }).catch(() => undefined);
    };

    return (
        <div className='flex flex-col gap-3'>
            <SettingsSection title='Members'>
                {members.map((member) => (
                    <MemberRow
                        key={member.id}
                        member={member}
                        isYou={member.userId === user?.id}
                        isBusy={updateRole.loading}
                        onRoleChange={(role) => changeRole(member, role)}
                        onRemove={() => setRemoveTarget(member)}
                    />
                ))}
            </SettingsSection>

            {updateRole.error !== undefined && <InlineError>{copy(updateRole.error)}</InlineError>}

            <RemoveMemberDialog
                organizationId={organizationId}
                member={removeTarget}
                onClose={() => setRemoveTarget(null)}
            />
        </div>
    );
};

const Team = () => {
    const organizationId = useCurrentOrganizationId();
    const members = useQuery(organizationRoutes.members, organizationId !== null && { path: { orgId: organizationId } });
    const [inviteOpen, setInviteOpen] = useState(false);

    const items = members.data ?? [];
    const loaded = organizationId !== null && members.data !== null;
    const inviteButton = (
        <Button size='sm' onPress={() => setInviteOpen(true)}>
            Invite member
        </Button>
    );

    return (
        <>
            <PageBar title='Team' trail={SETTINGS_TRAIL} actions={loaded ? inviteButton : undefined} />

            <PageBody variant='narrow'>
                <div className='flex flex-col gap-8'>
                    <PageIntro title='Team' description='Manage who can access this organization.' />

                    <ListPageShell
                        bare
                        loading={organizationId === null || (members.loading && members.data === null)}
                        skeleton={<FieldsSkeleton rows={3} />}
                        error={organizationId === null ? undefined : members.error}
                        errorTitle='Could not load team members'
                        getErrorDescription={copy}
                        onRetry={members.reload}
                        isEmpty={items.length === 0}
                        empty={{
                            title: 'No members yet',
                            description: 'Invite an existing Quantum user to collaborate in this organization.',
                            action: inviteButton
                        }}
                    >
                        {organizationId !== null && (
                            <Members
                                organizationId={organizationId}
                                members={items}
                            />
                        )}
                    </ListPageShell>
                </div>
            </PageBody>

            {inviteOpen && organizationId !== null && (
                <InviteMemberDialog
                    organizationId={organizationId}
                    onClose={() => setInviteOpen(false)}
                />
            )}
        </>
    );
};

export default Team;
