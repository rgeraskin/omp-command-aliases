// omp extension: slash command aliases from the `commandAliases` setting. README.md has the configuration.
import type { ExtensionAPI, ExtensionContext } from "@oh-my-pi/pi-coding-agent";
import { aliasCommands, expandAlias, expandBareAlias } from "./aliases.ts";
import { type Aliases, type AliasSetting, checkText, type Part, loadHost, readAliases, warningText } from "./host.ts";

const SETTING = "commandAliases";

export default async function commandAliases(pi: ExtensionAPI) {
	const missing: Part[] = [];
	let reported = 0;
	// once per part: at session start for what failed to load, and later for a read that fails while omp runs
	const warn = (ctx: ExtensionContext) => {
		if (missing.length === reported || !ctx.hasUI) return;
		reported = missing.length;
		try {
			ctx.ui.notify(warningText(missing), "warning");
		} catch {
			// the warning must not break the input it is shown for
		}
	};
	let setting: AliasSetting | undefined;
	const settingsScope = () => pi.pi.settings;

	// registered before anything is loaded, so the hook is there whatever the imports do
	pi.on("session_start", (_event, ctx) => {
		warn(ctx);
		// omp emits `session_start` once per terminal and not again on `/new`, so the handler is added once
		const composer = ctx.ui.composer;
		if (!composer) return;
		composer.addKeyHandler(key => {
			try {
				if (key.id !== "space") return false;
				// in Vim's other modes Space moves the caret and must leave the input alone
				const vim = composer.vimState().mode;
				if (vim !== null && vim !== "insert") return false;
				const aliases = setting ? readAliases(setting, settingsScope) : undefined;
				const expanded = aliases ? expandBareAlias(ctx.ui.getEditorText(), aliases) : undefined;
				if (expanded === undefined) return false;
				// false hands the key back: omp types the Space and then offers the target's own arguments
				ctx.ui.setEditorText(expanded);
				return false;
			} catch {
				// omp calls a key handler with no catch, so a throw here would end omp
				return false;
			}
		});
	});
	pi.on("input", (event, ctx) => {
		if (!setting) return undefined;
		// read on every input: omp caches the value per settings revision, so edits apply at once
		const aliases = readAliases(setting, settingsScope);
		if (!aliases) {
			setting = undefined;
			missing.push("settingsRead");
			warn(ctx);
			return undefined;
		}
		const text = expandAlias(event.text, aliases);
		return text === event.text ? undefined : { text };
	});

	// omp awaits the factory, in a session and in the install check alike. None of these modules is documented for
	// extensions, so each may be gone in another omp version.
	const host = await loadHost(
		{
			registry: () => import("@oh-my-pi/pi-coding-agent/config/registry"),
			settings: () => import("@oh-my-pi/pi-coding-agent/config/settings"),
			builtins: () => import("@oh-my-pi/pi-coding-agent/slash-commands/builtin-registry"),
		},
		SETTING,
	);
	missing.push(...host.missing);
	setting = host.setting;

	// A registered alias is listed in the `/` menu, so Enter on a bare alias submits it as typed and the input hook
	// rewrites it. Built-in names are left out, and when this omp no longer exports them omp skips those names itself.
	// Aliases added later are listed after a restart.
	const listAliases = (): { aliases?: Aliases; commands: string[] } => {
		// `omp install` runs this factory before omp's settings exist: there are no aliases to list then
		if (!setting || !host.settingsReady()) return { commands: [] };
		const aliases = readAliases(setting, settingsScope);
		if (!aliases) {
			setting = undefined;
			missing.push("settingsRead");
			return { commands: [] };
		}
		if (typeof pi.registerCommand !== "function") {
			missing.push("registerCommand");
			return { aliases, commands: [] };
		}
		const commands = aliasCommands(aliases, host.reserved ?? new Set());
		for (const { name, target } of commands) {
			pi.registerCommand(name, {
				description: `Alias for /${target}`,
				// reached only where the input hook did not rewrite: omp -p, ACP, or an alias removed while omp runs
				handler: async (_args, ctx) => {
					ctx.ui.notify(`/${name} was not expanded: aliases expand in a terminal session, while they are in ${SETTING}.`, "warning");
				},
			});
		}
		return { aliases, commands: commands.map(command => command.name) };
	};
	const listed = listAliases();
	// for scripts/check-omp.sh, which runs this extension in the latest omp release
	if (process.env.OMP_COMMAND_ALIASES_CHECK) process.stderr.write(checkText(missing, listed.aliases, listed.commands));
}
