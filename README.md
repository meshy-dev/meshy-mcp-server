# Meshy MCP Server

> **This package stops working on March 15, 2027.** Use Meshy's hosted MCP server instead: add `https://mcp.meshy.ai/mcp` (`https://mcp.meshy.cn/mcp` in China) to your MCP client. [How to switch](https://docs.meshy.ai/en/api/remote-mcp#move-from-local)
>
> What the hosted server doesn't do, such as 3D printing, UV unwrapping and saving files on your computer, moves to the [Meshy CLI](https://github.com/meshy-dev/meshy-cli) (`npm install -g meshy-cli`): see [Local-only tools](#local-only-tools).

[Model Context Protocol (MCP)](https://modelcontextprotocol.io) server for the [Meshy AI](https://www.meshy.ai) 3D generation platform. Enables AI agents to create, manage, and download 3D models, textures, images, rigged characters, and animations through natural conversation.

## Hosted or local

Meshy's MCP server comes in two forms:

| | Hosted server | Local server (this package) |
|---|---|---|
| Runs | On Meshy's servers, at `https://mcp.meshy.ai/mcp` | On your computer, started by your MCP client |
| Signs in with | Your Meshy account (OAuth), or an API key | An API key in `MESHY_API_KEY` |
| Install | Nothing | Node.js 18 or later |
| Tools | [Hosted tools](#hosted-tools) | [29 tools](#features), including 3D printing, UV unwrapping and saving files on your computer |
| After March 15, 2027 | Keeps working | Stops working: use the hosted server, and the Meshy CLI for the [local-only tools](#local-only-tools) |

### Local-only tools

The hosted server has no counterpart for these tools. In the [Meshy CLI](https://github.com/meshy-dev/meshy-cli) 1.0 (`npm install -g meshy-cli`), use these commands instead:

| Local server tool | Meshy CLI command |
|---|---|
| `meshy_send_to_slicer` | `meshy slicer detect`, then `meshy slicer open --slicer <name> --file <path>` |
| `meshy_analyze_printability` | `meshy print analyze create` |
| `meshy_repair_printability` | `meshy print repair create` |
| `meshy_process_multicolor` | `meshy print multi-color create` |
| `meshy_auto_split` | `meshy print split create` |
| `meshy_uv_unwrap` | `meshy uv-unwrap create` |
| `meshy_convert` | `meshy convert create` |
| `meshy_resize` with a `model_url` (a link or a data URI) or `auto_size` | `meshy resize create`, with the model as `--input-task-id <id>` or `--model-url <url>` (a link, a quoted small data URI, or a local file for a larger GLB) and the size as `--resize-height <m>`, `--resize-longest-side <m>` or `--auto-size`. For a Meshy task and a height or longest side you give, the hosted `resize_model` does it |
| `meshy_creative_lab` | Two stages, for example `meshy creative-lab figure prototype create --image-url <photo> --wait`, then, once the prototype has `SUCCEEDED`, `meshy creative-lab figure build create --input-task-id <prototype-id> --wait -o <dir>`. `meshy creative-lab --help` lists the products, and `create --help` names the flags each one needs. `fidget-collapsible` is a single stage: `meshy creative-lab fidget-collapsible create --image-url <photo>` |
| `meshy_list_usage` | `meshy usage tasks list` |
| `meshy_cancel_task` | `meshy tasks delete <task-id>`, only if you mean to delete the task for good: it can't be undone, a finished task loses its files, a `PENDING` task is refunded, and an `IN_PROGRESS` one can't be deleted. A Creative Lab task: `meshy creative-lab <product> {prototype\|build} delete <task-id>` (`meshy creative-lab fidget-collapsible delete <task-id>`), which cancels it |
| `meshy_download_model`, to save the files on your computer | `meshy download <task-id> -o <path>`; a Creative Lab task: `meshy creative-lab <product> {prototype\|build} download <task-id> -o <path>` (`meshy creative-lab fidget-collapsible download <task-id> -o <path>`). For `print_ready`, then `meshy mesh prepare-print <file.obj> --height-mm <mm>` |

## Hosted server

### Endpoints

| Region | MCP server URL | Sign in on |
|---|---|---|
| Global | `https://mcp.meshy.ai/mcp` | meshy.ai |
| China | `https://mcp.meshy.cn/mcp` | meshy.cn |

Each region has its own sign-in, and a token from one region is refused by the other.

### Connect with your Meshy account

Add the server URL to your MCP client as a remote server (Streamable HTTP). The client finds Meshy's sign-in by itself: it opens a Meshy page in your browser, where you sign in and approve the connection. There is no API key or client ID to configure.

Any Meshy plan can connect, the free plan included. Generation spends your Meshy credits.

To disconnect a client, revoke it under **Settings → Profile → Authorized apps** on the site you signed in on.

### Connect with an API key

A client that cannot sign in with OAuth can send a Meshy API key from the [Developer Console](https://www.meshy.ai/developers/keys) on every request:

```
Authorization: Bearer msy_YOUR_API_KEY
```

- A key with an IP allowlist is refused with `403 ip_not_authorized`: requests to the hosted server can arrive from addresses that are not yours, so the allowlist cannot be checked. Use a key without an IP allowlist.
- Each key can make 20 requests per second. Over that, the server answers `429` with `Retry-After`.

### Hosted tools

| Category | Tools |
|---|---|
| **3D Generation** | `text_to_3d_preview`, `text_to_3d_refine`, `image_to_3d`, `multi_image_to_3d`, `texture_model`, `remesh_model`, `resize_model` |
| **Relief** | `image_to_relief` |
| **Rigging & Animation** | `check_rigging`, `rig_model`, `list_animations`, `animate_model`, `text_to_motion` |
| **Image Generation** | `text_to_image`, `image_to_image` |
| **Files** | `create_upload` |
| **Tasks & Account** | `get_task`, `list_tasks`, `download_model`, `get_balance`, `get_account` |
| **In-chat view** (clients that show Meshy's card) | `show_model`, `open_meshy_studio` |

- **Retries never charge twice.** Every create tool takes a `request_id`: a new random UUID for each generation the user asks for, and the same one only to retry that call. For 30 days, a retry answers from the first call instead of creating a second task.
- **Pictures in.** `image_to_3d`, `image_to_image` and `image_to_relief` take a picture as a public `image_url`, as an `image_upload_id` from `create_upload`, or as `image_file` where the client attaches files itself. `multi_image_to_3d` takes 2 to 4 pictures as `image_urls` or `image_upload_ids`, front first. `texture_model` takes its reference picture as `texture_image_url` or `texture_image_upload_id` (with `meshy-n1`, also 1 to 4 views as `texture_image_urls`), and a model file from the user's computer as `model_upload_id`.
- **Real-world size.** `text_to_3d_preview`, `text_to_3d_refine`, `image_to_3d` and `multi_image_to_3d` take `auto_size`, which scales the model to the object's estimated real height in meters, and `origin_at` (`bottom` or `center`). `resize_model` scales a finished model to a height or longest side you give, in meters, for 1 credit. For a model from a link, a data URI or a local file, or to estimate the size of an existing model, use `meshy resize create` in the Meshy CLI.
- **Rigging.** `rig_model` takes `skeleton_template`, the skeleton your engine or tool expects (such as `mixamo`, `ue5_mannequin`, `unity_humanoid` or `blender_rigify_basic_human`), and `include_fingers` for finger bones.
- **Waiting.** `get_task` takes `wait_seconds` (up to 45) and answers as soon as the task finishes.
- **Files from the user's computer.** `create_upload` returns an upload URL. The client sends the file there in one HTTP PUT within 15 minutes, then passes the `upload_id` to a create tool within 24 hours. Images: PNG, JPEG or WebP, up to 20 MB. Models: GLB, glTF (buffers embedded), OBJ, FBX or STL, up to 100 MiB. Uploading spends no credits. Each account can upload up to 100 files and 2 GB a day (UTC).
- **In-chat view.** `show_model` and `open_meshy_studio` show a Meshy card in clients that can display MCP app UI. Two more tools, `app_image_to_3d` and `app_image_to_image`, are the card's own and are marked app-only (`_meta.ui.visibility: ["app"]`). A client that ignores that marking lists them too.
- Which tools and parameters a client sees can differ by client and region.

### Plans, credits and downloads

- `get_balance` returns your credit balance, what each generation costs, the price of every other tool (`other_prices`) and how many downloads your plan has left (`downloads`). Full price list: [pricing](https://docs.meshy.ai/en/api/pricing).
- `get_account` returns your plan and the texture models and resolutions it allows.
- `get_task` lists a model's `formats` only when your plan can download it. `download_model` returns a link, as GLB, FBX, OBJ, USDZ, STL, 3MF or Blender (.blend), that expires within two days, and each download counts toward your monthly downloads where your plan has a limit.
- Below the Pro plan, the 3D view of a model is an encrypted preview that only Meshy's viewer can open. It is not a download.

### Troubleshooting

| Answer | Meaning | What to do |
|---|---|---|
| `401` with `WWW-Authenticate` | No credential, or the token expired or was revoked. With an API key: the key is mistyped, revoked or expired. | The client refreshes its token or signs in again. With an API key, create a new one. |
| `403 ip_not_authorized` | The API key has an IP allowlist. | Use a key without an IP allowlist. |
| `429 rate_limit_exceeded` | The API key made more than 20 requests in a second. | Wait for `Retry-After`, then retry. |
| `503` with `Retry-After` | Meshy could not check the credential just then. | Retry after `Retry-After`. The credential is still valid: do not sign in again. |
| A tool result marked as an error | The tool refused the call, for example for too few credits or a parameter it does not take. | The message says why. |

Building an MCP client? [Hosted server: OAuth and protocol details](docs/hosted-server.md) covers discovery, client registration, tokens and revocation.

## Local server (npm package)

Everything from here on is about the local server: it runs on your computer and calls the Meshy API with your API key.

## Features

29 tools covering the full Meshy API:

| Category | Tools |
|----------|-------|
| **3D Generation** | `meshy_text_to_3d`, `meshy_text_to_3d_refine`, `meshy_image_to_3d`, `meshy_multi_image_to_3d` |
| **Creative Lab** | `meshy_creative_lab` (9 products) |
| **Relief** | `meshy_relief` |
| **Post-Processing** | `meshy_remesh`, `meshy_retexture` |
| **Rigging & Animation** | `meshy_rig`, `meshy_animate`, `meshy_text_to_motion`, `meshy_list_animations` |
| **Conversion** | `meshy_convert`, `meshy_resize`, `meshy_uv_unwrap` |
| **Image Generation** | `meshy_text_to_image`, `meshy_image_to_image` |
| **Task Management** | `meshy_get_task_status`, `meshy_list_tasks`, `meshy_cancel_task`, `meshy_download_model` |
| **Workspace** | `meshy_list_models` |
| **3D Printing** | `meshy_send_to_slicer`, `meshy_analyze_printability`, `meshy_repair_printability`, `meshy_process_multicolor`, `meshy_auto_split` |
| **Account** | `meshy_check_balance`, `meshy_list_usage` |

### Key Capabilities

- **Safe retries (v0.6.3)**: a create request is never resent after a timeout or server error, so a task is never created and billed twice; status checks retry at the API's suggested interval
- **Text to 3D**: Generate 3D models from text descriptions (preview + refine pipeline)
- **Image to 3D**: Convert single or multiple images into 3D models
- **Meshy 7.1 (v0.6.0)**: `ai_model: "meshy-7.1"` (and `latest`) on text-to-3d, image-to-3d and multi-image-to-3d. `geometry_resolution: "standard" | "2k" | "4k"` picks the geometry pass (+5 credits for 2k/4k; multi-image supports standard/2k). `ultra_mode` is deprecated
- **Meshy 6 Lite (v0.6.0)**: `ai_model: "meshy-6-lite"` — fast, 5-credit mesh (15 textured, 2K textures only unless `texture_model: "meshy-7"`) on every generation endpoint
- **Smart Topology**: `model_type: "smart-topology"` on text-to-3d (new in v0.6.0) and image-to-3d. Clean, part-separated triangle mesh generated directly at `target_polycount`, for 5 credits of mesh. `meshy-t2.5` (v0.6.4; the default since v0.6.10) is the newest Smart Topology model, with sharper detail for game assets: 100–30,000 faces (default 15,000). `ai_model: "meshy-t2"` is still available: 100–15,000 faces (default 4,000), same cost
- **Multi-view texture on multi-image (v0.6.0)**: `texture_image_urls` — 1–4 views of the same object drive the texture (Meshy 7.1)
- **8K Textures (v0.5.0)**: `texture_resolution: "2k" | "4k" | "8k"` on image-to-3d, multi-image-to-3d, text-to-3d refine and retexture (8K costs 15 credits vs 10). Replaces the now-deprecated `hd_texture` flag
- **Multi-view Retexture (v0.5.0)**: `multiview_image_urls` — 1–4 views of the *same object*, front view first, drive the texture instead of a single style reference (requires Meshy 7 or Meshy N1)
- **Texture model on image / multi-image to 3D**: `texture_model` picks the texture model apart from the geometry, in the same task and at the same price: `meshy-7` (PBR, up to 8K), `meshy-n1` (2K base color from reference images only) or `meshy-6-lite` (2K, single-image only). Omitted, the geometry's default is used. Options a texture model can't do (for example `meshy-n1` with `texture_prompt`, `enable_pbr: true` or 4K) are refused before any request. The tool descriptions and server instructions carry a short "choose models by project" guide, with the [Models](https://docs.meshy.ai/en/api/models) page for detail
- **Meshy N1 Retexture**: `ai_model: "meshy-n1"` on `meshy_retexture` — a 2K base color texture from reference images only: one image (`image_style_url`, read as the front view) or 1–4 views (`multiview_image_urls`, front first, the rest in any order). 10 credits. No text prompt, PBR maps, 4K/8K or `remove_lighting`: the tool refuses those before any request
- **Auto-Rigging & Animation**: Add skeletons and animations to humanoid characters. `meshy_animate` takes one preset action, up to 10 actions as clips in one file, or a generated motion (v0.6.3); `meshy_list_animations` finds action ids
- **Text to Motion (v0.6.3)**: generate a motion clip from a description (`prime` FBX, 10 credits / `swift` BVH, 3 credits) and apply it to a rigged character
- **Creative Lab**: One tool — a photo → a finished, print-ready product. **9 products**: figure, lamp, keychain (with a printed `name_text`), fridge-magnet, vinyl-figure, brick-figure, keycap, and (v0.6.3) fidget-pixel and fidget-collapsible. Runs the whole pipeline and returns only the final 3D model; build options and output format are configurable
- **Relief**: `meshy_relief` turns one photo into a bas-relief model and a 16-bit grayscale depth map, for 3D printing, laser engraving and CNC carving. `variant` `high` (deep, for printing) or `low` (shallow, for engraving and plaques); size, carving, base, bend and mesh resolution are configurable; `target_formats` picks GLB, OBJ, FBX, STL, USDZ and 3MF (default GLB + STL); `color_mapping` colors the GLB, OBJ, FBX and USDZ files; `should_generate_model: false` returns the depth map only. 20 credits, paid plan. `meshy_download_model` saves the model with its depth map
- **Format & Size Utilities**: `convert` (format conversion incl. 3MF, 1 credit), `resize` (real-world dimensions, 1 credit), `uv_unwrap` (clean UV layout for external texturing, 5 credits)
- **2D Image Models**: `text_to_image` / `image_to_image` support `nano-banana`, `nano-banana-2`, `nano-banana-2-lite`, `nano-banana-2-1`, `nano-banana-pro`, `gpt-image-2`, `gpt-image-2-5-flare` and `gpt-image-2-5-sunburst`, with transparent-background output (`remove_background`). Image-to-image can edit an earlier result by `input_task_id`
- **3D Printability Suite**:
  - `analyze_printability` — free check (watertight, volume, holes, non-manifold edges, degenerate faces), plus a wall-thickness check for a given printer type and print size (v0.6.3)
  - `repair_printability` — 10-credit topology repair (.glb / .gltf / .obj / .fbx / .stl) that can also thicken thin walls
  - `process_multicolor` — 10-credit multi-color 3MF for AMS/MMU printers, `realistic` or `cartoon` style, with a slicer preset for 9 printer brands
  - `auto_split` (v0.6.3) — 10 credits: cut a model into printable parts automatically, by named parts, or by color, with optional connectors
- **Usage reporting (v0.6.3)**: `list_usage` lists finished API tasks with their credits (Studio / Enterprise teams)
- **Task and model listing (v0.6.3)**: `list_tasks` lists tasks of any status from text-to-3d, image-to-3d, multi-image-to-3d, text-to-image and image-to-image by default (pass `task_types` for printing, rigging, animation, motion, post-processing, relief or Creative Lab tasks); `list_models` lists finished 3D models of any model-producing type (image-to-3d by default), each with the `task_type` and formats to download. Before 0.6.3, `list_tasks` queried every type and `list_models` listed text-to-3d only; see the CHANGELOG's behavior changes
- **Slicer Integration**: Auto-detect 7 installed slicers (OrcaSlicer, Bambu, Creality, Elegoo, Anycubic, PrusaSlicer, Cura; all but Cura open multi-color 3MF) and return launch commands the agent can execute
- **Smart File Organization**: Auto-saves to `meshy_output/` with project folders, metadata, and history tracking
- **Built-in Workflow Intelligence**: Server instructions guide the agent through correct tool chains for each use case

### Models & Credits

`ai_model` is not the same set on every endpoint, and `latest` does not resolve to the same model everywhere ([text](https://docs.meshy.ai/en/api/text-to-3d), [image](https://docs.meshy.ai/en/api/image-to-3d), [multi-image](https://docs.meshy.ai/en/api/multi-image-to-3d), [retexture](https://docs.meshy.ai/en/api/retexture)):

| Endpoint | Accepted `ai_model` | `latest` resolves to |
|---|---|---|
| `meshy_text_to_3d` / `_refine` | `meshy-7.1`, `meshy-6`, `meshy-6-lite`, `latest` — plus `meshy-t2` / `meshy-t2.5` with `model_type: "smart-topology"` (preview only) | Meshy 7.1 |
| `meshy_image_to_3d` | `meshy-7.1`, `meshy-6`, `meshy-6-lite`, `latest` — plus `meshy-t2` / `meshy-t2.5` with `model_type: "smart-topology"` | Meshy 7.1 |
| `meshy_multi_image_to_3d` | `meshy-7.1`, `meshy-6`, `meshy-6-lite`, `latest` (no Smart Topology) | Meshy 7.1 |
| `meshy_retexture` | `meshy-7`, `meshy-6`, `meshy-6-lite`, `meshy-n1` (image-only, 2K base color), `latest` (no `meshy-7.1`) | Meshy 7 |

`meshy_image_to_3d` also takes `texture_model` (`meshy-7`, `meshy-n1`, `meshy-6-lite`) and `meshy_multi_image_to_3d` takes `meshy-7` or `meshy-n1`. Without it, Meshy 7.1 / `latest` / Smart Topology texture with Meshy 7, `meshy-6` with Meshy 6 and `meshy-6-lite` with Meshy 6 Lite. Which pair to pick per project: [Models](https://docs.meshy.ai/en/api/models#choose-by-project).

Legacy id still accepted: `meshy-7` on generation (deprecated, billed like `meshy-7.1`). `meshy-5` and Meshy T1 (`meshy-t1`, `model_type: "lowpoly"`) are retired and no longer accepted; use `meshy-6-lite` and `smart-topology` + `meshy-t2.5`.

Generation cost ([pricing](https://docs.meshy.ai/en/api/pricing)):

| `ai_model` | Mesh only | + 2K/4K texture | + 8K texture |
|---|---|---|---|
| `meshy-7.1` / `latest` | 20 | 30 | 35 |
| `meshy-6` | 20 | 30 | 35 |
| `meshy-6-lite` | 5 | 15 | 20 (`texture_model: "meshy-7"` only) |
| `meshy-t2` / `meshy-t2.5` (smart-topology, single-image) | 5 | 15 | 20 |

`texture_model` doesn't change the price: a textured task costs the mesh plus the texture at its resolution. 4K / 8K need the Meshy 7 or Meshy 6 texture model. Text-to-3D preview is billed mesh-only; refine adds 10 (15 at 8K). `geometry_resolution: "2k"` or `"4k"` (Ultra pass, Meshy 7.1 / `latest`) adds **+5**; multi-image supports `"2k"` only. `ultra_mode` is deprecated and maps to `"2k"`.

Smart Topology generates directly at `target_polycount` and skips remeshing: `meshy-t2` 100–15,000 faces (default 4,000), `meshy-t2.5` 100–30,000 (default 15,000). Without `ai_model`, `model_type: "smart-topology"` uses `meshy-t2.5`. Output is triangle-only. For standard models, `target_polycount` needs `should_remesh: true` and is overridden by `decimation_mode`.

Retexture is 10 credits (15 at 8K); Meshy N1 (`meshy-n1`) is 10 credits and 2K only. Creative Lab is **36** credits per product (6 + 30; lamp is 30 + 6) except **keycap, 62** (12 + 50) and **fidget-collapsible, 6** (single stage). Images: nano-banana 3, nano-banana-2 6, nano-banana-2-lite 3, nano-banana-2-1 4, nano-banana-pro 9, GPT Image models 9 (text) / 12 (image). Other tools: remesh 5, rig 5, animate 3 per action, text-to-motion 10 (prime) / 3 (swift), convert 1, resize 1, uv-unwrap 5, analyze-printability free, repair-printability 10, multicolor 10, auto-split 10, relief 20 (depth map only included).

## Prerequisites

- Node.js >= 18
- A Meshy API key ([get one here](https://www.meshy.ai/developers/keys) — requires Pro plan or above)

## Installation

Pick whichever fits your workflow — they all produce the same config.

### Option 1 · One-Command Install · Recommended

[`add-mcp`](https://github.com/neondatabase/add-mcp) auto-detects every AI client on your machine (Cursor, Claude Code, Claude Desktop, Windsurf, Codex, VS Code, Cline, …) and writes the right config to each:

```bash
npx add-mcp @meshy-ai/meshy-mcp-server --env MESHY_API_KEY=msy_YOUR_API_KEY
```

After it finishes, jump to [Activate](#activate-after-install) for your client.

### Option 2 · Install by Asking Your AI Agent

Already chatting with Cursor / Claude Code / Codex? Paste this prompt:

```
Install the Meshy MCP server for me. Docs: https://github.com/meshy-dev/meshy-mcp-server
Use this env var: MESHY_API_KEY=msy_YOUR_API_KEY
```

The agent will run `add-mcp` (or write `mcp.json` directly) and tell you when it's ready. You'll still need the **Activate** step for your client.

### Option 3 · Manual Install

<details>
<summary><b>Cursor</b></summary>

Paste into `.cursor/mcp.json` (project) or `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "meshy": {
      "command": "npx",
      "args": ["-y", "@meshy-ai/meshy-mcp-server"],
      "env": { "MESHY_API_KEY": "msy_YOUR_API_KEY" }
    }
  }
}
```

> **Windows**: replace `"command": "npx"` with `"command": "cmd"` and `"args": ["/c", "npx", "-y", "@meshy-ai/meshy-mcp-server"]`.

</details>

<details>
<summary><b>Claude Code</b></summary>

```bash
claude mcp add-json meshy '{"command":"npx","args":["-y","@meshy-ai/meshy-mcp-server"],"env":{"MESHY_API_KEY":"msy_YOUR_API_KEY"}}'
```

</details>

<details>
<summary><b>Other clients</b> (Windsurf, Claude Desktop, Codex, VS Code, Cline…)</summary>

Use **Option 1** — `add-mcp` writes the correct config for each.

</details>

## Activate After Install

Most clients auto-load the new server, but **Cursor and VS Code require a manual toggle**:

| Client | What to do | Verify |
|---|---|---|
| **Cursor** | Restart → `Settings` → `MCP & Integrations` → toggle `meshy` **on** → wait for green dot ● → open a **new chat** | `List the meshy tools available` |
| **Claude Code** | Nothing — auto-loads on next message | `/mcp` shows `meshy ✓ connected` |
| **Claude Desktop** | Quit & relaunch the app | `List the meshy tools available` |
| **Windsurf** | Refresh in the Cascade panel's MCP section | `List the meshy tools available` |
| **VS Code** | Run command `MCP: List Servers` → click `meshy` → **Start** | `List the meshy tools available` |
| **Codex** | Nothing — auto-loads on next session | `List the meshy tools available` |

## Troubleshooting

- **`MESHY_API_KEY environment variable is required`** — returned by every tool when the key didn't reach the server. Make sure it sits inside an `"env": {...}` block in your `mcp.json`, not in `args`. Restart the server after fixing it.
- **`spawn npx ENOENT`** (Windows) — wrap with `cmd /c` (see Cursor block above).
- **`error: unknown option '-y'`** (Claude Code on Windows) — use `claude mcp add-json` instead of `claude mcp add … -- npx -y …`.
- **Cursor doesn't list `meshy`** — make sure `mcp.json` is valid JSON (no trailing commas), then fully restart Cursor.
- **`Authentication failed: the Meshy API rejected MESHY_API_KEY (401)`** — the key is mistyped, revoked or expired. Regenerate at https://www.meshy.ai/developers/keys, update your config and restart the server.

## Configuration

| Environment Variable | Description | Default |
|---------------------|-------------|---------|
| `MESHY_API_KEY` | **Required.** Your Meshy API key (starts with `msy_`) | — |
| `MESHY_API_HOST` | API base URL | `https://api.meshy.ai` |
| `TRANSPORT` | Transport mode: `stdio` or `http` | `stdio` |
| `PORT` | Port for HTTP transport | `3000` |
| `CHARACTER_LIMIT` | Max response size in characters | `25000` |
| `MESHY_CLIENT` | Optional. Identifies the integrating app in Meshy's logs, format `name/version` (e.g. `hermes-meshy-plugin/0.4.0`) | — |

## Development

```bash
# Clone and install
git clone https://github.com/meshy-dev/meshy-mcp-server.git
cd meshy-mcp-server
npm ci

# Development with hot reload
npm run dev

# Build
npm run build

# Type check
npm run lint

# Build and run offline mocked-request tests (no API key or credits required)
npm test

# Run
npm start
```

### Maintaining a local checkout

See [setup, updates, and rollback](docs/maintenance.md) for running a reviewed local build, pinning package versions, testing model routing without paid API calls, and reconnecting a client safely.

## HTTP Transport

For remote access, run in HTTP mode:

```bash
TRANSPORT=http PORT=3000 npm start
```

Endpoints:
- `POST /mcp` — MCP protocol endpoint
- `GET /health` — Health check

## Try it on Glama

[![meshy-dev/meshy-mcp-server MCP server](https://glama.ai/mcp/servers/meshy-dev/meshy-mcp-server/badges/score.svg)](https://glama.ai/mcp/servers/meshy-dev/meshy-mcp-server)

On [Glama](https://glama.ai/mcp/servers/meshy-dev/meshy-mcp-server) you can browse the server's tools, check its quality score, and test it online with the [MCP Inspector](https://glama.ai/mcp/inspector).

## License

[MIT](LICENSE)
