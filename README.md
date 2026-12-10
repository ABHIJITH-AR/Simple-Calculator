# Simple Calculator

A clean, modern dark-mode web calculator built with pure HTML, CSS, and JavaScript. It features a gradient-bordered display screen, pill-shaped tactile keys, keyboard input support, and a persistent calculation history drawer.

## Features

- **Basic Arithmetic**: Supports addition (`+`), subtraction (`−`), multiplication (`×`), division (`÷`), percentages (`%`), and decimal numbers.
- **Live Formula & Auto-Scaling Display**: Shows the active expression above the primary readout with tabular numbers that automatically scale for long values.
- **Persistent Calculation History**: Automatically saves completed calculations to `localStorage` with options to **Recall** a past result, **Delete** individual entries, or **Clear All History**.
- **Full Keyboard Support**:
  - `0`–`9` and `.` for numbers and decimals
  - `+`, `-`, `*`, `/`, `%` for operators
  - `Enter` or `=` to evaluate
  - `Backspace` to delete the last character
  - `Esc` or `Delete` to clear (or close the history drawer if open)
- **Error Handling**: Safely evaluates expressions with a custom recursive-descent parser and clearly reports division by zero, syntax errors, and numeric overflow.
- **Responsive Design**: Adapts cleanly across mobile and desktop screens.

## Project Structure

```
Simple-Calculator/
├── index.html   # Calculator layout, SVG icons, and history drawer markup
├── index.css    # Dark-mode theme, gradient display frame, pill button styling, and responsive grid
├── script.js    # Recursive-descent math parser, calculator state logic, keyboard bindings, and localStorage history management
```

## Getting Started

1. Clone or download the repository containing `index.html`, `index.css`, `script.js`, and `README.md`.
2. Open `index.html` directly in your browser, or serve the folder with any static web server (or deploy directly to GitHub Pages, Netlify, or Vercel).
