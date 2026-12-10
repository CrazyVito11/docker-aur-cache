import fs from "fs";
import PackageSourceRepository from "../Contracts/PackageSourceRepository";

export default class PackageSourceRepositoryImpl extends PackageSourceRepository {
    private readonly buildDir = '/repository-builder';
    private readonly customPackagesDir = '/custom-packages';

    hasBuildDirectory(packageName: string): boolean {
        return fs.existsSync(`${this.buildDir}/${packageName}`);
    }

    getBuildDirectoryPath(packageName: string): string {
        return `${this.buildDir}/${packageName}`;
    }

    hasCustomPackageOverride(packageName: string): boolean {
        return fs.existsSync(`${this.customPackagesDir}/${packageName}`);
    }

    copyCustomPackageOverrideToBuildDirectory(packageName: string): void {
        fs.cpSync(
            `${this.customPackagesDir}/${packageName}`,
            `${this.buildDir}/${packageName}`,
            { recursive: true }
        );
    }

    getBuiltPackagePaths(): string[] {
        const results: string[] = [];

        const scan = (dir: string) => {
            for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
                const fullPath = `${dir}/${entry.name}`;

                if (entry.isDirectory()) {
                    scan(fullPath);
                } else if (entry.name.endsWith('.pkg.tar.zst')) {
                    results.push(fullPath);
                }
            }
        };

        if (fs.existsSync(this.buildDir)) {
            scan(this.buildDir);
        }

        return results;
    }
}
