# Changelog

## [Unreleased]

## [0.7.0] - 2026-12-03

Tools: 28 → 29.

### Deprecated

- This package stops working on 2027-03-15, when the Meshy API version it calls is retired. Use
  Meshy's hosted MCP server, `https://mcp.meshy.ai/mcp` (`https://mcp.meshy.cn/mcp` in China),
  which signs in with your Meshy account or takes the same API key and needs no install:
  [how to switch](https://docs.meshy.ai/en/api/remote-mcp#move-from-local). What the hosted
  server doesn't do moves to the [Meshy CLI](https://github.com/meshy-dev/meshy-cli) 1.0
  (`npm install -g meshy-cli`): 3D printing (`meshy print`, `meshy slicer`), UV unwrapping
  (`meshy uv-unwrap`), format conversion (`meshy convert`), resizing a model from a link
  (`meshy resize create`), Creative Lab (`meshy creative-lab`), usage reports (`meshy usage tasks list`), deleting a task
  (`meshy tasks delete`, which cannot be undone) and saving files on your computer
  (`meshy download`). The README's "Local-only tools" lists the commands for each tool. Until then this package gets bug fixes only.
- The server says so in four places: the server instructions, right after their first line; a
  line on stderr at startup; the end of the first tool result in each session; and the end of
  every error result. Over HTTP, which keeps no sessions, every tool result carries it. A result
  with structured content also carries it as `notice`, which every output schema now declares.
  When the result is from a tool the hosted server has no counterpart for, a second line names
  the Meshy CLI commands that cover it.

### Added

- `meshy_relief` turns one photo into a bas-relief model and a 16-bit grayscale depth map, for 3D
  printing, laser engraving and CNC carving (20 credits, paid plan). It takes every documented
  parameter (`variant`, `should_generate_model` for the depth map alone, size, carving, base,
  bend, `mesh_resolution`, `target_formats`, `color_mapping`), from `image_url` or `file_path`,
  and refuses out-of-range values and a base thickness with `remove_base` before anything is
  sent. `meshy_get_task_status`, `meshy_list_tasks` and `meshy_cancel_task` take
  `task_type: "relief"`, and status output carries `depth_map_url` and a colored relief's
  `texture_urls`. `meshy_download_model` saves the model and its depth map beside it: without
  `format`, the GLB, or the first format the task was made in when it has no GLB. An OBJ goes into
  a folder named after it with its MTL, texture and depth map, also with `save_to`
  (`/x/plaque.obj` saves `/x/plaque/plaque.obj`), so two OBJs in one folder keep their own
  materials.

### Changed

- The server instructions open with one line saying what the server does: generate 3D models from
  text or images, then texture, remesh, rig, animate, convert or prepare them for 3D printing.
  Codex shows only that first line beside the server's name until the agent loads the tools, and
  it used to read "# Meshy AI — Workflow Guide", which did not say what the server is for.
- New project folders under `meshy_output/` end with the last eight characters of the task id
  instead of the first eight. Task ids are time-ordered, so two tasks created in the same second
  with no prompt shared a folder and the second overwrote the first. Existing folders are still
  found through their `metadata.json`.
- Downloads are staged in a temporary folder beside the target and put in place only once
  complete. A download that fails or loses its connection partway now returns the URL and leaves
  what was at the path before; it used to leave a partial file, or never answer when the
  connection dropped. An existing file is still overwritten in place, through a symlink and with
  its permissions kept.
- `meshy_cancel_task` sends the DELETE for a queued task once instead of retrying it, so a retry
  can never reach a task that changed in the meantime. A confirmed delete of a finished task still
  retries.
- "Available Formats" in task status and `meshy_list_models` no longer lists an OBJ's MTL as a
  format of its own.

### Fixed

- `meshy_rig` refused with 503 because the pose estimate is temporarily unavailable now says that
  nothing was created or charged and how many seconds to wait (the API's `Retry-After`) before
  calling it again. It used to say the create may have gone through and to check
  `meshy_list_tasks` first. Other 5xx answers to a create keep that message, and a create
  answered 5xx is still never resent automatically.

## [0.6.13] - 2026-11-23

### Changed

- An out-of-credits error (HTTP 402) now links the subscription settings page, where you can
  upgrade your plan for more monthly credits or buy a credit pack, instead of the pricing page.
  The error still starts with the API's own message, and when that message already carries a link
  the tool adds none, so you never see two.

## [0.6.12] - 2026-11-17

### Fixed

- `meshy_get_task_status` with `wait: false` no longer fails on a failed task whose `task_error`
  has `null` for `code` or `doc_url`. The API sends `null` there when the cause is unknown (timeouts,
  server errors), and the tool copied it into its structured output, where those fields are
  optional strings, so the client got an output validation error instead of the failure. Unknown
  values are now left out, as they already were when the API omitted them.

## [0.6.11] - 2026-11-10

### Fixed

- `meshy_image_to_3d`, `meshy_multi_image_to_3d` and `meshy_text_to_3d_refine` refuse
  `texture_prompt` together with `texture_image_url`, as `meshy_retexture` already does for its
  style inputs. The API textures from only one of the two and drops the other without a word (on
  these endpoints it keeps `texture_prompt`), and API v2 returns 400 for the pair. The error names
  both fields and says which to send; each field's description says "Not with" the other.

## [0.6.10] - 2026-11-09

### Added

- `meshy_text_to_image` says so when a pose does not get the aspect ratio asked for. The API renders
  an `a-pose` / `t-pose` image on a nano-banana model at 3:4 whatever `aspect_ratio` is (the GPT
  Image models keep it), and it does so for the 1:1 default too. The request is sent as before; the
  result message now carries a short note when `pose_mode` is set on a nano-banana model and
  `aspect_ratio` is not `3:4`. The `pose_mode` and `aspect_ratio` descriptions say the same.

### Changed

- Smart Topology without `ai_model` now runs `meshy-t2.5` (was `meshy-t2`), on `meshy_text_to_3d`
  and `meshy_image_to_3d`, so a game asset gets the newer model's sharper detail unless the caller
  names `ai_model: "meshy-t2"`. Without `target_polycount` the API's own default for the model
  applies: 15,000 faces on `meshy-t2.5` (4,000 on `meshy-t2`). The tool descriptions and server
  instructions name `meshy-t2.5` as the default.
- `meshy_creative_lab`: keychain `name_text` is described as what it is, a flat coloured detail
  printed on the face (not raised or cut), not engraving. The build keeps it; `name` only labels
  the task.
- Published to npm through trusted publishing (GitHub OIDC), with provenance; no npm token is
  stored.

### Fixed

- `meshy_creative_lab` checks `build_options` against the product's ranges before the prototype is
  posted, so a bad value no longer comes back after the prototype has been charged.
  `export_resolution` is 0 (the server default) or a whole number from 64 to 512; the lamp,
  keychain / fridge-magnet, keycap and fidget-pixel options are held to their documented ranges,
  hex fidget pieces must be 6 or 8 mm, and lamp `include_result_json: true` needs
  `output_format: "zip"`. Options the server adds later still pass through.
- `meshy_image_to_3d` with Smart Topology and `topology: "quad"` is refused, as `meshy_text_to_3d`
  already did, instead of quietly dropping `quad` and returning triangles. Use `meshy_remesh` for
  quads.
- `meshy_text_to_image` / `meshy_image_to_image` refuse a nano-banana `ai_model` with
  `aspect_ratio` `3:2` or `2:3` before any request (only the GPT Image models take those two).

## [0.6.9] - 2026-11-05

### Changed

- The server instructions ask what the model is for before picking models when the user hasn't
  said, and send a game asset or a face-count budget to smart topology (`meshy-t2.5` /
  `meshy-t2` with `target_polycount`), also on `meshy_text_to_3d`, instead of a `meshy-7.1`
  model remeshed down. Scenario C gives the text route for game assets.
- `meshy_text_to_3d`'s description carries the same steer and the
  [Models](https://docs.meshy.ai/en/api/models) page link.

## [0.6.8] - 2026-11-05

### Added

- `texture_model` on `meshy_image_to_3d` (`meshy-7`, `meshy-n1`, `meshy-6-lite`) and
  `meshy_multi_image_to_3d` (`meshy-7`, `meshy-n1`): the texture model, picked apart from the
  geometry, in the same task and at the same price. It is sent only when given, and not with
  `should_texture: false` (the API ignores it there). The texture rules follow the texture model:
  `meshy-7` takes 4K / 8K on a `meshy-6-lite` geometry too, and opens `texture_image_urls` on
  `meshy-6` / `meshy-6-lite` multi-image; `meshy-n1` refuses `texture_prompt`, `enable_pbr: true`,
  4K / 8K, `hd_texture`, `remove_lighting: true` and a quad remesh (including `meshy-6-lite`'s
  default remesh); `meshy-6-lite` refuses 4K / 8K and `remove_lighting: true`. All are refused
  before any request. The two tool descriptions and the server instructions carry the "choose
  models by project" guide, with the [Models](https://docs.meshy.ai/en/api/models) page link

- `ai_model: "meshy-n1"` (Meshy N1) on `meshy_retexture`: a 2K base color texture from reference
  images only, for 10 credits. It takes one image (`image_style_url`, read as the front view) or
  1–4 views (`multiview_image_urls`, front view first, the others in any order); multi-view now
  accepts `meshy-n1` as well as `meshy-7`, and still sends `meshy-7` when no model or `latest` is
  given. A text prompt (even beside an image), `enable_pbr: true`, `texture_resolution` `4k` / `8k`,
  `hd_texture: true` and `remove_lighting` are refused before any request. The generation tools do
  not accept `meshy-n1` as `ai_model` (image / multi-image take it as `texture_model`, below).

## [0.6.7] - 2026-10-30

### Removed

- Meshy T1 is retired: `meshy_image_to_3d` no longer accepts `ai_model: "meshy-t1"`, and
  `meshy_text_to_3d` / `meshy_image_to_3d` no longer accept `model_type: "lowpoly"`. Both are
  refused locally, before any request or charge. Use `model_type: "smart-topology"` with
  `ai_model: "meshy-t2.5"` (or `meshy-t2`). `meshy_multi_image_to_3d` still ignores its deprecated
  `model_type`, `lowpoly` included, and never sends it

## [0.6.6] - 2026-10-25

### Changed

- `meshy_rig`: `texture_image_url` is described as deprecated. The rig keeps the textures embedded in
  the model, so leave it out for a textured model: sending it makes that image the only texture and
  drops the PBR maps. It stays accepted, for a `model_url` GLB that has no textures

## [0.6.5] - 2026-10-21

### Added

- The User-Agent on Meshy API calls names the app running the server in a trailing comment:
  `meshy-mcp-server/0.6.5 (hermes-agent/0.22.2)`. The name comes from the new `MESHY_CLIENT`
  environment variable (`name` or `name/version`, set by an integrator in its MCP config) or,
  over stdio, from the MCP client's `clientInfo`; `MESHY_CLIENT` wins. Only letters, digits,
  `.`, `_` and `-` are kept (name up to 64 characters, version up to 32). With neither, the
  User-Agent stays `meshy-mcp-server/<version>`. Over HTTP, `clientInfo` is not used

### Changed

- Tool descriptions for `model_url`: an `http`/`https` URL can now point to a model up to 400 MB
  (the Meshy API raised its limit on 2026-10-14); a `data:` URI stays at 100 MB. Files over 100 MB
  are limited to 10M faces (8M for multi-color) by the API.

## [0.6.4] - 2026-10-13

### Added

- `ai_model: "meshy-t2.5"` on `meshy_image_to_3d` and `meshy_text_to_3d` (preview) with
  `model_type: "smart-topology"`: the newest Smart Topology model, with sharper detail for game
  assets. Triangle-only; `target_polycount` 100–30,000 (default 15,000). Same cost as `meshy-t2`:
  5 credits mesh only, 15 with 2K/4K textures, 20 with 8K textures (image to 3D). A refine of a
  `meshy-t2.5` preview inherits its model, as with `meshy-t2`. Not available on multi-image to 3D.
  `model_type: "smart-topology"` without `ai_model` still uses `meshy-t2`

## [0.6.3] - 2026-10-13

Sync with the public Meshy API as of 2026-10-12. Tools: 24 → 28.

### Behavior changes

Calls that pass no type now return less than before. Check these when upgrading:

- `meshy_list_tasks` without `task_type` / `task_types` lists only text-to-3d, image-to-3d,
  multi-image-to-3d, text-to-image and image-to-image tasks (5 requests). It used to query
  every task type. Pass `task_types` for printing, rigging, animation, motion, post-processing
  or Creative Lab tasks; the response's `queried_types` and `note` say what was searched
- `meshy_list_models` without `task_types` lists image-to-3d models. It used to list text-to-3d
  models only; pass `task_types: ["text-to-3d"]` for that, or several types to combine them
- `meshy_cancel_task` deletes a finished task only with `confirm_delete: true`
- `meshy_download_model` on a Creative Lab task without `format` saves every part instead of
  only the GLB

### Fixed

- **No more duplicate creates.** Every request, task creates included, was retried up to 3 times
  after a timeout, network error or 5xx, so a create that had already gone through could be sent
  again and billed again. A create is now never resent after those failures; it retries only a
  request-rate 429, and a queue-full 429 (`NoMorePendingTasks` / `NoMoreConcurrentTasks`) shows
  the API's message instead. The error says the task may exist and to check `meshy_list_tasks`
  first. Reads still retry and honor `Retry-After`. Creates get the recommended 60s timeout
- **Task lookup returns the task's real shape.** With `task_type` omitted or wrong, a rigging,
  image or print task came back as text-to-3d, without its rig result, `image_urls` or
  `printability`, and downloads took the wrong path. The server now reads each task from its own
  route, probes every task type, and reports the type it found. `task_type` no longer falls back
  to text-to-3d, and accepts the API's own names (`rig`, `animate`, `print-multi-color`)
- A failed status check (429, 5xx, timeout) no longer ends `meshy_get_task_status`; it is
  retried at the next poll, at the API's suggested interval. Running out of wait time says the
  task keeps running and how to resume. `meshy_creative_lab` waits the same way, and its errors
  keep the prototype and build task ids
- Print, convert, resize and UV unwrap tools accept `input_task_id` together with `model_url`
  (`input_task_id` wins, as the API does) instead of rejecting the call
- Image prompts are no longer capped at 600 characters; the image endpoints have no limit
- `meshy_cancel_task` refuses an IN_PROGRESS task itself instead of sending the DELETE, so a
  task that finishes in the meantime can never be deleted without `confirm_delete`
- A list response cut short by the size limit now continues right after the last entry it
  showed; the cut half used to be skipped
- A Creative Lab part that fails to download is returned as a URL (`not_saved`) while the other
  parts are still saved; one failed part used to fail the whole call
- `meshy_multi_image_to_3d` no longer sends `model_type`, which the endpoint ignores; the argument is
  still accepted (deprecated) so existing calls keep working
- Error messages follow the HTTP status and keep the API's text: 402 points at
  `meshy_check_balance`, 409 explains that an in-progress task cannot be deleted yet. Failed
  tasks show `task_error.type` and `doc_url`, and the advice follows the type
- `meshy_list_tasks` status and phase filters work (the list endpoints ignore them, so they
  now filter the fetched page), and the tool reports an error when every endpoint fails
- Download URLs are reported with the task's own expiry (3 days after it finishes) instead of
  a made-up 24 hours
- `meshy_retexture` on `meshy-6-lite` with 4k/8k suggests `meshy-7`, which retexture takes,
  not `meshy-7.1`
- `meshy_analyze_printability` no longer says "FDM" when another printer type is requested, and
  mentions the thin-wall check when a printer type or print size is given
- Task output no longer prints `Phase: undefined` for tasks that have no phase
- `meshy_download_model` saves every part of a Creative Lab task (lamp + base STLs, zips,
  collapsible fidget STL + GLB) unless a `format` is given; `format` no longer silently
  defaults to `glb` there. Rigging and animation downloads say they return URLs, not files
- Tool text that led to wrong calls: the white-print flow repairs the OBJ (repair by task
  outputs GLB, which `print_ready` cannot fix); a textured image-to-3d / multi-image task counts
  as textured for multi-color, rigging and the game / AR flows; model data URIs are described
  as GLB only; `meshy_animate` explains bundling walk/run into one file; Auto Split says it has no bed size
  and `by_color` needs an image-based source; a failed Creative Lab prototype is refunded
- A 409 no longer suggests deleting the task once it finishes; it says a running task cannot be
  stopped and that deleting a finished one is permanent and needs `confirm_delete`
- PrusaSlicer counts as multicolor-capable, matching `printer_brand: "prusa"`
- `meshy_get_task_status` output schema lists the type-specific results it returns
  (`printability`, `part_count`, `prompt_ignored`, thumbnails, rigging / animation / motion
  `result`), so clients that validate structured output accept them
- `meshy_list_tasks` `task_type` takes the API's names (`rig`, `animate`, `print-multi-color`)
  like the other task tools, and rejects unknown values. Across several types, `offset` / `limit`
  page through the merged list (it used to return `limit` tasks per type with no next page), and
  types whose list request fails are reported in `failed_types`

### Added

- `meshy_auto_split`: cut a model into printable parts (auto, by named parts or by color),
  with connectors, on-plate layout and extra formats. 10 credits
- `meshy_text_to_motion`: a motion clip from a description, `prime` (FBX, 10 credits) or `swift`
  (BVH, 3 credits), 2–10 seconds. Status and download handle the clip
- `meshy_list_animations`: search the animation library for the action ids `meshy_animate` takes
- `meshy_list_usage`: finished API tasks with their credits, filterable by time, endpoint and
  status (Studio and Enterprise teams)
- `meshy_animate`: `action_ids` (up to 10 clips in one file, 3 credits each) and
  `motion_task_id` (apply a Text to Motion clip)
- `meshy_analyze_printability` / `meshy_repair_printability`: `printer_type` and a print size
  for the wall-thickness check (repair thickens thin walls); repair `alpha_thumbnail`. Repair
  tasks can be analyzed, and analyze tasks can be repaired
- `meshy_process_multicolor`: `style` (realistic / cartoon) and `printer_brand` (slicer preset)
- `meshy_text_to_image` / `meshy_image_to_image`: `remove_background`, and the
  `nano-banana-2-lite` (3 credits) and `nano-banana-2-1` (4 credits) models
  (`nano-banana-2-1` is accepted by the API but not yet on its docs' model list). Image-to-image
  takes `input_task_id` and `aspect_ratio`
- `meshy_check_balance`: `monthly_credits`, `permanent_credits` and `monthly_resets_at`
- `meshy_creative_lab`: `fidget-pixel` (36 credits) and `fidget-collapsible` (6 credits, one
  stage); keychain `name_text` engraving; `build_options` and `output_format` for keychain,
  fridge-magnet, lamp and fidget-pixel; keycap `vertical_offset_mm`
- Rigging, animation, Auto Split, Text to Motion and every Creative Lab task can be listed,
  checked, downloaded (rigging and animation return their file URLs) and canceled

### Changed

- Tool descriptions and server instructions are about a quarter shorter than in 0.6.2, with four
  more tools: argument lists that repeated the schemas, generic return / error / next-step
  blocks and repeated examples are gone, every create tool's polling step is stated once in the
  instructions, and model costs appear once per tool plus the instructions' cost table.
  Deprecated parameters are still accepted
- `meshy_list_models` covers every model-producing task type instead of text-to-3d only
  (image-to-3d by default, one request; `task_types` widens it). Each model carries its
  `task_type` and downloadable formats. It no longer reads as a list of AI models, and the
  `filter` / `workspace_id` arguments, which the API never honored, are ignored. Its markdown output no longer
  prints the long signed thumbnail URLs (still in the JSON output)
- `meshy_cancel_task` follows the API's DELETE: a PENDING task is refunded, an IN_PROGRESS task
  cannot be deleted (Creative Lab: canceled without refund), and deleting a finished task, which
  removes its files, needs `confirm_delete: true`
- `meshy_remesh` sends only the fields you set (no more `resize_height: 0` and
  `convert_format_only: false` on every call). Its resize, origin and `convert_format_only`
  fields are deprecated in favor of `meshy_resize` / `meshy_convert`; it adds `alpha_thumbnail`
- `meshy_list_tasks` takes up to 100 results per page and can list every task type. Without a
  type it queries text-to-3d, image-to-3d, multi-image-to-3d, text-to-image and image-to-image
  (5 requests instead of one per type); `task_types` (merged with `task_type`) adds printing,
  rigging, animation, motion, post-processing and Creative Lab tasks
- API key link points to https://www.meshy.ai/developers/keys
- Server instructions: new cost rows, a rule against re-creating a task after an unclear
  failure, Text to Motion and the animation library in the animation scenario, and an Auto Split
  scenario

### Deprecated

- `meshy-t1` is no longer advertised; it is still accepted on single-image generation
- `symmetry_mode` is described as deprecated on every tool (it has no effect)

## [0.6.2] - 2026-10-10

### Removed

- `meshy-5` has been retired and removed. `ai_model: "meshy-5"` is no longer accepted

## [0.6.1] - 2026-10-08

### Fixed

- **No more restart loop on a bad `MESHY_API_KEY`** (ENG-3924). The server no longer probes the
  key at startup (it listed text-to-3d tasks on every launch) and no longer exits when the key is
  missing or rejected. MCP hosts restarted the exited server on each tool use, so a broken install
  kept re-sending the probe; about 35k 401s a day came from this. The server now always starts,
  and every tool returns the auth error, so it shows up in the chat instead of the host's log
- After the API answers 401, later tool calls fail with the same message without sending more
  requests (the key cannot change while the server runs)
- `meshy_get_task_status`, `meshy_cancel_task`, `meshy_download_model` and `meshy_rig` report
  an auth error instead of trying every task endpoint and saying "task not found"
- Network errors, timeouts and 5xx at startup no longer show up as "Invalid MESHY_API_KEY"

## [0.6.0] - 2026-10-05

Sync with the public Meshy API as of 2026-10-05 (docs, pricing page and changelog). Builds on
[#10](https://github.com/meshy-dev/meshy-mcp-server/pull/10) by @reefbarman (Meshy 7.1, Smart
Topology on text, `geometry_resolution`, offline request tests).

### Added

- **Meshy 7.1**: `ai_model: "meshy-7.1"` on `meshy_text_to_3d`, `meshy_image_to_3d`,
  `meshy_multi_image_to_3d` and `meshy_text_to_3d_refine`. `latest` now means Meshy 7.1 on all
  of them, text-to-3d included (it was still described as Meshy 6)
- **`geometry_resolution`** (`standard` / `2k` / `4k`): the Ultra geometry pass, +5 credits for
  2k or 4k, Meshy 7.1 / `latest` only. Multi-image takes `2k` but not `4k`. `ultra_mode` is
  deprecated and maps to `2k`
- **`meshy-6-lite`** on every generation endpoint and on `meshy_retexture`: 5 credits for the
  mesh, 15 textured, 2K textures only. 4K/8K and `lowpoly` are rejected locally
- **Smart Topology on text-to-3d**: `model_type: "smart-topology"` + `ai_model: "meshy-t2"`
  (5 credits, 100–15,000 faces, triangle only)
- **`texture_image_urls`** on `meshy_multi_image_to_3d`: 1–4 views of the same object drive the
  texture (Meshy 7.1 / `latest`)
- **GPT Image 2.5**: `gpt-image-2-5-flare` and `gpt-image-2-5-sunburst` on text-to-image and
  image-to-image
- `npm test`: offline request-body tests for generation, retexture, image and Creative Lab
  (no API key or credits needed), now run in CI

### Changed

- Refine leaves `ai_model` unset by default so it inherits the preview's model
- Server instructions and README carry the current pricing table again (Meshy 7.1 / 6 / 6-lite /
  T2, Ultra surcharge, Creative Lab lamp split)
- Prompt limits raised to the API's 800 characters (text-to-3d prompt, texture prompts,
  retexture `text_style_prompt`)
- `meshy_retexture`: `enable_original_uv` still defaults to `true` for `input_task_id` (Meshy
  UVs are reused, as before), but is no longer forced on `model_url` uploads, which now take the
  API default `false` (fresh unwrap). `remove_lighting` is only sent for `meshy-6`
- `meshy_analyze_printability` accepts any Meshy 6-or-newer task (Meshy 7 / 7.1 included); the
  old text said "Meshy 6 or any Preview model"
- `meshy_repair_printability` documents that `.fbx` / `.gltf` input comes back as `.fbx` / `.gltf`

### Fixed

- `meshy_retexture` with `multiview_image_urls` and the default `latest` model now sends
  `ai_model: "meshy-7"`. The API requires that explicit id, so these calls used to 400
- `meshy_text_to_image` with `generate_multi_view: true` no longer sends the default
  `aspect_ratio: "1:1"`. The API rejects that combination, so every multi-view call used to 400
- `meshy_multi_image_to_3d` forwards `remove_lighting` for an explicit `meshy-7.1` too, not just
  `meshy-6` / `latest`
- `meshy_creative_lab`: lamp no longer accepts `text` (the API removed it, so these calls
  400'd), and lamp is billed 30 + 6, not 6 + 30

### Deprecated

- `meshy-5`: still accepted (the API serves it as `meshy-6-lite`, 2K textures only) but no longer
  advertised. The API retires it on 2026-10-10; use `meshy-6-lite`

## [0.5.2] - 2026-09-22

### Fixed

- **Tools no longer rejected by Claude Desktop.** Every tool schema we published carried
  `"$schema": "http://json-schema.org/draft-07/schema#"` — the MCP SDK stamps it on when
  converting Zod schemas and offers no way to override it (confirmed on SDK 1.27–1.30, Zod 3
  and 4). Clients that validate tool schemas with an Ajv configured for JSON Schema 2020-12,
  as Claude Desktop does, reject every such tool with *"has an invalid outputSchema: JSON
  Schema declares an unsupported dialect"*. The server now strips the dialect marker before
  the tool list goes out, on both the stdio and HTTP transports, so clients validate under
  their own default. All 39 published schemas (24 input + 15 output) now compile under
  Ajv 2020-12; before the fix, all 39 failed.

  Note this also affected `inputSchema`, not just `outputSchema` — the fix covers both.

  Reported in [#8](https://github.com/meshy-dev/meshy-mcp-server/issues/8), against 0.4.0
  and confirmed on 0.5.1. Rejected tool calls never reached the API, so no credits were
  consumed for the generations that failed this way.

## [0.5.1] - 2026-08-27

Published to npm from the 0.5.0 tree with no source changes of its own; the version bump
was never committed back here, which is why this entry is written after the fact.

## [0.5.0] - 2026-08-11

Sync with everything the public Meshy API shipped between 2026-06-24 and 2026-08-11.
Every claim below was checked against the API source and the public changelog, and the
parameter contracts were verified against production with zero-credit 400 probes.

### Added

- **Meshy 7** — `ai_model: "meshy-7"` on `meshy_image_to_3d`, `meshy_multi_image_to_3d` and `meshy_retexture`
  - `latest` now resolves to **Meshy 7** on those three endpoints
  - ⚠️ `meshy_text_to_3d` / `_refine` do **NOT** accept `meshy-7`, and their `latest` still resolves to Meshy 6. The schemas encode the two model sets separately so an agent cannot send `meshy-7` to text-to-3d
- **`ultra_mode`** on `meshy_image_to_3d` — Meshy 7 stage-3 high-detail pass, **+5 credits**
  - Single-image only; rejected with 400 on `meshy-5` / `meshy-6`, and cannot be combined with `lowpoly` or `smart-topology`. The tool blocks these combinations locally so the round-trip is not wasted
- **Smart Topology** — `model_type: "smart-topology"` on `meshy_image_to_3d`, with new models `meshy-t2` (default) and `meshy-t1`
  - Native part separation and configurable `target_polycount` at **5 credits of mesh instead of 20**
  - Omitting `ai_model` under smart-topology yields `meshy-t2`; pairing it with a standard model (or vice versa) is rejected locally with a named-field error
- **`texture_resolution`** (`"2k"` | `"4k"` | `"8k"`, default `2k`) on `meshy_image_to_3d`, `meshy_multi_image_to_3d`, `meshy_text_to_3d_refine` and `meshy_retexture`
  - 8K costs **15 credits** instead of 10; tool descriptions tell the agent to confirm before selecting it
  - Applies to text-to-3d **refine only** — the preview stage produces no texture
- **`multiview_image_urls`** on `meshy_retexture` — 1–4 ordered views OF THE SAME OBJECT (element 0 is the primary reference and alone drives metallic/roughness prediction)
  - Requires `meshy-7` / `latest`, and is mutually exclusive with `text_style_prompt` and `image_style_url`. All three combinations are validated locally
- **3 new Creative Lab products** — `vinyl-figure`, `brick-figure` and `keycap`, bringing `meshy_creative_lab` to all **7** OpenAPI products
  - `keycap` costs **62 credits (12 + 50)**, not 36, and is the only product whose build stage needs a `candidate_id`: the tool now reads `candidate_ids[0]` off the succeeded prototype and forwards it automatically
  - New keycap-only args `head_size_mm` (10–40, default 23 — scales the head's longest edge, NOT its height) and `base_model` (`cherry-mx-1x1-r1`)
  - New task types + endpoint/list routing for all six new (product, stage) pairs
- New `SmartTopologyModel` and `TextureResolution` enums; `KEYCAP_BASE_MODEL`, `TEXTURE_CREDITS`, `TEXTURE_8K_CREDITS`, `ULTRA_MODE_SURCHARGE_CREDITS`, `CREATIVE_LAB_KEYCAP_*_CREDITS` constants and a `creativeLabCredits(product)` helper

### Changed

- **`hd_texture` is now marked DEPRECATED** across all four endpoints that carried it — the API superseded it with `texture_resolution` (`hd_texture: true` is exactly `texture_resolution: "4k"`). It is still sent when set, so existing callers keep working
- **`meshy_repair_printability`** now documents `.fbx` / `.gltf` input in addition to `.glb` / `.stl` / `.obj`. `.fbx` and `.gltf` are decoded and returned as repaired **GLB**, and `.fbx` must be an https URL — it cannot be passed as a `data:` URI
- **Model gating reworked**: `texture_resolution` / `hd_texture` now ride an "HD-capable" check (anything but `meshy-5`) instead of the old meshy-6-only check, so Meshy 7 and Smart Topology tasks can carry them. `image_enhancement` / `remove_lighting` stay on the narrower meshy-6/`latest` lane
- **`meshy_creative_lab`**: `text` input is now correctly restricted to `lamp` — the other six products are image-only and previously produced an opaque API 400
- `model_type: "lowpoly"` is described as deprecated in favour of `smart-topology`, matching the API docs
- `instructions.ts`: per-model cost table for image-to-3d, updated Creative Lab scenario (7 products, keycap pricing), reworked retexture scenario (three mutually exclusive style inputs), and a new scenario for cheap part-separated geometry via Smart Topology

### Notes

Deliberately **not** exposed, because they are not publicly available: the gated
`/openapi/v2` unified task endpoints, v2-only retexture `uv_mode`, the OAuth
device-authorization endpoints (those belong to the CLI, not MCP), and the
undocumented `nano-banana-2-lite` image model.

## [0.4.0] - 2026-06-24

### Added

- **`meshy_convert`** — new tool calling `POST /openapi/v1/convert` (1 credit)
  - Dedicated, cheaper format conversion than remesh; `target_formats` required
  - Options: glb, fbx, obj, usdz, blend, stl, 3mf
  - Provide exactly one of `input_task_id` or `model_url`; task type `"convert"`
- **`meshy_resize`** — new tool calling `POST /openapi/v1/resize` (1 credit)
  - Resize to real-world dimensions; provide exactly one of `resize_height` / `resize_longest_side` / `auto_size`
  - Provide exactly one of `input_task_id` or `model_url`; task type `"resize"`
- **`meshy_uv_unwrap`** — new tool calling `POST /openapi/v1/uv-unwrap` (5 credits)
  - Generates a clean, non-overlapping UV layout ("UV white model") before external texturing
  - GLB only; meshes over 40,000 faces are rejected with 400 (remesh first); task type `"uv-unwrap"`
- **`meshy_creative_lab`** — ONE tool that runs the full Creative Lab pipeline end-to-end (36 credits)
  - Products: `figure`, `lamp`, `keychain`, `fridge-magnet`. Input: a source photo (image_url/file_path) or, for products that support it (e.g. lamp), `text` (+ optional `image_subject`)
  - Internally runs prototype (6cr) → build (30cr), hides the intermediate concept image, and returns ONLY the final 3D model. Blocks while both stages run (~2–5 min) with progress notifications; if the prototype fails the build is not started (only 6cr charged)
  - Returns the build `task_id` + model formats; download with `meshy_download_model` (task_type `"creative-lab-{product}-build"`). Backend GET routes are stage-specific (`.../v1/prototype/:id`, `.../v1/build/:id`)
- New task types `CONVERT`, `RESIZE`, `UV_UNWRAP`, and 8 stage-specific creative-lab task types (prototype/build per product: figure, lamp, keychain, fridge-magnet) with endpoint + list routing
- New `CreativeLabProduct` and `ConvertFormat` (includes `3mf`) enums; credit constants `CONVERT_CREDITS`, `RESIZE_CREDITS`, `UV_UNWRAP_CREDITS`, `CREATIVE_LAB_PROTOTYPE_CREDITS`, `CREATIVE_LAB_BUILD_CREDITS`, `UV_UNWRAP_MAX_FACES`
- New request interfaces in `types.ts`: `ConvertApiRequest`, `ResizeApiRequest`, `UvUnwrapApiRequest`, `CreativeLabPrototypeApiRequest`, `CreativeLabBuildApiRequest`
- New generation/post-processing params: `hd_texture` (4K base color), `decimation_mode` (1–4), `alpha_thumbnail` (RGBA preview → `alpha_thumbnail_url`), `multi_view_thumbnails`, `resize_longest_side` (remesh)
- `input_task_id` chaining on `meshy_image_to_3d` and `meshy_multi_image_to_3d` — feed a SUCCEEDED text-to-image / image-to-image task's output as the image source
- New image models on `meshy_text_to_image` / `meshy_image_to_image`: `nano-banana-2` (6 credits) and `gpt-image-2` (text 9 / image 12, limited aspect ratios)

### Changed

- **`meshy_get_task_status`**: now surfaces `consumed_credits` (and `alpha_thumbnail_url`) in the status output and `structuredContent`
- **`meshy_download_model`**: now downloads **image-task output** too — `text-to-image` / `image-to-image` results live in `image_urls` (not `model_urls`), so the tool previously returned "no model URLs" and agents had to fetch the API key and curl the image manually. It now detects image tasks and saves the generated PNG/JPG locally (extension inferred from the URL); `image_urls` is also surfaced in `meshy_get_task_status` output/`structuredContent`
- **`meshy_download_model`**: corrected the 3MF message — 3MF IS supported, but only when it was generated (request via `target_formats:["3mf"]`, or use `meshy_convert` / `meshy_process_multicolor`); added `blend` to the downloadable format list; available formats are now listed when 3MF is missing
- **`meshy_download_model`**: for a Creative Lab build whose `model_urls` use bespoke keys (e.g. lamp → `base_stl` + `lamp_stl`) that don't match the requested `format`, it now downloads ALL parts instead of reporting "format unavailable"
- **`task_type` is now fault-tolerant** on `meshy_get_task_status` / `meshy_cancel_task` / `meshy_download_model`: an imperfect value (e.g. `creative-lab-lamp` instead of `creative-lab-lamp-prototype`) no longer hard-rejects — it coerces and the server auto-infers the endpoint, so agents never need to fall back to manual HTTP
- `symmetry_mode` marked **DEPRECATED** across text/image/multi-image generation schemas (no longer affects output; kept for backward compatibility)
- `error-handler.ts`: tool-aware hints — 400 for `meshy_uv_unwrap` (GLB ≤40k faces, remesh first); 404 for `meshy_uv_unwrap` (resource not found / temporarily unavailable)
- `instructions.ts`: cost table and usage scenarios extended (convert/resize, UV unwrap, Creative Lab end-to-end flow; updated image-model costs)
- **Server tool count**: 20 → 24

## [0.3.0] - 2026-05-08

### Added

- **`meshy_repair_printability`** — new tool calling `POST /openapi/v1/print/repair`
  - Repairs non-manifold edges, degenerate faces, holes, and ensures watertightness
  - Cost: 10 credits per call
  - Provide exactly one of `input_task_id` or `model_url` (.glb / .stl / .obj, max 100 MB)
  - Output format mirrors input format: `input_task_id` → GLB; `model_url` with .stl → STL; etc.
  - Note: textures are NOT preserved (geometry-only repair)
  - Task type `"print-repair"` for polling via `meshy_get_task_status`
  - Response stream available via SSE
- `PRINT_REPAIR` task type with endpoint mapping
- `RepairPrintabilityInputSchema` (input_task_id / model_url, mutually exclusive)
- `AnalyzePrintabilityApiRequest`, `RepairPrintabilityApiRequest`, `PrintabilityResult` interfaces in `types.ts`
- Helper `validateExactlyOneSource()` in `schemas/printing.ts` for runtime input_task_id/model_url checks
- `PRINT_REPAIR_CREDITS` and `PRINT_ANALYZE_CREDITS` constants

### Changed

- **`meshy_analyze_printability`**: replaced placeholder with real Meshy printability API integration
  - Calls `POST /openapi/v1/print/analyze`
  - **FREE** (0 credits) per call
  - Provide exactly one of `input_task_id` or `model_url` (input_task_id requires Meshy 6 or any Preview model)
  - Returns task_id for polling via `meshy_get_task_status` (task_type: `"print-analyze"`)
  - Once SUCCEEDED, the task object's `printability` field reports `status` (healthy/warning/error/unknown), `issue_count`, and `metrics` (is_watertight, volume, non_manifold_edges, degenerate_faces, holes)
  - Removed legacy `task_id` + `task_type` parameters; replaced with `input_task_id` / `model_url` mutually-exclusive pair
- **`meshy_process_multicolor`**: now accepts `model_url` in addition to `input_task_id`
  - Both are mutually exclusive (provide exactly one)
  - Public docs confirm `.glb` and `.fbx` supported via `model_url`
- **`PRINT_ANALYZE`** added to `TaskType` enum and routed through `endpoints.ts`
- **`LIST_CAPABLE_TASK_TYPES`** now includes `MULTI_COLOR_PRINT`, `PRINT_ANALYZE`, `PRINT_REPAIR` — all three new printability endpoints support list/delete/stream
- **Server tool count**: 19 → 20

### Updated

- `error-handler.ts`: 402/InsufficientCredits message now mentions running free `analyze` before paying for `repair` / `multicolor`; new tip for `analyze` 404s about the Meshy 6 / Preview model requirement
- `Task.printability?` field added so polling tools can surface analyze results without casts
- `meshy_get_task_status`: when polling a `print-analyze` task, the SUCCEEDED summary now renders the full `printability` block (status icon, error/warning counts, geometry metrics table, repair recommendation) and `structuredContent.printability` carries the raw block. Previously the analysis result was discarded by the formatter even though the API returned it
- HTTP transport (`TRANSPORT=http`): `express.json` body limit raised from the 100 KB default to 100 MB so callers can pass `data:` URIs to `model_url` for `print/analyze` / `print/repair` / `print/multi-color` (the Meshy API itself permits up to 100 MB). The `print/repair` via `data:` URI backend bug surfaced during 0.3.0 e2e testing (BAC-1180) was fixed upstream on 2026-05-09 and re-verified end-to-end; the temporary remesh-staging workaround that briefly shipped in the error handler has been removed
- `/health` endpoint reports the real package version
- Bumped version to 0.3.0

## [0.2.0] - 2026-04-02

### Changed

- **meshy_process_multicolor**: Replaced placeholder with real Meshy multi-color API integration
  - Calls POST `/openapi/v1/print/multi-color` with `input_task_id`, `max_colors`, `max_depth`
  - Returns task_id for polling via `meshy_get_task_status` (task_type: "multi-color-print")
  - Outputs 3MF download URL on completion
  - Cost: 10 credits per call
  - Renamed `num_colors` parameter to `max_colors` (API alignment)
  - Added `max_depth` parameter (3-6, controls segmentation granularity)
  - Removed `task_type` parameter (implicit for this endpoint)

- **meshy_send_to_slicer**: Added cross-platform slicer detection
  - Auto-detects installed slicers on macOS, Windows, and Linux
  - Supports 7 slicers: OrcaSlicer, Bambu Studio, Creality Print, Elegoo Slicer, Anycubic Slicer Next, PrusaSlicer, UltiMaker Cura
  - New `slicer_type: "auto"` default detects and recommends the best available slicer
  - New `is_multicolor` flag filters for multicolor-capable slicers only
  - Returns `launch_command` for the agent to execute (MCP does not launch directly)
  - Falls back to download URL + install suggestions when no slicer is detected
  - Preserves backward compat with Bambu Studio URL scheme

- **meshy_download_model**: Updated format description to recommend asking user for format before downloading

### Added

- Cross-platform slicer detection utility (`src/utils/slicer-detector.ts`)
- `MULTI_COLOR_PRINT` task type with endpoint mapping
- `3mf` format in Task.model_urls type
- Multicolor-specific error guidance in error handler
- `SlicerType` enum with 7 slicer types + auto
- `MULTICOLOR_CAPABLE_SLICERS` constant

### Updated

- SKILL.md: Documented multicolor workflow, updated slicer list, added format selection guidance
- Bumped version to 0.2.0

## [1.0.0] - 2026-03-16

### Added

- Initial public release
- 19 MCP tools covering the full Meshy AI API:
  - **3D Generation**: text-to-3d, text-to-3d-refine, image-to-3d, multi-image-to-3d
  - **Post-Processing**: remesh, retexture, rig, animate
  - **Image Generation**: text-to-image, image-to-image
  - **Task Management**: get-task-status (with built-in wait/polling), list-tasks, cancel-task, download-model
  - **Workspace**: list-models
  - **3D Printing**: send-to-slicer, analyze-printability, process-multicolor
  - **Account**: check-balance
- Smart file organization with auto-save to `meshy_output/` directory
- Built-in exponential backoff polling via `wait=true` parameter
- Local file support for image-to-3d (auto base64 encoding)
- Chained task support with parent_task_id for project folder grouping
- Dual transport: stdio (default) and HTTP
- Agent workflow skill included in `skill/` directory
