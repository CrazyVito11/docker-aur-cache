import PackageHelper from './Helpers/PackageHelper';
import ParameterHelper from './Helpers/ParameterHelper';
import { container } from './Container';
import ShellService from './Contracts/ShellService';
import PackageSourceRepository from './Contracts/PackageSourceRepository';
import PackageStagingRepository from './Contracts/PackageStagingRepository';

const paramsRaw = ParameterHelper.getRawParameters();

if (! ParameterHelper.validateRequiredParameters(paramsRaw)) {
    console.error("Required parameters are missing or invalid");

    process.exit(1);
}

const params = ParameterHelper.getParametersFromRawParameters(paramsRaw);

console.log(`Package configuration: ${JSON.stringify(params.package_configuration)}`);



const publishBuildPackages = async () => {
    const builtPackages = container.get(PackageSourceRepository).getBuiltPackagePaths();

    for (const packagePath of builtPackages) {
        console.log(`[builder] Publishing package: ${packagePath}`);
        container.get(PackageStagingRepository).publishPackage(packagePath);
    }
}

const runCommandsBeforeBuild = async () => {
    if (! params.package_configuration.runCommandsBeforeBuild) {
        // No commands to process beforehand

        return;
    }

    console.log(`[builder] Processing run before build commands`);

    for (const command of params.package_configuration.runCommandsBeforeBuild) {
        console.log(`[builder] Running command: ${command}`);

        container.get(ShellService).run(command);

        console.log(`[builder] Done running command: ${command}`);
    }

    console.log(`[builder] Done processing run before build commands`);
}

const buildPackage = async () => {
    const packageName = params.package_configuration.packageName;

    console.log(`[builder] Processing "${packageName}"`);

    await new PackageHelper().installPackage(
        params,
        packageName
    );

    console.log(`[builder] Done processing "${packageName}"`);
}

const startBuildProcess = async () => {
    await runCommandsBeforeBuild();
    await buildPackage();
    await publishBuildPackages();
}

startBuildProcess();
