# Figma JSON File Uploader Plugin

A Figma plugin that allows users to upload and process JSON files directly within Figma.

## Features

- 📤 Upload JSON files via drag-and-drop or file picker
- ✅ JSON validation and parsing
- 👀 Preview JSON content before uploading
- 🎨 Clean and modern UI
- 📊 File information display (name, size)

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Build the plugin:**
   ```bash
   npm run build
   ```
   
   Or watch for changes:
   ```bash
   npm run watch
   ```

3. **Load the plugin in Figma:**
   - Open Figma Desktop App
   - Go to `Plugins` → `Development` → `Import plugin from manifest...`
   - Select the `manifest.json` file from this directory
   - The plugin will appear in your plugins list

4. **Run the plugin:**
   - In Figma, go to `Plugins` → `Development` → `JSON File Uploader`
   - Click to upload a JSON file or drag and drop it
   - The JSON data will be processed and sent to the plugin code

## Project Structure

```
.
├── manifest.json    # Plugin configuration
├── code.ts          # Main plugin code (runs in Figma sandbox)
├── ui.html          # Plugin UI (file upload interface)
├── package.json     # Dependencies
├── tsconfig.json    # TypeScript configuration
└── README.md        # This file
```

## Customization

You can customize the JSON processing logic in `code.ts` to:
- Create Figma nodes from JSON data
- Apply styles based on JSON values
- Import design tokens
- Transform data into Figma components
- And more!

## Development

- The plugin uses TypeScript for type safety
- UI runs in an iframe separate from the plugin code
- Communication between UI and plugin code happens via `postMessage`

## License

MIT

