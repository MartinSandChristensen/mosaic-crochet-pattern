# Project development
This is a document that details how this project is to be built.

## General LLM instructions
- IMPORTANT: Don't include any dependencies that can't be included via CDN!
- We're using Vue 3.
- We're collaborators on a learning journey. If you're unsure about something, let me know, and we'll probably figure things out together. If I'm unsure, I will, in turn, let you know. Uncertainty is fine. I'm a complete Vue novice.
- The best respect you can show me is giving me critical feedback. It's how I learn best.
- The code base should adhere to best practices for vue.js applications. You know better than me what that means, and please explain to me when and how something doesn't adhere to those best practices so that I can learn.

## Project description
We're building an app to design mosaic crochet patterns. This pattern is made in a grid, which needs to be displayed on-screen. There are two major visual components: the palette and the pattern grid.

### Palette
- It should be placed at the top of the page.
- By default, it has two colours: grey and white.
- It should be possible to add and remove colours from the palette, but there may be no fewer than two colours.
- For each colour in the palette, there should be a colour picker.
- If the user uses the colour picker for one colour to choose a colour, and that colour has the same hex code as that of another colour, then an error should be displayed, and we should refuse to use the chosen colour and instead retain the previous colour.
- When adding a new colour to the palette, choose a random default colour for it. If that colour is already in the palette, randomly choose a new colour until a unique colour is found. The palette will in practice be limited enough that we shouldn't worry about a loop running for a long time.
- If a palette colour is in use, it may not be deleted.

### Pattern grid
- The user must be able to specify the size of the grid (n by m). Start with a default size of 10x10. There should be controls to expand or contract the grid by:
  - adding a row to the top
  - removing a row from the top
  - adding a column to the right
  - removing a column from the right
  - adding a column to the left
  - removing a column from the left
- Each row has a colour, which must be chosen from the palette. By default, cycle between the colours of the palette. For each row to the far right should be a control to select a colour from the palette for that row.
- When adding a row, the default colour for that row should adhere to the principle of cycling between colours.
- Each cell may be toggled by clicking it. In its untoggled state, the cell is blank. In its toggled state, it shows an arrow pointing down. Use a simple text arrow.
- The bottom row is unique in that its cells can't be toggled.
- Each cell will have one of two colours:
  - If there is a cell above it and that cell is toggled, then this cell will have the colour of the row above its own row.
  - Otherwise it will have the colour of its own row.
- For clarity, it follows from the above that cells in the topmost row will always have the row's own colour.
- The colours for rows and cells should reference the colours specified in the palette such that updates to the palette will reflect directly on the grid.
- There should be a maximum size of the grid of 300x300. Define this limit in two constants so that they're easy to change later.
- There should be a minimum grid size of 4x3. Also define this in constants.
- Because the grid may end up being quite large, individual cells should be fairly small squares, about 1 em to a side.
- Cells should be separated by black, hairline lines.
- Rows and columns should be labelled with their numbers:
  - Rows are numbered from the bottom up starting with row no. 1.
  - The columns are numbered from right to left starting with column no. 1.
  - Controls, labels, etc. do not count as part of the grid and should not be labelled.
- When the size of the grid is changed, the labels should be updated accordingly.