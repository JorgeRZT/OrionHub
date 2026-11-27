#!/usr/bin/env bash
# Installs the pinned Solidity dependencies into contracts/lib (they are not committed to the repository).
set -euo pipefail
cd "$(dirname "$0")"
forge install --no-git OpenZeppelin/openzeppelin-contracts@v5.1.0
forge install --no-git foundry-rs/forge-std@v1.17.0
