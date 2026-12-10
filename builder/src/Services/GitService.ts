import { execSync } from 'child_process';
import GitService from '../Contracts/GitService';

export default class GitServiceImpl extends GitService {
    clone(repoUrl: string, targetDirectory: string): void {
        execSync(`git clone "${repoUrl}" "${targetDirectory}"`);
    }
}
