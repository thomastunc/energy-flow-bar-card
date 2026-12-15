/**
 * Energy Flow Bar Card for Home Assistant
 *
 * A compact tile with two bars:
 *   In  – where power comes from right now (solar, battery, grid)
 *   Out – where it goes (home, individual devices such as an EV, battery, grid export)
 *
 * It reads the power sensors you configured in the Energy dashboard
 * (Settings → Dashboards → Energy), so there is nothing to set up twice.
 *
 * Sign conventions follow Home Assistant's own power cards:
 *   grid    + import    / − export
 *   battery + discharge / − charge
 *   solar   + production
 *
 * MIT License
 */

const CARD_VERSION = "1.0.1";
const CARD_TAG = "energy-flow-bar-card";
const REPO_URL = "https://github.com/thomastunc/energy-flow-bar-card";

const PREFS_REFRESH_MS = 10 * 60 * 1000;
const GAP_PX = 3;
const DARK = "rgba(0, 0, 0, 0.82)";
const LIGHT = "#ffffff";

/**
 * Colours per role. Every source and destination keeps one colour wherever it appears.
 * Each entry is [background, text].
 */
const PALETTES = {
  default: {
    solar: ["#ffd60a", DARK], // sunshine
    grid: ["#aeaeb2", DARK], // power from the grid: not your own
    export: ["#30d158", DARK], // export earns money
    battery: ["#66d4cf", DARK], // battery, charging or discharging
    battery_charge: ["#66d4cf", DARK],
    home: ["rgba(127, 127, 127, 0.28)", "var(--primary-text-color)"],
  },
  ha: {
    solar: ["var(--energy-solar-color, #ff9800)", DARK],
    grid: ["var(--energy-grid-consumption-color, #488fc2)", DARK],
    export: ["var(--energy-grid-return-color, #8353d1)", LIGHT],
    battery: ["var(--energy-battery-out-color, #4db6ac)", DARK],
    battery_charge: ["var(--energy-battery-in-color, #f06292)", DARK],
    home: ["rgba(127, 127, 127, 0.28)", "var(--primary-text-color)"],
  },
};

/** Colours for individual devices, in order. Green is left out on purpose: it means export. */
const DEVICE_COLORS = [
  ["#0071e3", LIGHT],
  ["#bf5af2", DARK],
  ["#ff9f0a", DARK],
  ["#64d2ff", DARK],
  ["#ff6482", DARK],
  ["#ac8e68", DARK],
];

const STRINGS = {
  en: {
    title: "Energy",
    in: "In",
    out: "Out",
    solar: "Solar",
    grid: "Grid",
    battery: "Battery",
    home: "Home",
    export: "Export",
    battery_charge: "Battery charging",
    open_energy: "Open Energy dashboard",
    no_config:
      "No power sensors found. Add power sensors to your sources in Settings → Dashboards → Energy, or set them under `entities` in this card.",
    loading: "Loading energy configuration…",
  },
  nl: {
    title: "Energie",
    in: "In",
    out: "Uit",
    solar: "Zon",
    grid: "Net",
    battery: "Batterij",
    home: "Huis",
    export: "Teruglevering",
    battery_charge: "Batterij laden",
    open_energy: "Energiedashboard openen",
    no_config:
      "Geen vermogenssensoren gevonden. Voeg vermogenssensoren toe aan je bronnen via Instellingen → Dashboards → Energie, of stel ze in onder `entities` in deze kaart.",
    loading: "Energieconfiguratie laden…",
  },
  de: {
    title: "Energie",
    in: "Ein",
    out: "Aus",
    solar: "Solar",
    grid: "Netz",
    battery: "Batterie",
    home: "Haus",
    export: "Einspeisung",
    battery_charge: "Batterie laden",
    open_energy: "Energie-Dashboard öffnen",
    no_config:
      "Keine Leistungssensoren gefunden. Füge Leistungssensoren zu deinen Quellen unter Einstellungen → Dashboards → Energie hinzu oder lege sie unter `entities` in dieser Karte fest.",
    loading: "Energiekonfiguration wird geladen…",
  },
};

const ICONS = {
  solar: "mdi:white-balance-sunny",
  grid: "mdi:transmission-tower-import",
  export: "mdi:transmission-tower-export",
  battery: "mdi:battery-arrow-down-outline",
  battery_charge: "mdi:battery-arrow-up-outline",
  home: "mdi:home",
};

