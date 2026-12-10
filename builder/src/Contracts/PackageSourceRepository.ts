export default abstract class PackageSourceRepository {
    abstract hasBuildDirectory(packageName: string): boolean;
    abstract getBuildDirectoryPath(packageName: string): string;
    abstract hasCustomPackageOverride(packageName: string): boolean;
    abstract copyCustomPackageOverrideToBuildDirectory(packageName: string): void;
    abstract getBuiltPackagePaths(): string[];
}
