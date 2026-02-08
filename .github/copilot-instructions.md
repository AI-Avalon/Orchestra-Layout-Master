# Orchestra Layout Master - AI Coding Agent Instructions

## Project Overview

**Orchestra Layout Master** is a web-based stage/concert layout design application built with React + Konva.js for canvas rendering. It allows users to create professional orchestra, band, and ensemble layouts with drag-and-drop SVG assets, preset configurations, and multiple export formats (PowerPoint, PDF, JPEG, Excel).

### Key Features
- 🎨 **534 SVG Assets**: Instruments, lighting, audio equipment, stage machinery
- 🖱️ **Drag & Drop Interface**: Intuitive canvas-based layout editor
- 📄 **Background Import**: PDF/image underlays for stage diagrams
- 🎭 **Preset Layouts**: 6 auto-configuration presets (orchestra, big band, chamber, choir, jazz combo, brass quintet)
- 📤 **Multi-format Export**: PowerPoint, PDF, JPEG, Excel (equipment list)
- ☁️ **Cloud Storage**: GitHub-backed project persistence
- 📱 **Responsive Design**: PC, tablet, and mobile support

---

## Technology Stack

### Frontend
- **React 18.2**: UI framework with hooks-based state management
- **Konva.js 9.3**: Canvas rendering library (via react-konva)
- **Vite 5.1**: Fast development server and optimized build tool
- **Tailwind CSS 3.4**: Utility-first styling
- **Lucide React**: Icon library

### Backend
- **Cloudflare Pages Functions**: Serverless API endpoints
- **GitHub API v3**: Data persistence layer

### Key Libraries
- **jsPDF**: PDF generation
- **PptxGenJS**: PowerPoint generation
- **XLSX**: Excel file creation
- **pdfjs-dist**: PDF parsing and rendering
- **uuid**: Unique ID generation
- **date-fns**: Date formatting

---

## Project Architecture

### File Structure
```
Orchestra-Layout-Master/
├── .github/
│   └── copilot-instructions.md      # This file
├── public/
│   └── svg/                          # 534 SVG asset files
│       ├── 照明/                     # Lighting equipment
│       ├── 楽器/                     # Musical instruments
│       ├── 音響/                     # Audio equipment
│       └── ...                       # Other categories
├── src/
│   ├── App.jsx                       # Main application (monolithic)
│   ├── main.jsx                      # Entry point
│   ├── index.css                     # Global styles
│   └── utils/                        # Utility functions
├── functions/
│   └── api/
│       ├── save.js                   # Save project to GitHub
│       ├── load.js                   # Load project from GitHub
│       └── list.js                   # List all projects
├── scripts/
│   └── generate-svg-manifest.js      # Pre-build SVG indexing
├── layouts/                          # Saved project JSON files
├── package.json
├── vite.config.js
├── tailwind.config.js
└── wrangler.toml                     # Cloudflare configuration
```

### Component Architecture

**App.jsx** (~1500 lines): Monolithic component containing:
- Canvas rendering and element management
- All UI components (modals, toolbars, sidebars)
- State management (elements, history, selection)
- Export functionality
- Preset logic

**Key Sub-Components** (defined within App.jsx):
- `BackgroundLayer`: Memoized background image/PDF renderer
- `GridLayer`: Cached canvas grid overlay (50px spacing)
- `ElementShape`: Memoized Konva group for interactive elements
- `EditModal`: Text/label editing dialog
- `HelpModal`: User guide with keyboard shortcuts
- `AssetListContent`: Searchable SVG asset browser

---

## Development Workflow

### Setup
```bash
# Install dependencies
npm install

# Copy environment variables
cp .dev.vars.example .dev.vars
# Edit .dev.vars with actual GitHub credentials

# Start development server
npm run dev
```

