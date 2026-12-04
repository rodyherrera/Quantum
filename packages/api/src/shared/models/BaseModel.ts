import { BaseEntity, PrimaryGeneratedColumn, CreateDateColumn, UpdateDateColumn } from 'typeorm';
import { getHiddenFields } from '@pollium/readable/database/models';

/*
 * Readable's own BaseModel keys rows by a UUIDv7. Quantum's tables were keyed by integers long before,
 * and synchronize would drop and add the column again, so its models keep this one.
 */
export default abstract class BaseModel extends BaseEntity{
    @PrimaryGeneratedColumn()
    id!: number;

    @CreateDateColumn()
    createdAt!: Date;

    @UpdateDateColumn()
    updatedAt!: Date;

    toJSON(): Record<string, unknown>{
        const hidden = getHiddenFields(this.constructor);
        return Object.fromEntries(Object.entries(this).filter(([key]) => !hidden.has(key)));
    }
}
