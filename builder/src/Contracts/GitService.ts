export default abstract class GitService {
    abstract clone(repoUrl: string, targetDirectory: string): void;
}
