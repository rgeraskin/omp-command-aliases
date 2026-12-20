import assert from "node:assert/strict";
import { test } from "node:test";
import { checkText, ISSUES, loadHost, readAliases, warningText, type Imports } from "../src/host.ts";

function fakeSetting(value: unknown = { a: "annotate" }) {
	return { get: () => value };
}

// an omp whose modules can be taken away (undefined) or replaced by another shape
function fakeOmp(overrides: Partial<Record<keyof Imports, unknown>> = {}) {
	const setting = fakeSetting();
	const registered: unknown[] = [];
	const modules: Record<keyof Imports, unknown> = {
		registry: {
			lookup: () => undefined,
			register: (definition: unknown) => {
				registered.push(definition);
				return setting;
			},
		},
		settings: { isSettingsInitialized: () => true },
		builtins: { BUILTIN_SLASH_COMMAND_RESERVED_NAMES: new Set(["help"]) },
		...overrides,
	};
	const load = (key: keyof Imports) => async () => {
		if (modules[key] === undefined) throw new Error(`Cannot find module for ${key}`);
		return modules[key];
	};
	const imports: Imports = { registry: load("registry"), settings: load("settings"), builtins: load("builtins") };
	return { imports, setting, registered };
}

test("uses every part when omp offers them all", async () => {
	const omp = fakeOmp();
	const host = await loadHost(omp.imports, "commandAliases");
	assert.equal(host.setting, omp.setting);
	assert.equal(host.settingsReady(), true);
	assert.deepEqual([...(host.reserved ?? [])], ["help"]);
	assert.deepEqual(host.missing, []);
	assert.deepEqual(omp.registered, [{ id: "commandAliases", type: "record", default: {} }]);
});

test("takes a setting that is already registered instead of registering it again", async () => {
	const existing = fakeSetting();
	const omp = fakeOmp({ registry: { lookup: () => existing, register: () => assert.fail("registered twice") } });
	const host = await loadHost(omp.imports, "commandAliases");
	assert.equal(host.setting, existing);
});

test("turns aliases off when the settings registry module is gone", async () => {
	const host = await loadHost(fakeOmp({ registry: undefined }).imports, "commandAliases");
	assert.equal(host.setting, undefined);
	assert.deepEqual(host.missing, ["registry"]);
});

test("turns aliases off when the registry lost an export", async () => {
	const host = await loadHost(fakeOmp({ registry: { lookup: () => undefined } }).imports, "commandAliases");
	assert.equal(host.setting, undefined);
	assert.deepEqual(host.missing, ["registry"]);
});

test("turns aliases off when the registered setting cannot be read", async () => {
	const omp = fakeOmp({ registry: { lookup: () => ({ value: 1 }), register: () => undefined } });
	const host = await loadHost(omp.imports, "commandAliases");
	assert.equal(host.setting, undefined);
	assert.deepEqual(host.missing, ["registry"]);
});

test("turns aliases off when registering the setting throws", async () => {
	const omp = fakeOmp({ registry: { lookup: () => undefined, register: () => { throw new Error("changed"); } } });
	const host = await loadHost(omp.imports, "commandAliases");
	assert.equal(host.setting, undefined);
	assert.deepEqual(host.missing, ["registry"]);
});

test("turns aliases off when the settings check is gone", async () => {
	const host = await loadHost(fakeOmp({ settings: { somethingElse: true } }).imports, "commandAliases");
	assert.equal(host.setting, undefined);
	assert.equal(host.settingsReady(), false);
	assert.deepEqual(host.missing, ["settingsCheck"]);
});

test("keeps aliases when only the built-in names are gone", async () => {
	const omp = fakeOmp({ builtins: { BUILTIN_SLASH_COMMAND_RESERVED_NAMES: ["help"] } });
	const host = await loadHost(omp.imports, "commandAliases");
	assert.equal(host.setting, omp.setting);
	assert.equal(host.reserved, undefined);
	assert.deepEqual(host.missing, ["reserved"]);
});

test("reads the aliases, or nothing when the read throws or returns no record", () => {
	assert.deepEqual(readAliases(fakeSetting(), () => ({})), { a: "annotate" });
	assert.equal(readAliases({ get: () => { throw new Error("changed"); } }, () => ({})), undefined);
	assert.equal(readAliases(fakeSetting(), () => { throw new Error("no settings"); }), undefined);
	assert.equal(readAliases(fakeSetting("text"), () => ({})), undefined);
});

test("warns that aliases are off when a part they need is missing", () => {
	assert.equal(
		warningText(["settingsCheck", "reserved"]),
		`omp-command-aliases: this omp version changed the settings check and the list of built-in commands, which the extension relies on, so aliases are off. Please report it at ${ISSUES}.`,
	);
});

test("warns that bare aliases are not in the menu when commands cannot be registered", () => {
	assert.equal(
		warningText(["registerCommand"]),
		`omp-command-aliases: this omp version changed command registration, which the extension relies on, so aliases work only with an argument after them. Please report it at ${ISSUES}.`,
	);
});

test("warns that aliases still work when only the built-in names are missing", () => {
	assert.equal(
		warningText(["reserved"]),
		`omp-command-aliases: this omp version changed the list of built-in commands, which the extension relies on, but aliases still work. Please report it at ${ISSUES}.`,
	);
});

test("reports for the omp check what is missing, the aliases read sorted by name and the commands registered", () => {
	assert.equal(
		checkText([], { t: "tools", both: "context", g: "annotate" }, ["t", "both", "g"]),
		[
			"omp-command-aliases: missing: none",
			'omp-command-aliases: aliases read: {"both":"context","g":"annotate","t":"tools"}',
			"omp-command-aliases: commands: both, g, t",
			"",
		].join("\n"),
	);
	assert.equal(
		checkText(["registry", "reserved"], undefined, []),
		[
			"omp-command-aliases: missing: registry, reserved",
			"omp-command-aliases: aliases read: none",
			"omp-command-aliases: commands: none",
			"",
		].join("\n"),
	);
});
