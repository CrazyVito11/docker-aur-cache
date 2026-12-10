import fs from "fs";
import AurPackageRepository from "../Contracts/AurPackageRepository";
import AurRpcApiPackage from "../Types/AurRpcApiPackage";

export default class AurPackageRepositoryImpl extends AurPackageRepository {
    private readonly listPath = '/aur-package-list/packages-meta-ext-v1.json';

    findByName(packageName: string): AurRpcApiPackage | null {
        const jsonRaw = fs.readFileSync(this.listPath, 'utf8');
        const jsonParsed: Array<AurRpcApiPackage> = JSON.parse(jsonRaw);

        return jsonParsed.find((packageItem) => packageItem.Name === packageName) ?? null;
    }
}
