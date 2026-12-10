import fs from "fs";
import path from "path";
import PackageStagingRepository from "../Contracts/PackageStagingRepository";

export default class PackageStagingRepositoryImpl extends PackageStagingRepository {
    private readonly stagingDir = '/package-staging';

    publishPackage(packagePath: string): void {
        const fileName = path.basename(packagePath);
        fs.copyFileSync(packagePath, `${this.stagingDir}/${fileName}`);
    }
}
