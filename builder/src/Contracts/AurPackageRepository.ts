import AurRpcApiPackage from "../Types/AurRpcApiPackage";

export default abstract class AurPackageRepository {
    abstract findByName(packageName: string): AurRpcApiPackage | null;
}
