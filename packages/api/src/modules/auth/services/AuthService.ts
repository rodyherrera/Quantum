import { AuthErrors } from '@quantum/contracts/modules/auth/errors';
import { UserErrors } from '@quantum/contracts/modules/user/errors';
import { eventBus } from '@pollium/readable/events/EventBus';
import { ValidationError } from '@pollium/readable/app/errors';
import User from '@/modules/user/models/User';
import { config } from '@/shared/config';
import { isUniqueViolation } from '@pollium/readable/database/queries';
import JWTService from './JWTService';
import PasswordService from './PasswordService';
import type { EmailAvailability, Session } from '@quantum/contracts/modules/auth/domain';
import type { SignInInput, SignUpInput, UpdatePasswordInput } from '@quantum/contracts/modules/auth/http';

export default class AuthService{
    #jwt = new JWTService();
    #password = new PasswordService();

    async checkEmail(email: string | undefined): Promise<EmailAvailability>{
        if(!email) throw new ValidationError({ email: 'Required' });

        const user = await User.findOneBy({ email: email.toLowerCase() });
        return { exists: user !== null };
    }

    async signIn(input: SignInInput, clientIp: string): Promise<Session>{
        const user = await User.findOneBy({ email: input.email.toLowerCase() });
        if(!user || !(await this.#password.verify(input.password, user.passwordHash))){
            throw AuthErrors.EmailOrPasswordIncorrect();
        }

        eventBus.emit('notification.send', {
            to: user.email,
            subject: 'Someone is logged into your account.',
            html: `<p>A sign-in from "${clientIp}" was detected. If this was not you, change your password.</p>`
        });

        return this.#session(user);
    }

    async signUp(input: SignUpInput): Promise<Session>{
        if(config.registrationDisabled) throw AuthErrors.Disabled();
        if(input.password !== input.passwordConfirm) throw AuthErrors.PasswordConfirmMismatch();
        // Asked before the password is hashed, which is the slow part; the insert still answers a race.
        const [emailTaken, usernameTaken] = await Promise.all([
            User.existsBy({ email: input.email.toLowerCase() }),
            User.existsBy({ username: this.#normalizeUsername(input.username) })
        ]);
        if(emailTaken) throw UserErrors.EmailAlreadyRegistered();
        if(usernameTaken) throw UserErrors.UsernameAlreadyTaken();

        const user = await this.#insertUser(input);

        eventBus.emit('user.created', {
            userId: user.id,
            username: user.username,
            email: user.email
        });

        eventBus.emit('notification.send', {
            to: user.email,
            subject: `Hello @${user.username}!`,
            html: '<p>Your account has been created successfully.</p>'
        });

        return this.#session(user);
    }

    async getMe(userId: number): Promise<User>{
        const user = await User.findOneBy({ id: userId });
        if(!user) throw AuthErrors.UserNotFound();
        return user;
    }

    async updatePassword(userId: number, input: UpdatePasswordInput): Promise<Session>{
        const user = await this.getMe(userId);

        if(!(await this.#password.verify(input.passwordCurrent, user.passwordHash))){
            throw AuthErrors.PasswordCurrentIncorrect();
        }
        if(input.password !== input.passwordConfirm) throw AuthErrors.PasswordConfirmMismatch();
        if(await this.#password.verify(input.password, user.passwordHash)){
            throw AuthErrors.PasswordsAreSame();
        }

        user.passwordHash = await this.#password.hash(input.password);
        user.passwordChangedAt = new Date();
        await user.save();

        eventBus.emit('notification.send', {
            to: user.email,
            subject: 'Password updated successfully.',
            html: '<p>Your password has been changed. You may need to sign in again on other devices.</p>'
        });

        return this.#session(user);
    }

    #session(user: User): Session{
        return {
            token: this.#jwt.sign(user.id),
            user
        };
    }

    #normalizeUsername(username: string): string{
        return username.replace(/\s/g, '').toLowerCase();
    }

    async #insertUser(input: SignUpInput): Promise<User>{
        try{
            return await User.create({
                username: this.#normalizeUsername(input.username),
                fullname: input.fullname,
                email: input.email.toLowerCase(),
                passwordHash: await this.#password.hash(input.password)
            }).save();
        }catch(error){
            throw this.#duplicateUserError(error);
        }
    }

    #duplicateUserError(error: unknown): unknown{
        if(!isUniqueViolation(error)) return error;

        const driver = error.driverError as { message?: string; detail?: string };
        const detail = [driver.message, driver.detail, error.message].join(' ');
        return detail.includes('username') ? UserErrors.UsernameAlreadyTaken() : UserErrors.EmailAlreadyRegistered();
    }
}
