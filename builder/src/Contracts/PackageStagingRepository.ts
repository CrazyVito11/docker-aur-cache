export default abstract class PackageStagingRepository {
    abstract publishPackage(packagePath: string): void;
}
