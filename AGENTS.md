# AGENTS.md

This file provides guidance to coding agents when working on this repository.

## What This Project Does

An automated AUR (Arch Linux User Repository) package caching and building system. It builds AUR packages inside throwaway Docker containers and hosts them as a Pacman-compatible repository via NGINX. Multiple Arch Linux machines can then install pre-built packages without individual compilation.

## Documentation

The main source of documentation is provided by the README.md and should be considered leading.

## Commands

### Docker
```bash
# Build all images
docker compose build

# Start services
docker compose up -d

# Trigger a build manually (normally runs Monday 01:00 via fcron)
docker compose exec --user builder build-manager bash /repository-builder/build-packages.sh

# Clean old archive packages manually (normally runs Monday 23:59)
docker compose exec --user builder build-manager bash /repository-builder/clean-repository-archive.sh

# Down + build + up + build packages command, can be used to perform a test run during development
docker compose down && docker compose up -d --build && docker compose exec --user builder build-manager bash /repository-builder/build-packages.sh
```

There is no test suite yet. TypeScript compilation is the primary correctness check.

## Architecture

The system has two main TypeScript components:

### Build Manager (`build-manager/src/`)
Runs persistently in a container. Orchestrates the full build cycle:
1. Downloads AUR metadata (`packages-meta-ext-v1.json`) for fast lookups and prevent hitting rate limits
2. Reads `packagelist.config.json` for the list of packages to build
3. For each package: builds a fresh builder Docker image, creates a container, streams its logs and Docker stats, waits for completion
4. Moves `.pkg.tar.zst` files from the staging volume to `./repository/`
5. Runs `repo-add` to regenerate Pacman `.db.tar.gz` database files when it's processed all the packages
6. Writes JSON build reports to `./repository/build-reports/`

Accesses Docker via a **socket proxy** (`tecnativa/docker-socket-proxy`) that only exposes container/image/build operations — the build manager never has full Docker socket access.

### Builder (`builder/src/`)
Runs inside a fresh container for each package, then is destroyed. Responsibilities:
- Clones the AUR PKGBUILD or uses a custom override from `./custom-packages/<name>/`
- Resolves dependencies recursively, distinguishing system packages from AUR packages
- Runs any `runCommandsBeforeBuild` (e.g., GPG key imports)
- Executes `makepkg --clean --force --nodeps`
- Outputs `.pkg.tar.zst` to the shared `package-staging` Docker volume

### Dependency Injection

The `builder/src/` component uses a DIY service container (`Container.ts`) modelled on Laravel's service container.

- **Abstract classes as tokens**: service contracts live in `builder/src/Contracts/` as abstract classes (`PacmanService`, `GitService`, `MakepkgService`). Abstract classes are used instead of interfaces because they exist at runtime and can serve as container tokens — equivalent to `ClassName::class` in PHP/Laravel.
- **Implementations**: concrete implementations live in `builder/src/Services/`. Nothing outside `Container.ts` should import from `Services/` directly — always resolve a service via `container.get(SomeContract)` using the contract class as the token.
- **Singleton `get()`**: `container.get(PacmanService)` always returns the same instance. Helpers call this internally rather than accepting dependencies via constructor.
- **Testing**: tests call `container.rebind(SomeContract, () => mockImpl)` before exercising a helper, which clears the cached instance so the next `get()` returns the mock. Remember to rebind or reset between tests to prevent state leaking.

### Communication Between Components
- **Build Manager → Builder**: Passes configuration as Base64-encoded JSON via `--package_configuration_encoded` CLI argument
- **Builder → Build Manager**: Outputs packages to shared `package-staging` Docker volume; logs streamed in real-time
- **Published packages**: `./repository/` bind-mounted into NGINX container and served over HTTP

The Builder container does NOT have access to the Docker socket and should also not be given access for safely reasons.

## Key Design Decisions

- **Stateless builders**: Each builder container is thrown away after the build — no persistent state can be compromised across builds.
- **High OOM score**: Builder containers are configured to be killed first under memory pressure, protecting the host.
- **Dependency resolution**: `PackageTypeHelper` distinguishes system vs AUR deps and handles `PackageBase` vs package name differences. `resolveDependenciesAs` in config handles cases where the dependency name in the PKGBUILD doesn't match the AUR package name or needs to be forced to a specific package.
- **Custom packages**: Allows overriding AUR PKGBUILDs for packages that require private keys, patching, or manual maintenance.
- **Dependency injection via service container**: shell calls (`execSync`) are extracted into three services (`PacmanService`, `GitService`, `MakepkgService`) bound to a singleton container. This eliminates `jest.mock('child_process')` module-level mocks — tests use `container.rebind()` instead.
- **Docker only**: Due to how this application works, Docker is a requirement and when you want to test something during development, you will have to rebuild the container and then restart it. Please note that you probably want to confirm with the user first before you perform a test run, as this will take a while.
