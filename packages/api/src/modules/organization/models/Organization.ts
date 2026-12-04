import { Entity, Column } from 'typeorm';
import BaseModel from '@/shared/models/BaseModel';

@Entity()
export default class Organization extends BaseModel{
    @Column('varchar')
    name!: string;

    @Column({ type: 'varchar', unique: true })
    slug!: string;

    @Column('int')
    ownerId!: number;

    @Column({ type: 'boolean', default: false })
    isPersonal!: boolean;
}
