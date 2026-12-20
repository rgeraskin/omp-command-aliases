# omp-command-aliases

Short aliases for the slash commands of [oh-my-pi](https://omp.sh) (omp), which you define yourself in omp's own settings. The extension ships none: with `a: annotate` and `th: effort` in your config, `/a "note"` runs `/annotate "note"` and `/th max` runs `/effort max`. An alias reaches any command omp has, built-in commands included.

omp has no aliases of its own. A command file in `~/.omp/agent/commands/` cannot take the name of a built-in command, and its body only becomes a prompt for the model. The alias packages written for Pi wrap an editor API that omp does not have.

## Install

From npm:

```
omp install omp-command-aliases
```

`omp plugin upgrade omp-command-aliases` moves it to the latest published version.

Or from GitHub, pinned to a release tag:

```
omp install 'github:rgeraskin/omp-command-aliases#v0.1.1'
```

An install pinned to a tag stays on that tag, and `omp plugin upgrade omp-command-aliases` only fetches the same tag again. For a newer release, run `omp install` again with its tag. Both ways install the same code, because each version on npm is published from the commit its tag points to. An install from GitHub depends on the tag only, not on the GitHub release made for it.

Without a tag the install follows `master`, and `omp plugin upgrade omp-command-aliases` fetches its latest commit:

```
omp install github:rgeraskin/omp-command-aliases
```

Restart omp. Until a `commandAliases` block is in the settings, the extension changes nothing.

## Configure

Aliases go into `~/.omp/agent/config.yml`. The key is what you type after the slash, the value is the command that runs.

```yaml
commandAliases:
  a: annotate
  rv: review
  th: effort
```

| You type | Runs |
|---|---|
| `/a` | `/annotate` |
| `/a "note"` | `/annotate "note"` |
| `/rv` | `/review` |
| `/th max` | `/effort max` |

A leading slash is accepted on both sides, so `/a: /annotate` is the same alias as `a: annotate`. When a file has both `a` and `/a`, the plain `a` wins.

The `/` menu lists each alias with its target, such as `a  Alias for /annotate`, and Enter on a bare alias runs its target.

A project adds or overrides aliases in its own `.omp/config.yml`. omp merges the two files alias by alias, so a project can repoint `th` and keep the rest. Edits apply while omp runs, and the menu follows them after a restart.

`omp config set` does not know the key, because the extension registers it. Edit the file.

## Limits

- An alias works when the session runs in a terminal.
- An alias added while omp runs works at once with an argument after it. Bare, it needs a restart: until then it is not in the menu, and Enter runs the command the menu highlights.
- An alias removed while omp runs stays in the menu until a restart. Picking it then only shows a warning.
- A target may carry arguments of its own, and what you type is appended after them: with `ex: export --themes`, `/ex session.html` runs `/export --themes session.html`.
- An alias cannot point at another alias.
- An alias named after a built-in command replaces it. `clear: new` turns `/clear` into `/new`. The menu keeps the built-in's own row and description.
- An alias whose target is empty, only a slash or not a string is ignored.
- In `omp -p` and in ACP sessions nothing rewrites the input, so an alias does not run its target there.
- The extension uses parts of omp that omp does not document for extensions. When an omp update changes one of them, omp still starts, and a warning says what stopped working and where to report it. A weekly job loads the extension into the latest omp release, so such a change can be found before you run into it.

## Development

```
mise run test
omp install <clone of this repository>
```

`src/aliases.ts` is plain functions without omp imports and is covered by the tests. `src/index.ts` wires them to omp and is checked by running omp in a terminal, on omp 19.8.4.

A release is a tag `v<version>` on `master`. CI publishes it to npm through npm trusted publishing, without a token, and then creates the GitHub release with the version's section of the CHANGELOG as its notes. A version already on npm and a release that already exists are skipped. The first version, 0.1.0, was published once by hand with `npm login` and `mise run publish`, because the trusted publisher is set up in the settings of a package already on npmjs.com. There it names the user `rgeraskin`, the repository `omp-command-aliases` and the workflow `release.yml`.

- [Design](docs/design.md)
- [Architecture decisions](docs/adr/README.md)

## License

MIT
