# Rewrite TODO

## Completed Tasks
- [x] **Revert Incorrect Component Deletion**: Safely restored 41 erroneously deleted UI primitive components under `src/components/ui/` and reinstated `package.json`/`bun.lock` dependencies to avoid breaking the active Tailwind/DaisyUI component rewrite.

## Active Tasks (SPA Routing Residuals Removal)
- [ ] **Native Pathname Routing in CompiledPage**: Refactor `src/pages/CompiledPage.tsx` to read `window.location.pathname` directly, stripping `/website` base URL prefix where applicable, eliminating `useLocation` from `react-router-dom`.
- [ ] **Simplify App.tsx**: Remove `BrowserRouter`, `Routes`, and `Route` wrappers from `src/App.tsx`, rendering `CompiledPage` directly as a static shell.
- [ ] **Purge Dead Routing Code**: Recoverably delete the unused compatibility files:
  - `src/components/NavLink.tsx`
  - `src/pages/NotFound.tsx`
- [ ] **Update Unit Tests**: Refactor `src/pages/CompiledPage.test.tsx` to use `vi.stubGlobal('location', ...)` instead of mocking `react-router-dom`.
- [ ] **Remove react-router-dom Dependency**: Uninstall `react-router-dom` from `package.json` and update `bun.lock`.
