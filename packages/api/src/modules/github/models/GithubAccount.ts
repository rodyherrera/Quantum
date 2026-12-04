import { Hidden } from '@pollium/readable/database/models';
import { Column, Entity } from 'typeorm';
import BaseModel from '@/shared/models/BaseModel';

@Entity()
export default class GithubAccount extends BaseModel{
    @Column({ type: 'int', unique: true })
    userId!: number;

    @Column('varchar')
    githubId!: string;

    @Column('varchar')
    @Hidden()
    accessToken!: string;

    @Column('varchar')
    username!: string;

    @Column({ type: 'varchar', nullable: true })
    avatarUrl!: string | null;
}
