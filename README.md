# Medical Point System — نظام النقطة الطبية

A desktop application for managing patient applications at medical points. Built with Electron.

**Author:** Mohamad Houssein Hoballa

**License:** MIT

---

## Features

- **Patient Registration** — Multi-step form with bilingual (Arabic/English) labels
- **Patient Database** — Searchable profiles with visit history, medical history (PMH, PSH, allergy, smoking, blood group)
- **Pending Workflow** — Register → Pending → Complete Visit → Records
- **Vital Signs** — BP, HR, temperature, weight, blood group captured on visit completion
- **Printable A5 Prescription** — Patient info header, blank body for doctor, medical history, vital signs fields
- **Dispensing Mode** — Serve prescriptions without a visit, with prescriber and pharmacist tracking
- **Doctor Schedule** — 24/7 day/night shift scheduling with separate printable schedules
- **Daily Reports** — Statistics by doctor, speciality, service type. Custom date range support
- **Export** — CSV export of records (selected day or all days), JSON backup/restore
- **Settings** — Editable doctors, specialities, service types, work types, nationalities, insurance providers, missing items
- **In-App Updates** — Apply code patches without reinstalling

---

## Tech Stack

- **Electron** (`^28.0.0`) desktop app, packaged for Windows with **electron-builder** (`^24.9.0`, NSIS installer)
- **Plain JavaScript, HTML and CSS** — no UI framework, no bundler, no runtime npm dependencies
- **JSON file storage** — data is read and written as JSON files on the local disk; there is no database and no server
- No automated tests are included

---

## Installation

### Prerequisites

- [Node.js](https://nodejs.org/) (LTS version)

### Setup

```bash
git clone https://github.com/hobzy987/medical-point-system.git
cd medical-point-system
npm install
```

### Run (Development)

```bash
npm start
```

### Build Windows Installer

```bash
npm run build
```

The installer will be in the `dist/` folder.

---

## First Launch

On first launch, a setup wizard asks for your medical point name (English + Arabic). This name appears on all printed documents.

---

## Project Structure

```
medical-point-system/
├── package.json
├── LICENSE
├── README.md
├── .gitignore
├── install.bat
├── build.bat
├── MoPH_N_Drugs_Database_Full_Scraper.ipynb
├── assets/
│   ├── icon.ico
│   ├── icon.png
│   └── icon.svg
└── src/
    ├── main.js
    ├── preload.js
    ├── setup.html
    ├── index.html
    └── app.js
```

---

## Data Storage

All data is stored in `%APPDATA%/medical-point-system/`:
- `medical-point-data.json` — Records, patients, settings
- `medical-point-config.json` — Medical point name

Reinstalling or updating the app never touches your data.

---

## Drug Database Notebook (separate tool)

`MoPH_N_Drugs_Database_Full_Scraper.ipynb` is a standalone Google Colab notebook (Python) that scrapes the Lebanese Ministry of Public Health national drugs database into a CSV file. It is a separate tool: the desktop app does not use the notebook or its output.

---

## License

MIT © Mohamad Houssein
