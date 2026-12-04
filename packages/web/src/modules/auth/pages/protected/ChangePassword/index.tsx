import { Button } from '@heroui/react';
import { useForm } from '@pollium/readable-react/forms/useForm';
import { session } from '@pollium/readable-react/session/session';
import PageBar from '@/shared/components/layout/PageBar';
import PageBody from '@/shared/components/layout/PageBody';
import PageIntro from '@/shared/components/layout/PageIntro';
import SettingsSection, { SettingsBlock } from '@/shared/components/SettingsSection';
import Form from '@/shared/components/forms/Form';
import Field from '@/shared/components/forms/Field';
import { useSavedFlash } from '@/shared/hooks/forms/use-saved-flash';
import { authRoutes } from '@quantum/contracts/modules/auth/routes';
import { authCopy } from '@/modules/auth/utils/error-messages';
import { SETTINGS_TRAIL } from '@/modules/organization/utils/settings-trail';

const ChangePassword = () => {
    const [saved, flashSaved] = useSavedFlash();

    const form = useForm(authRoutes.updatePassword, {
        initial: { passwordCurrent: '', password: '', passwordConfirm: '' },
        copy: authCopy,
        fieldOf: { 'Auth::PasswordConfirmMismatch': 'passwordConfirm' },
        onDone: ({ token }) => {
            // A new password cuts every older session, this one too: it goes on with the token just issued.
            session.start(token);
            form.reset();
            flashSaved();
        }
    });

    return (
        <>
            <PageBar title='Password' trail={SETTINGS_TRAIL} />

            <PageBody variant='narrow'>
                <div className='flex flex-col gap-8'>
                    <PageIntro title='Password' description='Pick a new password. You need the current one to do it.' />

                    <SettingsSection title='Change password'>
                        <SettingsBlock>
                            <Form form={form} className='flex flex-col gap-3.5'>
                                <Field
                                    form={form}
                                    name='passwordCurrent'
                                    label='Current password'
                                    type='password'
                                    autoComplete='current-password'
                                />

                                <Field
                                    form={form}
                                    name='password'
                                    label='New password'
                                    type='password'
                                    autoComplete='new-password'
                                />

                                <Field
                                    form={form}
                                    name='passwordConfirm'
                                    label='Confirm new password'
                                    type='password'
                                    autoComplete='new-password'
                                />

                                <div className='flex items-center justify-end gap-3'>
                                    {saved && (
                                        <span className='text-xs text-success'>Password updated.</span>
                                    )}
                                    <Button type='submit' isPending={form.submitting} isDisabled={!form.isValid}>
                                        Update password
                                    </Button>
                                </div>
                            </Form>
                        </SettingsBlock>
                    </SettingsSection>
                </div>
            </PageBody>
        </>
    );
};

export default ChangePassword;
