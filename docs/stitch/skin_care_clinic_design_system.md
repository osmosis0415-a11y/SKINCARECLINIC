---
name: "Skin Care Clinic — Clinical Calm"
description: "A calm, high-contrast, touch-friendly design system for an Indian dermatology clinic management app with bilingual English and Telugu support."
---

## Overview

**Skin Care Clinic — Clinical Calm** is a light-mode-first, utilitarian clinical design system built for dermatology clinic staff on Android phones (360–390 px) and doctors on laptops or 11-inch tablets (1180 px), as well as patients viewing token status or prescription copies. Because many staff members are not tech-savvy and clinics are busy, every interaction prioritizes clarity, speed, and zero visual clutter: crisp white cards sit on a very light cool-tinted background, paired with large touch targets (minimum 44 px height/width), high-contrast text (at least 4.5:1), and bilingual English labels with Telugu subtitles. The visual style blends **Corporate / Modern** structure with **Minimalism**—flat tonal surfaces, subtle 1 px borders, simple outline icons (**Material Symbols Outlined** only), and zero heavy gradients. No WhatsApp, SMS, ads, or Google login elements are used anywhere in the system.

## Colors

The palette uses at most three main colour families: a calm **Medical Blue** primary (`#004485` / `#0B5CAD`) for primary actions and clinical focus, **Clinical Green** (`#006D30`) for completed states and confirmations, and **Alert Red / Amber** (`#BA1A1A` / `#9B4500`) for safety warnings, cancellations, and overdue follow-ups. White cards (`#FFFFFF`) sit on a very light background (`#F9F9FF`) for effortless readability in bright clinic lighting.

- **Primary (Medical Blue):** Used for primary CTAs, active tabs, and current-token highlights.
- **Success (Green):** Used for Completed status, cash-match positive balance, and confirmation toasts.
- **Warning (Amber) & Error (Red):** Used for patient-copy notices, allergy/steroid/antibiotic safety checks, and Cancel/Overdue actions.
- **Surfaces & Outlines:** Pure white cards on a very light cool background with crisp neutral borders (`#C2C6D3`) and dark slate ink (`#191C21`).

```yaml
colors:
  light:
    primary: "#004485"
    on-primary: "#FFFFFF"
    primary-container: "#0B5CAD"
    on-primary-container: "#C0D6FF"
    secondary: "#4B5F80"
    on-secondary: "#FFFFFF"
    secondary-container: "#C4D8FE"
    on-secondary-container: "#4A5E7F"
    tertiary: "#723200"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#974400"
    on-tertiary-container: "#FFCAAD"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD5"
    on-error-container: "#930009"
    background: "#F9F9FF"
    on-background: "#191C21"
    surface: "#F9F9FF"
    surface-dim: "#D8DAE1"
    surface-bright: "#F9F9FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F2F3FB"
    surface-container: "#EDEDF5"
    surface-container-high: "#E7E8EF"
    surface-container-highest: "#E1E2E9"
    on-surface: "#191C21"
    surface-variant: "#DEE2F0"
    on-surface-variant: "#424751"
    outline: "#727783"
    outline-variant: "#C2C6D3"
    inverse-surface: "#2E3036"
    inverse-on-surface: "#EFF0F8"
    inverse-primary: "#A8C8FF"
    shadow: "#000000"
    scrim: "#000000"
    success: "#006D30"
    on-success: "#FFFFFF"
    success-container: "#95F8A7"
    on-success-container: "#00210A"
    warning: "#9B4500"
    on-warning: "#FFFFFF"
    warning-container: "#FFDBCA"
    on-warning-container: "#331200"
  dark:
    primary: "#A8C8FF"
    on-primary: "#003061"
    primary-container: "#0B5CAD"
    on-primary-container: "#C0D6FF"
    secondary: "#B3C7ED"
    on-secondary: "#1C314F"
    secondary-container: "#334767"
    on-secondary-container: "#A2B6DB"
    tertiary: "#FFB68D"
    on-tertiary: "#532200"
    tertiary-container: "#974400"
    on-tertiary-container: "#FFCAAD"
    error: "#FFB4AB"
    on-error: "#690004"
    error-container: "#930009"
    on-error-container: "#FFDAD5"
    background: "#111319"
    on-background: "#E1E2E9"
    surface: "#111319"
    surface-dim: "#111319"
    surface-bright: "#37393F"
    surface-container-lowest: "#0C0E13"
    surface-container-low: "#191C21"
    surface-container: "#1D2025"
    surface-container-high: "#272A30"
    surface-container-highest: "#32353A"
    on-surface: "#E1E2E9"
    surface-variant: "#424751"
    on-surface-variant: "#C2C6D3"
    outline: "#8C919D"
    outline-variant: "#424751"
    inverse-surface: "#E1E2E9"
    inverse-on-surface: "#2E3036"
    inverse-primary: "#115EAF"
    shadow: "#000000"
    scrim: "#000000"
    success: "#79DB8D"
    on-success: "#003916"
    success-container: "#005323"
    on-success-container: "#95F8A7"
    warning: "#FFB68E"
    on-warning: "#532200"
    warning-container: "#763300"
    on-warning-container: "#FFDBCA"
```

