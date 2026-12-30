# Luxfly by Luxtimb

The [Luxfly product site](https://vishnubabi.github.io/luxfly/) is a static GitHub Pages project. Serve the root of main. No build or package installation is needed.

For local testing run `python -m http.server 8000` from the repository and open http://localhost:8000/. Opening index.html directly from disk may trigger the still-image fallback because browsers can block WebGL texture uploads on file URLs.

- index.html and style.css hold the content and responsive layout.
- butterfly.js draws the articulated butterfly with WebGL using atlas.webp for the wing surface. light.webp supplies the atmospheric background. Both are original generated artwork. The product photos in images/ show the actual device.
- flight.js measures the .perch regions, keeps the canvas clear of .protect regions and handles the motion preference and navigation. Keep new content inside a protected block.
- The phone links and Luxfly_Product_Details.pdf are the enquiry and download actions.

When changing the layout, test scrolling in both directions, narrow screens, keyboard menu navigation, motion pause and a page reload with reduced motion enabled.
