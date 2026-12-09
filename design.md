# Reroute design specification

Source: the owner's supplied Prisma design.md reference. Apply its visual system to Reroute; do not copy Prisma branding, pricing, testimonials, customer logos or product claims.

## Overview

White developer-platform design, light rather than stark. Pure white canvas and white cards, subtle 1px edges and 18px corners, reading as stacked sheets of paper. Framed hero/product/closing bands use grey paper grain with blurred cyan, yellow and coral washes in their corners. Brand accents are sparse; black is the action color. Build a scrollable shipment story with GSAP, then a real scenario/recovery workspace.

## Colors

- canvas/surface #ffffff
- primary #000000; on-primary #ffffff
- ink-strong #151515; on-ink-strong #f9faf5
- ink #3a3b3c; ink-muted #646567
- prism-cyan #00bbcb; prism-cyan-bright #01d7e4
- prism-yellow #eaa700; prism-coral #f34a60
- cyan-wash #eeffff; cyan-deep #006772
- amber-wash #fff7e0; amber-deep #7a4200
- coral-wash #ffeeee; coral-deep #8e0b29
- surface-soft #f5f5f5; surface-mist #f4f7f7; surface-row #fbfbfb
- hairline #e5e5e5; hairline-soft #f0f0f0; hairline-strong #dbdbdb

Prism gradient 85deg: #01d7e4, #f3c306, #f37a03, #f43531, #f00e5c. Use only thin rims/bars; never a saturated background behind text. Cyan/yellow/coral appear in that order for three-part rows.

## Typography

Sora 500 for all headings, prices, section labels and FAQ questions. Inter variable 380 for body, 500/600 for labels and buttons. Headings use #151515, body #3a3b3c, secondary #646567. Do not make Sora bold or use Inter 700 for body.

| Token           | Size | Weight | Line height |
| --------------- | ---- | ------ | ----------- |
| display         | 62px | 500    | 1.06        |
| display-product | 56px | 500    | 1.06        |
| heading-xl      | 48px | 500    | 1.1         |
| heading-lg      | 38px | 500    | 1.1         |
| heading-md      | 30px | 500    | 1.2         |
| heading-sm      | 24px | 500    | 1.33        |
| title           | 20px | 500    | 1.4         |
| title-sm        | 18px | 500    | 1.38        |
| question        | 16px | 500    | 1.5         |
| footer-heading  | 14px | 500    | 1.43        |
| body-lg         | 18px | 380    | 1.625       |
| body            | 16px | 380    | 1.5         |
| body-card       | 16px | 380    | 1.625       |
| body-md         | 15px | 380    | 1.625       |
| body-sm         | 14px | 380    | 1.625       |
| check-item      | 15px | 600    | 1.5         |
| button-lg       | 17px | 600    | 1.5         |
| button          | 16px | 600    | 1.5         |
| button-sm       | 14px | 380    | 1.5         |
| label           | 14px | 600    | 1.43        |
| nav-link        | 14px | 500    | 1.43        |
| option          | 14px | 500    | 1.5         |
| chip            | 13px | 600    | 1.5         |
| caption         | 12px | 500    | 1.33        |
| badge           | 12px | 600    | 1           |

Center hero and section-intro headings; left-align split layouts and operational workspace. No tracking except a deliberate small overline; do not use loud uppercase UI everywhere. Font loading must not make production builds dependent on a remote request.

## Layout and shapes

4px spacing scale: 4,8,12,16,24,32,48,96,128px. Open sections use 128px vertical rhythm and 32px gutters. Standard cards pad24px, info cards32px, tools36px. Max content1376px; framed bands1408px with16px outer inset. Text-only blocks max768px. Adapt spacing downward on phone.

Radii: 8px small chips/badges;10px swap choices;14px icon/feature tiles;18px cards;20px highlighted comparison;24px framed bands;9999px buttons/header/loop pills. Tables may have square cells.

Breakpoints: desktop>845px;768-845 header collapses;576-767 split cards stack;425-575 one column and stacked hero buttons;<=352 tight gutters. Primary action48px high, hero58px, header36px. Do not clip workspace tables or long results on mobile.

