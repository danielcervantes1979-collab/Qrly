---
name: "Qrly Design System"
description: "Modern, clean, and friendly light-mode design system for Qrly, a customizable QR code generator."
---

## Overview

Qrly is a modern, approachable, and frictionless web utility for designing and downloading custom QR codes. The visual language balances crisp technical precision with friendly warmth: generous whitespace, soft rounded cards, subtle ambient shadows, and high-contrast vibrant blue accents on clean white and light gray surfaces.

## Colors

The palette preserves Qrly's core brand colors—vibrant blue (`#3B82F6`), deep royal blue (`#1E40AF`), pure white (`#FFFFFF`), and soft light gray (`#F3F4F6`)—paired with accessible neutral text tones and a warm amber warning container for scannability alerts.

- **Primary (`#1E40AF`)**: Anchors primary call-to-action buttons and high-contrast interactive text on light surfaces.
- **Brand Vibrant (`#3B82F6`)**: Highlights the Qrly emblem, active tab indicators, slider fills, and focus rings.
- **Surface (`#FFFFFF`) & Surface Container Low (`#F3F4F6`)**: Create clean separation between the page canvas and elevated white configuration and preview cards.

```yaml
colors:
  brand-vibrant: "#3B82F6"
  brand-deep: "#1E40AF"
  primary: "#1E40AF"
  on-primary: "#FFFFFF"
  primary-container: "#EDF0FF"
  on-primary-container: "#001A42"
  surface: "#FFFFFF"
  on-surface: "#191C1E"
  surface-container-low: "#F3F4F6"
  surface-container: "#F0F1F3"
  surface-container-high: "#E1E2E4"
  on-surface-variant: "#444749"
  outline: "#757779"
  outline-variant: "#E1E2E4"
  warning-container: "#FFEDE4"
  on-warning-container: "#502400"
  warning-accent: "#DF7412"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
```

## Typography

Qrly uses **Inter** across all interface levels for crisp legibility at both display and compact control sizes. Display headings scale down cleanly on mobile viewports.

```yaml
typography:
  display-lg:
    fontFamily: "Inter"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 44px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Inter"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Inter"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 32px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Inter"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.15px
  title-md:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Inter"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 15px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Inter"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
```

## Layout & Spacing

Desktop uses a centered max-width container (`1280px`) with generous `24px` to `32px` page padding and a 45% / 55% two-column split for the configuration studio and live QR preview. On mobile viewports, the grid collapses cleanly to a single column with comfortable `16px` gutters.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
```

## Elevation & Depth

Cards sit on a soft light gray canvas (`#F3F4F6`) using crisp white surfaces (`#FFFFFF`), hairline `1px` `outline-variant` borders, and soft, diffused ambient shadows (`shadow-sm` / `shadow-md`) rather than heavy drop shadows.

## Shapes

Friendly, approachable rounded corners are applied consistently: `16px` (`rounded-lg`) or `20px` (`rounded-xl`) on primary cards and the QR preview frame, `10px` (`rounded`) to `12px` (`rounded-md`) on inputs and option tiles, and `9999px` (`rounded-full`) on pills and badges.

```yaml
rounded:
  sm: 6px
  DEFAULT: 10px
  md: 12px
  lg: 16px
  xl: 20px
  full: 9999px
```

## Motion & Micro-interaction

Transitions are immediate and restrained (`150ms` ease-out for button and option states, `200ms` for tab panel switches) without layout-shifting animations.

```yaml
motion:
  state-change:
    duration: 150ms
    delay: 0ms
    timingFunction: ease-out
  panel-switch:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Copy is written in clear, friendly, natural Spanish with sentence case (`Tu QR, a tu estilo`, `Descargar mi QR en PNG`). Action buttons use direct verb phrases, and helper notices—like the no-account message and logo size warning—are concise and reassuring.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Slider** → `@components/slider.html` — `slider-continuous`, `slider-discrete`, `slider-range`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
