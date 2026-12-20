// What the extension takes from omp beyond the documented extension API, loaded so that a part omp moved or renamed
// switches off only what depends on it. No omp imports here: index.ts passes the imports in, each with a literal
// specifier, because omp resolves an extension's `@oh-my-pi/...` imports by rewriting the literal specifiers in its source.

/** One import per omp module the extension uses. */
export interface Imports {
	registry: () => Promise<unknown>;
	settings: () => Promise<unknown>;
	builtins: () => Promise<unknown>;
}
export type Aliases = Readonly<Record<string, string>>;
export interface AliasSetting {
	get(scope: unknown): unknown;
}

export const ISSUES = "https://github.com/rgeraskin/omp-command-aliases/issues";

// each part omp can take away, what it is called in the warning and what stops working without it
const PARTS = {
	registry: { name: "the settings registry", loses: "aliases" },
	settingsCheck: { name: "the settings check", loses: "aliases" },
	settingsRead: { name: "reading the settings", loses: "aliases" },
	registerCommand: { name: "command registration", loses: "menu" },
	reserved: { name: "the list of built-in commands", loses: "nothing" },
} as const;
export type Part = keyof typeof PARTS;

export interface Host {
	/** The `commandAliases` setting, or undefined when aliases cannot be read in this omp. */
	setting?: AliasSetting;
	settingsReady: () => boolean;
	/** Built-in command names, or undefined when this omp no longer exports them. */
	reserved?: ReadonlySet<string>;
	missing: Part[];
}

type Module = Record<string, unknown> | undefined;

async function load(importModule: () => Promise<unknown>): Promise<Module> {
	try {
		const module = await importModule();
		return typeof module === "object" && module !== null ? (module as Record<string, unknown>) : undefined;
	} catch {
		return undefined;
	}
}

function aliasSetting(registry: Module, id: string): AliasSetting | undefined {
	const { lookup, register } = registry ?? {};
	if (typeof lookup !== "function" || typeof register !== "function") return undefined;
	try {
		// lookup first: the factory runs again for every session bound in this thread
		const setting = lookup(id) ?? register({ id, type: "record", default: {} });
		return typeof setting?.get === "function" ? (setting as AliasSetting) : undefined;
	} catch {
		return undefined;
	}
}

export async function loadHost(imports: Imports, id: string): Promise<Host> {
	const [registry, settings, builtins] = await Promise.all([imports.registry, imports.settings, imports.builtins].map(load));
	const missing: Part[] = [];
	const setting = aliasSetting(registry, id);
	if (!setting) missing.push("registry");
	const ready = settings?.isSettingsInitialized;
	if (typeof ready !== "function") missing.push("settingsCheck");
	const reserved = builtins?.BUILTIN_SLASH_COMMAND_RESERVED_NAMES;
	const reservedOk = reserved instanceof Set;
	if (!reservedOk) missing.push("reserved");
	return {
		setting: typeof ready === "function" ? setting : undefined,
		settingsReady: typeof ready === "function" ? () => ready() === true : () => false,
		reserved: reservedOk ? (reserved as ReadonlySet<string>) : undefined,
		missing,
	};
}

/** The aliases, or undefined when reading them failed. `scope` is a function because getting omp's settings can throw as well. */
export function readAliases(setting: AliasSetting, scope: () => unknown): Aliases | undefined {
	try {
		const value = setting.get(scope());
		return typeof value === "object" && value !== null ? (value as Aliases) : undefined;
	} catch {
		return undefined;
	}
}

export function warningText(missing: readonly Part[]): string {
	const names = missing.map(part => PARTS[part].name);
	const what = names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0];
	const losses = new Set(missing.map(part => PARTS[part].loses));
	const effect = losses.has("aliases")
		? "so aliases are off"
		: losses.has("menu")
			? "so aliases work only with an argument after them"
			: "but aliases still work";
	return `omp-command-aliases: this omp version changed ${what}, which the extension relies on, ${effect}. Please report it at ${ISSUES}.`;
}

/** What `scripts/check-omp.sh` looks for: the parts missing in this omp, the aliases read and the commands registered. */
export function checkText(missing: readonly Part[], aliases: Aliases | undefined, commands: readonly string[]): string {
	const sorted = aliases && JSON.stringify(Object.fromEntries(Object.entries(aliases).sort(([a], [b]) => (a < b ? -1 : 1))));
	return [
		`missing: ${missing.join(", ") || "none"}`,
		`aliases read: ${sorted ?? "none"}`,
		`commands: ${[...commands].sort().join(", ") || "none"}`,
	]
		.map(line => `omp-command-aliases: ${line}\n`)
		.join("");
}