## Depth

Default 1px #f0f0f0 border, no shadow. Small chips: subtle0 1px 3px black10%. Icon tiles:0 1px 2px black4% plus0 8px 16px -8px black10%. Floating header:0 8px 24px -8px black16%. One hero diagram can use0 24px 64px -32px black20%. Primary CTA has white inset highlight, subtle black shadow and faint prism rim. Avoid heavy shadows across all cards.

## Components

- Primary buttons: black fill, white label, full pill,12px24px padding,48px high. Large hero16px32px/58px. Never colored primary buttons.
- Secondary buttons: transparent, thin muted outline, full pill, same height as primary.
- Header CTA: #151515 fill and #f9faf5 label,8px16px/36px.
- Cards: white,1px soft hairline,18px radius, one idea per card.
- Framed bands:24px radius,16px outer inset, paper-grain grey with subtle corner color washes. Reserve for hero, workflow/product band and closing CTA.
- Step cards: three sparse tinted media tops cyan/yellow/coral;24px body padding;24px numbered chip and20px Sora title.
- Icon tiles:48px square,14px corners,16px line icon and faint accent wash.
- Eyebrow:8px colored dot followed by14px600 label, sparse.
- Check row: three centered items with16px check icons cyan/yellow/coral and15px600 text.
- Scenario active tab: #f5f5f5,14px600 label,16px24px padding; inactive plain with bottom rule.
- Comparison table: white cells,14px body,14px24px padding, subtle rules, group rows #fbfbfb. No fabricated scores.
- FAQ:16px Sora500 question, chevron,16px vertical padding,56px minimum row,1px divider;14px muted answer.
- Floating header:1024px max,white85% with blur,56px high,pill,subtle edge/shadow. Functional nav only.
- Closing CTA: restrained soft atmosphere with white70% panel,14px radius; no invented success claims.
- Footer: white, generous64px top padding, concise real links and brand.

## Reroute-specific application

Hero tells a shipment recovery story, not a generic AI landing page. A custom truck/container moves along a visible route path as the visitor scrolls through disruption, comparison and approval. Use GSAP ScrollTrigger/MotionPath; keep it decorative, aria-hidden and pointer-events:none. It must not cover text, forms or actions. Respect prefers-reduced-motion with a static route illustration, preserve normal scrolling and touch behavior, and clean up animation contexts on navigation. Do not add a heavyweight 3D stack for a simple route animation.

Use actual shadcn/ui primitives and established chart/icon libraries, styled with these tokens. The application workspace must be real: six seeded scenarios, live model/MCP execution timeline, cost and ETA tables/charts, recommendation/hold/escalation verdict, explicit approval modal and mock booking confirmation. Label seeded carrier data and simulated bookings honestly while distinguishing real LLM/MCP runs. No auth, billing, fake testimonials, customer logos, nonfunctional links, or invented quality metrics.

## Owner revision: reference-led scroll direction
The owner rejected the small truck following a winding document-wide road. Supersede that treatment with an editorial full-screen pinned product story inspired by observed composition/pacing on OTTO and Autopilot in the official GSAP showcase. Keep the white/graphite/prism palette and Sora/Inter system. Make the truck the dominant artwork, set it in a restrained pale port landscape, and coordinate object translation, camera-like scale, scenery parallax and chapter text on one scrubbed timeline. Four states: opening, understand the delay, compare alternatives, explicit approval. Then release the pin into the working application. No tiny traveling sticker, long decorative road, repeated feature-card story, or animation over workspace controls. Mobile gets a composed portrait scene; reduced-motion gets readable static content.

Reference review (9 Dec 2026): [OTTO](https://ottoobjects.com/) uses an isolated object at large scale, restrained navigation and changing product compositions. [Autopilot](https://launch.joinautopilot.com/) keeps a large scene in view while chapter copy and composition change. Both were opened and scrolled in the browser, rather than inferred from search descriptions. Reroute applies those pacing and composition principles with original truck/port assets and its own product story; it does not copy their branding or assets. [GSAP showcase](https://gsap.com/showcase/) supplied the references.
