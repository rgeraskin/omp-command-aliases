# Design

## Intent

Type short aliases for omp's slash commands, built-in ones included, and keep them where the rest of omp's settings are: in `config.yml`, global and per project.

## Goals, non-goals, anti-goals

Goals

- An alias reaches a built-in command, with the arguments typed after it.
- A bare alias runs its target, so it is listed in omp's `/` menu with a description that names the target.
- Aliases live in omp's settings files. A project overrides single aliases, and edits apply while omp runs.
- No second config file and no command of its own to manage aliases.
- Installed with `omp install`, from npm by its short name or from GitHub pinned to a tag, the same code either way.
- The real package owns its name on npm, so nobody else can publish a look-alike under it.
- A bare alias expands in the input on Space, so omp's own completion for the target works from there.

Non-goals

- Aliases in `omp -p` and in ACP sessions.
- Typed arguments replacing a target's own arguments. They are appended.

Anti-goals

- Wrapping or replacing omp's editor. The Pi packages do that, and omp's internals are not theirs.
- A second command dispatcher. omp keeps deciding what a command does.

## What omp offers an extension

Checked on omp 19.8.4 in a terminal, on omp's source at `main` and at the tag `v19.8.4`, and in its documentation at that tag (2026-12-19 and 2026-12-20). The composer hooks were checked on omp 19.8.6, in a terminal and in omp's source at the tag `v19.8.6` and in its `docs/extensions.md` there (2026-12-20 and 2026-12-21). omp 19.4.2 was run in a terminal on 2026-12-21, see the bullet on `ctx.ui.composer.vimState` below.

