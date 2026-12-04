export interface CreateProjectInput{
    /**
     * @maxLength 64
     */
    name: string;
}

export interface UpdateProjectInput{
    /**
     * @maxLength 64
     */
    name?: string;
}
