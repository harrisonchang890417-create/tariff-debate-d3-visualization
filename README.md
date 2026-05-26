# The Tariff Debate

This project is a dueling scrollytelling visual data story about the economic effects of U.S. tariffs on China from 2018 onward.

The site is split into two separate story pages:

The landing page is `index.html`, which introduces the topic and links to both stories.

## How to run the site

This project is meant to be opened through a local web server, not by double-clicking the HTML files.

The easiest option is to use the **VS Code Live Server** extension:

1. Open this folder in VS Code
2. Start Live Server from `index.html`
3. Open the local URL in your browser

You can also use a simple local server from the terminal:

```bash
python3 -m http.server
```

Then open:

- `http://localhost:8000/index.html`

## Main files

- `index.html`
  - landing / introduction page
- `styles.css`
  - shared styling for all three pages
- `stories.js`
  - both story narratives, chart rendering, interaction, and scroll behavior for the story pages

## Data files

The project uses four processed datasets stored in `data/`:

### PRO data

- `data/pro/China_Imports_HTS2_2018-2025.csv`
  - U.S. imports from China by sector
- `data/pro/US_Production_IndustrialIndex_2018-2025.csv`
  - U.S. industrial production series

### CON data

- `data/con/US_Consumer_Prices_Tariff_Period_2018-2025.csv`
  - CPI and import price data over the tariff period
- `data/con/US_Exports_CustomsValue_Monthly_2018-2025.csv`
  - monthly U.S. exports by country

These are processed project datasets prepared for the website, so the site can run without downloading anything extra.

## What the site includes

- 1 landing page
- 12 total visualizations
  - 6 pro-side views
  - 6 con-side views
- scroll-driven narrative sections
- hover tooltips
- chart toggles on selected views

## Team

- Abhinav Sharma
- Pardon Hlongwane
- Tinashe Tomu
- Hazel Chikara
- Che-Ming Chung
- Huan-Jui Chang
