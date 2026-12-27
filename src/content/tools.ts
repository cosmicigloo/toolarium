import {
  Binary,
  Braces,
  CaseSensitive,
  CaseUpper,
  Clapperboard,
  Combine,
  Crop,
  Eye,
  FileOutput,
  FileText,
  Gauge,
  Image as ImageIcon,
  Images,
  KeyRound,
  LayoutGrid,
  MonitorPlay,
  Pipette,
  QrCode,
  RefreshCw,
  Ruler,
  Scaling,
  ScanLine,
  SquarePen,
  Type,
  type LucideIcon,
} from "lucide-react";

export type CategoryId = "pdf" | "image" | "qr" | "text" | "media";

export type ToolCategory = {
  id: CategoryId;
  name: string;
  shortName: string;
  description: string;
  tone: string;
  icon: LucideIcon;
};

export const categories: ToolCategory[] = [
  {
    id: "pdf",
    name: "PDF",
    shortName: "PDF",
    description: "Read, edit, merge, split and convert PDFs without uploading a thing.",
    tone: "pdf",
    icon: FileText,
  },
  {
    id: "image",
    name: "Image",
    shortName: "Image",
    description: "Compress, resize, crop and convert photos right on your device.",
    tone: "image",
    icon: ImageIcon,
  },
  {
    id: "qr",
    name: "QR & Utilities",
    shortName: "QR & Utilities",
    description: "QR codes, strong passwords and quick everyday conversions.",
    tone: "qr",
    icon: QrCode,
  },
  {
    id: "text",
    name: "Text & Code",
    shortName: "Text & Code",
    description: "Clean up writing, format JSON and encode data in a click.",
    tone: "text",
    icon: Type,
  },
  {
    id: "media",
    name: "Media & Design",
    shortName: "Media & Design",
    description: "Record your screen and work with colors — no installs needed.",
    tone: "media",
    icon: Clapperboard,
  },
];

export type Tool = {
  slug: string;
  name: string;
  cardTitle?: string;
  category: CategoryId;
  icon: LucideIcon;
  tagline: string;
  description: string;
  tags: string[];
  keywords: string[];
  popular?: boolean;
  highlights: string[];
  howTo: string[];
  note?: string;
};

