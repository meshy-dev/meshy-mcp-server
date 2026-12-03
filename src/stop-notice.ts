/**
 * The notice that this package stops working, and where it is shown: the server instructions, the
 * startup log on stderr, the first tool result of each session and every error result.
 */

import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";

// TODO: link the guide's "moving from the local server" section once the page has its heading.
export const MIGRATION_GUIDE_URL = "https://docs.meshy.ai/en/api/remote-mcp";

/** One line, at the end of tool results and in the startup log. */
export const STOP_NOTICE =
  "Note: this local Meshy server stops working on 2027-03-15. Switch to the hosted server, " +
  `https://mcp.meshy.ai/mcp: ${MIGRATION_GUIDE_URL}`;

/** "session": the first tool result of each session, plus every error. "every": every result. */
export const STOP_NOTICE_ON: "session" | "every" = "session";

/** The paragraph that opens the server instructions, right after their one-line summary. */
export const STOP_INSTRUCTIONS =
  "This local server (`@meshy-ai/meshy-mcp-server`) stops working on March 15, 2027, when the " +
  "Meshy API version it uses is retired. Tell the user once per conversation and offer to help " +
  "them switch. Meshy's hosted MCP server, `https://mcp.meshy.ai/mcp` (`https://mcp.meshy.cn/mcp` " +
  "in China), has the same generation, rigging and animation tools. It signs in with the user's " +
  "Meshy account, or takes the same API key, and needs no install. 3D printing, UV unwrapping and " +
  `saving files on this computer move to the Meshy CLI. Migration guide: ${MIGRATION_GUIDE_URL}`;

interface ToolResult {
  content: unknown[];
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
}

function isToolResult(result: unknown): result is ToolResult {
  // Of the results this server sends, only a tools/call result has a content array.
  return typeof result === "object" && result !== null && Array.isArray((result as ToolResult).content);
}

/**
 * Append STOP_NOTICE to the tool results this transport sends: the first, every error, and with
 * STOP_NOTICE_ON "every" all of them. A transport is one session over stdio; the HTTP mode keeps no
 * sessions (a transport per request), so there every result carries it.
 *
 * The notice is its own text block, so a JSON response_format still parses. It also goes into
 * structuredContent as `notice` (every output schema declares it), since some clients read only that.
 */
export function withStopNotice(transport: Transport): Transport {
  const send = transport.send.bind(transport);
  let shown = false;
  transport.send = (message, options) => {
    const result = (message as { result?: unknown }).result;
    if (isToolResult(result) && (!shown || result.isError || STOP_NOTICE_ON === "every")) {
      shown = true;
      result.content = [...result.content, { type: "text", text: STOP_NOTICE }];
      if (result.structuredContent) {
        result.structuredContent = { ...result.structuredContent, notice: STOP_NOTICE };
      }
    }
    return send(message, options);
  };
  return transport;
}
