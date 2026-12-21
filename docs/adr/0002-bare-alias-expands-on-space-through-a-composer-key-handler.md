# 0002. A bare alias expands on Space through a composer key handler

## Context

Enter runs a bare alias ([ADR 0001](0001-aliases-in-omp-settings-listed-as-commands-shipped-on-npm-and-github.md)), but omp knows the command `a`, not its target, so it offers no argument completion or hint for `/annotate`.

omp documents composer hooks: `ctx.ui.composer.addKeyHandler` sees every key before omp's own bindings and `true` takes the key. By omp's source, `ctx.ui.setEditorText` replaces the input and puts the caret at its end, no call reads or moves the caret, and omp calls a composer key handler with no catch, so a throw inside the handler ends omp.

## Decision

- In `session_start` the extension adds a key handler to the composer. For Space, when the input is `/alias` and nothing else, it replaces the input with `/target` and returns `false`, so omp types the Space and runs its own completion for the target, unless the target's command is an alias itself, which Enter would expand a second time. Space in Vim's other modes leaves the input alone. Enter on a bare alias runs its target through the `input` hook as before.
- The handler's body runs in one `try`, because omp calls a key handler with no catch and a throw would end omp.

## Alternatives

- **`pi.registerShortcut("space")`.** By omp's source, a bound chord is taken before it is typed and the handler's result is not read (`modes/controllers/input-controller.ts`), so the extension would type every Space itself, with the caret at the end. Space is also the default key of push-to-talk, `app.stt.pushToTalk`.
- **`getArgumentCompletions` on each alias command.** omp would offer arguments for `/a `, but the input would keep showing the alias and never the command that runs. Whether a built-in command's completions can be handed over this way was not examined.
- **Rewriting on every Space, arguments included.** Replacing the input moves the caret to its end, so a Space typed inside an argument would land at the end.

## Consequences

- The expansion needs a terminal session. `ctx.ui.composer` is absent in RPC, `omp -p` and ACP.
- With speech-to-text on, omp types Space for push-to-talk before any key handler sees it while the `/` menu is closed. The alias stays as typed and Enter still expands it.
- Tab on an alias's row inserts the alias as typed.
- Where Space expands an alias, the input shows the command that runs from then on.
- The weekly `omp-compat` check runs omp without a terminal and does not exercise the handler. Unlike the three modules the extension imports, the composer hooks are documented for extensions.
- The `try` hides every throw of the handler. When a call inside it throws, Space is typed as usual and nothing reports it, whatever the cause. omp 19.4.2 and older have no `ctx.ui.composer.vimState`, which the handler reads to leave Vim's other modes alone, so there the expansion is off that way.
