# Sparkflow — Scenarios & Visual Builder Setup

## Included Files (all under `Sparkflow/`)
- `src/app/(app)/scenarios/page.tsx` — Scenarios list & management view
- `src/app/(app)/scenarios/new/page.tsx` — Blank Create Scenario canvas route
- `src/app/(app)/scenarios/[id]/edit/page.tsx` — Edit Scenario canvas route
- `src/components/scenarios/WorkflowBuilder.tsx` — Infinite canvas, 60fps Pointer Events drag engine, elastic cubic Bezier SVG wires, Router 2-branch auto-split, alignment guides, Snap-to-Grid, multi-select marquee, minimap, keyboard shortcuts & toolbar
- `src/components/scenarios/ScenarioNode.tsx` — Rounded-square module card with hover toolbar, warning dot, execution bubble & input/output ports
- `src/components/scenarios/ModulePickerModal.tsx` — Searchable grouped module picker (never auto-inserts random modules)
- `src/components/scenarios/NodeConfigDrawer.tsx` — Non-blocking right-side config drawer with inline connection creation, webhook detect (clears old data immediately on click), and clickable field-mapping chips
- `src/components/scenarios/FilterPopover.tsx` — AND/OR conditional rule builder on connector wires
- `src/components/scenarios/ScenariosListClient.tsx` — Folders, filters, CustomSelect sort, Grid/List toggle, Blueprint Import/Export, bulk selection bar, optimistic On/Off toggle, Run History modal
- `src/components/scenarios/ScenarioSettingsModal.tsx`, `ExecutionOutputPanel.tsx`, `CanvasMinimap.tsx`, `ScenarioToast.tsx`, `ScenarioEditorClient.tsx`
- `src/components/ui/CustomSelect.tsx` — Portal-based keyboard-accessible custom dropdown (zero native `<select>` tags)
- `src/lib/types.ts` — Clean Firestore-friendly Scenario types (plus backwards-compatible Sparkflow types)
- `src/lib/scenarios/{catalog,firestore,layout,runner}.ts`

## Firestore Collections Used
- `scenarios` — Saved scenarios (`nodes`, `edges`, `viewport`, `schedule`, `settings`, `folderId`, `isActive`, `lastRunAt`, `lastRunStatus`)
- `scenario_folders` — Custom personal folders
- `scenario_runs` — Execution history bundles
- `credentials` — Saved app connections (read + inline creation)
- `module_definitions` — Optional dynamic modules merged automatically into the picker
- `workflow_test_listeners` — Live webhook capture state (old payload cleared immediately on Detect New click)

## Recommended Composite Index (for Run History sorting)
- Collection: `scenario_runs`
  - `scenarioId` (Ascending)
  - `createdAt` (Descending)

*(Note: `fetchScenarioRuns` includes an automatic fallback sort if the index has not been created yet.)*

## Deploy / Build Command
```bash
rm -rf .next .open-next && npm run build:cf
```
