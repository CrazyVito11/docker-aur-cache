export default abstract class PackageApiRepository {
    abstract findProviderByFileName(binaryName: string): Promise<string | null>;
}
