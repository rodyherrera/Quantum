import { gunzipSync } from 'node:zlib';

const BLOCK = 512;

const field = (header: Buffer, start: number, length: number): string =>
    header.subarray(start, start + length).toString('utf8').replace(/\0[\s\S]*$/, '');

/* The path a pax header gives the entry after it, when the name does not fit the 100 bytes of the header. */
const paxPath = (body: Buffer): string | undefined => {
    for(const record of body.toString('utf8').split('\n')){
        const match = /^\d+ path=(.*)$/.exec(record);
        if(match) return match[1];
    }
    return undefined;
};

/*
 * The files of a .tar.gz, as GitHub serves a repository: every path loses its first segment (the
 * `owner-repo-sha/` folder), and only the files `keep` asks for are read into memory.
 */
export const readTarball = (archive: Buffer, keep: (path: string) => boolean): Map<string, Buffer> => {
    const tar = gunzipSync(archive);
    const files = new Map<string, Buffer>();
    let offset = 0;
    let longName: string | undefined;

    while(offset + BLOCK <= tar.length){
        const header = tar.subarray(offset, offset + BLOCK);
        if(header.every((byte) => byte === 0)) break;

        const size = Number.parseInt(field(header, 124, 12).trim() || '0', 8);
        const type = field(header, 156, 1);
        const prefix = field(header, 345, 155);
        const name = longName ?? (prefix === '' ? field(header, 0, 100) : `${prefix}/${field(header, 0, 100)}`);
        const body = tar.subarray(offset + BLOCK, offset + BLOCK + size);
        offset += BLOCK + Math.ceil(size / BLOCK) * BLOCK;

        if(type === 'x'){
            longName = paxPath(body);
            continue;
        }
        if(type === 'L'){
            longName = body.toString('utf8').replace(/\0[\s\S]*$/, '');
            continue;
        }
        longName = undefined;
        if(type !== '0' && type !== '') continue;

        const path = name.split('/').slice(1).join('/');
        if(keep(path)) files.set(path, Buffer.from(body));
    }

    return files;
};

/* A GitHub repository's branch as one download. */
export const fetchRepository = async (repository: string, branch: string): Promise<Buffer> => {
    const response = await fetch(`https://codeload.github.com/${repository}/tar.gz/refs/heads/${branch}`);
    if(!response.ok) throw new Error(`${repository}@${branch} answered ${response.status}`);
    return Buffer.from(await response.arrayBuffer());
};
