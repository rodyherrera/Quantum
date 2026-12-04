import { isUniqueViolation } from '@pollium/readable/database/queries';

/* Answers a unique violation with the module's own conflict, so the web can say which field is taken. */
export const saveOrConflict = async <T>(promise: Promise<T>, conflict: () => Error): Promise<T> => {
    try{
        return await promise;
    }catch(error){
        if(isUniqueViolation(error)) throw conflict();
        throw error;
    }
};
