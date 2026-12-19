// omp extension: slash command aliases from the `commandAliases` setting. README.md has the configuration.
import type { ExtensionAPI } from "@oh-my-pi/pi-coding-agent";
import { lookup, register, type AnySetting } from "@oh-my-pi/pi-coding-agent/config/registry";
import { isSettingsInitialized } from "@oh-my-pi/pi-coding-agent/config/settings";
import { BUILTIN_SLASH_COMMAND_RESERVED_NAMES } from "@oh-my-pi/pi-coding-agent/slash-commands/builtin-registry";
import { aliasCommands, expandAlias } from "./aliases.ts";

const SETTING = "commandAliases";

type Aliases = Readonly<Record<string, string>>;

export default function commandAliases(pi: ExtensionAPI) {
	// lookup first: the factory runs again for every session bound in this thread
	const setting: AnySetting = lookup(SETTING) ?? register({ id: SETTING, type: "record", default: {} });

	// A registered alias is listed in the `/` menu, so Enter on a bare alias submits it as typed and the input hook
	// below rewrites it. Built-in names are left out, omp would skip them. Aliases added later are listed after a restart.
	// `omp install` runs this factory to validate the package before omp's settings exist, and reading them then throws:
	// there are no aliases to list in that case.
	const aliases = isSettingsInitialized() ? (setting.get(pi.pi.settings) as Aliases) : {};
	const commands = aliasCommands(aliases, BUILTIN_SLASH_COMMAND_RESERVED_NAMES);
	for (const { name, target } of commands) {
		pi.registerCommand(name, {
			description: `Alias for /${target}`,
			// reached only where the input hook did not rewrite: omp -p, ACP, or an alias removed while omp runs
			handler: async (_args, ctx) => {
				ctx.ui.notify(`/${name} was not expanded: aliases expand in a terminal session, while they are in ${SETTING}.`, "warning");
			},
		});
	}

	pi.on("input", event => {
		// read on every input: omp caches the value per settings revision, so edits apply at once
		const text = expandAlias(event.text, setting.get(pi.pi.settings) as Aliases);
		return text === event.text ? undefined : { text };
	});
}
