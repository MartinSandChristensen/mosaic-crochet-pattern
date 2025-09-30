// Mosaic Crochet Pattern Designer - Vue 3 app using CDN runtime
// Docs: https://vuejs.org/guide/quick-start.html#using-vue-from-cdn

const { createApp } = Vue;

createApp({
    data() {
        return {
            MIN_WIDTH: 4,
            MIN_HEIGHT: 3,
            MAX_WIDTH: 300,
            MAX_HEIGHT: 300,

            gridWidth: 10,
            gridHeight: 10,

            palette: [
                { value: '#FFFFFF' },
                { value: '#CCCCCC' },
            ],

            cells: [],
            rowColors: [],
            errorMessage: '',
            previousColorValue: null,

            // Arrays to store repetition indicators
            horizontalRepetitionIndicators: [], // Store row indices (after which indicator appears)
            verticalRepetitionIndicators: [],   // Store column indices (after which indicator appears)

            // Use unique name pattern for default design name
            currentDesignName: (() => {
                let baseName = `New Design ${new Date().toLocaleDateString()}`;
                let uniqueName = baseName;
                let suffix = 1;
                // savedDesigns is not available yet, so just use baseName for now
                return uniqueName;
            })(),
            tempDesignName: (() => {
                let baseName = `New Design ${new Date().toLocaleDateString()}`;
                let uniqueName = baseName;
                let suffix = 1;
                return uniqueName;
            })(),
            savedDesigns: [],
            showSaveDialog: false,
            newDesignName: '',
            deleteDisabled: false,

            // PDF Export options
            showPdfExportDialog: false,
            pdfPaperFormat: 'a4',
            pdfOrientation: 'portrait'
        };
    },

    // Watch for changes to row colors and palette to update select elements
    updated() {
        this.$nextTick(() => {
            this.updateColorSelectStyles();
        });
    },

    created() {
        // Load list of saved designs
        this.loadSavedDesignsList();

        // Try to load the most recent design, or try to load current design by name, or initialize a new grid
        if (!this.loadLastDesign()) {
            // If loading last design failed, try to load the current design by name (silently)
            if (!this.loadDesignSilent(this.currentDesignName)) {
                // If that also failed, initialize a new grid
                this.initializeGrid();
                // Add initial design to savedDesigns if not present
                if (!this.savedDesigns.includes(this.currentDesignName)) {
                    this.savedDesigns.push(this.currentDesignName);
                    localStorage.setItem('mosaic_saved_designs', JSON.stringify(this.savedDesigns));
                    // Also save the initial design
                    this.saveDesign(this.currentDesignName, true);
                }
            }
        }
    },

    mounted() {
        // Initialize color selectors after the DOM is ready
        this.$nextTick(() => {
            this.updateColorSelectStyles();
        });

        // Auto-save the current design when changes are made
        this.setupAutoSave();
        // Keep tempDesignName in sync with currentDesignName
        this.tempDesignName = this.currentDesignName;
    },

    methods: {
        // Initialize grid with default settings
        initializeGrid() {
            // Create cells array
            this.cells = Array(this.gridWidth * this.gridHeight).fill().map((_, index) => ({
                toggled: false,
                colorIndex: null // Will be calculated dynamically
            }));

            // Initialize row colors alternating between the first two palette colors
            this.rowColors = Array(this.gridHeight).fill().map((_, i) => i % this.palette.length);

            // Initialize repetition indicators as empty arrays
            this.horizontalRepetitionIndicators = [];
            this.verticalRepetitionIndicators = [];
        },

        // Generate a random color not already in palette
        generateUniqueColor() {
            const existingColors = this.palette.map(color => color.value);
            let newColor;

            do {
                // Generate random hex color
                newColor = '#' + Math.floor(Math.random() * 16777215).toString(16).padStart(6, '0');
            } while (existingColors.includes(newColor));

            return newColor;
        },

        // Add a new color to the palette
        addColor() {
            const newColor = this.generateUniqueColor();
            this.palette.push({ value: newColor });
        },

        // Remove a color from the palette if it's not in use
        removeColor(index) {
            // Ensure we maintain at least 2 colors
            if (this.palette.length <= 2) {
                this.errorMessage = "You must have at least two colors in the palette.";
                setTimeout(() => this.errorMessage = '', 3000);
                return;
            }

            // Check if color is in use
            if (this.isColorInUse(index)) {
                this.errorMessage = "Cannot remove a color that is in use.";
                setTimeout(() => this.errorMessage = '', 3000);
                return;
            }

            // Remove the color
            this.palette.splice(index, 1);

            // Update row colors - if any row was using this color, replace with index 0
            this.rowColors = this.rowColors.map(colorIndex =>
                colorIndex === index ? 0 : (colorIndex > index ? colorIndex - 1 : colorIndex)
            );
        },

        // Check if a color is used in any row
        isColorInUse(colorIndex) {
            return this.rowColors.includes(colorIndex);
        },

        // Validate color change to ensure no duplicates
        validateColorChange(index, event) {
            const newColor = event.target.value;
            const duplicate = this.palette.findIndex((color, i) => i !== index && color.value.toLowerCase() === newColor.toLowerCase());

            if (duplicate !== -1) {
                // Found a duplicate color
                this.errorMessage = "Duplicate color detected. Colors must be unique.";
                setTimeout(() => this.errorMessage = '', 3000);

                // Revert to the previous value
                this.palette[index].value = this.previousColorValue;
                return;
            }

            // Store the new valid color
            this.previousColorValue = newColor;
        },

        // Toggle the cell above the clicked cell (except for top row)
        toggleCell(index) {
            // Calculate the index of the cell above
            const cellAboveIndex = index - this.gridWidth;

            // Don't toggle if we're in the top row (no cell above it)
            if (cellAboveIndex < 0 || this.isTopRow(index)) return;

            // Toggle the cell above
            this.cells[cellAboveIndex].toggled = !this.cells[cellAboveIndex].toggled;
        },

        // Check if a cell is in the top row
        isTopRow(index) {
            const row = Math.floor(index / this.gridWidth);
            return row === 0;
        },

        // Check if a cell is in the bottom row (kept for compatibility with other code)
        isBottomRow(index) {
            const row = Math.floor(index / this.gridWidth);
            return row === this.gridHeight - 1;
        },

        // Get the row index for a cell
        getRowForCell(index) {
            return Math.floor(index / this.gridWidth);
        },

        // Get the display style for a cell based on its state and position
        getCellStyle(cell) {
            const index = this.cells.indexOf(cell);
            const row = this.getRowForCell(index);

            // Determine the cell color
            let colorIndex = this.rowColors[row];

            // If this cell has an arrow toggled above it, use that row's color
            if (row > 0) {
                const cellAboveIndex = index - this.gridWidth;
                if (cellAboveIndex >= 0 && this.cells[cellAboveIndex].toggled) {
                    colorIndex = this.rowColors[row - 1];
                }
            }

            return {
                backgroundColor: this.palette[colorIndex].value
            };
        },

        // Grid manipulation methods

        // Add a row to the top of the grid
        addRowTop() {
            if (this.gridHeight >= this.MAX_HEIGHT) return;

            // Add new cells for the row
            const newCells = Array(this.gridWidth).fill().map(() => ({
                toggled: false,
                colorIndex: null
            }));

            // Insert the new cells at the beginning
            this.cells = [...newCells, ...this.cells];

            // Update grid height
            this.gridHeight++;

            // Add a new row color (cycle through palette)
            this.rowColors.unshift(this.rowColors.length % this.palette.length);

            // Update horizontal repetition indicators indices
            this.horizontalRepetitionIndicators = this.horizontalRepetitionIndicators.map(index => index + 1);
        },

        // Remove a row from the top of the grid
        removeRowTop() {
            if (this.gridHeight <= this.MIN_HEIGHT) return;

            // Remove the top row cells
            this.cells.splice(0, this.gridWidth);

            // Update grid height
            this.gridHeight--;

            // Remove the row color
            this.rowColors.shift();

            // Update horizontal repetition indicators indices and remove any at row 0
            this.horizontalRepetitionIndicators = this.horizontalRepetitionIndicators
                .filter(index => index > 0)  // Remove any at row 0 (which would be at the edge)
                .map(index => index - 1);    // Adjust remaining indices
        },

        // Add a column to the right of the grid
        addColumnRight() {
            if (this.gridWidth >= this.MAX_WIDTH) return;

            // Insert new cells at the end of each row
            const newCells = [];

            for (let i = 0; i < this.gridHeight; i++) {
                for (let j = 0; j < this.gridWidth; j++) {
                    newCells.push(this.cells[i * this.gridWidth + j]);
                }
                // Add new cell at the end of the row
                newCells.push({
                    toggled: false,
                    colorIndex: null
                });
            }

            this.cells = newCells;
            this.gridWidth++;
        },

        // Remove a column from the right of the grid
        removeColumnRight() {
            if (this.gridWidth <= this.MIN_WIDTH) return;

            // Remove the rightmost cell from each row
            const newCells = [];

            for (let i = 0; i < this.gridHeight; i++) {
                for (let j = 0; j < this.gridWidth - 1; j++) {
                    newCells.push(this.cells[i * this.gridWidth + j]);
                }
                // Skip the last cell in each row
            }

            this.cells = newCells;
            this.gridWidth--;

            // Remove any vertical repetition indicators at the rightmost column
            const lastColumnIndex = this.gridWidth - 1;
            this.verticalRepetitionIndicators = this.verticalRepetitionIndicators
                .filter(index => index < lastColumnIndex); // Remove any that would be at the edge
        },

        // Add a column to the left of the grid
        addColumnLeft() {
            if (this.gridWidth >= this.MAX_WIDTH) return;

            // Insert new cells at the beginning of each row
            const newCells = [];

            for (let i = 0; i < this.gridHeight; i++) {
                // Add new cell at the beginning of the row
                newCells.push({
                    toggled: false,
                    colorIndex: null
                });

                for (let j = 0; j < this.gridWidth; j++) {
                    newCells.push(this.cells[i * this.gridWidth + j]);
                }
            }

            this.cells = newCells;
            this.gridWidth++;

            // Update vertical repetition indicator indices
            this.verticalRepetitionIndicators = this.verticalRepetitionIndicators.map(index => index + 1);
        },

        // Remove a column from the left of the grid
        removeColumnLeft() {
            if (this.gridWidth <= this.MIN_WIDTH) return;

            // Remove the leftmost cell from each row
            const newCells = [];

            for (let i = 0; i < this.gridHeight; i++) {
                for (let j = 1; j < this.gridWidth; j++) {
                    newCells.push(this.cells[i * this.gridWidth + j]);
                }
            }

            this.cells = newCells;
            this.gridWidth--;

            // Update vertical repetition indicator indices and remove any at column 0
            this.verticalRepetitionIndicators = this.verticalRepetitionIndicators
                .filter(index => index > 0)  // Remove any at column 0 (which would be at the edge)
                .map(index => index - 1);    // Adjust remaining indices
        },

        // Update the color selectors to display the currently selected color
        updateColorSelectStyles() {
            // Get all color selects
            const selects = document.querySelectorAll('.color-select');

            // Update each select's background color based on the selected palette color
            selects.forEach((select, index) => {
                if (index < this.rowColors.length) {
                    const colorIndex = this.rowColors[index];
                    if (colorIndex !== undefined && this.palette[colorIndex]) {
                        select.style.backgroundColor = this.palette[colorIndex].value;
                    }
                }
            });
        },

        // REPETITION INDICATOR METHODS

        // Add a horizontal repetition indicator (after a row)
        addHorizontalIndicator() {
            // Create a dialog to select which row to add an indicator after
            const rowIndex = prompt(`Enter row number to add horizontal indicator after (1-${this.gridHeight - 1}):`);

            // Validate input
            const row = parseInt(rowIndex, 10);
            if (isNaN(row) || row < 1 || row >= this.gridHeight) {
                alert(`Please enter a valid row number between 1 and ${this.gridHeight - 1}`);
                return;
            }

            // Convert user row number (1-based from bottom) to internal row index (0-based from bottom)
            const internalRowIndex = row - 1;

            // Check if this indicator already exists
            if (this.horizontalRepetitionIndicators.includes(internalRowIndex)) {
                alert(`A horizontal indicator already exists after row ${row}`);
                return;
            }

            // Add the indicator and sort the array
            this.horizontalRepetitionIndicators.push(internalRowIndex);
            this.horizontalRepetitionIndicators.sort((a, b) => a - b);
        },

        // Add a vertical repetition indicator (after a column)
        addVerticalIndicator() {
            // Create a dialog to select which column to add an indicator after
            const colIndex = prompt(`Enter column number to add vertical indicator after (1-${this.gridWidth - 1}):`);

            // Validate input
            const col = parseInt(colIndex, 10);
            if (isNaN(col) || col < 1 || col >= this.gridWidth) {
                alert(`Please enter a valid column number between 1 and ${this.gridWidth - 1}`);
                return;
            }

            // Convert to internal column index (0-based, already matches)
            const internalColIndex = col - 1;

            // Check if this indicator already exists
            if (this.verticalRepetitionIndicators.includes(internalColIndex)) {
                alert(`A vertical indicator already exists after column ${col}`);
                return;
            }

            // Add the indicator and sort the array
            this.verticalRepetitionIndicators.push(internalColIndex);
            this.verticalRepetitionIndicators.sort((a, b) => a - b);
        },

        // Remove horizontal indicator
        removeHorizontalIndicator(index) {
            // Remove the indicator at the specified index
            this.horizontalRepetitionIndicators.splice(index, 1);
        },

        // Remove vertical indicator
        removeVerticalIndicator(index) {
            // Remove the indicator at the specified index
            this.verticalRepetitionIndicators.splice(index, 1);
        },

        // PERSISTENCE METHODS

        // Setup auto-save functionality
        setupAutoSave() {
            // Using Vue's watch functionality to detect changes
            const watchOptions = { deep: true };

            // Watch for changes in data that should trigger saves
            this.$watch('cells', () => this.autoSave(), watchOptions);
            this.$watch('palette', () => this.autoSave(), watchOptions);
            this.$watch('rowColors', () => this.autoSave(), watchOptions);
            this.$watch('gridWidth', () => this.autoSave());
            this.$watch('gridHeight', () => this.autoSave());
        },

        // Auto-save current design
        autoSave() {
            this.saveDesign(this.currentDesignName, true);
        },

        // Save the current design
        saveDesign(name, isAutoSave = false) {
            try {
                // Create design object to save
                const design = {
                    name: name,
                    timestamp: Date.now(),
                    data: {
                        gridWidth: this.gridWidth,
                        gridHeight: this.gridHeight,
                        palette: this.palette,
                        cells: this.cells,
                        rowColors: this.rowColors,
                        horizontalRepetitionIndicators: this.horizontalRepetitionIndicators,
                        verticalRepetitionIndicators: this.verticalRepetitionIndicators
                    }
                };

                // Save to localStorage
                localStorage.setItem(`mosaic_design_${name}`, JSON.stringify(design));

                // Update current design name
                this.currentDesignName = name;

                // Update designs list if this is a new design
                if (!this.savedDesigns.includes(name)) {
                    this.savedDesigns.push(name);
                    localStorage.setItem('mosaic_saved_designs', JSON.stringify(this.savedDesigns));
                }

                // Save the last used design name
                localStorage.setItem('mosaic_last_design', name);

                if (!isAutoSave) {
                    this.errorMessage = `Design "${name}" saved successfully!`;
                    setTimeout(() => this.errorMessage = '', 3000);
                }
            } catch (error) {
                console.error('Error saving design:', error);
                this.errorMessage = 'Failed to save design. Please try again.';
                setTimeout(() => this.errorMessage = '', 3000);
            }
        },

        // Save the current design with a new name
        saveDesignAs() {
            if (!this.newDesignName.trim()) {
                this.errorMessage = 'Please enter a design name';
                setTimeout(() => this.errorMessage = '', 3000);
                return;
            }

            this.saveDesign(this.newDesignName.trim());
            this.showSaveDialog = false;
            this.newDesignName = '';
        },

        // Load a specific design (internal method without error messages)
        loadDesignSilent(name) {
            try {
                const designJson = localStorage.getItem(`mosaic_design_${name}`);

                if (!designJson) {
                    return false;
                }

                const design = JSON.parse(designJson);

                // Load the design data
                this.gridWidth = design.data.gridWidth;
                this.gridHeight = design.data.gridHeight;
                this.palette = design.data.palette;
                this.cells = design.data.cells;
                this.rowColors = design.data.rowColors;

                // Load repetition indicators
                this.horizontalRepetitionIndicators = design.data.horizontalRepetitionIndicators;
                this.verticalRepetitionIndicators = design.data.verticalRepetitionIndicators;

                // Update current design name
                this.currentDesignName = name;
                this.tempDesignName = name;

                // Save as last used design
                localStorage.setItem('mosaic_last_design', name);

                return true;
            } catch (error) {
                console.error('Error loading design:', error);
                return false;
            }
        },

        // Load a specific design
        loadDesign(name) {
            try {
                const designJson = localStorage.getItem(`mosaic_design_${name}`);

                if (!designJson) {
                    this.errorMessage = `Design "${name}" not found`;
                    setTimeout(() => this.errorMessage = '', 3000);
                    return false;
                }

                const design = JSON.parse(designJson);

                // Load the design data
                this.gridWidth = design.data.gridWidth;
                this.gridHeight = design.data.gridHeight;
                this.palette = design.data.palette;
                this.cells = design.data.cells;
                this.rowColors = design.data.rowColors;

                // Load repetition indicators
                this.horizontalRepetitionIndicators = design.data.horizontalRepetitionIndicators;
                this.verticalRepetitionIndicators = design.data.verticalRepetitionIndicators;

                // Update current design name
                this.currentDesignName = name;
                this.tempDesignName = name;

                // Save as last used design
                localStorage.setItem('mosaic_last_design', name);

                this.errorMessage = `Design "${name}" loaded successfully!`;
                setTimeout(() => this.errorMessage = '', 3000);

                return true;
            } catch (error) {
                console.error('Error loading design:', error);
                this.errorMessage = 'Failed to load design. The saved data might be corrupted.';
                setTimeout(() => this.errorMessage = '', 3000);
                return false;
            }
        },

        // Load the last used design
        loadLastDesign() {
            const lastDesign = localStorage.getItem('mosaic_last_design');
            if (lastDesign) {
                return this.loadDesign(lastDesign);
            }
            return false;
        },

        // Delete a saved design
        deleteDesign(name) {
            if (this.deleteDisabled) return;
            this.deleteDisabled = true;
            setTimeout(() => { this.deleteDisabled = false; }, 500);
            try {
                // Remove from localStorage
                localStorage.removeItem(`mosaic_design_${name}`);

                // Update the saved designs list
                const index = this.savedDesigns.indexOf(name);
                if (index !== -1) {
                    this.savedDesigns.splice(index, 1);
                    localStorage.setItem('mosaic_saved_designs', JSON.stringify(this.savedDesigns));
                }

                // If current design was deleted, update the name
                let shouldLoadTop = false;
                if (this.currentDesignName === name) {
                    shouldLoadTop = true;
                    let baseName = `New Design ${new Date().toLocaleDateString()}`;
                    let uniqueName = baseName;
                    let suffix = 1;
                    while (this.savedDesigns.includes(uniqueName)) {
                        uniqueName = `${baseName} (${suffix})`;
                        suffix++;
                    }
                    this.currentDesignName = uniqueName;
                    this.tempDesignName = uniqueName;
                }

                // If this was the last design, update that too
                if (localStorage.getItem('mosaic_last_design') === name) {
                    if (this.savedDesigns.length > 0) {
                        localStorage.setItem('mosaic_last_design', this.savedDesigns[0]);
                    } else {
                        localStorage.removeItem('mosaic_last_design');
                    }
                }

                this.errorMessage = `Design "${name}" deleted successfully!`;
                setTimeout(() => this.errorMessage = '', 3000);

                setTimeout(() => {
                    this.errorMessage = '';
                    if (shouldLoadTop && this.savedDesigns.length > 0) {
                        this.loadDesign(this.savedDesigns[0]);
                    }
                }, 500);

                return true;
            } catch (error) {
                console.error('Error deleting design:', error);
                this.errorMessage = 'Failed to delete design. Please try again.';
                setTimeout(() => this.errorMessage = '', 3000);
                return false;
            }
        },

        // Load the list of saved designs
        loadSavedDesignsList() {
            try {
                const savedDesignsJson = localStorage.getItem('mosaic_saved_designs');
                if (savedDesignsJson) {
                    this.savedDesigns = JSON.parse(savedDesignsJson);
                }
            } catch (error) {
                console.error('Error loading saved designs list:', error);
                this.savedDesigns = [];
            }
        },

        // Export the current design as a JSON file for download
        exportDesign() {
            try {
                const design = {
                    name: this.currentDesignName,
                    timestamp: Date.now(),
                    data: {
                        gridWidth: this.gridWidth,
                        gridHeight: this.gridHeight,
                        palette: this.palette,
                        cells: this.cells,
                        rowColors: this.rowColors,
                        horizontalRepetitionIndicators: this.horizontalRepetitionIndicators,
                        verticalRepetitionIndicators: this.verticalRepetitionIndicators
                    }
                };

                // Create blob and download link
                const dataStr = JSON.stringify(design, null, 2);
                const blob = new Blob([dataStr], { type: 'application/json' });

                // Create a download link and trigger it
                const downloadLink = document.createElement('a');
                downloadLink.href = URL.createObjectURL(blob);
                downloadLink.download = `${this.currentDesignName.replace(/\s+/g, '_')}.json`;
                document.body.appendChild(downloadLink);
                downloadLink.click();
                document.body.removeChild(downloadLink);

                this.errorMessage = 'Design exported successfully!';
                setTimeout(() => this.errorMessage = '', 3000);
            } catch (error) {
                console.error('Error exporting design:', error);
                this.errorMessage = 'Failed to export design. Please try again.';
                setTimeout(() => this.errorMessage = '', 3000);
            }
        },

        // Import a design from a JSON file
        importDesign(event) {
            const file = event.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const design = JSON.parse(e.target.result);

                    // Basic validation
                    if (!design.data || !design.data.gridWidth || !design.data.palette) {
                        throw new Error('Invalid design file format');
                    }

                    // Load the design data
                    this.gridWidth = design.data.gridWidth;
                    this.gridHeight = design.data.gridHeight;
                    this.palette = design.data.palette;
                    this.cells = design.data.cells;
                    this.rowColors = design.data.rowColors;

                    // Load repetition indicators
                    this.horizontalRepetitionIndicators = design.data.horizontalRepetitionIndicators;
                    this.verticalRepetitionIndicators = design.data.verticalRepetitionIndicators;

                    // Set design name (add "imported" if it already exists)
                    let importName = design.name || 'Imported Design';
                    if (this.savedDesigns.includes(importName)) {
                        importName = `${importName} (Imported ${new Date().toLocaleDateString()})`;
                    }
                    this.currentDesignName = importName;

                    // Save the imported design
                    this.saveDesign(importName);

                    this.errorMessage = 'Design imported successfully!';
                    setTimeout(() => this.errorMessage = '', 3000);
                } catch (error) {
                    console.error('Error importing design:', error);
                    this.errorMessage = 'Failed to import design. The file might be corrupted or invalid.';
                    setTimeout(() => this.errorMessage = '', 3000);
                }

                // Reset file input
                event.target.value = '';
            };

            reader.readAsText(file);
        },

        // Create a new blank design
        newDesign() {
            // Confirm if current design has changes that might be lost
            if (confirm('Create a new design? Any unsaved changes to the current design will be automatically saved.')) {
                // Auto-save current design first
                this.autoSave();

                // Reset to default values
                this.gridWidth = 10;
                this.gridHeight = 10;
                this.palette = [
                    { value: '#FFFFFF' }, // White
                    { value: '#CCCCCC' }, // Grey
                ];

                // Generate a new unique name
                let baseName = `New Design ${new Date().toLocaleDateString()}`;
                let uniqueName = baseName;
                let suffix = 1;
                while (this.savedDesigns.includes(uniqueName)) {
                    uniqueName = `${baseName} (${suffix})`;
                    suffix++;
                }
                this.currentDesignName = uniqueName;
                this.tempDesignName = uniqueName;

                // Initialize the grid
                this.initializeGrid();

                // Save the new design
                this.autoSave();
            }
        },

        // Handle blur event for design name input
        onDesignNameBlur() {
            // Only update if the name is different
            if (this.tempDesignName !== this.currentDesignName) {
                // Check uniqueness
                if (
                    this.savedDesigns.includes(this.tempDesignName) &&
                    this.tempDesignName !== this.currentDesignName
                ) {
                    this.errorMessage = 'Design name already exists. Please choose a unique name.';
                    this.$nextTick(() => {
                        if (this.$refs.designNameInput) {
                            this.$refs.designNameInput.focus();
                            this.$refs.designNameInput.select();
                        }
                    });
                    return;
                }
                // Update the name in savedDesigns
                const idx = this.savedDesigns.indexOf(this.currentDesignName);
                if (idx !== -1) {
                    this.savedDesigns.splice(idx, 1, this.tempDesignName);
                    localStorage.setItem('mosaic_saved_designs', JSON.stringify(this.savedDesigns));
                }
                // Also update the design in localStorage
                const oldKey = `mosaic_design_${this.currentDesignName}`;
                const newKey = `mosaic_design_${this.tempDesignName}`;
                const designJson = localStorage.getItem(oldKey);
                if (designJson) {
                    localStorage.setItem(newKey, designJson);
                    localStorage.removeItem(oldKey);
                }
                // Update last used design name
                localStorage.setItem('mosaic_last_design', this.tempDesignName);
                this.currentDesignName = this.tempDesignName;
            }
        },

        // Export the current design as a PDF file
        exportToPdf() {
            try {
                const { jsPDF } = window.jspdf;

                // Paper format dimensions in mm
                const paperSizes = {
                    letter: { width: 215.9, height: 279.4 },
                    a4: { width: 210, height: 297 },
                    legal: { width: 215.9, height: 355.6 },
                    tabloid: { width: 279.4, height: 431.8 },
                    a3: { width: 297, height: 420 }
                };

                const paperSize = paperSizes[this.pdfPaperFormat];
                const isLandscape = this.pdfOrientation === 'landscape';

                const pageWidth = isLandscape ? paperSize.height : paperSize.width;
                const pageHeight = isLandscape ? paperSize.width : paperSize.height;

                // Create new PDF document
                const pdf = new jsPDF({
                    orientation: this.pdfOrientation,
                    unit: 'mm',
                    format: this.pdfPaperFormat
                });

                // Set up margins and dimensions
                const margin = 20;
                const contentWidth = pageWidth - (2 * margin);
                const contentHeight = pageHeight - (2 * margin);

                // Title settings
                const titleHeight = 15;
                const titleGap = 10;

                // Grid area settings
                const gridStartY = margin + titleHeight + titleGap;
                const availableGridHeight = contentHeight - titleHeight - titleGap - 20; // 20mm for numbers/labels

                // Calculate cell size to fit the grid optimally
                const maxCellWidth = (contentWidth - 40) / this.gridWidth; // 40mm for row numbers and spacing
                const maxCellHeight = availableGridHeight / this.gridHeight;
                const cellSize = Math.min(maxCellWidth, maxCellHeight, 8); // Max 8mm per cell

                // Center the grid on the page
                const gridWidth = this.gridWidth * cellSize;
                const gridHeight = this.gridHeight * cellSize;
                const gridStartX = margin + (contentWidth - gridWidth - 20) / 2; // 20mm for row numbers

                // Add title
                pdf.setFontSize(16);
                pdf.setFont('helvetica', 'bold');
                const titleWidth = pdf.getTextWidth(this.currentDesignName);
                const titleX = (pageWidth - titleWidth) / 2;
                pdf.text(this.currentDesignName, titleX, margin + 10);

                // Add column numbers
                pdf.setFontSize(8);
                pdf.setFont('helvetica', 'normal');
                for (let col = 0; col < this.gridWidth; col++) {
                    const x = gridStartX + (col * cellSize) + (cellSize / 2);
                    const y = gridStartY - 2;
                    pdf.text((col + 1).toString(), x, y, { align: 'center' });
                }

                // Draw grid and content
                for (let row = 0; row < this.gridHeight; row++) {
                    // Add row number (from bottom to top)
                    const rowNumber = this.gridHeight - row;
                    const rowY = gridStartY + (row * cellSize) + (cellSize / 2);
                    pdf.text(rowNumber.toString(), gridStartX - 5, rowY + 2, { align: 'right' });

                    for (let col = 0; col < this.gridWidth; col++) {
                        const cellIndex = row * this.gridWidth + col;
                        const cell = this.cells[cellIndex];

                        const x = gridStartX + (col * cellSize);
                        const y = gridStartY + (row * cellSize);

                        // Get cell color
                        const cellRow = row;
                        let colorIndex = this.rowColors[cellRow];

                        // Check if there's an arrow from the cell above
                        if (cellRow > 0) {
                            const cellAboveIndex = (cellRow - 1) * this.gridWidth + col;
                            if (cellAboveIndex >= 0 && this.cells[cellAboveIndex].toggled) {
                                colorIndex = this.rowColors[cellRow - 1];
                            }
                        }

                        const color = this.palette[colorIndex].value;

                        // Convert hex color to RGB
                        const r = parseInt(color.substr(1, 2), 16);
                        const g = parseInt(color.substr(3, 2), 16);
                        const b = parseInt(color.substr(5, 2), 16);

                        // Fill cell with color
                        pdf.setFillColor(r, g, b);
                        pdf.rect(x, y, cellSize, cellSize, 'F');

                        // Draw cell border
                        pdf.setDrawColor(0, 0, 0);
                        pdf.setLineWidth(0.1);
                        pdf.rect(x, y, cellSize, cellSize, 'S');

                        // Add arrow if cell is toggled
                        if (cell.toggled) {
                            // Draw a simple down arrow using lines instead of Unicode character
                            pdf.setDrawColor(0, 0, 0);
                            pdf.setLineWidth(0.5);

                            const arrowSize = cellSize * 0.3;
                            const centerX = x + (cellSize / 2);
                            const centerY = y + (cellSize / 2);

                            // Draw down arrow using three lines forming a triangle
                            pdf.line(centerX, centerY - arrowSize / 2, centerX, centerY + arrowSize / 2); // Vertical line
                            pdf.line(centerX, centerY + arrowSize / 2, centerX - arrowSize / 3, centerY + arrowSize / 6); // Left diagonal
                            pdf.line(centerX, centerY + arrowSize / 2, centerX + arrowSize / 3, centerY + arrowSize / 6); // Right diagonal
                        }

                        // Draw repetition indicators
                        pdf.setLineWidth(1.0);

                        // Vertical repetition indicator (after this column)
                        if (this.verticalRepetitionIndicators.includes(col)) {
                            pdf.line(x + cellSize, y, x + cellSize, y + cellSize);
                        }

                        // Horizontal repetition indicator (after this row from bottom)
                        const bottomRowIndex = this.gridHeight - row - 1;
                        if (this.horizontalRepetitionIndicators.includes(bottomRowIndex)) {
                            pdf.line(x, y, x + cellSize, y);
                        }
                    }
                }

                // Save the PDF
                const fileName = `${this.currentDesignName.replace(/\s+/g, '_')}_pattern.pdf`;
                pdf.save(fileName);

                // Close dialog and show success message
                this.showPdfExportDialog = false;
                this.errorMessage = 'PDF exported successfully!';
                setTimeout(() => this.errorMessage = '', 3000);

            } catch (error) {
                console.error('Error exporting PDF:', error);
                this.errorMessage = 'Failed to export PDF. Please try again.';
                setTimeout(() => this.errorMessage = '', 3000);
            }
        }

    }
}).mount('#app');
