# 0001. Aliases in omp's settings, listed as commands, shipped on npm and GitHub

## Context

omp has no aliases. It looks up its built-in commands before a prompt reaches the session, a command file cannot take a built-in's name and only turns into a prompt, and `sendUserMessage` skips command dispatch. The alias packages written for Pi wrap the editor through `ctx.ui.getEditorComponent()`, which omp does not have. A key in `config.yml` that omp does not know is not a setting until something registers it.

The `input` hook runs before omp interprets commands, but a bare alias such as `/x` never reaches it on its own: omp's `/` menu is still open, knows no command `x`, and Enter runs the closest name it highlights. The menu ranks an exact name match above a prefix match and lists the commands that extensions register with `pi.registerCommand`. omp builds the menu when it starts, and an extension has no call that rebuilds it later. omp skips an extension command named after a built-in command, and `pi.getCommands()` does not list the built-in commands.

`omp install` takes an npm package, a Git spec such as `github:org/repo#ref`, or a local path. It installs a Git spec with its embedded Bun, which takes the whole repository tree. `omp plugin upgrade` moves an npm plugin to its latest published version and fetches a Git plugin again at the ref it was installed with.

A bare name such as `omp install omp-command-aliases` is looked up on npm, and the name `omp-command-aliases` is free there. Anyone could publish a look-alike under it, and a colleague who types the short name would install that instead. An omp extension runs with the user's rights and sees what is typed into the session. npm trusted publishing lets a GitHub Actions workflow publish over OIDC without a token, once the package's settings on npmjs.com name the repository and the workflow file.

## Decision

- The extension registers `commandAliases` as a record setting in omp's settings registry when omp loads it. The aliases sit in `config.yml`, global and per project, and omp merges them alias by alias. In the `input` hook the extension reads the setting and rewrites `/alias rest` into `/target rest`, so built-in commands are reached as well.
- When omp loads the extension, it registers every alias as a command with the description "Alias for /target". Typed bare, the alias wins the menu by exact match, Enter submits it as typed, and the hook rewrites it. An alias named after a built-in command is not registered, the extension leaves out the names in `BUILTIN_SLASH_COMMAND_RESERVED_NAMES`, the set omp itself uses for that check. Such an alias already wins the menu through the built-in's row. The handler of an alias command runs only where the hook did not rewrite, in `omp -p`, in ACP or for an alias removed while omp runs, and it only shows a warning.
- The package ships on npm and on GitHub, so the real package owns its name on npm. A release is a tag `v<version>` on `master`, and the release workflow publishes that version to npm through trusted publishing, without a token. The first version, 0.1.0, is published once by hand, because the trusted publisher is set up in the settings of a package already on npm. The workflow skips a version that is already on npm, so the tag of 0.1.0 passes. Users install with `omp install omp-command-aliases` or with `omp install 'github:rgeraskin/omp-command-aliases#v<version>'`, and both give the code of the same tag.

## Alternatives

- **A JSON file of the extension's own**, as the Pi packages do. A second place that configures omp, no merge with the project file, and no reload while omp runs.
- **An extension command per alias that forwards through `sendUserMessage`.** In omp that call submits text without command dispatch, so a built-in command is never reached. The same holds for running the target from the handler of an alias command.
- **Wrapping the editor, as the Pi packages do.** omp has no `getEditorComponent`.
- **Leaving bare aliases to the menu.** The user has to type an argument after the alias or pick names whose closest match is the target.
- **Registering commands again whenever the setting changes.** The command map would follow, but the menu would not, because an extension cannot rebuild it, and it would need a listener on omp's global settings that outlives the session.
- **Letting omp skip the built-in names itself.** It works the same, but every such alias leaves a skipped-command diagnostic behind, and a log line where there is no UI.
- **GitHub only.** No npm account and no publisher setup, but the name on npm would stay free for a look-alike that the short install command would find.
- **npm with an access token in a repository secret.** It works from the first version, but it is a long-lived secret that can publish the package and leaks with the repository's secrets. npm no longer issues automation tokens, and a token that skips two-factor authentication is a weaker setting the package would have to allow.
- **A single publish by hand to hold the name, left to go stale.** It closes the look-alike risk, but users of the short name would stay on an old version while GitHub moves on.

## Consequences

- `omp config get` and `omp config set` do not know the key. The file is edited by hand.
- Registering a setting from an extension is not in omp's documentation, which describes `lookup` and `all` only. The extension also imports `slash-commands/builtin-registry`, which is not documented for extensions either. An omp update can move both.
- The rewrite happens only where the `input` hook runs: a terminal session and RPC prompts.
- The menu follows the aliases of the moment omp started. An alias added later works at once with an argument, and bare after a restart. A removed alias stays in the menu until a restart and only warns.
- An install pinned to a tag stays on it until it is installed again with a newer tag. An install without a ref follows `master`.
- The npm package needs an npm account, a trusted publisher on npmjs.com and a manual first publish. A new trusted publisher has to complete its first publish within two days, and its fields are not checked until CI publishes.
- `files` in `package.json` decides what the npm package carries. A Git install takes the whole repository tree regardless.
