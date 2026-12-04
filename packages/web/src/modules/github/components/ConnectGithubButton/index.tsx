import { Button } from '@heroui/react';
import InlineError from '@/shared/components/InlineError';
import GithubIcon from '@/shared/components/icons/GithubIcon';
import { useMutation } from '@pollium/readable-react/query/useMutation';
import { githubRoutes } from '@quantum/contracts/modules/github/routes';
import { githubCopy as copy } from '@/modules/github/utils/error-messages';

interface ConnectGithubButtonProps{
    label?: string;
}

const ConnectGithubButton = ({ label = 'Connect GitHub' }: ConnectGithubButtonProps) => {
    const start = useMutation(githubRoutes.oauthStart, {
        onSuccess: ({ url }) => { window.location.href = url; }
    });

    return (
        <div className='flex flex-col items-start gap-2'>
            <Button isPending={start.loading} onPress={() => { void start.run().catch(() => undefined); }}>
                <GithubIcon className='size-3.5' />
                {label}
            </Button>

            {start.error !== undefined && <InlineError>{copy(start.error)}</InlineError>}
        </div>
    );
};

export default ConnectGithubButton;
