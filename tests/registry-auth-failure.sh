#!/usr/bin/env bash
set -euo pipefail

fixture=$(mktemp -d)
trap 'rm -rf -- "$fixture"' EXIT
mkdir "$fixture/bin" "$fixture/runner"
export PATH="$fixture/bin:$PATH"
export RUNNER_TEMP="$fixture/runner"
export MCP_REGISTRY_AWS_ROLE_ARN=role-fixture
export MCP_REGISTRY_AWS_SECRET_ID=secret-fixture
export AWS_DEFAULT_REGION=region-fixture
export ACTIONS_ID_TOKEN_REQUEST_URL=https://example.invalid/oidc
export ACTIONS_ID_TOKEN_REQUEST_TOKEN=token-fixture

cat > "$fixture/bin/curl" <<'STUB'
#!/usr/bin/env bash
if [[ " $* " == *' --output '* ]]; then
  exit 0
fi
read -r authorization
[[ "$authorization" == 'Authorization: Bearer token-fixture' ]] || exit 2
echo "$authorization" >&2
exit 1
STUB

cat > "$fixture/bin/sha256sum" <<'STUB'
#!/usr/bin/env bash
cat >/dev/null
STUB

cat > "$fixture/bin/tar" <<'STUB'
#!/usr/bin/env bash
printf '#!/usr/bin/env bash\n[[ "$1" == --version ]]\n' > "$4/mcp-publisher"
chmod +x "$4/mcp-publisher"
STUB

cat > "$fixture/bin/aws" <<'STUB'
#!/usr/bin/env bash
touch "$RUNNER_TEMP/aws-called"
exit 1
STUB

chmod +x "$fixture/bin/"*
if bash .github/scripts/publish-registry.sh > "$fixture/log" 2>&1; then
  echo 'Expected authentication to fail' >&2
  exit 1
fi
grep -q 'Could not obtain a GitHub OIDC token' "$fixture/log"
if grep -q 'token-fixture' "$fixture/log" || [[ -n "$(ls -A "$RUNNER_TEMP")" ]]; then
  echo 'Authentication failure leaked credentials, called AWS, or left temporary files' >&2
  exit 1
fi