const DEVICE_ICON_RULES = [
  [/(^|[^a-z])(ev|car|auto|tesla|wallbox|charger|laadpaal|laadpunt|lader|evcc|loadpoint|ladepunkt)([^a-z]|$)/i, "mdi:car-electric"],
  [/(heat.?pump|warmtepomp|wärmepumpe|waermepumpe)/i, "mdi:heat-pump"],
  [/(dish.?washer|vaatwas|spülmaschine|spuelmaschine)/i, "mdi:dishwasher"],
  [/(washing|wasmachine|waschmaschine|washer)/i, "mdi:washing-machine"],
  [/(dryer|droger|trockner)/i, "mdi:tumble-dryer"],
  [/(boiler|water.?heater)/i, "mdi:water-boiler"],
  [/(oven|cooktop|kookplaat|inductie|herd)/i, "mdi:stove"],
  [/(fridge|freezer|koelkast|vriezer|kühlschrank)/i, "mdi:fridge"],
  [/(airco|air.?condition|klima)/i, "mdi:air-conditioner"],
  [/(server|nas|network|netwerk|computer)/i, "mdi:server"],
  [/(pool|zwembad)/i, "mdi:pool"],
];

const SI_PREFIX = { "": 1, k: 1e3, M: 1e6, G: 1e9, m: 1e-3 };

/** Parse a power entity state into watts. */
function powerFromState(stateObj) {
  if (!stateObj) return undefined;
  const value = parseFloat(stateObj.state);
  if (!Number.isFinite(value)) return undefined;
  const unit = String(stateObj.attributes?.unit_of_measurement || "W").trim();
  const match = unit.match(/^([kMGm]?)W$/);
  return value * (match ? SI_PREFIX[match[1]] : 1);
}

function asList(value) {
  if (value === undefined || value === null || value === "") return [];
  return Array.isArray(value) ? value : [value];
}

function normalizeDevice(item) {
  if (typeof item === "string") return { entity: item };
  if (item && typeof item === "object" && item.entity) return { ...item };
  return undefined;
}

/** Pick dark or light text for a hex background. */
function textFor(color, fallback = DARK) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(color).trim());
  if (!m) return fallback;
  let hex = m[1];
  if (hex.length === 3) hex = hex.split("").map((c) => c + c).join("");
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Contrast with white vs. with near-black text.
  return (1.05 / (lum + 0.05)) >= 4.5 ? LIGHT : DARK;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

class EnergyFlowBarCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = undefined;
    this._hass = undefined;
    this._prefs = undefined;
    this._prefsFetchedAt = 0;
    this._prefsLoading = false;
    this._structureKey = "";
    this._barWidth = 0;
  }

  // ---------------------------------------------------------------- HA API

  static getStubConfig() {
    return { type: `custom:${CARD_TAG}` };
  }

  static getConfigForm() {
    return {
      schema: [
        { name: "title", selector: { text: {} } },
        {
          type: "grid",
          name: "",
          schema: [
            {
              name: "palette",
              default: "default",
              selector: {
                select: {
                  mode: "dropdown",
                  options: [
                    { value: "default", label: "Default" },
                    { value: "ha", label: "Home Assistant energy colours" },
                  ],
                },
              },
            },
            { name: "max_devices", default: 4, selector: { number: { min: 0, max: 10, mode: "box" } } },
            { name: "min_power", default: 10, selector: { number: { min: 0, max: 500, mode: "box", unit_of_measurement: "W" } } },
            { name: "energy_path", default: "/energy", selector: { text: {} } },
            { name: "show_energy_link", default: true, selector: { boolean: {} } },
            { name: "show_in_out_labels", default: true, selector: { boolean: {} } },
            { name: "show_devices", default: true, selector: { boolean: {} } },
          ],
        },
        {
          name: "devices",
          selector: { entity: { multiple: true, filter: { domain: "sensor", device_class: "power" } } },
        },
      ],
      computeLabel: (schema) =>
        ({
          title: "Title",
          palette: "Colours",
          max_devices: "Max. devices",
          min_power: "Hide below",
          energy_path: "Energy dashboard path",
          show_energy_link: "Link to Energy dashboard",
          show_in_out_labels: "Show In/Out labels",
          show_devices: "Show individual devices",
          devices: "Devices (empty = from Energy dashboard)",
        })[schema.name],
      computeHelper: (schema) =>
        ({
          title: "Leave empty for the default title (Energy). Use a single space to hide it.",
          devices:
            "Power sensors to show as separate consumers, e.g. your EV charger. Leave empty to use the individual devices from the Energy dashboard.",
          min_power: "Flows smaller than this are hidden.",
        })[schema.name],
    };
  }

  setConfig(config) {
    if (!config) throw new Error("Invalid configuration");
    const entities = config.entities || {};
    for (const key of Object.keys(entities)) {
      if (!["solar", "grid", "grid_import", "grid_export", "battery"].includes(key)) {
        throw new Error(`Unknown key in entities: ${key}`);
      }
    }
    this._config = {
      palette: "default",
      max_devices: 4,
      min_power: 10,
      show_in_out_labels: true,
      show_energy_link: true,
      show_devices: true,
      energy_path: "/energy",
      ...config,
    };
    this._structureKey = "";
    this._render();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first || Date.now() - this._prefsFetchedAt > PREFS_REFRESH_MS) this._fetchPrefs();
    this._render();
  }

  get hass() {
    return this._hass;
  }

  getCardSize() {
    return 2;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6, rows: 2, min_rows: 2 };
  }

  connectedCallback() {
    this._observeBar();
  }

  disconnectedCallback() {
    this._resizeObserver?.disconnect();
  }

  _observeBar() {
    const bar = this.shadowRoot.querySelector(".bar");
    if (!bar) return;
    if (!this._resizeObserver) {
      this._resizeObserver = new ResizeObserver((entries) => {
        const width = Math.round(entries[0].contentRect.width);
        if (width && Math.abs(width - this._barWidth) > 1) {
          this._barWidth = width;
          this._render();
        }
      });
    }
    this._resizeObserver.disconnect();
    this._resizeObserver.observe(bar);
  }

  // ------------------------------------------------------------ data layer

  async _fetchPrefs() {
    if (this._prefsLoading || !this._hass?.callWS) return;
    this._prefsLoading = true;
    try {
      this._prefs = await this._hass.callWS({ type: "energy/get_prefs" });
    } catch (err) {
      // Not configured yet, or not allowed: fall back to manual entities.
      this._prefs = { energy_sources: [], device_consumption: [] };
    } finally {
      this._prefsFetchedAt = Date.now();
      this._prefsLoading = false;
      this._render();
    }
  }

  _lang() {
    return (this._hass?.locale?.language || this._hass?.language || "en").split("-")[0];
  }

  _t(key) {
    return (STRINGS[this._lang()] || STRINGS.en)[key] ?? STRINGS.en[key];
  }

  _power(entityId) {
    return powerFromState(this._hass?.states?.[entityId]);
  }

  _name(entityId, fallback) {
    return this._hass?.states?.[entityId]?.attributes?.friendly_name || fallback || entityId;
  }

  /** The entity ids to use: manual config first, otherwise the Energy dashboard. */
  _sources() {
    const manual = this._config.entities || {};
    const prefs = this._prefs || { energy_sources: [], device_consumption: [] };
    const sources = prefs.energy_sources || [];

    const solar = manual.solar
      ? asList(manual.solar)
      : sources.filter((s) => s.type === "solar" && s.stat_rate).map((s) => s.stat_rate);

    let grid = [];
    let gridImport = [];
    let gridExport = [];
    if (manual.grid || manual.grid_import || manual.grid_export) {
      grid = asList(manual.grid);
      gridImport = asList(manual.grid_import);
      gridExport = asList(manual.grid_export);
    } else {
      grid = sources.filter((s) => s.type === "grid" && s.stat_rate).map((s) => s.stat_rate);
    }

    // Batteries: one net sensor (stat_rate), or sensors per direction.
    let battery = [];
    const batteryDirections = [];
    if (manual.battery) {
      battery = asList(manual.battery);
    } else {
      for (const s of sources) {
        if (s.type !== "battery") continue;
        const pc = s.power_config || {};
        if (pc.stat_rate_from_grid || pc.stat_rate_from_solar || pc.stat_rate_to_home || pc.stat_rate_to_grid) {
          batteryDirections.push({
            charge: [pc.stat_rate_from_grid, pc.stat_rate_from_solar].filter(Boolean),
            discharge: [pc.stat_rate_to_home, pc.stat_rate_to_grid].filter(Boolean),
          });
        } else if (s.stat_rate) {
          battery.push(s.stat_rate);
        }
      }
    }

    let devices;
    if (this._config.show_devices === false) {
      devices = [];
    } else if (asList(this._config.devices).length) {
      devices = asList(this._config.devices).map(normalizeDevice).filter(Boolean);
    } else {
      // Only top-level devices: nested ones (included_in_stat) are already part of their parent.
      devices = (prefs.device_consumption || [])
        .filter((d) => d.stat_rate && !d.included_in_stat)
        .map((d) => ({ entity: d.stat_rate, name: d.name }));
    }

    return { solar, grid, gridImport, gridExport, battery, batteryDirections, devices };
  }

  _compute() {
    const src = this._sources();
    const sum = (ids, fn = (v) => v) => ids.reduce((acc, id) => acc + fn(this._power(id) ?? 0), 0);

    const hasAny =
      src.solar.length || src.grid.length || src.gridImport.length || src.gridExport.length ||
      src.battery.length || src.batteryDirections.length;
    if (!hasAny) return undefined;

    const solar = sum(src.solar, (v) => Math.max(v, 0));

    let fromGrid = 0;
    let toGrid = 0;
    for (const id of src.grid) {
      const v = this._power(id) ?? 0;
      if (v > 0) fromGrid += v;
      else toGrid += -v;
    }
    fromGrid += sum(src.gridImport, (v) => Math.max(v, 0));
    toGrid += sum(src.gridExport, (v) => Math.abs(v));

    // Momentary battery power is netted across all batteries, as Home Assistant does.
    const netBattery = sum(src.battery);
    let fromBattery = 0;
    let toBattery = 0;
    for (const dir of src.batteryDirections) {
      fromBattery += sum(dir.discharge, (v) => Math.max(v, 0));
      toBattery += sum(dir.charge, (v) => Math.max(v, 0));
    }
    if (netBattery > 0) fromBattery += netBattery;
    else toBattery += -netBattery;

    const totalIn = solar + fromBattery + fromGrid;
    // Everything that comes in and is not exported or stored is used at home.
    const consumption = Math.max(0, totalIn - toGrid - toBattery);

    const min = Math.max(1, Number(this._config.min_power) || 0);
    const colorOverrides = this._config.colors || {};
    let devices = src.devices
      .map((d, index) => {
        const label = d.name || this._name(d.entity);
        return {
          key: `dev:${d.entity}`,
          entity: d.entity,
          label,
          icon: d.icon || this._deviceIcon(d.entity, label),
          power: Math.max(0, this._power(d.entity) ?? 0),
          color: d.color || colorOverrides[d.entity],
          order: index,
        };
      })
      .filter((d) => d.power >= min);

    // Largest devices get their own segment; the rest stays part of home.
    devices.sort((a, b) => b.power - a.power);
    devices = devices.slice(0, Math.max(0, Number(this._config.max_devices ?? 4)));
    devices.sort((a, b) => a.order - b.order);

    // Devices can never claim more than was used (sensors update at different moments).
    let deviceTotal = devices.reduce((a, d) => a + d.power, 0);
    if (deviceTotal > consumption && deviceTotal > 0) {
      const scale = consumption / deviceTotal;
      devices.forEach((d) => (d.power *= scale));
      deviceTotal = consumption;
    }
    const home = Math.max(0, consumption - deviceTotal);

    return {
      solar,
      fromBattery,
      fromGrid,
      toBattery,
      toGrid,
      home,
      devices,
      ids: {
        solar: src.solar[0],
        grid: src.grid[0] || src.gridImport[0],
        export: src.grid[0] || src.gridExport[0],
        battery: src.battery[0] || src.batteryDirections[0]?.discharge[0] || src.batteryDirections[0]?.charge[0],
      },
    };
  }

  _deviceIcon(entityId, name) {
    const icon = this._hass?.states?.[entityId]?.attributes?.icon;
    if (icon) return icon;
    const haystack = `${entityId} ${name || ""}`;
    for (const [re, mdi] of DEVICE_ICON_RULES) if (re.test(haystack)) return mdi;
    return "mdi:power-plug";
  }

  _format(watts) {
    const lang = this._hass?.locale?.language || this._hass?.language || "en";
    if (Math.abs(watts) >= 1000) {
      return `${new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(watts / 1000)} kW`;
    }
    return `${new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(watts)} W`;
  }

  /** [background, text] for a role, honouring `colors` overrides. */
  _color(role) {
    const palette = PALETTES[this._config.palette] || PALETTES.default;
    const override = this._config.colors?.[role];
    if (override) return [override, textFor(override, palette[role][1])];
    return palette[role];
  }

  // ------------------------------------------------------------- rendering

  _title() {
    const t = this._config.title;
    if (t === undefined || t === null || t === "") return this._t("title");
    return String(t).trim();
  }

  _render() {
    if (!this._config || !this._hass) return;

    if (!this._prefs && !this._config.entities) {
      this._renderMessage(this._t("loading"));
      return;
    }
    const data = this._compute();
    if (!data) {
      this._renderMessage(this._t("no_config"));
      return;
    }

    const min = Math.max(1, Number(this._config.min_power) || 0);
    const keep = (item) => item.power >= min;

    const inItems = [
      { key: "solar", role: "solar", icon: ICONS.solar, label: this._t("solar"), power: data.solar, entity: data.ids.solar },
      { key: "battery", role: "battery", icon: ICONS.battery, label: this._t("battery"), power: data.fromBattery, entity: data.ids.battery },
      { key: "grid", role: "grid", icon: ICONS.grid, label: this._t("grid"), power: data.fromGrid, entity: data.ids.grid },
    ].filter(keep);

    const outItems = [
      { key: "home", role: "home", icon: ICONS.home, label: this._t("home"), power: data.home },
      ...data.devices.map((d) => {
        // Colour follows the device's place in the list, so it never changes when others turn off.
        const fallback = DEVICE_COLORS[d.order % DEVICE_COLORS.length];
        const colors = d.color ? [d.color, textFor(d.color, DARK)] : fallback;
        return { key: d.key, colors, icon: d.icon, label: d.label, power: d.power, entity: d.entity };
      }),
      { key: "battery_charge", role: "battery_charge", icon: ICONS.battery_charge, label: this._t("battery_charge"), power: data.toBattery, entity: data.ids.battery },
      { key: "export", role: "export", icon: ICONS.export, label: this._t("export"), power: data.toGrid, entity: data.ids.export },
    ].filter(keep);

    const title = this._title();
    const showLink = this._config.show_energy_link !== false;
    const showHeader = !!title || showLink;
    const showLabels = this._config.show_in_out_labels !== false;

    const structureKey = JSON.stringify([
      title, showLink, showLabels, this._config.palette,
      inItems.map((i) => i.key + i.icon), outItems.map((i) => i.key + i.icon),
    ]);

    const root = this.shadowRoot;
    if (structureKey !== this._structureKey) {
      this._structureKey = structureKey;
      const header = !showHeader
        ? ""
        : showLink
          ? `<a class="header" href="${escapeHtml(this._config.energy_path || "/energy")}" aria-label="${escapeHtml(`${title} – ${this._t("open_energy")}`)}">
               <span class="title">${escapeHtml(title)}</span><ha-icon icon="mdi:chevron-right"></ha-icon></a>`
          : `<div class="header"><span class="title">${escapeHtml(title)}</span></div>`;
      const row = (items, label, cls) => `
        <div class="bar ${cls}">${items.map((i) => `<button class="seg" data-key="${escapeHtml(i.key)}" type="button"><ha-icon icon="${escapeHtml(i.icon)}"></ha-icon><span class="value"></span></button>`).join("")}</div>
        ${showLabels ? `<span class="side">${escapeHtml(label)}</span>` : ""}`;

      root.innerHTML = `
        <style>${STYLE}</style>
        <ha-card>
          ${header}
          <div class="flow ${showLabels ? "with-side" : ""}">
            ${row(inItems, this._t("in"), "in")}
            ${row(outItems, this._t("out"), "out")}
          </div>
        </ha-card>`;

      const link = root.querySelector("a.header");
      link?.addEventListener("click", (ev) => {
        ev.preventDefault();
        this._navigate(this._config.energy_path || "/energy");
      });
      root.querySelectorAll(".seg").forEach((el) =>
        el.addEventListener("click", () => this._moreInfo(el.dataset.entity))
      );
      this._observeBar();
    }

    this._fillRow(root.querySelector(".bar.in"), inItems);
    this._fillRow(root.querySelector(".bar.out"), outItems);
  }

  _fillRow(row, items) {
    if (!row) return;
    const total = items.reduce((a, i) => a + i.power, 0) || 1;
    const width = this._barWidth || row.getBoundingClientRect().width || 400;
    const avail = Math.max(0, width - GAP_PX * Math.max(0, items.length - 1));

    for (const item of items) {
      const el = row.querySelector(`[data-key="${CSS.escape(item.key)}"]`);
      if (!el) continue;
      const [bg, fg] = item.colors || this._color(item.role);
      el.style.flexGrow = String(item.power);
      el.style.background = bg;
      el.style.color = fg;
      const text = this._format(item.power);
      const value = el.querySelector(".value");
      if (value.textContent !== text) value.textContent = text;
      el.title = `${item.label}: ${text}`;
      el.setAttribute("aria-label", `${item.label}: ${text}`);
      if (item.entity) el.dataset.entity = item.entity;
      else delete el.dataset.entity;
      el.disabled = !item.entity;

      // Show icon and value when they fit, only the icon when that fits, else nothing.
      const px = (avail * item.power) / total;
      const needFull = 16 + 5 + text.length * 7.3 + 12;
      el.classList.toggle("no-value", px < needFull);
      el.classList.toggle("no-icon", px < 28);
    }
  }

  _renderMessage(text) {
    const key = `msg:${text}`;
    if (this._structureKey === key) return;
    this._structureKey = key;
    this.shadowRoot.innerHTML = `<style>${STYLE}</style>
      <ha-card><div class="message">${escapeHtml(text)}</div></ha-card>`;
  }

  _navigate(path) {
    history.pushState(null, "", path);
    window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
  }

  _moreInfo(entityId) {
    if (!entityId) return;
    this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId }, bubbles: true, composed: true }));
  }
}

