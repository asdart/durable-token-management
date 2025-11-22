// This file runs in the Figma plugin sandbox environment

figma.showUI(__html__, { width: 800, height: 700 });

// Helper function to check if a string represents a color
function isColorString(str: string): boolean {
  if (typeof str !== 'string') return false;
  
  const trimmed = str.trim();
  
  // Hex colors: #RGB, #RRGGBB, #RRGGBBAA
  if (/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})$/.test(trimmed)) {
    return true;
  }
  // RGB/RGBA: rgb(255,255,255) or rgba(255,255,255,1)
  if (/^rgba?\([\d\s,\.]+\)$/.test(trimmed)) {
    return true;
  }
  // HSL/HSLA: hsl(0,0%,0%) or hsla(0,0%,0%,1)
  if (/^hsla?\([\d\s,\.%]+\)$/.test(trimmed)) {
    return true;
  }
  return false;
}

// Helper function to convert color string to RGB
function parseColor(colorStr: string): RGB {
  const trimmed = colorStr.trim();
  
  // Hex color
  if (trimmed.startsWith('#')) {
    let hex = trimmed.slice(1);
    
    // Handle 3-character hex (#RGB -> #RRGGBB)
    if (hex.length === 3) {
      hex = hex.split('').map(char => char + char).join('');
    }
    
    // Handle 8-character hex with alpha (ignore alpha for now)
    if (hex.length === 8) {
      hex = hex.slice(0, 6);
    }
    
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16) / 255;
      const g = parseInt(hex.slice(2, 4), 16) / 255;
      const b = parseInt(hex.slice(4, 6), 16) / 255;
      return { r, g, b };
    }
  }
  
  // RGB/RGBA
  if (trimmed.startsWith('rgb')) {
    const matches = trimmed.match(/\d+\.?\d*/g);
    if (matches && matches.length >= 3) {
      return {
        r: parseFloat(matches[0]) / 255,
        g: parseFloat(matches[1]) / 255,
        b: parseFloat(matches[2]) / 255
      };
    }
  }
  
  // HSL/HSLA - convert to RGB
  if (trimmed.startsWith('hsl')) {
    const matches = trimmed.match(/\d+\.?\d*/g);
    if (matches && matches.length >= 3) {
      const h = parseFloat(matches[0]) / 360;
      const s = parseFloat(matches[1]) / 100;
      const l = parseFloat(matches[2]) / 100;
      
      // Convert HSL to RGB
      const c = (1 - Math.abs(2 * l - 1)) * s;
      const x = c * (1 - Math.abs(((h * 6) % 2) - 1));
      const m = l - c / 2;
      
      let r = 0, g = 0, b = 0;
      
      if (h < 1/6) { r = c; g = x; b = 0; }
      else if (h < 2/6) { r = x; g = c; b = 0; }
      else if (h < 3/6) { r = 0; g = c; b = x; }
      else if (h < 4/6) { r = 0; g = x; b = c; }
      else if (h < 5/6) { r = x; g = 0; b = c; }
      else { r = c; g = 0; b = x; }
      
      return {
        r: r + m,
        g: g + m,
        b: b + m
      };
    }
  }
  
  // Default to black if parsing fails
  return { r: 0, g: 0, b: 0 };
}

// Sanitize variable name (Figma variable names have restrictions)
// Preserves slashes for grouping, but sanitizes other invalid characters
function sanitizeVariableName(name: string): string {
  // Split by slashes to preserve grouping structure
  const parts = name.split('/');
  const sanitizedParts = parts.map((part) => {
    // Replace invalid characters with underscores, but preserve alphanumeric and underscores
    // Allow numbers at the start for variable names (e.g., "1", "2", "3")
    return part.replace(/[^a-zA-Z0-9_]/g, '_');
  });
  return sanitizedParts.join('/');
}

// Helper function to flatten nested objects and extract only color values
function extractColors(obj: any, prefix: string = '', result: Array<{ key: string; value: string; groupName?: string; varName?: string }> = []): Array<{ key: string; value: string; groupName?: string; varName?: string }> {
  for (const key in obj) {
    if (obj.hasOwnProperty(key)) {
      const newKey = prefix ? `${prefix}/${key}` : key;
      const value = obj[key];
      
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        // Check if this object has a $value property (design token format)
        if (value.$value && typeof value.$value === 'string' && isColorString(value.$value)) {
          const parts = newKey.split('/');
          // Extract group name (second to last part) and variable name (last part)
          if (parts.length >= 2) {
            const groupName = parts[parts.length - 2];
            const varName = parts[parts.length - 1];
            result.push({ 
              key: newKey, 
              value: String(value.$value),
              groupName: groupName,
              varName: varName
            });
          } else {
            result.push({ key: newKey, value: String(value.$value) });
          }
        } else {
          // Recursively flatten nested objects
          extractColors(value, newKey, result);
        }
      } else if (typeof value === 'string' && isColorString(value)) {
        // Extract group name and variable name from key path
        const parts = newKey.split('/');
        if (parts.length >= 2) {
          const groupName = parts[parts.length - 2];
          const varName = parts[parts.length - 1];
          result.push({ 
            key: newKey, 
            value: String(value),
            groupName: groupName,
            varName: varName
          });
        } else {
          result.push({ key: newKey, value: String(value) });
        }
      }
    }
  }
  return result;
}

