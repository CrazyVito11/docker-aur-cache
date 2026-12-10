import PackageApiRepository from '../Contracts/PackageApiRepository';
import PackageApiSearchApiResponse from '../Types/PackageApiSearchApiReponse';
import PackageApiPackage from '../Types/PackageApiPackage';

export default class PackageApiRepositoryImpl extends PackageApiRepository {
    async findProviderByFileName(binaryName: string): Promise<string | null> {
        const urlParams = new URLSearchParams();
        urlParams.append('q', binaryName);

        const response = await fetch(`https://archlinux.org/packages/search/json/?${urlParams.toString()}`);
        const responseBody: string = await response.text();
        let responseJson: PackageApiSearchApiResponse | null = null;

        try {
            responseJson = JSON.parse(responseBody);
        } catch (e) {
            console.error(`[builder] Unable to parse the JSON response from the AUR API for package "${binaryName}"`);
            console.error(responseBody);
        }

        if (! responseJson) {
            console.error(`[builder] AUR API returned no or an invalid response for package "${binaryName}"`);
            return null;
        }

        if (response.status === 200) {
            const foundPackage = responseJson.results.find((packageInfo: PackageApiPackage) => {
                return packageInfo.provides.some((provide: string) => provide === binaryName);
            });

            if (foundPackage) {
                return foundPackage.pkgname;
            }
        }

        return null;
    }
}
