/**
 * The notice that this package stops working, and where it is shown: the server instructions, the
 * startup log on stderr, the first tool result of each session and every error result.
 */

import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";

/** The guide's "Move from the local server" section. */
export const MIGRATION_GUIDE_URL = "https://docs.meshy.ai/en/api/remote-mcp#move-from-local";

/** One line, at the end of tool results and in the startup log. */
export const STOP_NOTICE =
  "Note: this local Meshy server stops working on 2027-03-15. Switch to the hosted server, " +
  `https://mcp.meshy.ai/mcp (https://mcp.meshy.cn/mcp in China): ${MIGRATION_GUIDE_URL}`;

/** "session": the first tool result of each session, plus every error. "every": every result. */
export const STOP_NOTICE_ON: "session" | "every" = "session";

/**
 * The Meshy CLI commands that cover each tool the hosted server has no counterpart for
 * (download_model there returns a link; the CLI saves the files). Where a command differs from the
 * tool, such as a delete that cannot be undone, the text says how.
 */
export const CLI_COMMANDS: Readonly<Record<string, string>> = {
  meshy_send_to_slicer: "`meshy slicer detect`, then `meshy slicer open --slicer <name> --file <path>`",
  meshy_analyze_printability: "`meshy print analyze create`",
  meshy_repair_printability: "`meshy print repair create`",
  meshy_process_multicolor: "`meshy print multi-color create`",
  meshy_auto_split: "`meshy print split create`",
  meshy_uv_unwrap: "`meshy uv-unwrap create`",
  meshy_convert: "`meshy convert create`",
  meshy_resize:
    "`meshy resize create`, with the model as `--input-task-id <id>` or `--model-url <url>` (a " +
    "link, a quoted small data URI, or a local file for a larger GLB) and the size as " +
    "`--resize-height <m>`, `--resize-longest-side <m>` or `--auto-size`. The hosted " +
    "`resize_model` covers a Meshy task resized to a height or longest side the user gives",
  meshy_creative_lab:
    "`meshy creative-lab figure prototype create --image-url <photo> --wait`, then, once the " +
    "prototype has SUCCEEDED, `meshy creative-lab figure build create --input-task-id " +
    "<prototype-id> --wait -o <dir>`. The other products work the same way: " +
    "`meshy creative-lab --help` lists them, and `create --help` names the flags each one needs. " +
    "`meshy creative-lab fidget-collapsible create --image-url <photo>` is a single stage",
  meshy_list_usage: "`meshy usage tasks list`",
  meshy_cancel_task:
    "`meshy tasks delete <task-id>`, only if the user agrees to delete the task for good: it " +
    "deletes a finished task and its files too, can't be undone, and refunds only a PENDING " +
    "task. A Creative Lab task: `meshy creative-lab <product> {prototype|build} delete " +
    "<task-id>` (`meshy creative-lab fidget-collapsible delete <task-id>`), which cancels it",
  meshy_download_model:
    "`meshy download <task-id> -o <path>`; a Creative Lab task: " +
    "`meshy creative-lab <product> {prototype|build} download <task-id> -o <path>` " +
    "(`meshy creative-lab fidget-collapsible download <task-id> -o <path>`); to print an OBJ, " +
    "then `meshy mesh prepare-print <file> --height-mm <mm>`",
};

/** STOP_NOTICE, and for a tool in CLI_COMMANDS, the commands that cover it. */
export function stopNoticeFor(tool?: string): string {
  const command = tool === undefined ? undefined : CLI_COMMANDS[tool];
  if (command === undefined) return STOP_NOTICE;
  return `${STOP_NOTICE}\nAfter the switch, the Meshy CLI (\`npm install -g meshy-cli\`) covers ${tool}: ${command}.`;
}

