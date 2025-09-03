// Mosaic Crochet Pattern Designer - Vue 3 app using CDN runtime
// Docs: https://vuejs.org/guide/quick-start.html#using-vue-from-cdn

const { createApp } = Vue;

createApp({
    data() {
        return {
            // Constants for grid size limits
            MIN_WIDTH: 4,
            MIN_HEIGHT: 3,
            MAX_WIDTH: 300,
            MAX_HEIGHT: 300,

            // Default grid size
            gridWidth: 10,
            gridHeight: 10,

            // Color palette - start with default grey and white
            palette: [
                { value: '#FFFFFF' }, // White
                { value: '#CCCCCC' }, // Grey
            ],

            // Grid cells data
            cells: [],

            // Row colors (index of palette color for each row)
            rowColors: [],

            // Error message
            errorMessage: '',

            // Store the previous color value before change for validation
            previousColorValue: null
        };
    },

    // Watch for changes to row colors and palette to update select elements
    updated() {
        this.$nextTick(() => {
            this.updateColorSelectStyles();
        });
    },

    created() {
        // Initialize the grid
        this.initializeGrid();
    },

    mounted() {
        // Initialize color selectors after the DOM is ready
        this.$nextTick(() => {
            this.updateColorSelectStyles();
        });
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
        }
    }
}).mount('#app');
