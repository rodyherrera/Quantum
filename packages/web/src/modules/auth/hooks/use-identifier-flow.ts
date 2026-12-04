import { useEffect, useState } from 'react';
import typia from 'typia';
import { useForm } from '@pollium/readable-react/forms/useForm';
import { call } from '@pollium/readable-react/http/call';
import { session } from '@pollium/readable-react/session/session';
import { authRoutes } from '@quantum/contracts/modules/auth/routes';
import { authCopy, signUpErrorFields } from '@/modules/auth/utils/error-messages';
import type { Form, Validator } from '@pollium/readable-react/forms/useForm';
import type { CheckEmailInput, SignInInput, SignUpInput } from '@quantum/contracts/modules/auth/http';

export type IdentifierStep = 'email' | 'password' | 'signup';

const validators: Record<IdentifierStep, Validator<SignUpInput>> = {
    email: typia.createValidate<CheckEmailInput>(),
    password: typia.createValidate<SignInInput>(),
    signup: typia.createValidate<SignUpInput>()
};

export interface IdentifierFlow{
    step: IdentifierStep;
    form: Form<SignUpInput, void>;
    back: () => void;
}

/* One form for three steps: the email decides whether the next one signs in or signs up. */
export const useIdentifierFlow = (): IdentifierFlow => {
    const [step, setStep] = useState<IdentifierStep>('email');

    const form = useForm<SignUpInput, void>({
        initial: { username: '', fullname: '', email: '', password: '', passwordConfirm: '' },
        validate: validators[step],
        copy: authCopy,
        fieldOf: signUpErrorFields,
        submit: async (values) => {
            if(step === 'email'){
                const { exists } = await call(authRoutes.checkEmail, { query: { email: values.email } });
                setStep(exists ? 'password' : 'signup');
                return;
            }

            const started = step === 'password'
                ? await call(authRoutes.signIn, { body: { email: values.email, password: values.password } })
                : await call(authRoutes.signUp, { body: values });
            session.start(started.token);
        }
    });

    useEffect(() => {
        setStep((current) => (current === 'email' ? current : 'email'));
    }, [form.values.email]);

    return { step, form, back: () => setStep('email') };
};
