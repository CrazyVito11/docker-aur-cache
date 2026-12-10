export default abstract class MakepkgService {
    abstract build(packagePath: string): void;
    abstract getPkgbuildInfo(pkgbuildPath: string): string;
    abstract findBuiltPackages(packagePath: string): string[];
}
