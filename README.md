# LIN Haoju

A personal research homepage for [haojulin.github.io](https://github.com/haojulin/haojulin.github.io). Open `index.html` in a browser to preview it. The page and both simulations run locally with no build step.

## Move the load

- **Climbing wall** — Drag Naiwa up or down or select one of eight holds. The climbing panel stays solid. Only the supports behind it use the material budget. On the top hold, Naiwa pauses for 1.5 seconds, then laughs with eyes squeezed shut, rocking the head while keeping the same grip.
- **Bridge** — Move the cat horizontally to change where it loads the bridge.
- The arrow keys move Naiwa or the cat when the structure has focus. The material slider ranges from 0% to 100%. Switching structures preserves the budget and both positions.
- **Try 0%** — The wall crumbles. Naiwa lands, pauses for one second, then bursts out laughing. On the bridge, the cat splashes into the water. The material bar disappears on landing. Choose **Save me** to bring back the controls, restore 40% and return to the starting position. With reduced motion enabled, the scene skips straight to the rescue and uses a still image.

## How it works

The JavaScript solver was written for this demo. The SIMP formulation and optimality criteria update follow [Andreassen et al. (2011)](https://doi.org/10.1007/s00158-010-0594-7), described in [DTU’s TopOpt teaching materials](https://www.topopt.mek.dtu.dk/apps-and-software/efficient-topology-optimization-in-matlab).

The bridge uses a 90 × 28 grid of plane-stress quadrilateral elements with a pin and a roller. The wall uses a 48 × 36 grid, two pinned anchors and a fixed two-element skin. Elements in front of the wall are excluded. Both examples use one static downward point load.

Each iteration solves for displacements, filters sensitivities and redistributes material to reduce compliance. The budget applies to continuous densities in the design region. The drawing shows a thresholded view of that field after 50 updates. Below 25%, the display threshold decreases to keep low densities visible. At 100%, all available space is solid and the demo skips optimization.

At 0%, the demo animates the last visible structure breaking apart. The static solver does not simulate failure or impact.

## Edit the site

- `index.html` contains the biography, research descriptions, publication list, and profile links.
- `style.css` sets the layout and typography. The illustrations, [ORCID icon](https://orcid.org/assets/vectors/orcid.logo.icon.svg), and [Jersey 10 font license](assets/OFL.txt) are in `assets/`.
- `scene.js` draws the landscape. `main.js` connects the controls to the solver in `topopt.js`. `climb.js` coordinates the hands, feet and body between holds. `rescue.js` animates the collapse and rescue.
- `naiwa.js` draws the same pixel character throughout the climb, fall, laugh and rescue. The poses and the rhythm of the laugh are based on the supplied character images and GIF.
- Run `node --test _tests/topopt.test.cjs` to check material conservation, symmetry, compliance and the wall geometry.