## Typography

Typography pairs **Archivo** for clear, authoritative headings and token numbers with **Lato** for warm, highly legible body text, form labels, and patient instructions, and **Spline Sans Mono** for tabular token numbers, ICD-10 codes, and currency figures (`tabular-nums`). For Telugu labels rendered beneath English labels (e.g. `టోకెన్`, `పేరు`), pair with **Noto Sans Telugu** as the script fallback so Telugu vowels and conjuncts render cleanly alongside Latin text. Minimum body size is 15 px (`body-md`), and micro-labels never drop below 12 px (`label-sm`).

```yaml
typography:
  display-lg:
    fontFamily: "Archivo"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Archivo"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Archivo"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Archivo"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Lato"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Lato"
    fontSize: 15px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Lato"
    fontSize: 13px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
```

## Layout & Spacing

The layout uses a **Fluid Grid** on mobile phones (360–390 px, single-column stacked cards with 16 px page margins and 12 px vertical gaps) and a **Two-Column / Multi-Panel Grid** on tablets and laptops (1180 px, 24 px page margins, 20–24 px gutters). Spacing follows a strict 4 px / 8 px base scale. Every interactive control—buttons, chips, list-row actions, bottom-nav items, and form inputs—must have a minimum touch target of **44 px** height (48 px preferred for primary actions).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

Hierarchy relies on **Tonal Layers and Low-Contrast Outlines** rather than heavy drop shadows or gradients. White cards (`surface-container-lowest`) sit cleanly on the very light cool canvas (`surface`), bordered by a crisp 1 px `outline-variant` (`#C2C6D3`). Floating overlays such as toasts and sticky bottom action bars use a subtle, soft ambient shadow (`0 4px 16px rgba(25, 28, 33, 0.08)`) to separate from scrolling content.

## Shapes

Corners are friendly, practical, and consistent across touch controls: **8 px** for inputs, filter chips, and small tags; **12 px** for primary/secondary buttons and standard cards; **16 px** for prominent hero cards (such as "Now serving") and dialogs; and **full pill (`9999px`)** for status badges and session pills.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Motion is brisk, predictable, and restrained so busy clinic staff never wait on animations. Button presses and chip toggles respond within 100 ms, while toasts and banners enter smoothly over 200 ms. All transitions respect `prefers-reduced-motion` and animate only `opacity` and `transform`.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

Copy is **calm, direct, and plain-spoken**, written for non-technical clinic staff and patients in India. Use sentence case for headings, labels, and buttons ("Call next", "Give token", "Save as PDF"). Pair key English labels with concise Telugu translations directly below or beside them. Action buttons name the exact outcome ("Call next", "Mark no show", "Close day") rather than vague labels like "OK" or "Submit". Empty states state what is missing and offer one clear next action. Dates use `DD MMM YYYY` (e.g., `15 Dec 2026`), currency uses `₹` with Indian grouping where applicable, and times use 12-hour format (`10:30 AM`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Toast** → `@components/toast.html` — `toast-success`
