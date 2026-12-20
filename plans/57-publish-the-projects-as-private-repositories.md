# Publish the projects as private repositories

Scope: project

## What it is about

Rasmus, 2026-12-20: put all his projects up as private repositories with an up-to-date upstream, removing anything private-looking first.

## What will change

For each of the eight local projects: a bundle backup, then a rewrite of its history (in a fresh clone whose `.git` replaced the project's) so every author and committer address is his GitHub noreply address, his private addresses (personal, previous domain, former employer's) are replaced by it in content and messages, and the former employer's name is replaced by `[employer]`; then a private GitHub repository under his account and a push; then the core update to the latest version.

## How it is checked

A search of each rewritten history for the old addresses, domains and the employer's name finds nothing; the working tree is as it was; `update.py --auto` has every project on the latest core.
