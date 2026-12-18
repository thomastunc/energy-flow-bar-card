# Energy Flow Bar Card

[![Open in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=thomastunc&repository=energy-flow-bar-card&category=plugin)

[![Validate](https://github.com/thomastunc/energy-flow-bar-card/actions/workflows/validate.yml/badge.svg)](https://github.com/thomastunc/energy-flow-bar-card/actions/workflows/validate.yml)
[![HACS Custom](https://img.shields.io/badge/HACS-Custom-41BDF5.svg)](https://hacs.xyz)
[![GitHub release](https://img.shields.io/github/v/release/thomastunc/energy-flow-bar-card)](https://github.com/thomastunc/energy-flow-bar-card/releases)

A compact Home Assistant tile that shows **where your power comes from and where it goes, right now**, in two bars:

- **In**: solar, battery, grid
- **Out**: home, individual devices (e.g. your EV), battery charging, grid export

![Preview](images/preview.png)

Both bars always add up to the same total, so you can see at a glance how your solar power is split between your home, your car and the grid.

## Zero configuration

The card reads the **power sensors you already configured in the Energy dashboard** (Settings → Dashboards → Energy). There's nothing to set up twice: add a power sensor to your grid, solar and battery sources (and optionally to your individual devices) and the card picks them up.

It follows the same conventions as Home Assistant's built-in power cards:

| Source  | Sign                  |
| ------- | --------------------- |
| Grid    | + import, − export    |
| Battery | + discharge, − charge |
| Solar   | + production          |

Batteries with separate direction sensors (grid→battery, solar→battery, battery→home, battery→grid) are supported too.

**Home** is everything that comes in, minus what is exported or stored, minus the devices shown separately. Nested devices (`included_in_stat`) are skipped so nothing is counted twice.

## Colours

Every source and destination has one colour, wherever it appears:

| Colour    | Meaning                                   |
| --------- | ----------------------------------------- |
| Yellow    | Solar                                     |
| Grey      | Power from the grid                       |
| Green     | Export to the grid (it earns you money)   |
| Mint      | Battery, charging or discharging          |
| Neutral   | Home                                      |
| Blue, purple, orange… | Individual devices, in the order of your list |

Prefer the colours of the Energy dashboard? Set `palette: ha`.

## Installation

### HACS

[![Open your Home Assistant instance and open this repository in the Home Assistant Community Store.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=thomastunc&repository=energy-flow-bar-card&category=plugin)

Click the button above, then **Download** and reload your browser.

Or add it by hand:

1. HACS → ⋮ → **Custom repositories**
2. Add `https://github.com/thomastunc/energy-flow-bar-card`, type **Dashboard**
3. Install **Energy Flow Bar Card** and reload your browser

### Manual

1. Copy `energy-flow-bar-card.js` to `<config>/www/`
2. Settings → Dashboards → ⋮ → **Resources** → add `/local/energy-flow-bar-card.js` as *JavaScript module*

## Usage

```yaml
type: custom:energy-flow-bar-card
```

That's it. The card can also be configured in the visual editor.

Tap the title row to open the Energy dashboard. Tap a segment to see the history of its sensor.

### Options

| Option               | Default                 | Description |
| -------------------- | ----------------------- | ----------- |
| `title`              | `Energy` (translated)   | Title of the tile. Use `" "` to hide it. |
| `show_energy_link`   | `true`                  | Make the title row a link to the Energy dashboard, with a chevron |
| `energy_path`        | `/energy`               | Where the link goes |
| `palette`            | `default`               | `default` or `ha` (your theme's energy colours) |
| `colors`             | –                       | Override colours by role (`solar`, `grid`, `export`, `battery`, `battery_charge`, `home`) or by entity id |
| `devices`            | from Energy dashboard   | Power sensors to show as separate consumers. A string, or `{entity, name, icon, color}` |
| `show_devices`       | `true`                  | Show individual devices on the *Out* bar |
| `max_devices`        | `4`                     | Largest *n* devices shown; the rest is part of *Home* |
| `min_power`          | `10`                    | Flows below this many watts are hidden |
| `show_in_out_labels` | `true`                  | Show the *In* / *Out* labels on the right |
| `entities`           | –                       | Use these sensors instead of the Energy dashboard: `solar`, `grid` (signed) or `grid_import` + `grid_export`, `battery` (signed). Each can be a list. |

When a segment is too narrow, the card first hides its value and then its icon.

### Examples

Your EV charger in your car's colour:

```yaml
type: custom:energy-flow-bar-card
devices:
  - entity: sensor.wall_connector_power
    name: Tesla
    icon: mdi:car-electric
    color: "#e31937"
```

Without the Energy dashboard:

```yaml
type: custom:energy-flow-bar-card
entities:
  solar: sensor.inverter_power
  grid_import: sensor.p1_power_consumption
  grid_export: sensor.p1_power_production
```

Device icons are guessed from the name (EV, heat pump, washing machine and so on) unless the sensor has an icon of its own or you set `icon`.

## Licence

MIT
