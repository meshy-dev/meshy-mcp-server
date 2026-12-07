#!/usr/bin/env bash
set +x
set -euo pipefail
umask 077

fail() {
  echo "::error::$1" >&2
  exit 1
}

publisher_home=$(mktemp -d "${RUNNER_TEMP:?}/mcp-publisher.XXXXXX")
trap 'rm -rf -- "$publisher_home"' EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

archive="$publisher_home/mcp-publisher.tar.gz"
curl --fail --silent --show-error --location --max-time 60 --output "$archive" \
  https://github.com/modelcontextprotocol/registry/releases/download/v1.8.23/mcp-publisher_linux_amd64.tar.gz
echo "d338561760933e87af6dfce4673b0b9e76d2bb7b954f8d090a9285a77a2d449c  $archive" | sha256sum --check --status
tar -xzf "$archive" -C "$publisher_home" mcp-publisher
publisher="$publisher_home/mcp-publisher"
"$publisher" --version

: "${MCP_REGISTRY_AWS_ROLE_ARN:?}" "${MCP_REGISTRY_AWS_SECRET_ID:?}" "${AWS_DEFAULT_REGION:?}"
: "${ACTIONS_ID_TOKEN_REQUEST_URL:?}" "${ACTIONS_ID_TOKEN_REQUEST_TOKEN:?}"

# Pass sensitive requests through stdin so they never appear in command arguments.
oidc_response=$(
  printf 'Authorization: Bearer %s\n' "$ACTIONS_ID_TOKEN_REQUEST_TOKEN" |
    curl --fail --silent --max-time 20 --get --header @- \
      --data-urlencode 'audience=sts.amazonaws.com' "$ACTIONS_ID_TOKEN_REQUEST_URL" 2>/dev/null
) || fail 'Could not obtain a GitHub OIDC token'
sts_request=$(printf '%s' "$oidc_response" |
  jq -e -c '{RoleArn: env.MCP_REGISTRY_AWS_ROLE_ARN, RoleSessionName: "mcp-registry",
    WebIdentityToken: (.value | strings | select(length > 0)), DurationSeconds: 900}' 2>/dev/null) ||
  fail 'GitHub returned an invalid OIDC token response'
unset oidc_response ACTIONS_ID_TOKEN_REQUEST_URL ACTIONS_ID_TOKEN_REQUEST_TOKEN

credentials=$(
  printf '%s' "$sts_request" |
    aws sts assume-role-with-web-identity --no-sign-request --no-cli-pager \
      --cli-input-json file:///dev/stdin --query Credentials --output json 2>/dev/null
) || fail 'Could not obtain AWS credentials through GitHub OIDC'
unset sts_request

session=$(printf '%s' "$credentials" |
  jq -e -r '[.AccessKeyId, .SecretAccessKey, .SessionToken] |
    select(all(.[]; type == "string" and length > 0)) | @tsv' 2>/dev/null) ||
  fail 'AWS STS returned incomplete credentials'
IFS=$'\t' read -r access_key secret_access_key session_token <<< "$session"
unset credentials session

seed_file="$publisher_home/seed.hex"
if ! {
  jq -n -c '{SecretId: env.MCP_REGISTRY_AWS_SECRET_ID}' |
    AWS_ACCESS_KEY_ID="$access_key" AWS_SECRET_ACCESS_KEY="$secret_access_key" AWS_SESSION_TOKEN="$session_token" \
      aws secretsmanager get-secret-value --no-cli-pager --cli-input-json file:///dev/stdin --output json |
    jq -e -j '.SecretString | strings | select(test("\\A[0-9a-fA-F]{64}\\z"))' > "$seed_file"
} 2>/dev/null; then
  fail 'Could not read a 64-character hexadecimal SecretString from AWS Secrets Manager'
fi
unset access_key secret_access_key session_token MCP_REGISTRY_AWS_ROLE_ARN MCP_REGISTRY_AWS_SECRET_ID AWS_DEFAULT_REGION

# The publisher saves its token under HOME. Keep it beside the seed and discard both on exit.
export HOME="$publisher_home"
"$publisher" login http --domain meshy.ai --algorithm ed25519 --private-key-file "$seed_file" \
  >/dev/null 2>&1 || fail 'MCP Registry HTTP authentication failed'
rm -f -- "$seed_file"
"$publisher" publish server.json >/dev/null 2>&1 ||
  fail 'MCP Registry publication failed. Retry the Registry job to check whether the version was recorded.'