/** The paragraph that opens the server instructions, right after their one-line summary. */
export const STOP_INSTRUCTIONS =
  "This local server (`@meshy-ai/meshy-mcp-server`) stops working on March 15, 2027, when the " +
  "Meshy API version it uses is retired. Tell the user once per conversation and offer to help " +
  "them switch. Meshy's hosted MCP server, `https://mcp.meshy.ai/mcp` (`https://mcp.meshy.cn/mcp` " +
  "in China), has the same generation, rigging and animation tools. It signs in with the user's " +
  "Meshy account, or takes the same API key, and needs no install. The rest moves to the Meshy CLI " +
  "(`npm install -g meshy-cli`): 3D printing (`meshy print`, `meshy slicer`), UV unwrapping " +
  "(`meshy uv-unwrap`), format conversion (`meshy convert`), resizing a model from a link " +
  "(`meshy resize`), Creative Lab " +
  "(`meshy creative-lab`) and saving files on this computer (`meshy download`). Migration guide: " +
  MIGRATION_GUIDE_URL;

interface ToolResult {
  content: unknown[];
  isError?: boolean;
  structuredContent?: Record<string, unknown>;
}

function isToolResult(result: unknown): result is ToolResult {
  // Of the results this server sends, only a tools/call result has a content array.
  return typeof result === "object" && result !== null && Array.isArray((result as ToolResult).content);
}

/** Whether the result's text blocks, joined, are one JSON document. */
function textIsJson(result: ToolResult): boolean {
  const text = result.content
    .filter((block): block is { type: "text"; text: string } =>
      typeof block === "object" && block !== null && (block as { type?: unknown }).type === "text")
    .map((block) => block.text)
    .join("\n");
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

type RequestId = string | number;

/**
 * Append the stop notice to the tool results this transport sends: the first, every error, and with
 * `on` "every" all of them. A transport is one session over stdio. The HTTP mode keeps no sessions
 * (a transport per request, which may carry a batch of calls) and passes "every", so there every
 * result carries it.
 *
 * The notice is a text block of its own, and goes into structuredContent as `notice` (every output
 * schema declares it), since some clients read only that. A call that asked for response_format
 * "json" and got a JSON document back gets no text block, so its text stays one JSON document even
 * for a client that joins the blocks; it carries the notice in structuredContent only, and the
 * session's next text result still shows it. (Some tools answer such a call in Markdown, or with a
 * truncation note; those get the text block.) The transport remembers which tool each tools/call
 * request named and its response_format, so a result of a tool in CLI_COMMANDS names its CLI
 * command.
 */
export function withStopNotice(transport: Transport, on: "session" | "every" = STOP_NOTICE_ON): Transport {
  const callByRequest = new Map<RequestId, { tool: string; json: boolean }>();
  // The server sets onmessage when it connects, just before it starts the transport.
  const start = transport.start.bind(transport);
  transport.start = () => {
    const receive = transport.onmessage;
    transport.onmessage = (message, extra) => {
      const request = message as {
        id?: RequestId;
        method?: string;
        params?: { name?: unknown; arguments?: { response_format?: unknown } };
      };
      if (request.method === "tools/call" && request.id !== undefined && typeof request.params?.name === "string") {
        const json = request.params.arguments?.response_format === "json";
        callByRequest.set(request.id, { tool: request.params.name, json });
      }
      receive?.(message, extra);
    };
    return start();
  };

  const send = transport.send.bind(transport);
  let shown = false;
  transport.send = (message, options) => {
    const { id, result } = message as { id?: RequestId; result?: unknown };
    const call = id === undefined ? undefined : callByRequest.get(id);
    if (id !== undefined) callByRequest.delete(id);
    if (isToolResult(result) && (!shown || result.isError || on === "every")) {
      const notice = stopNoticeFor(call?.tool);
      const keepJson = call?.json === true && !result.isError && textIsJson(result);
      if (!keepJson) {
        shown = true;
        result.content = [...result.content, { type: "text", text: notice }];
      }
      if (result.structuredContent) {
        result.structuredContent = { ...result.structuredContent, notice };
      }
    }
    return send(message, options);
  };
  return transport;
}