- omp looks up its built-in commands before a prompt reaches the session. A command file never takes a built-in's name, and its body is a prompt for the model, whatever slash command it names.
- `pi.sendUserMessage` submits text without command dispatch, so an extension command cannot forward to a built-in one.
- The `input` hook runs when input is submitted, before omp interprets commands. It fires for input typed in a terminal and for RPC prompts, not for `omp -p` or ACP. A handler can return a replacement `text`. In `input-controller.ts` the hook runs before `executeBuiltinSlashCommand`.
- `register` and `lookup` are exported from `@oh-my-pi/pi-coding-agent/config/registry`. A record setting registered by an extension reads the settings layers omp has already loaded.
- omp keeps the keys it does not know in a settings file and writes them back on its own saves. The block is intact before the extension registers the setting, and it survives `omp config set` of another key.
- Record settings deep-merge between layers. A project file overrides single aliases of the global one.
- `setting.listen` fires when omp reloads the settings files.
- `omp config get` and `omp config set` reject the key. The CLI loads no extensions.
- The transcript shows the expanded command, not the alias.
- `/reload` does not import extension modules again.
- For a bare `/name`, Enter runs the match omp's autocomplete highlights, before the hook sees the input. A name followed by a space and more text is submitted as typed.
- An exact name match scores 1000 in the menu and a prefix match 900 (`scoreCommandTextMatch` in `autocomplete/autocomplete.ts`). A command an extension registers with `pi.registerCommand` is listed in the menu, so a bare alias registered as a command is highlighted first and Enter submits it as typed.
- The menu is built from the registered commands when omp starts and when omp itself refreshes it. `registerCommand` only adds to the extension's command map, and an extension has no call that rebuilds the menu.
- omp skips an extension command named after a built-in command (`getRegisteredCommands` in `extensions/runner.ts`). The reason goes to a diagnostics list that no code in `packages/coding-agent/src` reads at this version, and to omp's log file. The source logs it only when there is no UI, but a terminal session wrote the line as well. Nothing reaches the screen. `pi.getCommands()` leaves the built-in commands out, so it cannot tell which names are taken. `BUILTIN_SLASH_COMMAND_RESERVED_NAMES` from `@oh-my-pi/pi-coding-agent/slash-commands/builtin-registry` holds the built-in names and their aliases, and omp passes that set to `getRegisteredCommands` itself.
- A registered command's handler receives a context with `ui.notify`. It cannot dispatch a built-in command either.
- `ctx.ui.getEditorComponent` does not exist in omp. `setEditorComponent` survives only in the text of a migration error.
- `omp install <path>` links a local package and does not load it. An npm or Git install validates the package before it enables it: omp imports every manifest entry and runs its factory against a throwaway surface (`#validateInstalledExtensions` in `extensibility/plugins/manager.ts`). omp's settings are not initialized at that point, so reading `pi.pi.settings`, the `settings` proxy of `config/settings.ts`, throws "Settings not initialized". `isSettingsInitialized()` from `@oh-my-pi/pi-coding-agent/config/settings` tells that state. `register` and `lookup` only touch the registry and do not need settings.
- `omp install name@file:<tarball>` goes through the npm path, validation included, so a tarball from `npm pack` tests a real install without publishing.
- `omp install <name>` with a bare name installs from npm (`classifyInstallTarget`, `plugin-manager-installer-plumbing.md`).
- `omp install` also takes `github:org/repo#ref` and full Git URLs with a `#ref` (`plugins.mdx`). It runs `bun install <spec>` with the Bun embedded in omp, 1.4.5 at this version (`plugin-manager-installer-plumbing.md`). For a Git spec Bun puts the whole repository tree into `node_modules`, and `files` in `package.json` filters nothing. An npm package carries what `files` lists.
- `omp plugin upgrade <name>` moves an npm plugin to its latest published version and fetches a Git plugin again at the ref it was installed with (`plugins.mdx`). A tag stays where it is, and an install without a ref follows the default branch. `omp update --plugins` upgrades marketplace plugins only.
- omp loads a plugin from `package.json`: its `name`, its `version` and the `omp.extensions` entries.
- omp awaits an extension's factory (`await factory(api)` in `runExtensionFactory`, `extensibility/extensions/loader.ts:523`). A session and the install check both load through `loadExtensions`, so both wait for an async factory.
- omp resolves an extension's `@oh-my-pi/...` imports by rewriting the literal specifiers in its source (`rewriteLegacyExtensionSource` in `extensibility/plugins/legacy-pi-compat.ts`). A dynamic `import()` with a literal specifier is rewritten too. With the specifier in a variable the import failed for all three modules. A literal specifier that names no module makes only that `import()` reject, the extension still loads.
- None of `config/registry`, `config/settings` and `slash-commands/builtin-registry` is documented for extensions, so another omp version may move or rename them or their exports.
- In RPC mode (`omp --mode rpc --no-ui`) omp does not start without a model credential: with none it prints "No default model selected" and exits. A placeholder `ANTHROPIC_API_KEY` is enough for requests that make no model call.
- The RPC request `get_available_commands` lists the commands without a model call (`modes/rpc/rpc-mode.ts:2819`). The list comes from `buildAvailableSlashCommands` in `slash-commands/available-commands.ts`: the built-ins that have an RPC handler, then the extension commands from `getRegisteredCommands(ACP_BUILTIN_RESERVED_NAMES)` with their description and the source `extension`. An extension command named after a built-in is not among them.
- An RPC `prompt` goes to the `input` hook with the source `rpc` (`modes/rpc/rpc-mode.ts:2281`), then to the built-in commands that have an RPC handler (`executeAcpBuiltinSlashCommand`, `rpc-mode.ts:2320`), and only after that to `session.prompt`, which runs an extension command before anything reaches the model (`session/agent-session.ts:11434`). `/tools` is such a built-in (`slash-commands/builtin-session.ts:716`): it writes the tool list as a `command_output` event, and the response carries `agentInvoked: false`.
- `ctx.ui.composer` holds the composer hooks, absent outside the interactive UI. That is by omp's documentation, `docs/extensions.md` under "Composer hooks" at the tag `v19.8.6`, and by omp's type definitions at that tag. By omp's source, `addKeyHandler` is consulted for every key before omp's own bindings, `true` takes the key and `false` hands it on, so the character is typed and omp's completion runs as after any edit (`ui/composer/composer.tsx`, `#onKey` and `#afterEdit`). Run on omp 19.8.6, a Space handed back was typed, and after an expansion omp listed the arguments of the command.
- omp calls a composer key handler with no catch (`#onKey` in `ui/composer/composer.tsx`, `modes/controllers/extension-ui-controller.ts`), so a throw inside the handler ends omp. Run on omp 19.8.6, with `vimState` renamed in a copy of the extension's `src` so that the handler threw on every Space: the first Space ended omp with exit status 1. Its crash screen printed an "Uncaught Exception" line and a `[Recovery]` line with an `omp --resume` command, omp's log held an "Uncaught exception" error whose first frame names the handler, and a `draft.txt` was in the session directory.
- `ctx.ui.composer.vimState` does not exist in omp 19.4.2 and exists from 19.4.3, by omp's changelog. Run on 2026-12-21 by the re-review of Task 2, in a terminal under tmux on the release binary of 19.4.2, whose SHA-256 matched omp's `SHA256SUMS.txt`: the handler without its `try` ended omp at the first Space with "composer.vimState is not a function" and exit status 1, with it `hi`, Space and `there` left `hi there` in the input, and `/a` with Space stayed `/a`, with no warning and no log line.
- By omp's source, `ctx.ui.setEditorText(text)` replaces the input and puts the caret at its end, and it closes an open completion and runs none itself (`Composer.setText`). There is no call that reads or moves the caret.
- `session_start` is emitted once per terminal session and not again for `/new` (`modes/controllers/extension-ui-controller.ts`). Run on omp 19.8.6 with a throwaway extension that reported both: the event came once per terminal and not after `/new`, and after `/new` the key handler saw one Space once.
- `pi.registerShortcut` cannot serve: by omp's source a bound chord is taken before it is typed and the handler's result is not read (`modes/controllers/input-controller.ts`), and Space is the default key of push-to-talk (`config/keybindings/app-keybindings.ts`).
- With speech-to-text on (`stt.enabled`), Space is typed by the push-to-talk gesture before any key handler sees it, unless a completion is open (`config/keybindings/space-hold.ts`, by omp's source). Run on omp 19.8.6, with the `/` menu closed the input read `/a` after Space and nothing expanded, and with the menu open it read `/annotate`.
- In Vim mode a key handler sees the keys of every mode, and `ctx.ui.composer.vimState().mode` tells which. Run on omp 19.8.6: a throwaway extension whose handler had no check for the Vim mode saw Space in normal mode and expanded `/a`. The handler with the check left `/a` alone in normal mode, and Space expanded `/a` in insert mode.

## Approaches considered

1. A JSON file of the extension's own, as the Pi packages do. A second place that configures omp, no merge with a project file, and no reload while omp runs.
2. `registerCommand` for each alias, forwarding through `sendUserMessage`. In omp that call skips command dispatch, so a built-in command is never reached.
3. Wrapping the editor, as the Pi packages do. omp has no `getEditorComponent`.
4. A setting the extension registers in omp's registry, rewritten in the `input` hook. Chosen.
5. In addition to 4, every alias registered as a command, so the `/` menu lists it and a bare alias runs its target. Chosen.
6. Shipping from GitHub tags only. No npm account, but the short name on npm stays free for a look-alike that `omp install omp-command-aliases` would find.
7. npm with an access token in a repository secret. A long-lived secret that can publish the package.
8. A single publish by hand to hold the name on npm, left to go stale.
9. npm through trusted publishing from a tag, plus the same tags on GitHub. Chosen.
10. `pi.registerShortcut("space")`, which takes every Space before it is typed and cannot hand the key back.
11. `getArgumentCompletions` on each alias command, which leaves the input showing the alias.
12. A composer key handler that rewrites a bare alias and hands the Space back. Chosen.

[ADR 0001](adr/0001-aliases-in-omp-settings-listed-as-commands-shipped-on-npm-and-github.md) records 4, 5 and 9 and their alternatives. [ADR 0002](adr/0002-bare-alias-expands-on-space-through-a-composer-key-handler.md) records 12 and its alternatives.

## Design

### Where aliases live

| File | Holds |
|---|---|
| `~/.omp/agent/config.yml` | the `commandAliases` block |
| `<project>/.omp/config.yml` | aliases added or repointed for one project |

omp reads the project file only when its working directory has a non-empty `.omp/`. It does not walk up.

### What is rewritten

| Input | Result |
|---|---|
| `/a "note"` with `a: annotate` | `/annotate "note"` |
| `/a "note"` with `a: /annotate` or `/a: annotate` | `/annotate "note"` |
| `/th max` with `th: effort` | `/effort max` |
| `/ex session.html` with `ex: export --themes` | `/export --themes session.html` |
| `/ab`, `look at /a`, `/constructor`, `//a` | unchanged |
| `/a` with `a: ""`, `a: "/"` or `a: 3` | unchanged |

Only a slash command at the very start of the input is rewritten. The name ends at the first whitespace and does not start with a slash. A key may be written with a leading slash, `/a` is the alias `a`, and when both spellings are present the plain `a` wins. A leading slash on the target is dropped. The target may carry its own arguments, and what was typed after the alias follows them. Nothing is rewritten twice, so an alias cannot point at another alias.

### When it applies

The extension registers the setting when omp loads it. In the `input` hook it reads the aliases with `setting.get`, which omp caches per settings revision, rewrites the text and returns the replacement. omp then dispatches the replacement as if it was typed, built-in commands included. Reading on every input keeps edits live without a listener: a listener on omp's global settings would outlive the session, and the factory runs again for every session bound in the thread.

When omp loads it, the extension also registers every alias as a command with the description "Alias for /target", so the `/` menu lists it. Typing a bare alias highlights its row by exact match, Enter submits it as typed, and the hook rewrites it before omp looks for a command. Space after a bare alias expands it in the input instead, see [Space after a bare alias](#space-after-a-bare-alias) below. An alias named after a built-in command is not registered, omp would skip it. Bare, it already wins the menu through the built-in's row, and the hook rewrites it the same way.

The command's handler runs only where the hook did not rewrite: in `omp -p`, in ACP, or for an alias removed while omp runs. It shows a warning that the alias was not expanded and does nothing else.

The menu follows the aliases of the moment omp started. An alias added later works at once with an argument and with Space after it, and bare on Enter after a restart.

### Space after a bare alias

In `session_start` the extension adds a key handler to omp's composer. For Space, when the input is the alias and nothing else, the handler replaces the input with the target and returns `false`, so omp types the Space and runs its own completion as after any typed character. The handler sits in front of omp's own bindings through a documented hook and replaces no part of the editor, and it reads the aliases on each Space as the `input` hook does, so edits apply at once.

| Input when Space is typed | After Space |
|---|---|
| `/a` with `a: annotate` | `/annotate `, and omp lists the arguments of `/annotate` |
| `/ex` with `ex: export --themes` | `/export --themes ` |
| `/export` with `export: export --themes` | `/export `, a Space typed as usual, because Enter expands the target |
| `/a last` | `/a last `, typed as usual |
| `/ab`, `/zz`, `two words`, ` /a`, `/a` with a second line | a Space typed as usual |

Only an input that is the alias alone expands, because replacing the input moves the caret to its end. An alias whose target's command is an alias itself, as `export` in `export: export --themes`, is left alone too: Enter reads the input again and would expand it a second time, so Space is typed as usual and omp's own completion for the typed command takes over. The extension cannot see the caret or a selection, because omp's `ExtensionUIContext` has no call for either, by omp's source. Run on omp 19.8.6 with a throwaway extension that used the same hook: with the caret moved left inside the alias, Space expanded it and the caret landed at the end. In Vim mode Space expands only in insert mode, in the other modes it moves the caret and leaves the input alone.

The handler's body runs in one `try`, and its `catch` returns `false`. omp calls a composer key handler with no catch, and a throw inside it ends omp. When a call inside the handler throws, the key is given back: Space is typed as usual and nothing reports it, whatever the cause. omp 19.4.2 and older have no `ctx.ui.composer.vimState`, so there the expansion is off that way.

Tab on an alias's row inserts the alias as typed, adds a Space after it that the screen does not show and closes the menu. That Space does not go through the handler, so nothing is expanded and omp offers no arguments. The alias expands once that Space is removed and Space is typed again.

### When omp changes

| The extension uses | Without it |
|---|---|
| `lookup` and `register` from `config/registry`, and a setting with `get` | No aliases. |
| `isSettingsInitialized` from `config/settings` | No aliases. |
| `setting.get(pi.pi.settings)` not throwing | No aliases from the first read that fails, at startup or on an input. |
| `pi.registerCommand` | Aliases work with an argument after them, bare ones are not in the menu. |
| `BUILTIN_SLASH_COMMAND_RESERVED_NAMES` from `slash-commands/builtin-registry` | Aliases work. Every alias is registered, and omp skips the ones named after a built-in command itself. |
| `ctx.ui.composer` in `session_start` | No key handler. Aliases work as before the expansion on Space. |
| No call of the key handler throwing | The handler gives the key back. Space is typed as usual and nothing reports it. |

The three modules are imported dynamically in the factory, and `src/host.ts` checks that each export has the shape the extension uses. The `input` and `session_start` handlers are registered before the imports, so the hook is in place whatever they do. An input the extension cannot rewrite passes unchanged.

The key handler is added in `session_start`, only when the session has `ctx.ui.composer`. Without it nothing is registered, and everything else works as before. The handler's body runs in one `try` and its `catch` returns `false`, because omp calls a composer key handler with no catch and a throw would end omp. When a call inside the handler throws, the handler gives the key back: Space is typed as usual and nothing reports it. omp 19.4.2 and older have no `ctx.ui.composer.vimState`, so there the expansion is off that way.

What is missing is reported once, on `session_start`, with `ctx.ui.notify` when the session has a UI. A read that fails later is reported when it happens, once. The warning names the parts, says what stops working and gives the issues URL, for example: "omp-command-aliases: this omp version changed the settings check, which the extension relies on, so aliases are off. Please report it at https://github.com/rgeraskin/omp-command-aliases/issues."

Without the built-in names the extension registers every alias rather than none. omp skips a name it reserves and writes that to its log, nothing to the screen, so the menu stays as it is and the other aliases keep their rows.

Failing soft means a user sees one warning and omp goes on, so an omp update that changes a part reaches the repository only through a report. The `omp-compat` workflow is the earlier signal: every Monday and on demand it runs `mise run check-omp`. The check asks GitHub for the latest omp release, installs exactly that version through mise, prints the tag and the omp it runs, and fails when that omp reports another version. It then starts omp in RPC mode with the extension, a global and a project `config.yml` and `OMP_COMMAND_ALIASES_CHECK=1`, and fails unless:

- the extension loads without an `extension_error` and omp answers `get_state`,
- the extension prints that no part is missing, that it read the global aliases with the project's added and repointed, and that it registered all of them but the one named after a built-in,
- `get_available_commands` lists the aliases with their `Alias for /…` descriptions and leaves out the built-in-named one,
- the prompt `/t`, an alias for `/tools`, comes back as the tool list with `agentInvoked: false`.

The check tests the newest omp release. It takes the tag from GitHub's `releases/latest`, the most recent release that is neither a draft nor a prerelease ("Get the latest release" in GitHub's REST docs), and leaves mise only the install of that exact version. mise's own `latest` is not used: it is the newest installed version when there is one (`src/toolset/tool_version.rs` in mise). Wherever omp is cached, on this machine or on a runner if mise-action ever caches what the task installs, the check would stay green on an old omp, which is the silent failure it exists to catch. mise's age window does not get in the way either. mise holds back a release for 24 hours by default (`minimum_release_age` in mise's settings reference and its "Minimum release age" security page, the same in mise 2026.12.11 and 2026.12.12), its docs exempt an exact version, and the check sets `MISE_MINIMUM_RELEASE_AGE=0s` for the install anyway. Users install omp through Homebrew, omp's installer or `omp update`, without that window, so a release can reach them on its first day. The job holds no secret but its read-only token, which keeps the risk the window guards against small. `OMP_VERSION=<x.y.z>` tests a given version instead.

The check runs omp by the absolute path `mise which` gives, because `mise run` builds PATH again from the configuration: an omp that a `mise x oh-my-pi@latest` around the task put on PATH is gone inside it, and `omp` there is the mise shim, which has no version. The first run of the workflow failed that way.

The prompt goes out in a second omp run, only after the first has shown that `/t` is read and registered. If omp stopped rewriting it, the extension's own `/t` command would answer, so no request reaches a model either way. omp gets `PATH`, `TMPDIR`, a placeholder `ANTHROPIC_API_KEY` and the check's own variables, nothing else from the environment, and an empty home and agent directory, so it cannot pick a real provider.

In a public repository GitHub disables scheduled workflows when the repository has had no activity for 60 days ([Disabling and enabling a workflow](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/disable-and-enable-workflows), [the `schedule` event](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)). The docs do not say what counts as activity. A disabled `omp-compat` does not run on Mondays, and the docs do not say that later activity turns it back on. It is enabled again with **Enable workflow** on the workflow's page under Actions, or with `gh workflow enable omp-compat.yml`, and it runs on demand with `gh workflow run omp-compat.yml`. Notifications of a scheduled run go to whoever last changed its cron line.

### Code

- `src/aliases.ts`: pure functions without omp imports. `expandAlias(text, aliases)` rewrites the input, `aliasCommands(aliases, reserved)` lists the aliases to register as commands, and `expandBareAlias(text, aliases)` says what an input that is an alias alone becomes on Space, and nothing for an alias whose target Enter would expand again.
- `src/host.ts`: pure functions without omp imports. `loadHost(imports, id)` loads the omp modules through the imports it is given and reports the parts that are missing, `readAliases` reads the setting without throwing, `warningText` builds the warning, and `checkText` the lines `scripts/check-omp.sh` looks for.
- `src/index.ts`: the omp extension. Registers the handlers, loads the omp modules through `loadHost`, registers the alias commands, reads the setting and rewrites in `input`, adds the composer key handler in `session_start`, and shows the warning. While settings are not initialized, as in the install check, it registers no alias commands. With `OMP_COMMAND_ALIASES_CHECK` set it writes `checkText` to stderr once the factory is done, and without it nothing.
- `package.json`: what omp needs to load the package, `name`, `version` and `omp.extensions`, and what the npm package needs: `files` with the three source files, and `repository` with the exact GitHub URL, which trusted publishing requires to match the repository.
- `scripts/publish.sh`: the `publish` task. It publishes the version in `package.json` unless npm already has it. Only npm's E404 counts as not published, any other failure stops the release.
- `scripts/github-release.sh`: the `github-release` task, the same script as in the sibling extension omp-claude-permissions. It takes the lines under `## [<version>]` of `CHANGELOG.md` up to the next version heading or the link definitions, fails when there are none, and runs `gh release create v<version> --verify-tag` with them as the notes. A release that already exists is left alone, so the job can run again. Only gh's "release not found" counts as no release yet. `--dry-run` prints the notes and the command and does not call GitHub.
- `scripts/check-omp.sh`: the `check-omp` task, as "When omp changes" describes. It gets the release through curl, with `GITHUB_TOKEN` as a bearer token when it is set, reads the tag with node, installs the version with `mise install` and runs the path that `mise which --tool` gives. Each step that fails stops it with its own message. `.github/workflows/omp-compat.yml` runs the task. The token it passes is for that call to GitHub and for mise, which calls the GitHub API when its versions host does not answer (mise's "GitHub, GitLab, and Forgejo tokens" page). `jdx/mise-action` keeps its own token to itself, and anonymous calls from a shared runner share a low rate limit.

### How it ships

A release is a tag `v<version>` on `master`. CI runs the tests on every push to `master` and on pull requests. On a tag, the `publish` job of `release.yml` runs the tests, checks that the tag matches `package.json` and publishes the version to npm through npm trusted publishing, without a token (`mise run publish`). npm adds a provenance statement on its own. The `github-release` job then creates the GitHub release for the tag, with the version's section of `CHANGELOG.md` as its notes (`mise run github-release`). The two are separate jobs so that the one that publishes has only `contents: read` and `id-token: write`, and only the release job, which never sees the OIDC token, has `contents: write`.

The first version, 0.1.0, was published by hand with `npm login` and `mise run publish`, because the trusted publisher is set up in the settings of a package already on npm. Its settings name the user `rgeraskin`, the repository `omp-command-aliases` and the workflow `release.yml`. The tag `v0.1.0` was pushed as well, and its release run skipped the publish because the version was already there. 0.1.1 was the first version CI published.

`omp install omp-command-aliases` installs the latest version from npm. `omp install 'github:rgeraskin/omp-command-aliases#v<version>'` installs a release from GitHub and stays on it, and `omp install github:rgeraskin/omp-command-aliases` follows `master`. An install depends on the tag only, never on the GitHub release made for it.

## Verification

- `mise run test`: 37 tests, 24 on `src/aliases.ts` and 13 on `src/host.ts`, which fake a missing module, a missing export and a wrong shape, and check the lines of `checkText`. `actionlint`, with `shellcheck` on the path, finds nothing in the three workflows, and `shellcheck` finds nothing in the scripts.
- `npm pack --dry-run` lists LICENSE, README.md, package.json, src/aliases.ts, src/host.ts and src/index.ts. `mise run publish -- --dry-run` for 0.1.1 printed "omp-command-aliases@0.1.1 is not on npm yet, publishing." and ended with `+ omp-command-aliases@0.1.1` from the dry run. The same script for 0.1.0 printed that it skips the publish.
- `mise run github-release -- --dry-run` printed the `### Changed` section of 0.1.1 and the `gh release create v0.1.1 --title v0.1.1 --notes-file … --verify-tag` command. Run with `--dry-run` from worktrees of the tags, it printed "### Added" and "- Initial release." for `v0.1.0`, and the 0.1.1 section for `v0.1.1`. `shellcheck` finds nothing in the script.
- `scripts/publish.sh --dry-run`, run against a scratch `package.json` each time: for a version that is on npm it printed that it skips the publish and exited 0. For a missing version of an existing package and for a package that does not exist, `npm view` failed with E404 and the script went on to `npm publish --dry-run`. With the registry pointed at a closed local port it printed npm's connection error and "failed with something other than a 404, not publishing", and exited 1.
- The Bun embedded in omp 19.8.4 (`BUN_BE_BUN=1 omp install`, in a scratch folder) installed a public GitHub package that declares `files` from its `github:` spec, and put the whole repository tree into `node_modules`, tests and dotfiles included. A `git+file:` install of this clone did the same. `omp install` itself rejects a `git+file:` spec, so the Git path of `omp install` ran on this package only with the real install from GitHub below.
- Scratch omp profiles, omp 19.8.4 in a terminal under tmux, with no model configured. `omp install` linked the clone into a fresh profile and `omp plugin list` showed it. omp started without an extension error on screen or in the profile's log.
- `/a "hello"` opened the Annotate Text overlay with `a: annotate`, and again after a restart with `a: /annotate`.
- Edits to the profile's `config.yml` while omp ran: after `effort: annotate` was added, `/effort max` ran `/annotate max`. The same happened with the key written `/effort`. With the alias removed again, `/effort max` was the built-in command once more.
- A bare alias, `x: annotate`, before aliases were registered as commands: the menu highlighted `extended-context` and Enter ran it. Afterwards the menu showed the row `x  Alias for /annotate` on top, and Enter opened the annotate picker. `/x "note"` still opened the overlay.
- `/an: /annotate nofile` used bare: the menu showed `an  Alias for /annotate nofile`, and Enter ran `/annotate nofile`.
- `hotkeys: context`: the menu showed only the built-in `hotkeys` row, and Enter ran `/context`. Nothing about a conflict was on screen or in the log.
- An alias added while omp ran was not in the menu, and `/yy live` with it ran `/annotate live`. After `x` was removed while omp ran, bare `/x` showed the handler's warning.
- `omp config set` of another key kept the block in the file, and `omp install` accepted the GitHub specs in a dry run. Both were checked on the first version of the code and not repeated.
- The terminal checks above ran with a `package.json` that also had a `scripts` entry, since removed. With the current one, `omp install` linked the clone into a fresh profile and `omp plugin list` showed `omp-command-aliases@0.1.0`.
- A real install of the first commit from GitHub failed validation with "Settings not initialized". `omp install omp-command-aliases@file:<tarball>` with a tarball from `npm pack` of that commit failed the same way in a fresh profile. With the settings check in the factory, the same install of a new tarball printed "Installed omp-command-aliases@0.1.0". In that profile, omp started without an extension error on screen or in its log, `/a "note"` opened the Annotate Text overlay, and typing `/a` showed the row `a  Alias for /annotate` on top, where Enter opened the annotate picker.
- The extension with dynamic imports, installed from an `npm pack` tarball into a fresh profile: the install succeeded, omp started without a warning, `/a "note"` opened the overlay, typing `/a` showed `a  Alias for /annotate` and Enter opened the annotate picker. After `effort: annotate` was added while omp ran, `/effort max` ran `/annotate max`.
- Scratch copies of the package with one thing broken, each installed from its own tarball into its own profile. With the `config/settings` specifier changed, omp started and showed once "omp-command-aliases: this omp version changed the settings check, which the extension relies on, so aliases are off. Please report it at https://github.com/rgeraskin/omp-command-aliases/issues." `/effort max`, an alias in that profile, ran the built-in `/effort` twice, and `/a` had no row in the menu.
- With the `slash-commands/builtin-registry` specifier changed, omp showed once "omp-command-aliases: this omp version changed the list of built-in commands, which the extension relies on, but aliases still work. Please report it at https://github.com/rgeraskin/omp-command-aliases/issues." `/a "note"` opened the overlay, bare `/a` showed its row and ran `/annotate`. With `hotkeys: context`, the menu showed only the built-in `hotkeys` row, Enter ran `/context`, and omp's log had the line "Extension command 'hotkeys' … conflicts with built-in commands".
- With the settings scope made to throw from the second read on, omp started without a warning. The first `/effort max` ran the built-in command and showed once "omp-command-aliases: this omp version changed reading the settings, which the extension relies on, so aliases are off. Please report it at https://github.com/rgeraskin/omp-command-aliases/issues." The second ran it again without another warning.
- 0.1.0 was published once by hand with `mise run publish`. The release run of the tag `v0.1.0` logged "omp-command-aliases@0.1.0 is already on npm, skipping the publish." and succeeded.
- With the trusted publisher set up on npmjs.com, the release run of the tag `v0.1.1` passed the tests and the tag check, published without a token, and logged "Signed provenance statement with source and build information from GitHub Actions" and "+ omp-command-aliases@0.1.1". The registry showed 0.1.1 about a minute later, with `latest` on it.
- Before 0.1.1, in fresh scratch profiles, `omp install omp-command-aliases` (0.1.0 from npm) and `omp install 'github:rgeraskin/omp-command-aliases#v0.1.0'` both printed "✓ Installed omp-command-aliases@0.1.0". The npm copy held LICENSE, README.md, package.json and `src`, the GitHub copy the whole repository tree, and `src` was identical to the repository in both. In a terminal with the npm copy and `a: annotate`, typing `/a` showed the row `a  Alias for /annotate` on top of the menu, Enter opened the annotate source picker, and `/a "note"` opened the Annotate Text overlay.
- In a user profile, the linked clone was uninstalled and the package installed from npm. `omp plugin upgrade omp-command-aliases` then printed "Upgraded omp-command-aliases from 0.1.0 to 0.1.1", the installed `src` was identical to the repository, and `omp plugin doctor` reported no warnings or errors.
- `mise run check-omp` passed with omp 19.8.4, the latest release on 2026-12-20. The extension printed "missing: none", the aliases `{"both":"context","g":"annotate","model":"tools","p":"/export","t":"tools"}` and the commands `both, g, p, t`, `get_available_commands` listed `g`, `p` and `both` with their descriptions and no `model` alias, and `/t` came back as the tool list with `agentInvoked: false`.
- The first `omp-compat` run on GitHub failed with "No version is set for shim: omp" when the workflow ran `mise x oh-my-pi@latest -- mise run check-omp`. The same command failed the same way here once Homebrew's omp was off PATH: the local pass above had run Homebrew's omp. Inside a nested `mise exec`, `omp` was the shim, while the `mise x` around it had the install. The next version named omp in the task's `tools` and passed on GitHub with omp 19.8.4, but it relied on mise's `latest`, which the check no longer uses. On 2026-12-20 at 03:17 UTC `mise latest oh-my-pi` still answered 19.8.2 and hid two newer releases.
- With the version resolved by the check, `mise run check-omp` without Homebrew's omp on PATH printed "omp version: 19.8.4, from the latest release on GitHub, v19.8.4" and "omp: …/installs/oh-my-pi/19.8.4/omp, omp/19.8.4", and passed, without a token and with one. With empty mise data, cache and global configuration it downloaded 19.8.4 and passed, at 03:46 UTC on 2026-12-20, inside mise's 24-hour window for that release. `GITHUB_TOKEN=bad` stopped at "curl: (56) The requested URL returned error: 401" and "could not get the latest omp release from GitHub", and a scratch copy that asks for a repository that does not exist stopped the same way with 404. `OMP_VERSION=19.8.4` ran that version, `OMP_VERSION=0.0.0` stopped at "mise could not install omp 0.0.0", and `OMP_VERSION=latest` at "omp version latest is not a version number".
- In a scratch copy with the `config/registry` specifier changed, the check printed "missing: registry", "aliases read: none" and "commands: none", then "the extension misses a part of omp it relies on, or printed no check lines", and failed. In a copy whose `input` hook rewrote nothing, the first run passed and the prompt check failed with "omp did not run /t without a model": omp answered `/t` with the extension's own command, a plain success with no `agentInvoked` and no model events.
- `mise run check-omp` passed with omp 19.8.6, the latest release on 2026-12-20, before and after the key handler got its `try`. It printed "omp version: 19.8.6, from the latest release on GitHub, v19.8.6" and "missing: none". It starts omp in RPC mode, without a terminal, so it does not run the handler.
- The expansion on Space ran on omp 19.8.6 in a terminal under tmux on 2026-12-20, with an empty home and agent directory, a placeholder `ANTHROPIC_API_KEY` and nothing else from the environment. omp loaded the extension with `-e` from the working tree. No model was called, and in the implementer's runs Enter was pressed for `/new` only. The config held `a: annotate` and `ex: export --themes`.
- a. `/a`, then Space: the input read `/annotate` and omp listed the arguments of `/annotate`: `last`, `session`, `code-review`, `<file path>` and `"prompt text"`.
- b. BSpace: `/annotate` stayed and omp's command list replaced the argument rows.
- c. `two words`: typed as usual.
- d. `/ex`, then Space: `/export --themes`, with no menu under it.
- e. `/zz`, then Space: the input read `/zz` and nothing else.
- f. `/ab`, then Space: `/ab`. It starts with the alias `a` and was not expanded.
- g. `/a last`, then Space: `/annotate last`. The first Space expanded `/a`, the second changed nothing.
- h. `/new`, Enter, then `/a` and Space: `/annotate` and the argument rows, as in a.
- i. In Vim mode, `i`, `/a`, then Space: `/annotate` and the argument rows, the status line showing `INSERT`.
- j. In Vim mode, `/a`, Escape, Escape, then Space: `/a` and `NORMAL` in the status line, nothing expanded.
- k. With `stt.enabled: true`, `/a`, then Space with the `/` menu open: `/annotate` and the argument rows.
- l. With `stt.enabled: true`, `/a`, Escape, then Space: the input read `/a` and nothing expanded. Nothing on the screen says that speech-to-text is on, so a control run was added with the config of a to h: the keys of l gave `/annotate` and the argument rows. The `/a` of l comes from speech-to-text with the menu closed.
- The task review re-ran a, b, c, f, g, i and j on omp 19.8.6 with the committed source on 2026-12-20 and 2026-12-21, and all ended as above. For b the input line was not captured, so b was confirmed by omp's command list in the bottom rows only.
- Tab on an alias's row, on omp 19.8.6, with no Enter pressed: after `/a`, Tab left `/a` in the input, closed the menu and added a Space after the alias that the screen does not show. One BSpace brought the menu back. The Space that Tab inserts does not go through the handler: nothing was expanded and omp offered no arguments. After the BSpace, Space expanded `/a`.
- An alias added while omp runs: with `zz: tools` added to the config, `/zz` had no row of its own in the menu, and Space expanded it to `/tools`.
- An alias removed while omp runs: with `ex` removed from the config, its row stayed in the menu, and Space after `/ex` was typed as usual. The input read `/ex x` after an `x` was typed.
- The `try` of the handler, red and green, on omp 19.8.6 with `vimState` renamed in a copy of `src`, so that the handler threw on every Space. Without the `try`, the first Space ended omp with exit status 1, as "What omp offers an extension" describes. With it, `hi`, Space, `there` gave `hi there`, omp stayed on, and its logs held no line about an exception. Checks a and j with the fixed source ended as before.
- omp 19.4.2, run on 2026-12-21 by the re-review of Task 2 in a terminal under tmux on the release binary: without the handler's `try` it ended omp at the first Space, and with it `hi there` was in the input, and `/a` with Space stayed `/a`, with no warning and no log line.
- omp 19.8.6 in a terminal under tmux on 2026-12-21, with the setup of the runs above and a config of `a: annotate`, `zz: tools` and `export: export --themes`. `/export`, then Space: the input line read `/export [--themes] [path]`, the typed `/export`, not expanded, with omp's usage hint inline after it. `/zz`, then Space: the input read `/tools`. Then Enter, the only one of the run: omp showed its tool list, a table of "Available Tools", and its two logs held no error line. No model was called. omp left one worker daemon, started with omp, whose environment named the scratch agent directory.
- Cleaning up the terminal runs. omp can leave a worker daemon alive after its terminal closes. Runs with Enter and runs without Enter left one. It was told from other omp's daemons by the scratch agent directory in its environment, read with `ps -E` because `ps eww -p` printed none on 2026-12-21, and killed after the tmux server. The scratch directory was removed, a second time when the first removal failed with "Directory not empty".

## Not verified

- The `github-release` job in CI. It first runs on the next tag. The releases for `v0.1.0` and `v0.1.1` were created by hand, outside CI.
- omp started in a terminal with the 0.1.1 package from npm. The terminal checks of the fail-soft change ran on a local tarball before the version bump.
- 0.1.1 installed from GitHub by its tag, an install that follows `master`, and `omp plugin upgrade` of a Git install.
- A missing `pi.registerCommand` in a real omp, and `index.ts` for it is not tested. A missing settings registry ran in a real omp only through `check-omp`.
- The `omp-compat` workflow in CI with the version resolved by the check. Its runs so far used the earlier versions described in Verification. That mise there needs the token, and how GitHub counts activity for the 60 days, are taken from their docs and not tried.
- An answer from GitHub for a draft or a prerelease, which `releases/latest` does not give, and an older omp through `OMP_VERSION`: each omp release is about 300 MB, so only 19.8.4 and a version that does not exist were tried.
- `omp -p` and ACP sessions, so also the handler's warning there. RPC is covered by `check-omp` only. There the extension's own command produced no event on stdout, so its warning was not seen.
- The factory running again for a session bound in the same thread, such as a clone. `lookup` before `register` guards the setting, and nothing here exercised it.
- The weekly `omp-compat` check runs omp without a terminal and does not exercise the handler, so an omp update that changes the composer hooks is caught only in use.
- That Space stops expanding when the extension is disabled while omp runs. The extension drops the removal that `addKeyHandler` returns, in `session_start`, and by omp's source at `v19.8.6` the list of what a suspended extension stops contributing (`setSuspendedExtensions` in `extensibility/extensions/runner.ts`) does not name composer hooks, so Space would likely keep expanding. This was read and not run.
- What the "When omp changes" table leaves out. A composer without `addKeyHandler`: the call sits in `session_start`, outside the handler's `try`, and by omp's source omp's runner catches a throw there and shows an extension error, so omp goes on. A change that throws not at all, such as another key id or another name for insert mode, turns the expansion off in the same silence as a throw. Neither was run.
- The handler against omp's types. Nothing in the repository typechecks TypeScript, there is no tsconfig and no tsc, so its use of omp's API rests on omp 19.8.6 loading and running it.
- Whether the `draft.txt` that omp's crash leaves in the session directory holds the typed text.
- Enter on an alias added while omp runs, which the README says runs the command the menu highlights. The implementer's runs on omp 19.8.6 pressed Enter for `/new`, and once for `/tools` after an expansion.
- omp versions other than 19.8.4, 19.8.6 and 19.4.2. 19.8.4 ran the checks of the extension's earlier versions, 19.8.6 the expansion on Space and `check-omp`, and 19.4.2 two Space scenarios, with and without the handler's `try`. `check-omp` tries the latest release each week from now on.
- A draft that holds a chip or an image next to a bare alias. What `setEditorText` does to the attachment was not run.
- Undo after an expansion, which was not run either.

## Calls made along the way

1. The setting is `commandAliases`, a top-level block, not a file of the extension's own.
2. Typed arguments are appended after the target's own.
3. An alias with an empty or non-string target is ignored without a warning.
4. An alias may take the name of a built-in command.
5. Aliases are registered as commands once, when omp loads the extension. A new alias reaches the menu after a restart.
6. The command handler of an alias only warns. It cannot run the target where the hook does not run.
7. The package ships on npm through trusted publishing and from the same tags on GitHub. The npm name is held by the real package.
8. The first version is published by hand, and the workflow skips a version that npm already has.
9. A part of omp the extension relies on that is gone turns off only what depends on it, with one warning. Without the built-in names every alias is registered, because omp skips the built-in ones itself.
10. A bare alias expands on Space only when the input is the alias alone, because replacing the input moves the caret to its end.
11. Space in Vim's other modes leaves the input alone.
