import { execSync } from 'child_process';
import PacmanService from '../Contracts/PacmanService';

export default class PacmanServiceImpl extends PacmanService {
    private validPackageNameRegex = new RegExp(/^[a-z0-9\-_.+]+$/);
    private packageNotFoundRegex = new RegExp(/^error\: package \'.+\' was not found/);
    private pacmanProvideSearchRegex = new RegExp(/^[a-z]+\/([0-9a-z\-\_.+]+) .+$/m);

    isPackageAvailableInRepos(packageName: string): boolean {
        if (!this.validPackageNameRegex.test(packageName)) {
            console.warn(`[builder] System package "${packageName}" has an invalid name`);
            return false;
        }

        try {
            execSync(`pacman -Si ${packageName}`);
            return true;
        } catch (error: any) {
            const errorStatus = error.status;
            const errorOutput = error?.stderr?.toString();

            // Check if the error is it telling us the package doesn't exist
            if (errorStatus === 1 && this.packageNotFoundRegex.test(errorOutput)) {
                console.warn(`[builder] System package ${packageName} doesn't exist`);
                return false;
            }

            throw error;
        }
    }

    isPackageInstalled(packageName: string): boolean {
        if (!this.validPackageNameRegex.test(packageName)) {
            console.warn(`[builder] Package "${packageName}" has an invalid name`);
            return false;
        }

        try {
            execSync(`pacman -Qi ${packageName} > /dev/null`);
            return true;
        } catch {
            // We expect the command to fail in case it isn't installed
            return false;
        }
    }

    installFromRepos(packageName: string): Promise<void> {
        return new Promise((resolve, reject) => {
            try {
                execSync(`sudo pacman -S --noconfirm "${packageName}"`);
            } catch (e) {
                console.log(e);
                reject(e);
                return;
            }

            resolve();
        });
    }

    installFromFile(packagePath: string): Promise<void> {
        return new Promise((resolve, reject) => {
            try {
                execSync(`sudo pacman -U --noconfirm "${packagePath}"`);
            } catch (e) {
                reject(e);
                return;
            }

            resolve();
        });
    }

    findProviderByFileName(fileName: string): string | null {
        try {
            const consoleOutput = execSync(`sudo pacman -Fy "${fileName}"`);
            const foundPackage = consoleOutput.toString().match(this.pacmanProvideSearchRegex);

            if (!foundPackage) {
                return null;
            }

            return foundPackage[1];
        } catch {
            console.error(`[builder] Unable to search for the binary file "${fileName}"`);
            return null;
        }
    }
}
