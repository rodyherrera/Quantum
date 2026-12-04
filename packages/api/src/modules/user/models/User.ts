import { Hidden } from '@pollium/readable/database/models';
import { Entity, Column } from 'typeorm';
import BaseModel from '@/shared/models/BaseModel';
import { UserRole } from '@quantum/contracts/modules/user/domain';

@Entity()
export default class User extends BaseModel{
    @Column({ type: 'varchar', unique: true })
    username!: string;

    @Column('varchar')
    fullname!: string;

    @Column({ type: 'varchar', unique: true })
    email!: string;

    @Column({ type: 'simple-enum', enum: UserRole, default: UserRole.User })
    role!: UserRole;

    @Column('varchar')
    @Hidden()
    passwordHash!: string;

    @Column({ type: 'timestamp', nullable: true })
    @Hidden()
    passwordChangedAt!: Date | null;

    @Column({ type: 'int', nullable: true })
    defaultOrganizationId!: number | null;
}
