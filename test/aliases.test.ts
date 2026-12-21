import assert from "node:assert/strict";
import { test } from "node:test";
import { aliasCommands, expandAlias, expandBareAlias } from "../src/aliases.ts";

const aliases = { a: "annotate", ex: "export --themes" };

test("runs the target command with the typed arguments", () => {
	assert.equal(expandAlias('/a "hello world"', aliases), '/annotate "hello world"');
});

test("leaves a name that is only a prefix of an alias alone", () => {
	assert.equal(expandAlias("/ab", aliases), "/ab");
});

test("rewrites only a slash command at the start of the input", () => {
	assert.equal(expandAlias('look at /a "x"', aliases), 'look at /a "x"');
});

test("ignores names the alias record inherits from Object.prototype", () => {
	assert.equal(expandAlias("/constructor", aliases), "/constructor");
});

test("ignores an alias whose target is not a non-empty string", () => {
	assert.equal(expandAlias("/a", { a: "" }), "/a");
	assert.equal(expandAlias("/a", { a: 3 as unknown as string }), "/a");
});

test("drops a leading slash from the target", () => {
	assert.equal(expandAlias('/a "x"', { a: "/annotate" }), '/annotate "x"');
});

test("ignores a target that is only a slash", () => {
	assert.equal(expandAlias("/a", { a: "/" }), "/a");
});

test("accepts a key written with a leading slash", () => {
	assert.equal(expandAlias('/a "x"', { "/a": "annotate" }), '/annotate "x"');
});

test("prefers the plain key when both spellings are present", () => {
	assert.equal(expandAlias("/a", { "/a": "review", a: "annotate" }), "/annotate");
});

test("does not read a doubled slash as a slash in the key", () => {
	assert.equal(expandAlias("//a", { "/a": "annotate" }), "//a");
});

test("appends the typed arguments after the target's own", () => {
	assert.equal(expandAlias("/ex session.html", aliases), "/export --themes session.html");
});

test("keeps the lines typed after the alias", () => {
	assert.equal(expandAlias("/a one\ntwo", aliases), "/annotate one\ntwo");
});

test("does not expand an alias that points at another alias", () => {
	assert.equal(expandAlias("/x", { x: "a", a: "annotate" }), "/a");
});

test("expands a draft that is the alias alone, for the Space typed after it", () => {
	assert.equal(expandBareAlias("/a", aliases), "/annotate");
	assert.equal(expandBareAlias("/ex", aliases), "/export --themes");
});

test("leaves a draft that holds anything besides the alias", () => {
	assert.equal(expandBareAlias("/a last", aliases), undefined);
	assert.equal(expandBareAlias("look at /a", aliases), undefined);
	assert.equal(expandBareAlias(" /a", aliases), undefined);
	assert.equal(expandBareAlias("/a\n", aliases), undefined);
});

test("leaves a draft that is no alias", () => {
	assert.equal(expandBareAlias("two words", aliases), undefined);
	assert.equal(expandBareAlias("", aliases), undefined);
	assert.equal(expandBareAlias("/ab", aliases), undefined);
	assert.equal(expandBareAlias("/a", {}), undefined);
	assert.equal(expandBareAlias("/a", { a: "" }), undefined);
});

test("reads the key and the target as the input hook does", () => {
	assert.equal(expandBareAlias("/a", { "/a": "annotate" }), "/annotate");
	assert.equal(expandBareAlias("/a", { a: "/annotate" }), "/annotate");
});

test("expands the alias that was typed, not one it starts with", () => {
	assert.equal(expandBareAlias("/an", { a: "annotate", an: "review" }), "/review");
	assert.equal(expandBareAlias("/a", { a: "annotate", an: "review" }), "/annotate");
});

test("leaves an alias whose target Enter would expand a second time", () => {
	assert.equal(expandBareAlias("/export", { export: "export --themes" }), undefined);
	assert.equal(expandBareAlias("/x", { x: "a", a: "annotate" }), undefined);
});

test("lists every alias as a command with its target", () => {
	assert.deepEqual(aliasCommands(aliases, new Set()), [
		{ name: "a", target: "annotate" },
		{ name: "ex", target: "export --themes" },
	]);
});

test("lists a slashed key once, under its plain name, the plain key winning", () => {
	assert.deepEqual(aliasCommands({ "/a": "review", a: "annotate", "/b": "/new" }, new Set()), [
		{ name: "a", target: "annotate" },
		{ name: "b", target: "new" },
	]);
});

test("does not list a name that is reserved for a built-in command", () => {
	assert.deepEqual(aliasCommands({ help: "annotate", a: "annotate" }, new Set(["help"])), [
		{ name: "a", target: "annotate" },
	]);
});

test("does not list an alias whose target is ignored", () => {
	assert.deepEqual(aliasCommands({ a: "", b: 3 as unknown as string, c: "/" }, new Set()), []);
});

test("does not list a name that cannot be typed as a command", () => {
	assert.deepEqual(aliasCommands({ "a b": "annotate", "": "annotate", "/": "annotate", "//a": "annotate" }, new Set()), []);
});
