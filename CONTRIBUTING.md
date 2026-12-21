# Contributing to @zetamat-ai/matsci-crystal-viewer-kit

[English](./CONTRIBUTING.md) | [中文](./CONTRIBUTING.zh-CN.md)

Thank you for your interest in contributing to `@zetamat-ai/matsci-crystal-viewer-kit`! We warmly welcome **Stars**, **Issues**, and **Pull Requests** from the community.

## Ways to Contribute

- **Star the repository** on GitHub to help more researchers and developers discover the project.
- **Report bugs or request features** by opening a [GitHub Issue](https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit/issues).
- **Submit Pull Requests** for bug fixes, performance improvements, tests, documentation, accessibility, or i18n.

## Development Setup

Prerequisites:

- Node.js `^20.19.0` or `^22.12.0`
- `pnpm` (`10.x`, managed via `packageManager`)

Clone and install dependencies:

```bash
git clone https://github.com/ZetaMat-AI/matsci-crystal-viewer-kit.git
cd matsci-crystal-viewer-kit
pnpm install
```

Useful commands during development:

```bash
pnpm storybook     # Start local Storybook preview (port 6006)
pnpm typecheck     # Run TypeScript type checking
pnpm test          # Run Vitest test suite
pnpm build         # Build production ESM bundle, types, and CSS
pnpm check         # Run typecheck + test + build
```

## Pull Request Guidelines

1. **Discuss major changes first**: For breaking changes, new public props, or architectural refactors, please open an issue before implementing.
2. **Keep changes focused**: One PR should address one bug, feature, or documentation improvement.
3. **Preserve compatibility**: This package follows Materials Project's `Scene JSON` and component API conventions; avoid breaking host integrations without clear migration notes.
4. **Add or update tests**: Include Vitest tests for bug fixes and new behavior whenever applicable.
5. **Run all checks before pushing**: Ensure `pnpm check` passes cleanly.
6. **Use clear commit messages**: Conventional commits (e.g., `feat(scene): ...`, `fix(toolbar): ...`, `docs: ...`) are recommended.

## Code of Conduct

Be respectful, constructive, and welcoming in all discussions, issues, and pull request reviews.

## License

By contributing, you agree that your contributions will be licensed under the [MIT + NO CLAUDE License (MITNC-1.0)](./LICENSE).
