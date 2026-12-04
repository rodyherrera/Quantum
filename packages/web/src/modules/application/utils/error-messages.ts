import { databaseCopy } from '@/modules/database/utils/error-messages';
import { repositoryDetailCopy } from '@/modules/repository/utils/error-messages';
import { templateCopy } from '@/modules/template/utils/error-messages';

export const applicationCopy = repositoryDetailCopy.with(databaseCopy, templateCopy);