const STYLE = `
  :host { display: block; height: 100%; }
  /* Fits a 2-row tile in the sections grid (2 × 56 px + 8 px gap = 120 px) and fills it exactly. */
  ha-card {
    padding: 8px 14px 12px; box-sizing: border-box; height: 100%;
    display: flex; flex-direction: column;
  }

  .header {
    display: flex; align-items: center; justify-content: space-between;
    min-height: 24px; margin-bottom: 4px; flex: 0 0 auto;
    color: var(--secondary-text-color); text-decoration: none;
  }
  a.header { cursor: pointer; border-radius: 8px; }
  a.header:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
  .title { font-size: 13px; font-weight: 600; letter-spacing: 0.01em; }
  .header ha-icon { --mdc-icon-size: 20px; margin-right: -4px; }

  .flow {
    flex: 1 1 auto; display: grid; grid-template-columns: minmax(0, 1fr);
    row-gap: 6px; align-items: center; align-content: center;
  }
  .flow.with-side { grid-template-columns: minmax(0, 1fr) auto; column-gap: 10px; }
  .side { font-size: 13px; font-weight: 500; color: var(--secondary-text-color); min-width: 22px; }

  .bar { display: flex; gap: ${GAP_PX}px; height: 28px; min-width: 0; }
  .seg {
    all: unset; box-sizing: border-box;
    flex: 0 1 0; min-width: 0; border-radius: 8px;
    display: flex; align-items: center; justify-content: center; gap: 5px;
    overflow: hidden; white-space: nowrap;
    font-family: inherit; font-size: 14px; font-weight: 600;
    transition: flex-grow 0.8s ease, background-color 0.4s ease;
    cursor: pointer;
  }
  .seg:disabled { cursor: default; }
  .seg:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 1px; }
  .seg ha-icon { --mdc-icon-size: 16px; flex: 0 0 auto; display: flex; }
  .seg.no-value .value { display: none; }
  .seg.no-icon ha-icon { display: none !important; }

  .message { color: var(--secondary-text-color); font-size: 0.9rem; line-height: 1.4; padding: 4px 0; }
`;

if (!customElements.get(CARD_TAG)) customElements.define(CARD_TAG, EnergyFlowBarCard);

window.customCards = window.customCards || [];
if (!window.customCards.some((c) => c.type === CARD_TAG)) {
  window.customCards.push({
    type: CARD_TAG,
    name: "Energy Flow Bar Card",
    description: "Two compact bars: where your power comes from and where it goes, from your Energy dashboard.",
    preview: true,
    documentationURL: REPO_URL,
  });
}

console.info(
  `%c ENERGY-FLOW-BAR-CARD %c v${CARD_VERSION} `,
  "color: #000; background: #ffd60a; font-weight: 700;",
  "color: #ffd60a; background: #222;"
);
