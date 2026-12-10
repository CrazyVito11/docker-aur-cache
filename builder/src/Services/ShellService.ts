import { execSync } from 'child_process';
import ShellService from '../Contracts/ShellService';

export default class ShellServiceImpl extends ShellService {
    run(command: string): void {
        execSync(command);
    }
}