export const tools: Tool[] = [
  {
    slug: "pdf-viewer",
    name: "PDF Viewer",
    category: "pdf",
    icon: Eye,
    tagline: "Read any PDF smoothly in your browser.",
    description:
      "Open PDFs instantly with page thumbnails, zoom, text search, rotation, fullscreen and print. Password-protected files are supported, and nothing is ever uploaded.",
    tags: ["Read", "Search", "Print"],
    keywords: ["pdf", "viewer", "reader", "open pdf", "search pdf", "read pdf"],
    popular: true,
    highlights: [
      "Thumbnail sidebar and quick page jump",
      "Search with page-by-page results",
      "Zoom, rotate, fullscreen and print",
    ],
    howTo: [
      "Drop a PDF or click to choose a file from your device.",
      "Flip through pages, use thumbnails or search for a phrase.",
      "Zoom, rotate, go fullscreen or print — then open another file.",
    ],
  },
  {
    slug: "pdf-editor",
    name: "PDF Editor",
    category: "pdf",
    icon: SquarePen,
    tagline: "Add text, highlights and signatures to any PDF.",
    description:
      "Annotate PDFs with text, highlights, freehand marks and signatures. Move or delete anything you add, undo mistakes, then export a clean flattened PDF.",
    tags: ["Annotate", "Sign", "Export"],
    keywords: ["pdf editor", "sign pdf", "annotate pdf", "highlight pdf", "fill pdf", "add text to pdf"],
    popular: true,
    highlights: [
      "Text, highlight, pen and signature tools",
      "Drag to move annotations; undo and redo",
      "Original pages stay sharp — only your annotations are flattened",
    ],
    howTo: [
      "Open a PDF and pick a tool: Text, Highlight, Pen or Signature.",
      "Click or drag on the page to add annotations. Drag them to reposition, or select and press Delete.",
      "Export the edited PDF to download your annotated copy.",
    ],
    note: "This is an annotation and signing editor. To reorder, rotate or remove pages, use Split & Organize PDF.",
  },
  {
    slug: "merge-pdf",
    name: "Merge PDF",
    category: "pdf",
    icon: Combine,
    tagline: "Combine several PDFs into one tidy document.",
    description:
      "Drop in multiple PDFs, put them in the right order, choose optional page ranges, and download a single merged file. Everything happens on your device.",
    tags: ["Combine", "Reorder", "Page ranges"],
    keywords: ["merge pdf", "combine pdf", "join pdf", "pdf merger"],
    highlights: [
      "Drag or use arrows to reorder files",
      "Optional page ranges like 1-3, 5",
      "One clean merged PDF download",
    ],
    howTo: [
      "Add two or more PDF files.",
      "Put them in order and optionally enter page ranges for each file.",
      "Press Merge PDF and download the result.",
    ],
  },
  {
    slug: "organize-pdf",
    name: "Split & Organize PDF",
    category: "pdf",
    icon: LayoutGrid,
    tagline: "Reorder, rotate, delete and extract PDF pages.",
    description:
      "See every page as a thumbnail. Rearrange, rotate or remove pages, then export the organized PDF, extract just the pages you select, or split every page into a ZIP.",
    tags: ["Split", "Reorder", "Rotate"],
    keywords: ["split pdf", "organize pdf", "delete pdf pages", "rotate pdf", "extract pdf pages", "pdf page organizer"],
    highlights: [
      "Visual page thumbnails with move and rotate controls",
      "Delete pages or keep only the ones you select",
      "Export as one PDF or split into a ZIP",
    ],
    howTo: [
      "Open a PDF and wait for the page thumbnails.",
      "Move, rotate or remove pages until the document looks right.",
      "Choose an export option and download your new PDF or ZIP.",
    ],
  },
  {
    slug: "images-to-pdf",
    name: "Images to PDF",
    category: "pdf",
    icon: Images,
    tagline: "Turn photos and scans into a polished PDF.",
    description:
      "Combine JPG, PNG and WebP images into one PDF. Choose page size, orientation, margins and image quality, and reorder pages before you export.",
    tags: ["JPG to PDF", "Scans", "Batch"],
    keywords: ["jpg to pdf", "png to pdf", "image to pdf", "photos to pdf", "images to pdf"],
    highlights: [
      "A4, US Letter or fit-to-image pages",
      "Portrait, landscape and margin controls",
      "Reusable settings for multi-page scans",
    ],
    howTo: [
      "Add one or more images and arrange their order.",
      "Pick a page size, orientation, margin and quality.",
      "Create the PDF and download it.",
    ],
  },
  {
    slug: "pdf-to-images",
    name: "PDF to Images",
    category: "pdf",
    icon: FileOutput,
    tagline: "Export PDF pages as sharp JPG or PNG files.",
    description:
      "Render PDF pages as images at the resolution you choose, select exactly which pages to export, and download them all as a ZIP — or save a single page.",
    tags: ["JPG", "PNG", "ZIP"],
    keywords: ["pdf to jpg", "pdf to png", "pdf to image", "export pdf pages", "pdf to picture"],
    highlights: [
      "Choose JPG or PNG and 72–300 DPI",
      "Export all pages or a custom range",
      "Live preview of the first selected page",
    ],
    howTo: [
      "Open a PDF file.",
      "Choose the format, resolution and pages you want.",
      "Convert and download the ZIP of images.",
    ],
  },
  {
    slug: "image-compressor",
    name: "Image Compressor",
    category: "image",
    icon: Gauge,
    tagline: "Shrink photos without losing the look.",
    description:
      "Compress JPG, PNG, WebP and HEIC images in bulk, compare before-and-after sizes, and download everything as a ZIP. Quality is in your hands.",
    tags: ["Compress", "Batch", "WebP"],
    keywords: ["compress image", "reduce image size", "optimize image", "compress jpg", "compress png", "compress webp"],
    popular: true,
    highlights: [
      "Quality slider with live size savings",
      "Optional max width to shrink huge photos",
      "Batch download as a ZIP",
    ],
    howTo: [
      "Add one or more images.",
      "Pick an output format, quality and optional max width.",
      "Compress, compare sizes and download your favorites or all of them.",
    ],
    note: "PNG is lossless, so quality has no effect on PNG output. Choose WebP or JPG for much smaller photos.",
  },
  {
    slug: "image-resizer",
    name: "Image Resizer",
    category: "image",
    icon: Scaling,
    tagline: "Resize images to exact pixels or social sizes.",
    description:
      "Set an exact width and height, scale by percentage or pick a ready-made social preset. Aspect-ratio lock keeps your photos from stretching.",
    tags: ["Resize", "Presets", "Batch"],
    keywords: ["resize image", "image dimensions", "social media sizes", "scale image", "resize photo"],
    popular: true,
    highlights: [
      "Exact pixels, percentages and social presets",
      "Aspect-ratio lock and fit modes",
      "Convert while resizing, batch ZIP download",
    ],
    howTo: [
      "Add images to resize.",
      "Choose a preset or type a width and height.",
      "Resize and download each image or the whole ZIP.",
    ],
  },
  {
    slug: "image-cropper",
    name: "Image Cropper",
    category: "image",
    icon: Crop,
    tagline: "Crop photos precisely with a draggable frame.",
    description:
      "Drag a crop box, lock an aspect ratio, rotate or flip, and export a clean PNG, JPG or WebP. Numeric fields give you pixel-perfect control.",
    tags: ["Crop", "Aspect ratio", "Rotate"],
    keywords: ["crop image", "crop photo", "square crop", "rotate image", "crop picture online"],
    highlights: [
      "Drag handles on the image with a rule-of-thirds grid",
      "Free, 1:1, 4:3, 16:9, 3:2 and 9:16 ratios",
      "Rotate, flip and fine-tune with numeric fields",
    ],
    howTo: [
      "Open an image and drag the crop frame or its handles.",
      "Pick an aspect ratio, rotate or flip if needed.",
      "Export the cropped image in PNG, JPG or WebP.",
    ],
  },
  {
    slug: "image-converter",
    name: "Image Converter",
    category: "image",
    icon: RefreshCw,
    tagline: "Convert images — including HEIC straight from iPhone.",
    description:
      "Convert JPG, PNG, WebP, GIF, BMP, AVIF and HEIC/HEIF images to JPG, PNG or WebP. Batch convert and download everything as a ZIP.",
    tags: ["HEIC to JPG", "PNG", "WebP"],
    keywords: ["heic to jpg", "webp to png", "png to jpg", "image converter", "avif to jpg", "heif to jpg"],
    popular: true,
    highlights: [
      "HEIC/HEIF support right in the browser",
      "Convert to JPG, PNG or WebP",
      "Batch conversion with ZIP download",
    ],
    howTo: [
      "Add images, including HEIC photos from an iPhone.",
      "Choose the output format and quality.",
      "Convert and download each file or the whole ZIP.",
    ],
    note: "HEIC decoding loads a small decoder the first time it is needed. JPG does not keep transparency — transparent areas become white.",
  },
  {
    slug: "qr-code-generator",
    name: "QR Code Generator",
    category: "qr",
    icon: QrCode,
    tagline: "Create crisp QR codes for links, Wi-Fi and more.",
    description:
      "Generate static QR codes for URLs, text, Wi-Fi networks, emails and SMS. Customize colors and error correction, then download a PNG or SVG — your codes never expire.",
    tags: ["URL", "Wi-Fi", "SVG"],
    keywords: ["qr code generator", "wifi qr code", "qr code png", "qr code svg", "create qr code", "free qr code"],
    popular: true,
    highlights: [
      "URL, text, Wi-Fi, email and SMS presets",
      "Custom foreground and background colors",
      "Download a 256 × 256 PNG or print-ready SVG",
    ],
    howTo: [
      "Choose what the QR code should contain and fill in the fields.",
      "Adjust colors and error correction if you like.",
      "Download as PNG or SVG — the code is static and never expires.",
    ],
  },
  {
    slug: "qr-code-scanner",
    name: "QR Code Scanner",
    category: "qr",
    icon: ScanLine,
    tagline: "Scan QR codes with your camera or an image.",
    description:
      "Point your camera at a QR code or upload a screenshot. Copy the result or open links safely — scanning happens entirely on your device.",
    tags: ["Camera", "Image upload", "Copy"],
    keywords: ["qr scanner", "scan qr code", "read qr code", "qr reader", "qr code from image"],
    highlights: [
      "Live camera scanning with a clear viewfinder",
      "Upload a photo or screenshot of a QR code",
      "Safe link handling — only http(s) links open",
    ],
    howTo: [
      "Allow camera access and point at a QR code, or upload an image.",
      "Wait for the result to appear below.",
      "Copy the text or open the link if it is a web address.",
    ],
    note: "Camera scanning needs HTTPS (or localhost) and a device with a camera. You can always scan from an uploaded image instead.",
  },
  {
    slug: "password-generator",
    name: "Password Generator",
    category: "qr",
    icon: KeyRound,
    tagline: "Generate strong, random passwords instantly.",
    description:
      "Create secure passwords or memorable passphrases using your browser's cryptographic random generator. Nothing is stored, logged or sent anywhere.",
    tags: ["Secure", "Passphrases", "Entropy"],
    keywords: ["password generator", "strong password", "passphrase generator", "random password", "secure password"],
    popular: true,
    highlights: [
      "Cryptographically secure randomness via Web Crypto",
      "Password and passphrase modes",
      "Entropy and strength meter with one-click copy",
    ],
    howTo: [
      "Pick password or passphrase mode.",
      "Adjust length and character options.",
      "Generate, copy and use it in your password manager.",
    ],
  },
  {
    slug: "unit-converter",
    name: "Unit Converter",
    category: "qr",
    icon: Ruler,
    tagline: "Convert length, weight, temperature and more.",
    description:
      "A clean converter for length, mass, temperature, area, volume, speed, time, data, pressure and energy — with quick swap and precision control.",
    tags: ["Length", "Weight", "Temperature"],
    keywords: ["unit converter", "cm to inches", "kg to lbs", "celsius to fahrenheit", "km to miles"],
    highlights: [
      "10 categories and 70+ units",
      "Instant conversion with swap button",
      "Quick reference conversions for each category",
    ],
    howTo: [
      "Pick a category such as Length or Temperature.",
      "Enter a value and choose the units.",
      "Read the result or swap the units in one click.",
    ],
  },
  {
    slug: "word-counter",
    name: "Word Counter",
    category: "text",
    icon: CaseSensitive,
    tagline: "Count words, characters and reading time.",
    description:
      "Paste or type text to see words, characters, sentences, paragraphs, reading time, speaking time and the keywords you use most.",
    tags: ["Words", "Reading time", "Keywords"],
    keywords: ["word counter", "character counter", "word count", "reading time calculator", "keyword density"],
    highlights: [
      "Live word, character, sentence and paragraph counts",
      "Reading and speaking time estimates",
      "Top keywords with frequency",
    ],
    howTo: [
      "Type or paste your text into the editor.",
      "Watch the counts update as you write.",
      "Check the top keywords and reading time below.",
    ],
  },
  {
    slug: "case-converter",
    name: "Case Converter",
    category: "text",
    icon: CaseUpper,
    tagline: "Switch text between any case in one click.",
    description:
      "Convert text to UPPERCASE, lowercase, Sentence case, Title Case, camelCase, PascalCase, snake_case, kebab-case or CONSTANT_CASE.",
    tags: ["Title Case", "camelCase", "snake_case"],
    keywords: ["case converter", "uppercase", "lowercase", "title case", "camelcase converter", "snake case"],
    highlights: [
      "Nine useful case styles",
      "Handles multi-line text cleanly",
      "Copy any result with one click",
    ],
    howTo: [
      "Paste or type your text.",
      "Pick the case style you want.",
      "Copy the converted text.",
    ],
  },
  {
    slug: "json-formatter",
    name: "JSON Formatter",
    category: "text",
    icon: Braces,
    tagline: "Format, validate and minify JSON.",
    description:
      "Beautify messy JSON with your preferred indentation, validate syntax with clear line and column errors, sort keys and minify for production.",
    tags: ["Format", "Validate", "Minify"],
    keywords: ["json formatter", "json validator", "json beautifier", "json minify", "json pretty print"],
    highlights: [
      "Pretty print with 2 spaces, 4 spaces or tabs",
      "Precise line and column error messages",
      "Sort keys, minify, copy or download",
    ],
    howTo: [
      "Paste your JSON into the input box.",
      "Choose Format, Minify or Sort keys.",
      "Copy or download the clean result.",
    ],
  },
  {
    slug: "base64-encoder-decoder",
    name: "Base64 Encoder",
    cardTitle: "Base64 Encoder & Decoder",
    category: "text",
    icon: Binary,
    tagline: "Encode and decode text or files as Base64.",
    description:
      "Convert Unicode text or files to Base64 and back. Includes URL-safe mode, validation and one-click copy or download.",
    tags: ["Text", "Files", "URL-safe"],
    keywords: ["base64 encode", "base64 decode", "base64 converter", "file to base64", "base64 online"],
    highlights: [
      "Unicode-safe text encoding and decoding",
      "Turn any file into a Base64 data URL",
      "Standard and URL-safe alphabets",
    ],
    howTo: [
      "Pick Encode or Decode and type or paste your text.",
      "Or switch to the File tab to encode a file.",
      "Copy or download the result.",
    ],
  },
  {
    slug: "screen-recorder",
    name: "Screen Recorder",
    category: "media",
    icon: MonitorPlay,
    tagline: "Record your screen without installing anything.",
    description:
      "Capture a tab, window or entire screen with optional microphone audio. Pause, preview and download the recording — nothing leaves your device.",
    tags: ["Screen", "Microphone", "WebM"],
    keywords: ["screen recorder", "record screen", "online screen recorder", "tab recorder", "screen capture"],
    popular: true,
    highlights: [
      "Record a tab, window or full screen",
      "Optional microphone narration",
      "Pause and resume, preview, then download",
    ],
    howTo: [
      "Choose whether to include your microphone.",
      "Press Start recording and pick what to share.",
      "Pause if needed, stop, preview, then download the video.",
    ],
    note: "Screen capture works in modern desktop browsers (Chrome, Edge, Firefox, Safari). It is not available on most mobile browsers; recording format depends on your browser (usually WebM, MP4 on Safari).",
  },
  {
    slug: "color-picker",
    name: "Color Picker & Palette",
    category: "media",
    icon: Pipette,
    tagline: "Pick colors, build palettes and check contrast.",
    description:
      "Convert between HEX, RGB and HSL, pull colors from an image, extract a five-color palette and test text contrast against WCAG standards.",
    tags: ["HEX", "Palette", "WCAG"],
    keywords: ["color picker", "hex to rgb", "palette generator", "contrast checker", "image color picker"],
    highlights: [
      "Native picker with HEX, RGB and HSL values",
      "Click any image to pick a color and extract a palette",
      "WCAG AA and AAA contrast checker",
    ],
    howTo: [
      "Pick a color or open an image and click the part you want.",
      "Copy its HEX, RGB or HSL values.",
      "Try a palette or check text contrast in the checker.",
    ],
  },
];

export const toolBySlug = new Map(tools.map((tool) => [tool.slug, tool]));

export const categoryById = new Map(categories.map((category) => [category.id, category]));

export function toolsInCategory(categoryId: CategoryId): Tool[] {
  return tools.filter((tool) => tool.category === categoryId);
}

export function getTool(slug: string): Tool | undefined {
  return toolBySlug.get(slug);
}

export function getRelatedTools(slug: string, limit = 3): Tool[] {
  const tool = getTool(slug);
  if (!tool) return [];
  const sameCategory = tools.filter((item) => item.category === tool.category && item.slug !== slug);
  const others = tools.filter((item) => item.category !== tool.category);
  return [...sameCategory, ...others].slice(0, limit);
}

export function getCategory(categoryId: CategoryId): ToolCategory {
  const category = categoryById.get(categoryId);
  if (!category) throw new Error(`Unknown category: ${categoryId}`);
  return category;
}

export function getPopularTools(): Tool[] {
  return tools.filter((tool) => tool.popular);
}

export function getCategoryCount(categoryId: CategoryId): number {
  return tools.filter((tool) => tool.category === categoryId).length;
}

export function getToolTitle(tool: Tool): string {
  return tool.cardTitle ?? tool.name;
}
