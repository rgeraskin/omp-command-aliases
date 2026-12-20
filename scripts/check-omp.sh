#!/usr/bin/env bash
# Loads the extension into the omp on PATH in RPC mode, without a model call. `mise run check-omp` puts the latest omp
# release there. Fails unless the extension loaded, found every part of omp it relies on (src/host.ts), read the aliases
# from both the global and the project settings, registered them as commands, and an alias sent as a prompt was
# rewritten to the command it stands for.
set -euo pipefail

root=$(cd "$(dirname "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/project/.omp" "$work/home" "$work/agent"
# `model` is a built-in name, so it is read but not registered. The project adds `p` and repoints `both`.
cat >"$work/agent/config.yml" <<'EOF'
commandAliases:
  g: annotate
  both: review
  t: tools
  model: tools
EOF
cat >"$work/project/.omp/config.yml" <<'EOF'
commandAliases:
  p: /export
  both: context
EOF
cd "$work/project"

fail() {
	echo "$1" >&2
	exit 1
}

# rpc REQUESTS: runs omp with the extension and REQUESTS (JSON lines) on stdin, its output in $work/out and $work/err.
# omp starts only with a model credential, so it gets a placeholder. Nothing else from this environment reaches it,
# so it cannot pick a real provider: env -i drops every other credential, and HOME and the agent directory are empty.
rpc() {
	printf '%s\n' "$@" |
		env -i PATH="$PATH" TMPDIR="${TMPDIR:-/tmp}" HOME="$work/home" XDG_CONFIG_HOME="$work/home/.config" \
			PI_CODING_AGENT_DIR="$work/agent" AWS_CONFIG_FILE=/dev/null AWS_SHARED_CREDENTIALS_FILE=/dev/null \
			ANTHROPIC_API_KEY=placeholder OMP_COMMAND_ALIASES_CHECK=1 \
			"$omp" --mode rpc --no-ui -e "$root/src/index.ts" >"$work/out" 2>"$work/err" || {
		cat "$work/err" >&2
		fail "omp exited with an error"
	}
	cat "$work/err"
	if grep -q '"type":"extension_error"' "$work/out"; then
		grep '"type":"extension_error"' "$work/out" >&2
		fail "the extension failed to load"
	fi
}
# has TEXT MESSAGE: fails with MESSAGE unless omp's RPC output has TEXT
has() { grep -qF "$1" "$work/out" || fail "$2"; }

# a mise shim means no omp from the task: it would run whatever omp mise or PATH falls back to, if any
omp=$(command -v omp) || fail "no omp on PATH: run this as mise run check-omp"
case $omp in */shims/omp) fail "omp on PATH is the mise shim $omp: run this as mise run check-omp" ;; esac
echo "omp: $omp, $("$omp" --version)"
rpc '{"id":"1","type":"get_state"}' '{"id":"2","type":"get_available_commands"}'
has '"command":"get_state","success":true' "omp did not answer get_state"
grep -qxF 'omp-command-aliases: missing: none' "$work/err" ||
	fail "the extension misses a part of omp it relies on, or printed no check lines"
grep -qxF 'omp-command-aliases: aliases read: {"both":"context","g":"annotate","model":"tools","p":"/export","t":"tools"}' "$work/err" ||
	fail "the extension did not read the aliases from both settings layers"
grep -qxF 'omp-command-aliases: commands: both, g, p, t' "$work/err" || fail "the extension did not register the aliases"
has '"command":"get_available_commands","success":true' "omp did not answer get_available_commands"
has '{"name":"g","description":"Alias for /annotate"' "omp does not list the alias /g"
has '{"name":"p","description":"Alias for /export"' "omp does not list the project alias /p"
has '{"name":"both","description":"Alias for /context"' "omp does not list /both as the project repoints it"
if grep -qF '{"name":"model","description":"Alias for' "$work/out"; then fail "omp lists an alias named after a built-in"; fi

# Sent only now that /t is known to be read and registered: if omp did not rewrite it, the extension's own /t command
# would answer, so the prompt cannot reach a model. Rewritten, it runs /tools, which omp answers itself.
rpc '{"id":"3","type":"prompt","message":"/t"}'
has '"command":"prompt","success":true,"data":{"agentInvoked":false}' "omp did not run /t without a model"
has '"type":"command_output"' "omp did not rewrite /t to /tools"
echo "ok: the extension loads, finds every part of omp it uses, reads aliases from both layers, registers them, and /t runs /tools"
