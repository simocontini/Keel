# 0013 — MIT licence

**Status** Accepted · 2026-12-30 · **Deciders:** @simocontini

## Context
The repositories were public without a licence, and the package said `UNLICENSED`. Nobody had explicit permission to use Keel, and Keel copies its own files into every product.

## Options
1. MIT: short, permissive, the same licence as Superpowers, the Replit Agent Skills and shadcn/ui, from which Keel adapts material.
2. Apache-2.0: permissive with an explicit patent grant, and more conditions on changed files.
3. A restrictive or source-available licence: keeps commercial control and discourages adoption.

## Decision
MIT for the framework, the plugins and the starter. The goal is adoption by developers working alone or in teams.

## Consequences
- Anyone can use Keel in commercial and closed products. The grant cannot be withdrawn from versions already released.
- Products receive the notice in `.framework/LICENSE`. Neither the starter nor the installer writes a root `LICENSE`, because it would appear to license the product.
- `NOTICE.md` files of adapted material stay in place.

## Rules affected
None.
