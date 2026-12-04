import type User from '@/modules/user/models/User';

declare module '@pollium/readable/auth/sessions'{
    interface Principal{
        /* The signed-in user, loaded once when the token is checked, so no guard loads it again. */
        user: User;
    }
}
