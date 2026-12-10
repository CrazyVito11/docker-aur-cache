import PacmanService from './Contracts/PacmanService';
import GitService from './Contracts/GitService';
import MakepkgService from './Contracts/MakepkgService';
import ShellService from './Contracts/ShellService';
import AurPackageRepository from './Contracts/AurPackageRepository';
import PackageApiRepository from './Contracts/PackageApiRepository';
import PackageSourceRepository from './Contracts/PackageSourceRepository';
import PackageStagingRepository from './Contracts/PackageStagingRepository';
import PacmanServiceImpl from './Services/PacmanService';
import GitServiceImpl from './Services/GitService';
import MakepkgServiceImpl from './Services/MakepkgService';
import ShellServiceImpl from './Services/ShellService';
import AurPackageRepositoryImpl from './Repositories/AurPackageRepository';
import PackageApiRepositoryImpl from './Repositories/PackageApiRepository';
import PackageSourceRepositoryImpl from './Repositories/PackageSourceRepository';
import PackageStagingRepositoryImpl from './Repositories/PackageStagingRepository';

type Token<T> = abstract new (...args: any[]) => T;

class Container {
    private factories = new Map<Function, () => unknown>();
    private instances = new Map<Function, unknown>();

    bind<T>(token: Token<T>, factory: () => T): void {
        this.factories.set(token, factory);
        this.instances.delete(token);
    }

    rebind<T>(token: Token<T>, factory: () => T): void {
        this.factories.set(token, factory);
        this.instances.delete(token);
    }

    get<T>(token: Token<T>): T {
        if (!this.instances.has(token)) {
            const factory = this.factories.get(token);
            if (!factory) throw new Error(`Nothing bound for ${token.name}`);
            this.instances.set(token, factory());
        }
        return this.instances.get(token) as T;
    }
}

export const container = new Container();

container.bind(PacmanService,            () => new PacmanServiceImpl());
container.bind(GitService,               () => new GitServiceImpl());
container.bind(MakepkgService,           () => new MakepkgServiceImpl());
container.bind(ShellService,             () => new ShellServiceImpl());
container.bind(AurPackageRepository,     () => new AurPackageRepositoryImpl());
container.bind(PackageApiRepository,     () => new PackageApiRepositoryImpl());
container.bind(PackageSourceRepository,  () => new PackageSourceRepositoryImpl());
container.bind(PackageStagingRepository, () => new PackageStagingRepositoryImpl());
