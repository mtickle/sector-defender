# Sector Defender

Sector Defender is a real-time, browser-based arcade defense game built with React, Vite, and the HTML canvas API. Protect the center of the sector by aiming a weapon turret, destroying incoming threats, earning credits and gems, and upgrading your ship between rounds.

The game also includes an autonomous tactical AI that predicts moving targets and can operate the defenses when pointer control is inactive.

## Gameplay

- Aim by pressing or dragging on the playfield.
- Defend the central turret against asteroids, comets, EMP mines, pirates, salvage units, MIRV pods, micro-darts, and dreadnought bosses.
- Reach the round kill quota to clear a sector.
- Every fifth round becomes a timed meteor shower; boss dreadnoughts appear on other milestone rounds.
- Collect drifting credit and gem supply pods before they leave the arena.
- Spend credits on in-run upgrades for fire rate, damage, turret speed, and shield capacity.
- Spend gems and quantum cores in the drydock to unlock permanent weapons, chassis upgrades, hulls, and quantum technologies.
- Progress through difficulty levels and prestige the ship for permanent damage and credit bonuses.

## Controls

| Input | Action |
| --- | --- |
| Pointer press / drag | Aim and fire the railgun |
| `E` | Detonate the EMP pulse |
| `1` | Upgrade fire rate |
| `2` | Upgrade damage |
| `3` | Upgrade turret turn speed |
| `4` | Upgrade shield capacity |

The EMP pulse has a 14-second cooldown. When no pointer input is active, the built-in Tactical Triage AI evaluates threats and aims the turret automatically.

## Features

- Responsive 1:1 canvas arena
- Real-time railgun combat and enemy projectiles
- Tactical Triage AI with target prediction
- Seeker missiles, Patriot interceptors, Tesla chain arcs, and EMP pulses
- Random round mutators and elite enemies
- Boss dreadnought encounters
- Four in-run chassis upgrade paths
- Permanent weapon, hull, and chassis progression
- Gem, credit, quantum core, and prestige currencies
- Persistent meta-progression through `localStorage`
- Difficulty tuning from level 0 to level 20
- Synthesized sound effects with mute control
- Installable PWA support

## Tech Stack

- React 19
- Vite 8
- Tailwind CSS 4
- React Router
- Supabase client
- Lucide React
- HTML Canvas 2D
- Web Audio API
- Vite PWA plugin

## Getting Started

### Requirements

- Node.js 20 or newer
- npm

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

Vite prints the local development URL when the server starts.

### Production Build

```bash
npm run build
```

The built site is written to `dist/`.

### Preview the Build

```bash
npm run preview
```

### Lint

```bash
npm run lint
```

## Deployment

The Vite configuration uses the `/sector-defender/` base path and is set up for deployment to GitHub Pages:

```text
https://mtickle.github.io/sector-defender/
```

When serving outside GitHub Pages, update `base` in `vite.config.js` if needed.

## Project Structure

```text
src/
  components/       React UI and canvas components
  engine/           Simulation, combat, waves, weapons, AI, and progression
  hooks/            React game-state integration
  data/             Game-supporting data
  utils/            Shared utilities
public/             PWA icons and static assets
```
