import { execSync } from 'child_process';
import MakepkgService from '../Contracts/MakepkgService';

export default class MakepkgServiceImpl extends MakepkgService {
    private findPackagesOutputRegex = new RegExp(/^\/[a-z0-9-_\/\.]+\.pkg\.tar\.zst$/gm);

    build(packagePath: string): void {
        execSync(`cd "${packagePath}"; makepkg --clean --force --nodeps`, { stdio: 'inherit' });
    }

    getPkgbuildInfo(pkgbuildPath: string): string {
        return execSync(`cd $(dirname $(readlink -f "${pkgbuildPath}")); makepkg --printsrcinfo`).toString();
    }

    findBuiltPackages(packagePath: string): string[] {
        const consoleOutput = execSync(`cd "${packagePath}"; find "$(pwd)" -name "*.pkg.tar.zst"`);
        const matches = consoleOutput.toString().matchAll(this.findPackagesOutputRegex);

        const packages: string[] = [];

        for (const match of matches) {
            packages.push(match[0]);
        }

        return packages;
    }
}
