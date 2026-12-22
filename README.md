# Ronak Bisht portfolio

A static site. No build step: `index.html`, `css/`, `js/` and `assets/` are everything.

- The 3D room is drawn in the browser (Three.js); the code is in `js/world/`.
- Text, tools, brands and story chapters are in `js/data.js`.
- The work list is `js/work.js`, written by `tools/build-work.py` from the work folder. Web copies of the work are in `assets/work/`.
- The opening film is `assets/video/intro-1080.mp4` (and `intro-720.mp4` for phones).
- After editing, bump the `?v=` numbers in `index.html` and `js/main.js` so browsers fetch the new files.

Libraries load from CDNs: GSAP, Lenis, Three.js, Google Fonts.
