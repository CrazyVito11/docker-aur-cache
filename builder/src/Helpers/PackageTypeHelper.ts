import { container } from '../Container';
import PacmanService from '../Contracts/PacmanService';
import PackageApiRepository from '../Contracts/PackageApiRepository';
import PackageSourceRepository from '../Contracts/PackageSourceRepository';
import PackageType from "../Types/PackageType";
import PackageHelper from "./PackageHelper";

export default class PackageTypeHelper {
    public getPackageTypeByName(packageName: string): Promise<PackageType | null> {
        return new Promise(async (resolve) => {

            const customPackageResult = await this.checkCustomPackage(packageName);
            if (customPackageResult) {
                resolve(customPackageResult);
                return;
            }

            const systemResult = await this.checkSystemPackageViaPacman(packageName);
            if (systemResult) {
                resolve(systemResult);
                return;
            }

            const aurResult = await this.checkAURPackage(packageName);
            if (aurResult) {
                if (aurResult.packageToInstall !== packageName) {
                    console.warn(`[builder] Package "${packageName}" has a different package base according to the AUR, building "${aurResult.packageToInstall}" instead`);
                }

                resolve(aurResult);
                return;
            }

            const providesResultPacman = await this.checkPackageProvidesViaPacman(packageName);
            if (providesResultPacman) {
                if (providesResultPacman.packageToInstall !== packageName) {
                    console.warn(`[builder] Package "${packageName}" is provided by another package according to Pacman, determined "${providesResultPacman.packageToInstall}" to be the best match`);
                }

                resolve(providesResultPacman);
                return;
            }

            const providesResultApi = await this.checkPackageProvidesViaApi(packageName);
            if (providesResultApi) {
                if (providesResultApi.packageToInstall !== packageName) {
                    console.warn(`[builder] Package "${packageName}" is provided by another package according to the API, determined "${providesResultApi.packageToInstall}" to be the best match`);
                }

                resolve(providesResultApi);
                return;
            }

            resolve(null);
        });
    }

    private async checkCustomPackage(packageName: string): Promise<PackageType | null> {
        // Check if the package exists in the custom-packages directory, if so, it's definitely an AUR package
        if (container.get(PackageSourceRepository).hasCustomPackageOverride(packageName)) {
            return {
                type: 'aur',
                packageToInstall: packageName
            };
        }

        return null;
    }

    private async checkSystemPackageViaPacman(packageName: string): Promise<PackageType | null> {
        const result = container.get(PacmanService).isPackageAvailableInRepos(packageName);

        if (result) {
            return {
                type: 'system',
                packageToInstall: packageName
            };
        }

        return null;
    }

    private async checkAURPackage(packageName: string): Promise<PackageType | null> {
        const result = new PackageHelper().getAurPackageInformationByPackageName(packageName);

        if (result) {
            const packageBaseIsDifferent = packageName !== result.PackageBase;

            return {
                type: 'aur',
                packageToInstall: packageBaseIsDifferent ? result.PackageBase : packageName
            };
        }

        return null;
    }

    private async checkPackageProvidesViaPacman(binaryName: string): Promise<PackageType | null> {
        const provider = container.get(PacmanService).findProviderByFileName(binaryName);

        if (!provider) {
            return null;
        }

        return {
            type: 'system',
            packageToInstall: provider
        };
    }

    private async checkPackageProvidesViaApi(binaryName: string): Promise<PackageType | null> {
        const provider = await container.get(PackageApiRepository).findProviderByFileName(binaryName);

        if (! provider) {
            return null;
        }

        return {
            type: 'system',
            packageToInstall: provider
        };
    }
}
