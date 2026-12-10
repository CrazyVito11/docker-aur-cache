export default abstract class PacmanService {
    abstract isPackageAvailableInRepos(packageName: string): boolean;
    abstract isPackageInstalled(packageName: string): boolean;
    abstract installFromRepos(packageName: string): Promise<void>;
    abstract installFromFile(packagePath: string): Promise<void>;
    abstract findProviderByFileName(fileName: string): string | null;
}
