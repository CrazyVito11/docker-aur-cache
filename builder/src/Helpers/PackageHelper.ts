import { container } from '../Container';
import PacmanService from '../Contracts/PacmanService';
import GitService from '../Contracts/GitService';
import MakepkgService from '../Contracts/MakepkgService';
import AurPackageRepository from '../Contracts/AurPackageRepository';
import PackageSourceRepository from '../Contracts/PackageSourceRepository';
import MakepkgHelper from "./MakepkgHelper";
import Parameters from "../Types/Parameters";
import PackageTypeHelper from "./PackageTypeHelper";
import AurRpcApiPackage from "../Types/AurRpcApiPackage";

export default class PackageHelper {
    private validPackageNameRegex = new RegExp(/^[a-z0-9\-_.+]+$/);

    public isValidPackageName(packageName: string): boolean {
        return this.validPackageNameRegex.test(packageName);
    }

    public isAurPackage(packageName: string): boolean {
        return !! this.getAurPackageInformationByPackageName(packageName);
    }

    public getAurPackageInformationByPackageName(packageName: string): AurRpcApiPackage | null {
        if (! this.isValidPackageName(packageName)) {
            console.warn(`[builder] AUR package "${packageName}" has an invalid name`);
            return null;
        }

        return container.get(AurPackageRepository).findByName(packageName);
    }

    public buildAurPackage(params: Parameters, packageName: string): Promise<Array<string>> {
        return new Promise(async (resolve, reject) => {
            const fullPackagePath = container.get(PackageSourceRepository).getBuildDirectoryPath(packageName);

            console.log(`[builder] Building AUR package: Package: ${packageName}, Path: ${fullPackagePath}`);

            // Clone the package if it doesn't exist yet
            if (! container.get(PackageSourceRepository).hasBuildDirectory(packageName)) {
                console.log(`[builder] AUR package ${packageName} directory doesn't seem to exist yet, preparing directory to build in...`);

                // Resolve via PackageBase so enforceCustomPackage still applies when Name and PackageBase differ in AUR
                const mainPackageBase = this.getAurPackageInformationByPackageName(params.package_configuration.packageName)?.PackageBase
                    ?? params.package_configuration.packageName;

                const isEnforceCustomPackage = params.package_configuration.enforceCustomPackage;
                const isMainPackage = packageName === mainPackageBase;
                const isAurPackage = this.isAurPackage(packageName);
                const hasCustomPackage = container.get(PackageSourceRepository).hasCustomPackageOverride(packageName);

                // Block the package if enforce custom package is enabled, but no custom package file exists
                if (isMainPackage && isEnforceCustomPackage && ! hasCustomPackage) {
                    return reject(`[builder] enforceCustomPackage is set for "${packageName}" but no custom package override was found`);
                }

                // Block the package if we can't find it at all
                if (! hasCustomPackage && ! isAurPackage) {
                    console.error(`[builder] isAurPackage reports ${packageName} to not be an existing AUR package!`);
                    return reject("Invalid AUR package");
                }

                // Check if we have a override, if so, use it, otherwise clone as usual
                if (hasCustomPackage) {
                    console.log(`[builder] Custom package override: using custom package for "${packageName}" instead of AUR clone`);
                    container.get(PackageSourceRepository).copyCustomPackageOverrideToBuildDirectory(packageName);
                } else {
                    console.log(`[builder] Cloning AUR package ${packageName}`);
                    container.get(GitService).clone(`https://aur.archlinux.org/${packageName}.git`, fullPackagePath);
                }
            }


            const pkgbuildPath = `${fullPackagePath}/PKGBUILD`;
            const makepkgHelper = new MakepkgHelper();
            const pkgbuildData = makepkgHelper.parsePkgbuildFile(pkgbuildPath);

            const dependsPackages      = makepkgHelper.getDependsFromPkgbuildData(pkgbuildData);
            const makeDependsPackages  = makepkgHelper.getMakeDependsFromPkgbuildData(pkgbuildData);
            const checkDependsPackages = makepkgHelper.getCheckDependsFromPkgbuildData(pkgbuildData);
            const conflictsPackages    = makepkgHelper.getConflictsFromPkgbuildData(pkgbuildData);

            // Perform a simple conflicting package check to prevent vague errors later on
            for (const conflictingPackage of conflictsPackages) {
                if (container.get(PacmanService).isPackageInstalled(conflictingPackage)) {
                    return reject(`[builder] Cannot build "${packageName}": it conflicts with "${conflictingPackage}", which is already installed`);
                }
            }

            // TODO: Don't rebuild packages if we already installed them (Example: aws-sam-cli with all the boto3 dependencies that is provided by python-boto3-stubs), Handle this inside the installPackage function so we also support user configured resolveDependenciesAs settings?
            console.log(`[builder] Installing make dependencies for ${packageName}`);
            await Promise.all(
                makeDependsPackages.map((dependencyPackageName: string) =>
                    this.installPackage(params, dependencyPackageName, packageName)
                )
            );
            console.log(`[builder] Done installing make dependencies for ${packageName}`);

            console.log(`[builder] Installing check dependencies for ${packageName}`);
            await Promise.all(
                checkDependsPackages.map((dependencyPackageName: string) =>
                    this.installPackage(params, dependencyPackageName, packageName)
                )
            );
            console.log(`[builder] Done installing check dependencies for ${packageName}`);

            console.log(`[builder] Installing dependencies for ${packageName}`);
            await Promise.all(
                dependsPackages.map((dependencyPackageName: string) =>
                    this.installPackage(params, dependencyPackageName, packageName)
                )
            );
            console.log(`[builder] Done installing dependencies for ${packageName}`);


            console.log(`[builder] Starting build process for ${packageName}`);
            container.get(MakepkgService).build(fullPackagePath);

            resolve(container.get(MakepkgService).findBuiltPackages(fullPackagePath));
        });
    }

