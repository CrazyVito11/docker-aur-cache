import type Parameters from "../Types/Parameters";
import type RawParameters from "../Types/RawParameters";

export default class ParameterHelper {
    public static getRawParameters(): RawParameters {
        return require('minimist')(process.argv.slice(2));
    }

    public static validateRequiredParameters(params: RawParameters): boolean {
        return (
            typeof params.package_configuration_encoded === "string"
        );
    }

    public static getParametersFromRawParameters(params: RawParameters): Parameters {
        return {
            package_configuration: JSON.parse(Buffer.from(params.package_configuration_encoded, 'base64').toString('utf8')),
        }
    }
}
