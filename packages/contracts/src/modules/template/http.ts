import type { InputDef, ServiceEnvironment, StackDeployTrigger, TemplateSpec } from './domain';

export interface CreateTemplateInput{
    /**
     * @minLength 1
     * @maxLength 128
     */
    name: string;
    /**
     * @minLength 1
     * @maxLength 96
     * @pattern ^[a-z0-9][a-z0-9-]*$
     */
    slug?: string;
    /** @maxLength 1024 */
    description?: string;
    /** @maxLength 512 */
    icon?: string;
    /** @maxLength 512 */
    website?: string;
    spec: TemplateSpec;
    inputsSchema?: InputDef[];
}

export type TemplateInstallOperation = 'start' | 'stop' | 'restart';

export interface TemplateInstallOperationInput{
    operation: TemplateInstallOperation;
}

export interface InstallTemplateInput{
    /**
     * @type uint
     * @minimum 1
     */
    templateId: number;
    /**
     * @minLength 1
     * @maxLength 128
     */
    name: string;
    inputs?: Record<string, string | number | boolean>;
}

export interface CreateComposeInstallInput{
    name: string;
    compose: string;
}

export interface UpdateComposeInput{
    compose: string;
}

export interface UpdateTemplateInstallEnvironmentInput{
    environment: ServiceEnvironment;
}

export interface InspectStackSourceInput{
    owner: string;
    repo: string;
    branch: string;
    composePath?: string;
}

export interface CreateSourceInstallInput{
    name: string;
    owner: string;
    repo: string;
    branch: string;
    composePath: string;
    deployOn: StackDeployTrigger;
    variables?: Record<string, string>;
}

export interface UpdateStackSourceInput{
    branch: string;
    composePath: string;
    deployOn: StackDeployTrigger;
}

export interface UpdateStackVariablesInput{
    variables: Record<string, string>;
}

export interface UpdateTemplateInstallInput{
    name: string;
}