    public installPackage(params: Parameters, packageName: string, dependencyOf: string | null = null): Promise<void> {
        return new Promise(async (resolve, reject) => {
            const packageConfiguration = params.package_configuration;
            let realPackageName = packageName;

            if (packageConfiguration.resolveDependenciesAs && packageName in packageConfiguration.resolveDependenciesAs) {
                realPackageName = packageConfiguration.resolveDependenciesAs[packageName];
                console.warn(`[builder] Package "${packageName}" has been mapped to "${realPackageName}" in the packagelist, using the configured package instead`);
            }

            // TODO: Make this function also function properly in case 1 package requests the same dependency multiple times (Example: aws-sam-cli -> python-mypy-boto3-* -> python-boto3-stubs)
            if (container.get(PacmanService).isPackageInstalled(realPackageName)) {
                console.info(`[builder] Package "${realPackageName}" has already been installed, no need to reinstall/rebuild it`);
                resolve();
                return;
            }

            const packageType = await new PackageTypeHelper().getPackageTypeByName(realPackageName);

            if (! packageType) {
                reject(`[builder] The package "${realPackageName}" doesn't seem to exist, as we couldn't figure out the package type`);
                return;
            }

            if (packageType.packageToInstall === dependencyOf) {
                console.warn(`[builder] The package "${dependencyOf}" tells us it requires "${packageType.packageToInstall}" as a dependency, which would cause an endless loop. We will just ignore this request.`);
                resolve();
                return;
            }

            if (packageType.type === 'system') {
                console.log(`[builder] Installing system package "${packageType.packageToInstall}"`);
                await container.get(PacmanService).installFromRepos(packageType.packageToInstall);
                resolve();
                return;
            }

            if (packageType.type === 'aur') {
                console.log(`[builder] Building and installing AUR package "${packageType.packageToInstall}"`);

                const packagePaths = await this.buildAurPackage(params, packageType.packageToInstall);

                for (const packagePath of packagePaths) {
                    await container.get(PacmanService).installFromFile(packagePath);
                }

                resolve();
                return;
            }

            reject(`[builder] We received "${packageType.type}" as the package type for "${realPackageName}", but that type is not supported.`);
        });
    }
}