// Find or create a variable collection by name
function findOrCreateCollection(collectionName: string): VariableCollection {
  // Get all existing collections
  const existingCollections = figma.variables.getLocalVariableCollections();
  
  // Check if a collection with the same name exists
  const existingCollection = existingCollections.find(
    coll => coll.name === collectionName
  );
  
  if (existingCollection) {
    return existingCollection;
  }
  
  // Create a new collection if it doesn't exist
  return figma.variables.createVariableCollection(collectionName);
}

// Find a variable by name in a collection
function findVariableInCollection(collection: VariableCollection, variableName: string): Variable | null {
  // Get all variables in the collection
  const collectionVariables = collection.variableIds
    .map(id => figma.variables.getVariableById(id))
    .filter((v): v is Variable => v !== null);
  
  // Find variable with matching name
  return collectionVariables.find(v => v.name === variableName) || null;
}

// Group color entries by their group name
function groupColorEntries(colorEntries: Array<{ key: string; value: string; groupName?: string; varName?: string }>): Map<string, Array<{ varName: string; value: string; key: string }>> {
  const groups = new Map<string, Array<{ varName: string; value: string; key: string }>>();
  
  for (const entry of colorEntries) {
    const groupName = entry.groupName || 'Other';
    const varName = entry.varName || entry.key.split('/').pop() || entry.key;
    
    if (!groups.has(groupName)) {
      groups.set(groupName, []);
    }
    
    groups.get(groupName)!.push({
      varName: varName,
      value: entry.value,
      key: entry.key
    });
  }
  
  return groups;
}

// Create or update Figma color variables from JSON data
async function createColorVariablesFromJSON(jsonData: any, collectionName: string = 'Design Tokens') {
  try {
    // Find existing collection or create a new one
    const collection = findOrCreateCollection(collectionName);
    
    // Get the default mode (Figma creates one automatically)
    const defaultModeId = collection.modes[0].modeId;
    
    // Extract only color values from JSON
    const colorEntries = extractColors(jsonData);
    
    if (colorEntries.length === 0) {
      throw new Error('No color values found in JSON. Please ensure your JSON contains color values (hex, rgb, rgba, hsl, or hsla).');
    }
    
    // Group colors by their group name (e.g., "freshgreen")
    const colorGroups = groupColorEntries(colorEntries);
    
    let createdCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    let groupsCreated = 0;
    
    // Process each color group
    for (const [groupName, colors] of colorGroups.entries()) {
      try {
        // Create variables for each color in the group
        // Variable name will be just the number (e.g., "1", "2", "3")
        // They'll be organized under the group name in the UI through naming convention
        for (const colorItem of colors) {
          try {
            // Use group name and variable name to create a hierarchical name
            // Format: "groupName/varName" (e.g., "freshgreen/1")
            // This will naturally group them in Figma's UI
            const variableName = `${groupName}/${colorItem.varName}`;
            const sanitizedName = sanitizeVariableName(variableName);
            
            // Parse the color
            const color = parseColor(colorItem.value);
            
            // Check if variable already exists in the collection
            const existingVariable = findVariableInCollection(collection, sanitizedName);
            
            if (existingVariable) {
              // Update existing variable
              existingVariable.setValueForMode(defaultModeId, color);
              updatedCount++;
            } else {
              // Create new variable with group name prefix
              const variable = figma.variables.createVariable(sanitizedName, collection, 'COLOR');
              variable.setValueForMode(defaultModeId, color);
              createdCount++;
            }
          } catch (error) {
            skippedCount++;
            console.warn(`Failed to create/update variable "${colorItem.key}":`, error);
          }
        }
        groupsCreated++;
      } catch (error) {
        console.warn(`Failed to process group "${groupName}":`, error);
      }
    }
    
    return {
      success: true,
      created: createdCount,
      updated: updatedCount,
      skipped: skippedCount,
      groupsCreated: groupsCreated,
      collectionName: collection.name
    };
  } catch (error) {
    throw new Error(`Failed to create variables: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

// Handle messages from the UI
figma.ui.onmessage = async (msg) => {
  if (msg.type === 'upload-json') {
    try {
      const jsonData = msg.data;
      const collectionName = msg.collectionName || 'Design Tokens';
      
      // Validate JSON structure
      if (typeof jsonData !== 'object' || jsonData === null) {
        figma.ui.postMessage({
          type: 'error',
          message: 'Invalid JSON data'
        });
        return;
      }

      // Create color variables from JSON
      const result = await createColorVariablesFromJSON(jsonData, collectionName);
      
      const updateMsg = result.updated > 0 ? `, updated ${result.updated}` : '';
      const skipMsg = result.skipped > 0 ? ` (${result.skipped} skipped)` : '';
      figma.notify(`Created ${result.created}${updateMsg} variables in "${result.collectionName}" collection`);
      
      // Send success message back to UI
      const successMsg = `Successfully created ${result.created}${updateMsg} variables${skipMsg}`;
      figma.ui.postMessage({
        type: 'success',
        message: successMsg,
        data: result
      });

    } catch (error) {
      figma.ui.postMessage({
        type: 'error',
        message: error instanceof Error ? error.message : 'Failed to create variables'
      });
    }
  }

  if (msg.type === 'cancel') {
    figma.closePlugin();
  }
};

