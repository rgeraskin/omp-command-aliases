type Aliases = Readonly<Record<string, string>>;

// a command name: no whitespace, and no slash in front of it
const NAME = /^[^\s/]\S*$/;

/** The command `name` runs: the key may be written `a` or `/a` and `a` wins, a leading slash on the target is dropped. */
function resolveAlias(name: string, aliases: Aliases): string | undefined {
	const key = [name, `/${name}`].find(spelling => Object.hasOwn(aliases, spelling));
	const target = key === undefined ? undefined : aliases[key];
	return (typeof target === "string" && target.replace(/^\//, "")) || undefined;
}

/** `/name rest` runs `/target rest` when `name` is an alias, else the text stays as typed. */
export function expandAlias(text: string, aliases: Aliases): string {
	const match = text.match(/^\/([^\s/]\S*)([\s\S]*)$/);
	const target = match ? resolveAlias(match[1], aliases) : undefined;
	return match && target ? `/${target}${match[2]}` : text;
}

/** `/alias` and nothing else becomes `/target` for the Space typed after it, else there is nothing to expand to, also for an alias whose target Enter would expand again. */
export function expandBareAlias(text: string, aliases: Aliases): string | undefined {
	// omp replaces the whole input and puts the caret at its end, so anything with whitespace in it is left alone.
	if (/\s/.test(text)) return undefined;
	const expanded = expandAlias(text, aliases);
	// Enter reads the input again, so a target that is itself an alias would be rewritten twice
	return expanded === text || expandAlias(expanded, aliases) !== expanded ? undefined : expanded;
}

/** The aliases to register as commands, each under its plain name, without the names in `reserved`. */
export function aliasCommands(aliases: Aliases, reserved: ReadonlySet<string>): { name: string; target: string }[] {
	const names = new Set(Object.keys(aliases).map(key => key.replace(/^\//, "")));
	return [...names].flatMap(name => {
		const target = NAME.test(name) && !reserved.has(name) ? resolveAlias(name, aliases) : undefined;
		return target ? [{ name, target }] : [];
	});
}