### Available Scripts
- `npm run dev`: Generate manifest + start Vite dev server (http://localhost:5173)
- `npm run build`: Generate manifest + production build to `dist/`
- `npm run lint`: ESLint code quality check
- `npm run preview`: Preview production build locally

### Pre-Build Process
**SVG Manifest Generation** (`scripts/generate-svg-manifest.js`):
1. Scans `/public/svg/` directory recursively
2. Generates `manifest.json` mapping: `{folder: [filenames]}`
3. Enables lazy-loading of 534 SVG assets
4. Runs automatically before every `dev` and `build` command

### Environment Variables
| Variable | Purpose | Example |
|----------|---------|---------|
| `GH_TOKEN` | GitHub Personal Access Token (repo scope) | `ghp_xxxxx` |
| `GH_OWNER` | GitHub username | `AI-Avalon` |
| `GH_REPO` | Storage repository name | `orchestra-layout-storage` |

---

## Code Conventions

### State Management
- **Centralized in App.jsx**: All state uses React hooks
- **Key state variables**:
  - `elements`: Array of canvas objects `[{id, x, y, type, ...}]`
  - `history`: Undo/redo stack (max 30 entries, structuredClone)
  - `selectedIds`: Set of currently selected element IDs
  - `bgImage`: Background image data URL
  - `projectName`: Current project name

### Element Data Structure
```javascript
{
  id: 'uuid',                 // Unique identifier
  type: 'image' | 'text' | 'shape',
  x: number,                  // Canvas X position
  y: number,                  // Canvas Y position
  rotation: number,           // Degrees
  scaleX: number,             // Horizontal scale
  scaleY: number,             // Vertical scale
  opacity: number,            // 0-1
  locked: boolean,            // Prevent edits
  
  // Image-specific
  src: '/svg/folder/file.svg',
  label: 'Violin 1',          // Display label
  
  // Text-specific
  text: 'Stage text',
  fontSize: 24,
  fontFamily: 'Arial',
  
  // Shape-specific
  shapeType: 'rect' | 'circle' | 'line',
  color: '#hexcolor'
}
```

### Performance Optimizations
1. **React.memo()**: Prevent unnecessary re-renders of ElementShape
2. **useMemo()**: Cache asset structure parsing
3. **Canvas caching**: GridLayer generates once and reuses
4. **Image compression**: 
   - Max width: 1500px
   - JPEG quality: 0.75
   - Background images auto-compressed on upload
5. **Fetch timeouts**: 10-15 second limits to prevent hangs

### Naming Conventions
- **Functions**: camelCase (`applyPreset`, `handleElementDrag`)
- **Components**: PascalCase (`EditModal`, `BackgroundLayer`)
- **Constants**: UPPER_SNAKE_CASE (`A4_WIDTH`, `GRID_SIZE`)
- **State**: descriptive camelCase (`showExportModal`, `bgOpacity`)

### UI Patterns
- **Toast messages**: `setMsg({type: 'success'|'error', text: 'message'})`
- **Modals**: Controlled by boolean state (`showLoadModal`)
- **Mobile-first**: Bottom menu (mobile) vs sidebar (desktop)
- **Keyboard shortcuts**: Implemented in global `useEffect` with event listeners

---

## Preset System

### Overview
The preset system auto-generates typical ensemble layouts with proper spacing and positioning. Located in `App.jsx` lines 600-805.

### Available Presets
1. **Orchestra (2管編成)**: Full orchestra with conductor, strings, woodwinds, brass, percussion
2. **Big Band**: Saxophone rows, brass, rhythm section
3. **Chamber (木管五重奏)**: 5-person wind quintet
4. **Choir (4部混声)**: 4-part chorus with piano and conductor
5. **Jazz Combo**: 5-person jazz ensemble
6. **Brass Quintet**: 5 brass instruments

### Implementation Pattern
```javascript
const applyPreset = (type) => {
  const cx = A4_WIDTH / 2;      // Canvas center X
  const cy = A4_HEIGHT * 0.72;  // Canvas center Y (slightly lower)
  const newEls = [];
  
  // Helper to add elements
  const add = (name, x, y, rotation, src, label) => {
    newEls.push({
      id: uuidv4(),
      type: src ? 'image' : 'shape',
      src, x, y, rotation,
      label: label || name,
      scaleX: 1, scaleY: 1
    });
  };
  
  // Smart asset lookup
  const chairSrc = findBestAsset(['椅子A上', '椅子丸', '椅子', 'chair']);
  
  if (type === 'orchestra') {
    // Complex positioning logic with arc calculations
    // strings: arc-based positioning (r=280-480px, angles 165°-375°)
    // woodwinds: tiered rows (y=cy-160, cy-230)
    // brass: horizontal lines with slight rotation
    // percussion: timpani + accessories
  }
  
  setElements(newEls);
  pushHistory(newEls);
};
```

### Adding New Presets
1. Add new case in `applyPreset(type)` function
2. Use `add()` helper for positioning
3. Calculate positions relative to `cx`, `cy`
4. Use `findBestAsset(keywords)` for smart SVG lookup
5. Add UI button in preset menu section (~line 1200)

---

## API Integration (GitHub Storage)

### Endpoints (Cloudflare Pages Functions)

#### POST /api/save
**Purpose**: Save project to GitHub
**Request Body**:
```json
{
  "id": "uuid",
  "name": "Project Name",
  "elements": [...],
  "bgImage": "data:image/jpeg;base64,...",
  "bgOpacity": 0.4,
  "updatedAt": "2026-02-08T12:00:00Z"
}
```
**Response**: `{ok: true, message: 'Saved'}`

#### GET /api/load?id=uuid
**Purpose**: Load project by ID
**Response**: Project JSON (same structure as save request)

#### GET /api/list
**Purpose**: List all saved projects
**Response**: 
```json
{
  "files": [
    {"id": "uuid", "name": "Project Name", "updatedAt": "ISO timestamp"}
  ]
}
```

### GitHub Integration Details
- Projects stored as `.json` files in `/layouts/` folder
- Uses GitHub Contents API with Base64 encoding
- SHA-based updates prevent conflicts
- Token authentication via environment variable

---

## Keyboard Shortcuts

### Navigation & Selection
- **Click**: Select single element
- **Drag**: Range selection (multiple elements)
- **Ctrl+Click**: Add to selection

### Editing
- **Double-click**: Edit label/text
- **Delete / Backspace**: Remove selected elements
- **Ctrl+C**: Copy selected
- **Ctrl+V**: Paste with 20px offset
- **Ctrl+Z**: Undo
- **Ctrl+Y / Ctrl+Shift+Z**: Redo
- **Arrow keys**: Move 1px (Shift+Arrow: 10px)

### File Operations
- **Ctrl+S**: Auto-save to server

---

## UI/UX Patterns

### Responsive Design
- **Desktop (≥768px)**: Left sidebar for assets, right toolbar
- **Mobile (<768px)**: Bottom sheet menu, compact buttons
- **Canvas**: Fixed A4 size (1189×841px @ 96dpi)

### Visual Feedback
- **Selection**: Blue outline + transformer handles
- **Hover**: Pointer cursor on interactive elements
- **Drag**: Real-time position updates
- **Toast**: Auto-dismiss messages (3s timeout)

### Accessibility
- **Keyboard navigation**: Full support for all actions
- **Focus indicators**: Visible on all interactive elements
- **Touch targets**: 44px minimum for mobile buttons
- **Labels**: All form inputs properly labeled

---

## Export Functionality

### PowerPoint (.pptx)
- Each element as individual shape (position + rotation preserved)
- Background image as slide background
- Text elements as text boxes
- Supports labels and custom text

### PDF
- 2x resolution rendering for high quality (2378×1682px)
- Canvas-to-image conversion via jsPDF
- Maintains aspect ratio and positioning

### JPEG
- 2x resolution for print quality
- Transparent background option
- Canvas snapshot via Konva's `toDataURL()`

### Excel (.xlsx)
- Equipment list with quantities
- Columns: Item Name, Category, Quantity
- Auto-groups identical items

---

## Security Considerations

### Environment Variables
- **Never commit**: `.dev.vars` and `.env` files (git-ignored)
- **Token security**: GitHub tokens require `repo` scope only
- **Cloudflare secrets**: Set via dashboard, not in code

### Input Validation
- File size limits: Images compressed to max 1500px width
- PDF processing: Only first page rendered
- Fetch timeouts: Prevent infinite hangs (10-15s limits)

### CORS
- Cloudflare Pages handles automatically
- Cross-origin SVG loading via relative paths

---

## Common Development Tasks

### Adding a New SVG Asset
1. Add file to `/public/svg/{category}/` folder
2. Run `npm run dev` (auto-generates manifest)
3. Asset appears in category browser automatically

### Adding a New Shape Type
1. Add to `shapeType` options in ElementShape component
2. Update rendering logic in Konva element
3. Add UI button in shape creation section

### Modifying Canvas Size
1. Update `A4_WIDTH` and `A4_HEIGHT` constants
2. Adjust preset positioning logic (`cx`, `cy` calculations)
3. Update export dimensions (PDF/JPEG rendering)

### Adding a New Export Format
1. Add export handler function (e.g., `exportToSVG`)
2. Use `elements` array and `bgImage` for data
3. Add button in export modal
4. Install required npm package if needed

---

## Testing Guidelines

### Manual Testing Checklist
- [ ] Asset loading (all categories visible)
- [ ] Drag & drop (smooth movement)
- [ ] Selection (single, multi, range)
- [ ] Undo/redo (history stack)
- [ ] Preset application (all 6 presets)
- [ ] Export (all 4 formats)
- [ ] Save/load (GitHub integration)
- [ ] Keyboard shortcuts (all combinations)
- [ ] Mobile responsiveness (touch targets)

### Browser Compatibility
- **Tested**: Chrome, Firefox, Safari, Edge
- **Mobile**: iOS Safari, Chrome Android
- **Canvas support**: Required (no fallback)

---

## Contributing Guidelines

### Code Style
- Use existing ESLint configuration (`npm run lint`)
- Tailwind utility classes preferred over custom CSS
- Japanese comments/labels OK (multilingual support)
- Keep App.jsx modular (consider refactoring if adding major features)

### Commit Messages
- Use descriptive, concise messages in English or Japanese
- Format: `[Type] Description` (e.g., `[Feature] Add brass quintet preset`)

### Pull Request Process
1. Test changes locally with `npm run dev`
2. Run `npm run lint` (fix all errors)
3. Test production build: `npm run build && npm run preview`
4. Verify mobile responsiveness
5. Update README.md if adding user-facing features

---

## Troubleshooting

### Common Issues

**SVG assets not loading**
- Check manifest.json was generated: `ls public/manifest.json`
- Re-run: `node scripts/generate-svg-manifest.js`
- Verify SVG files are in `/public/svg/`

**GitHub save failing**
- Verify `.dev.vars` is configured with valid token
- Check token has `repo` scope
- Ensure `GH_REPO` exists and is accessible

**Canvas rendering slow**
- Reduce background image size (auto-compressed to 1500px)
- Limit elements count (<500 recommended)
- Check browser GPU acceleration enabled

**Export quality issues**
- PDF/JPEG: Ensure 2x rendering scale is applied
- PowerPoint: Check element positions outside canvas bounds
- Excel: Verify element labels are set

---

## Future Enhancement Ideas

### Potential Features
- [ ] Multi-page layouts (acts/scenes)
- [ ] Collaboration mode (real-time editing)
- [ ] Template library (user-shared presets)
- [ ] Measurement tools (distance, angle)
- [ ] Layer system (foreground/background grouping)
- [ ] Animation timeline (position changes over time)
- [ ] 3D preview mode (WebGL)
- [ ] Print template export (A0/A1 poster sizes)

### Performance Improvements
- [ ] Virtual scrolling for asset list (>534 items)
- [ ] Web Workers for export generation
- [ ] IndexedDB for offline project storage
- [ ] Service Worker for PWA support

---

## Contact & Support

- **Repository**: https://github.com/AI-Avalon/Orchestra-Layout-Master
- **Issues**: GitHub Issues for bug reports
- **License**: MIT

---

**Last Updated**: 2026-02-08
