# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] - 2026-12-21

### Added

- A bare alias expands on Space. With `a: annotate`, `/a` and Space turn into `/annotate ` in the input, and omp's own completion offers the arguments of `/annotate` from there. The expansion needs omp 19.4.3 or newer.

## [0.1.1] - 2026-12-20

### Changed

- When an omp update moves or renames an omp part the extension relies on, omp still starts, everything that does not depend on that part keeps working, and one warning names what changed and where to report it.

## [0.1.0] - 2026-12-20

### Added

- Initial release.

[Unreleased]: https://github.com/rgeraskin/omp-command-aliases/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/rgeraskin/omp-command-aliases/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/rgeraskin/omp-command-aliases/compare/v0.1.0...v0.1.1
[0.1.0]: https://github.com/rgeraskin/omp-command-aliases/releases/tag/v0.1.0
