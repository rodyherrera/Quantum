import EmptyState from '@/shared/components/EmptyState';
import ConnectGithubButton from '@/modules/github/components/ConnectGithubButton';

interface ConnectGithubPromptProps{
    description: string;
    compact?: boolean;
}

/* What a page that needs GitHub shows until the account is connected. */
const ConnectGithubPrompt = ({ description, compact }: ConnectGithubPromptProps) => (
    <EmptyState title='Connect GitHub' description={description} compact={compact}>
        <ConnectGithubButton />
    </EmptyState>
);

export default ConnectGithubPrompt;
