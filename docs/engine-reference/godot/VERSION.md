# Godot Engine — Version Reference

| Field | Value |
|-------|-------|
| **Engine Version** | Godot 4.8 |
| **Installed at pin time** | NOT DETERMINED — the editor is on the user's Windows PC, which this cloud session cannot reach; the user said they downloaded Godot 4.8 Standard (2026-12-11). |
| **Release Date** | 4.8-stable: December 10, 2026 per news reports; NOT SOURCEABLE from an official page this run (godotengine.org was not reachable). 4.7: June 18, 2026. |
| **Project Pinned** | 2026-12-11 |
| **Last Docs Verified** | 2026-12-11 (4.7 → 4.8 migration guide, from the godot-docs repository);  2026-10-21 (Windows driver default and Compositor, against Godot source); 2026-10-17 (release timeline and 4.7 changes); 2026-02-12 (4.4-4.6 content) |
| **LLM Knowledge Cutoff** | May 2025 |

## Knowledge Gap Warning

May 2025 is a floor for every model the studio runs on: a newer model may know more, but check this folder first.

The LLM's training data likely covers Godot up to ~4.3. Versions 4.5, 4.6,
4.7 and 4.8 were released after the cutoff and introduced significant changes that
the model does NOT know about; 4.4 came out shortly before it and may be thinly
covered. Always cross-reference this directory before suggesting Godot API calls.

## Installed-Version Gap Warning

The warning above is one-directional — it covers the **model** knowing less than
this pin. The reverse gap is real and `/setup-engine` §3 creates it deliberately
("pin the newer one and upgrade later"): this reference can sit **ahead of the
installed editor**, and an agent citing it correctly then emits APIs that do not
compile locally. **Check `Installed at pin time` above before trusting a
version-qualified claim** — `NOT DETERMINED` means the gap is unknown, not absent.

## Post-Cutoff Version Timeline

| Version | Release | Risk Level | Key Theme |
|---------|---------|------------|-----------|
| 4.5 | Sep 2025 | HIGH | Accessibility (AccessKit), variadic args, @abstract, shader baker, SMAA |
| 4.6 | Jan 2026 | HIGH | Jolt default, glow rework, IK restored |
| 4.7 | Jun 2026 | HIGH | AreaLight3D, HDR output, Asset Store replaces the Asset Library, VirtualJoystick, Jolt soft-body and world-boundary changes, typed-return overrides |
| 4.8 | Dec 2026 | HIGH | Built-in Alt+Enter fullscreen toggle, main screens become docks, .NET 10 minimum, multi-bounce AO default, Balloon focus strategy, no inheriting from your own inner classes |

## Before the Cutoff

4.4 (Mar 2025, Jolt option, FileAccess return types) predates the May 2025
cutoff; the Knowledge Gap Warning still applies to it.

Dates from https://github.com/godotengine/godot/releases, checked 2026-10-17:
4.4 Mar 3 2025, 4.5 Sep 15 2025, 4.6 Jan 26 2026, 4.7 Jun 18 2026, 4.7.2 Aug 18
2026. 4.8: the 4.8 migration guide (https://raw.githubusercontent.com/godotengine/godot-docs/master/tutorials/migrating/upgrading_to_godot_4.8.rst, checked 2026-12-11) dates nothing; the Dec 10 2026 date is from news reports, not an official page.
Migration guides and release notes: `breaking-changes.md` § Sources.
