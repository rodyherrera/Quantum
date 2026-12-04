import { useNavigate } from 'react-router-dom';
import CenterState from '@/shared/components/CenterState';
import CreateOrganizationForm from '@/modules/organization/components/CreateOrganizationForm';

const Onboarding = () => {
    const navigate = useNavigate();

    return (
        <CenterState className='h-full p-6'>
            <section className='flex w-full max-w-sm flex-col gap-5'>
                <header className='flex flex-col items-center gap-1.5 text-center'>
                    <h2 className='text-xl font-semibold tracking-[-0.015em] text-foreground'>Create an organization</h2>
                    <p className='text-muted'>Organizations hold your applications, projects and teammates. Create one to get started.</p>
                </header>

                <div className='rounded-lg border border-separator bg-surface p-4'>
                    <CreateOrganizationForm onCreated={() => navigate('/applications', { replace: true })} />
                </div>
            </section>
        </CenterState>
    );
};

export default Onboarding;
