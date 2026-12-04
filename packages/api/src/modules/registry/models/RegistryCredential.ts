import { Hidden } from '@pollium/readable/database/models';
import { Entity, Column, Index } from 'typeorm';
import BaseModel from '@/shared/models/BaseModel';

@Entity()
@Index(['organizationId', 'registry'], { unique: true })
export default class RegistryCredential extends BaseModel{
    @Column('int')
    organizationId!: number;

    @Column('varchar')
    registry!: string;

    @Column('varchar')
    username!: string;

    @Hidden()
    @Column('varchar')
    secretEnc!: string;
}
