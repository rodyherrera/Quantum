import type { Authenticate } from '@pollium/readable/auth/authentication';
import JWTService from './JWTService';
import User from '@/modules/user/models/User';

/*
 * Signs a caller in from Quantum's own token. A token issued before the user's last password change no
 * longer counts, so changing it signs every other session out. Null is `401 Auth::InvalidToken`.
 */
export const authenticate: Authenticate = async (token) => {
    let payload;
    try{
        payload = new JWTService().verify(token);
    }catch{
        return null;
    }

    const user = await User.findOneBy({ id: Number(payload.sub) });
    if(!user) return null;
    if(user.passwordChangedAt && payload.iatMs < user.passwordChangedAt.getTime()) return null;

    return { userId: String(user.id), user };
};
