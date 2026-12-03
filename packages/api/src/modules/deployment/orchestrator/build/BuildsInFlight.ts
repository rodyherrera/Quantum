/*
 * The classic builder keeps each step of a build as an untagged image until the build tags its result,
 * and a prune of dangling images can delete one from under a build that is still running. Builds run
 * side by side now, so every build is counted here and the sweep prunes only when none is running.
 */
export default class BuildsInFlight{
    static #running = 0;

    static async during<T>(build: () => Promise<T>): Promise<T>{
        BuildsInFlight.#running += 1;
        try{
            return await build();
        }finally{
            BuildsInFlight.#running -= 1;
        }
    }

    static idle(): boolean{
        return BuildsInFlight.#running === 0;
    }
}
